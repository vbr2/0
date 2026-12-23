import { attachContracts } from '../remote/operable-base.js';

// codeタブ行群（12列）から、code_idごとに最大版のチャンクを結合して
// payloadへ組み立てる。最大版が不完全（チャンク欠落・メタ不一致）の
// 場合は古い版へ戻さず null（取得失敗）とする。
export function assemblePayloads(rows) {
  const byCode = new Map();
  for (const row of rows) {
    if (!Array.isArray(row) || row.length < 12) return null;
    const [codeId, kind, version, keyId, chunkIndex, chunkCount,
      bodyChunk, bodyLength, bodySha256, signature, disabled] = row;
    if (!codeId || !Number.isFinite(Number(version))) return null;
    const key = String(codeId);
    if (!byCode.has(key)) byCode.set(key, []);
    byCode.get(key).push({
      code_id: key, kind: String(kind ?? ''), version: Number(version),
      key_id: String(keyId ?? ''), chunk_index: Number(chunkIndex),
      chunk_count: Number(chunkCount), body_chunk: String(bodyChunk ?? ''),
      body_length: Number(bodyLength), body_sha256: String(bodySha256 ?? ''),
      signature: String(signature ?? ''),
      disabled: disabled === true || disabled === 1 || disabled === '1' || disabled === 'true',
    });
  }
  const payloads = [];
  for (const chunks of byCode.values()) {
    const maxVersion = Math.max(...chunks.map((c) => c.version));
    const latest = chunks.filter((c) => c.version === maxVersion)
      .sort((a, b) => a.chunk_index - b.chunk_index);
    const head = latest[0];
    if (!Number.isInteger(head.chunk_count) || head.chunk_count < 1
      || latest.length !== head.chunk_count) return null;
    for (let i = 0; i < latest.length; i += 1) {
      const c = latest[i];
      if (c.chunk_index !== i + 1 || c.kind !== head.kind || c.key_id !== head.key_id
        || c.chunk_count !== head.chunk_count || c.body_length !== head.body_length
        || c.body_sha256 !== head.body_sha256 || c.signature !== head.signature
        || c.disabled !== head.disabled) return null;
    }
    payloads.push({
      code_id: head.code_id, kind: head.kind, version: head.version,
      key_id: head.key_id, chunk_count: head.chunk_count,
      body: latest.map((c) => c.body_chunk).join(''),
      body_length: head.body_length, body_sha256: head.body_sha256,
      signature: head.signature, disabled: head.disabled,
    });
  }
  return payloads.sort((a, b) => a.code_id.localeCompare(b.code_id));
}

export class RemoteCodeFetcher {
  constructor(gasEndpoint = '', fetchImpl = globalThis.fetch) {
    this._gasEndpoint = gasEndpoint;
    this._fetchImpl = fetchImpl;
    this._state = 'unfetched'; // unfetched | fetching | fetched | failed

    attachContracts(this, {
      stableId: 'engine.RemoteCodeFetcher',
      className: 'RemoteCodeFetcher',
      systemId: 'engine',
      contracts: [],
      operations: {
        fetchCode: {
          params: [],
          handler: () => this.fetchCode(),
        },
        getFetchState: {
          params: [],
          handler: () => this.getFetchState(),
        },
      },
      snapshot: () => ({ fetchState: this._state }),
    });
  }

  getFetchState() {
    return this._state;
  }

  async fetchCode() {
    if (!this._gasEndpoint || typeof this._fetchImpl !== 'function') {
      this._state = 'failed';
      return { ok: false, reason: 'NO_GAS_ENDPOINT', payloads: [] };
    }
    this._state = 'fetching';
    try {
      // 現行GAS入口（入口一点方式）の許可種別は code/issue/access/health。
      // code取得の応答は { ok:true, rows:[[...], ...] } で、rowsはcodeタブ
      // 2行目以降・note列を除く12列（code_id, kind, version, key_id,
      // chunk_index, chunk_count, body_chunk, body_length, body_sha256,
      // signature, disabled, updated_at）をそのまま返した行群。
      const url = `${this._gasEndpoint}${this._gasEndpoint.includes('?') ? '&' : '?'}action=code`;
      const res = await this._fetchImpl(url, { method: 'GET' });
      if (!res.ok) {
        this._state = 'failed';
        return { ok: false, reason: `HTTP_${res.status}`, payloads: [] };
      }
      const data = await res.json();
      if (!data || data.ok !== true || !Array.isArray(data.rows)) {
        this._state = 'failed';
        return { ok: false, reason: 'INVALID_RESPONSE', payloads: [] };
      }
      const payloads = assemblePayloads(data.rows);
      if (payloads === null) {
        this._state = 'failed';
        return { ok: false, reason: 'INVALID_CODE_ROWS', payloads: [] };
      }
      this._state = 'fetched';
      return { ok: true, payloads };
    } catch (err) {
      this._state = 'failed';
      return { ok: false, reason: err instanceof Error ? err.message : 'FETCH_ERROR', payloads: [] };
    }
  }
}
