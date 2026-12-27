/**
 * LLMモデルの初回取得・SHA-256検証・OPFSキャッシュ。
 * - 取得は利用者の同意後のみ。同意なしに外部接続しない。
 * - 取得前に空き容量を確認し、不足時は取得せず案内する。
 * - ストリーム取得しながら増分SHA-256で検証しOPFS一時ファイルへ書く。
 *   サイズ／ハッシュ不一致は破棄し、有効化しない（部分ファイルを残さない）。
 * - 保持は1モデルまで・上限600MiB（設計書5.3節）。モデル切替時は
 *   旧モデルの削除前に確認し、確認なしに消さない。
 * - 次回アクセス時はキャッシュを再照合してから引き継ぐ。
 *   再照合失敗時は勝手に再取得せず、再セットアップを案内する。
 * - OPFS不可・書込失敗時はキャッシュなし実行へ落とさず、LLMなしへ戻す。
 * 実行時の外部接続はこのモデル初回取得のみ。
 */
import { Sha256 } from './sha256.js';

export const MODEL_CACHE_MAX_BYTES = 629145600; // 600MiB
export const MODEL_CACHE_MAX_MODELS = 1;

export function modelDownloadUrl(model) {
  return `https://huggingface.co/${model.repo}/resolve/${model.revision}/${model.file}`;
}

export class LocalModelError extends Error {
  constructor(reason, notice) {
    super(reason);
    this.reason = reason;
    this.notice = notice;
  }
}

/** ブラウザOPFSアダプタ。テストでは同形の偽アダプタを注入する。 */
export function createOpfsAdapter(rootName = 'ai-game-local-models') {
  const root = async () => {
    if (!globalThis.navigator?.storage?.getDirectory) return null;
    const base = await navigator.storage.getDirectory();
    return base.getDirectoryHandle(rootName, { create: true });
  };
  return {
    async available() {
      try { return Boolean(await root()); } catch { return false; }
    },
    async writeChunks(name, chunks) {
      const dir = await root();
      const handle = await dir.getFileHandle(name, { create: true });
      const writable = await handle.createWritable();
      try {
        for await (const chunk of chunks) await writable.write(chunk);
        await writable.close();
      } catch (err) {
        try { await writable.abort(); } catch { /* 破棄済み */ }
        throw err;
      }
    },
    async rename(from, to) {
      const dir = await root();
      const handle = await dir.getFileHandle(from);
      if (typeof handle.move === 'function') {
        await handle.move(to);
        return;
      }
      // move未対応環境: コピーして旧を消す
      const file = await handle.getFile();
      const dest = await dir.getFileHandle(to, { create: true });
      const writable = await dest.createWritable();
      await writable.write(file);
      await writable.close();
      await dir.removeEntry(from);
    },
    async remove(name) {
      const dir = await root();
      try { await dir.removeEntry(name); } catch { /* 無ければよい */ }
    },
    async exists(name) {
      try {
        const dir = await root();
        await dir.getFileHandle(name);
        return true;
      } catch { return false; }
    },
    async file(name) {
      const dir = await root();
      const handle = await dir.getFileHandle(name);
      return handle.getFile();
    },
    async *readChunks(name) {
      const file = await this.file(name);
      const reader = file.stream().getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        yield value;
      }
    },
    async readText(name) {
      try {
        const file = await this.file(name);
        return await file.text();
      } catch { return null; }
    },
    async writeText(name, text) {
      await this.writeChunks(name, [new TextEncoder().encode(text)]);
    },
  };
}

export class LocalModelStore {
  constructor({ opfs = createOpfsAdapter(), fetchImpl = globalThis.fetch, estimateImpl = null, maxBytes = MODEL_CACHE_MAX_BYTES } = {}) {
    this._opfs = opfs;
    this._fetchImpl = fetchImpl;
    this._estimateImpl = estimateImpl
      || (async () => (globalThis.navigator?.storage?.estimate ? navigator.storage.estimate() : null));
    this._maxBytes = maxBytes;
  }

  async _meta() {
    const text = await this._opfs.readText('meta.json').catch(() => null);
    if (!text) return null;
    try { return JSON.parse(text); } catch { return null; }
  }

  async _saveMeta(meta) {
    await this._opfs.writeText('meta.json', JSON.stringify(meta));
  }

  /** キャッシュ済みモデルのメタ情報（再照合は別途verifyCached）。 */
  async cachedModel() {
    const meta = await this._meta();
    if (!meta?.modelId) return null;
    if (!(await this._opfs.exists(meta.fileName))) return null;
    return meta;
  }

  async checkCapacity(model) {
    if (model.bytes > this._maxBytes) {
      return { ok: false, reason: 'MODEL_EXCEEDS_CACHE_CAP',
        notice: `モデル（${model.bytes}バイト）がキャッシュ上限（${this._maxBytes}バイト）を超えるため取得できません。` };
    }
    let estimate = null;
    try { estimate = await this._estimateImpl(); } catch { estimate = null; }
    if (estimate && Number.isFinite(estimate.quota) && Number.isFinite(estimate.usage)) {
      const available = estimate.quota - estimate.usage;
      if (available < model.bytes) {
        return { ok: false, reason: 'INSUFFICIENT_STORAGE', available,
          notice: `空き容量が不足しています（必要 ${model.bytes} バイト、空き ${available} バイト）。空き容量を確保してから再度お試しください。LLMなしで継続します。` };
      }
      return { ok: true, available };
    }
    return { ok: true, available: null, estimateUnavailable: true };
  }

