/**
 * 同梱資産（wllama／MediaPipe）の遅延ロードと検証。
 * 資産は同一オリジン（GitHub Pages）から取得し、配置ファイルの
 * bytes／SHA-256と、gzip+base64符号化資産は展開後のbytes／SHA-256を
 * 照合してからでないと初期化に使わない。照合失敗時は有効化しない。
 * 初期表示では一切読まない（機能選択時に初めて取得する）。
 */
import { sha256Hex } from './sha256.js';

export const ASSET_MANIFEST_PATH = './src/config/local-runtime-assets.json';

export class AssetVerificationError extends Error {
  constructor(assetId, detail) {
    super(`ASSET_VERIFICATION_FAILED:${assetId}:${detail}`);
    this.assetId = assetId;
    this.reason = 'ASSET_VERIFICATION_FAILED';
  }
}

export function decodeBase64(text) {
  const clean = String(text).replace(/\s+/g, '');
  if (typeof atob === 'function') {
    const bin = atob(clean);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(clean, 'base64'));
}

export async function gunzip(bytes, decompressImpl) {
  if (decompressImpl) return decompressImpl(bytes);
  if (typeof DecompressionStream !== 'function') {
    throw new Error('DECOMPRESSION_STREAM_UNAVAILABLE');
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export class LocalAssetLoader {
  constructor({ fetchImpl = globalThis.fetch, manifest = null, baseUrl = './', decompressImpl = null } = {}) {
    this._fetchImpl = fetchImpl;
    this._manifest = manifest;
    this._baseUrl = baseUrl;
    this._decompressImpl = decompressImpl;
    this._cache = new Map();
  }

  async manifest() {
    if (this._manifest) return this._manifest;
    const res = await this._fetchImpl(`${this._baseUrl}src/config/local-runtime-assets.json`);
    if (!res?.ok) throw new Error('ASSET_MANIFEST_UNAVAILABLE');
    this._manifest = await res.json();
    return this._manifest;
  }

  async assetDef(id) {
    const manifest = await this.manifest();
    const def = (manifest.assets || []).find((a) => a.id === id);
    if (!def) throw new Error(`UNKNOWN_ASSET:${id}`);
    return def;
  }

  /**
   * 配置ファイルを取得し、格納bytes／SHA-256を照合する。
   * 大きな資産は分割格納（parts）されており、順に取得して連結する。
   * 分割ごとのbytes／SHA-256も照合する。
   */
  async fetchStored(id) {
    if (this._cache.has(id)) return this._cache.get(id);
    const def = await this.assetDef(id);
    const partDefs = def.parts?.length ? def.parts : [{ path: def.path }];
    const chunks = [];
    let total = 0;
    for (const part of partDefs) {
      const res = await this._fetchImpl(`${this._baseUrl}${part.path}`);
      if (!res?.ok) throw new AssetVerificationError(id, `fetch-${res?.status ?? 'error'}`);
      const chunk = new Uint8Array(await res.arrayBuffer());
      if (part.bytes != null && chunk.length !== part.bytes) {
        throw new AssetVerificationError(id, `part-bytes ${part.path}`);
      }
      if (part.sha256 && sha256Hex(chunk) !== part.sha256) {
        throw new AssetVerificationError(id, `part-sha256-mismatch ${part.path}`);
      }
      chunks.push(chunk);
      total += chunk.length;
    }
    const stored = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { stored.set(chunk, offset); offset += chunk.length; }
    if (stored.length !== def.storedBytes) {
      throw new AssetVerificationError(id, `stored-bytes ${stored.length} != ${def.storedBytes}`);
    }
    if (sha256Hex(stored) !== def.storedSha256) {
      throw new AssetVerificationError(id, 'stored-sha256-mismatch');
    }
    const entry = { def, stored };
    this._cache.set(id, entry);
    return entry;
  }

  /** 展開後の原本バイト列を返し、bytes／SHA-256を照合する。 */
  async fetchVerifiedBytes(id) {
    const { def, stored } = await this.fetchStored(id);
    let bytes;
    if (def.encoding === 'gzip+base64') {
      const compressed = decodeBase64(new TextDecoder().decode(stored));
      bytes = await gunzip(compressed, this._decompressImpl);
    } else {
      bytes = stored;
    }
    if (def.encoding === 'gzip+base64') {
      if (bytes.length !== def.bytes) {
        throw new AssetVerificationError(id, `bytes ${bytes.length} != ${def.bytes}`);
      }
      if (sha256Hex(bytes) !== def.sha256) {
        throw new AssetVerificationError(id, 'sha256-mismatch');
      }
    }
    return bytes;
  }

  /** 検証済みバイト列のBlob URLを作る（wasm／ローダーJS用）。 */
  async verifiedBlobUrl(id, type = 'application/octet-stream') {
    const bytes = await this.fetchVerifiedBytes(id);
    return URL.createObjectURL(new Blob([bytes], { type }));
  }

  /**
   * 検証済みJSモジュールを動的importする。
   * 照合に失敗したコードは実行しない。
   */
  async importVerifiedModule(id, importImpl = (url) => import(url)) {
    const bytes = await this.fetchVerifiedBytes(id);
    const url = URL.createObjectURL(new Blob([bytes], { type: 'text/javascript' }));
    try {
      return await importImpl(url);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  clearCache() {
    this._cache.clear();
  }
}