  /**
   * モデルを確保する。キャッシュ済みで再照合成功なら取得しない。
   * 未取得の場合は同意・容量確認・切替確認を経て初回取得する。
   */
  async ensureModel(model, { consent = false, confirmDelete = false, onProgress = null } = {}) {
    if (!(await this._opfs.available())) {
      throw new LocalModelError('OPFS_UNAVAILABLE',
        '端末ストレージ（OPFS）が使えないためローカルLLMを利用できません。LLMなしで継続します。');
    }
    const cached = await this.cachedModel();
    if (cached?.modelId === model.id) {
      const verified = await this.verifyCached(model);
      if (verified.ok) return { ok: true, source: 'cache', model };
      // 再照合失敗: 勝手に再取得しない。同意があれば取り直す。
      if (!consent) {
        throw new LocalModelError('CACHE_HASH_MISMATCH',
          '保存済みモデルの検証に失敗しました。セットアップから再取得してください。LLMなしで継続します。');
      }
    }
    if (!consent) {
      throw new LocalModelError('CONSENT_REQUIRED',
        `ローカルLLMモデル「${model.displayName}」（${model.bytes}バイト）を公式配布元（${model.repo}）から取得します。同意してから取得を開始してください。`);
    }
    if (cached && cached.modelId !== model.id && !confirmDelete) {
      throw new LocalModelError('CONFIRM_DELETE_REQUIRED',
        `保持できるモデルは1つまでです。現在のモデル「${cached.modelId}」を削除して「${model.id}」へ切り替えますか。削除前に確認が必要です。`);
    }
    const capacity = await this.checkCapacity(model);
    if (!capacity.ok) throw new LocalModelError(capacity.reason, capacity.notice);

    if (cached && cached.modelId !== model.id) {
      await this._opfs.remove(cached.fileName);
      await this._saveMeta({});
    }

    const tempName = `${model.id}.part`;
    const finalName = `${model.id}.gguf`;
    const sha = new Sha256();
    let received = 0;
    const url = modelDownloadUrl(model);
    let res;
    try {
      res = await this._fetchImpl(url);
    } catch {
      throw new LocalModelError('MODEL_DOWNLOAD_FAILED',
        'モデルの取得に失敗しました（通信エラー）。LLMなしで継続します。再セットアップで再取得できます。');
    }
    if (!res?.ok || !res.body) {
      throw new LocalModelError('MODEL_DOWNLOAD_FAILED',
        `モデルの取得に失敗しました（status ${res?.status ?? 'error'}）。LLMなしで継続します。`);
    }
    async function* streamChunks() {
      const reader = res.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        received += value.length;
        if (received > model.bytes) {
          try { await reader.cancel(); } catch { /* 中断済み */ }
          throw new LocalModelError('SIZE_MISMATCH',
            '取得したモデルのサイズが想定と異なるため破棄しました。LLMなしで継続します。');
        }
        sha.update(value);
        onProgress?.({ loaded: received, total: model.bytes });
        yield value;
      }
    }
    try {
      await this._opfs.writeChunks(tempName, streamChunks());
    } catch (err) {
      await this._opfs.remove(tempName).catch(() => {});
      if (err instanceof LocalModelError) throw err;
      throw new LocalModelError('MODEL_WRITE_FAILED',
        'モデルの保存に失敗しました（容量不足の可能性があります）。空き容量を確保してください。LLMなしで継続します。');
    }
    if (received !== model.bytes || sha.digestHex() !== model.sha256) {
      await this._opfs.remove(tempName).catch(() => {});
      throw new LocalModelError(received !== model.bytes ? 'SIZE_MISMATCH' : 'HASH_MISMATCH',
        '取得したモデルの検証（サイズ／SHA-256）に失敗したため破棄しました。有効化しません。LLMなしで継続します。');
    }
    await this._opfs.rename(tempName, finalName);
    await this._saveMeta({
      modelId: model.id, fileName: finalName, bytes: model.bytes,
      sha256: model.sha256, revision: model.revision, acquiredAt: new Date().toISOString(),
    });
    return { ok: true, source: 'download', model };
  }

  /** キャッシュをストリーム再照合する。失敗時は破棄して有効化しない。 */
  async verifyCached(model) {
    const cached = await this.cachedModel();
    if (!cached || cached.modelId !== model.id) {
      return { ok: false, reason: 'NOT_CACHED' };
    }
    const sha = new Sha256();
    let received = 0;
    for await (const chunk of this._opfs.readChunks(cached.fileName)) {
      received += chunk.length;
      sha.update(chunk);
    }
    if (received !== model.bytes || sha.digestHex() !== model.sha256) {
      await this._opfs.remove(cached.fileName).catch(() => {});
      await this._saveMeta({}).catch(() => {});
      return { ok: false, reason: 'CACHE_HASH_MISMATCH' };
    }
    return { ok: true };
  }

  /** 検証済みモデルFileを返す（wllama loadModelへ渡す）。 */
  async verifiedModelFile(model) {
    const verified = await this.verifyCached(model);
    if (!verified.ok) {
      throw new LocalModelError(verified.reason,
        '保存済みモデルが無いか検証に失敗しました。セットアップから取得してください。LLMなしで継続します。');
    }
    const cached = await this.cachedModel();
    return this._opfs.file(cached.fileName);
  }

  async deleteCached() {
    const cached = await this.cachedModel();
    if (cached) await this._opfs.remove(cached.fileName);
    await this._saveMeta({});
    return { ok: true, deleted: cached?.modelId || null };
  }
}
