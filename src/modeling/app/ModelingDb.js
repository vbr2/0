// 端末側保管庫 modeling_db_v1（6ストア）。ブラウザはIndexedDB、
// IndexedDB利用不可時・Node.js実行時はインメモリへフォールバックする。
// APIキーは保存しない（保存要求は拒否する）。
export const MODELING_DB_NAME = 'modeling_db_v1';
export const MODELING_STORES = [
  'specs', 'meshes', 'manifests', 'pipelines', 'player_models', 'design_docs_auto',
];
const KEY_FIELDS = {
  specs: ['modelId', 'version'],
  meshes: ['specHash', 'lod', 'engineVersion'],
  manifests: ['modelId', 'version', 'lod'],
  pipelines: ['projectId', 'craftType'],
  player_models: ['localModelId', 'version'],
  design_docs_auto: ['projectId', 'docType'],
};
const API_KEY_RE = /^(llm)?api[-_]?key$/i;

function assertNoApiKey(value, seen = new Set()) {
  if (!value || typeof value !== 'object' || seen.has(value)) return;
  seen.add(value);
  for (const [key, v] of Object.entries(value)) {
    if (API_KEY_RE.test(key) && v) {
      const err = new Error('API_KEY_STORAGE_FORBIDDEN');
      err.code = 'API_KEY_STORAGE_FORBIDDEN';
      throw err;
    }
    assertNoApiKey(v, seen);
  }
}

export class ModelingDb {
  constructor() {
    this.dbName = MODELING_DB_NAME;
    this.stores = [...MODELING_STORES];
    this._memory = new Map(MODELING_STORES.map((s) => [s, new Map()]));
    this._db = null;
    this._openPromise = null;
    this.backend = 'memory';
  }

  _assertStore(store) {
    if (!MODELING_STORES.includes(store)) throw new Error(`UNKNOWN_STORE:${store}`);
  }

  keyFor(store, record) {
    this._assertStore(store);
    return KEY_FIELDS[store].map((f) => String(record?.[f] ?? '')).join('\u0000');
  }

  async open() {
    if (typeof globalThis.indexedDB === 'undefined') {
      this.backend = 'memory';
      return this.backend;
    }
    if (this._db) return this.backend;
    if (this._openPromise) return this._openPromise;
    this._openPromise = new Promise((resolve) => {
      try {
        const req = globalThis.indexedDB.open(MODELING_DB_NAME, 1);
        req.onupgradeneeded = (ev) => {
          const db = ev.target.result;
          for (const store of MODELING_STORES) {
            if (!db.objectStoreNames.contains(store)) db.createObjectStore(store);
          }
        };
        req.onsuccess = () => {
          this._db = req.result;
          this.backend = 'indexeddb';
          resolve(this.backend);
        };
        req.onerror = () => { this.backend = 'memory'; resolve(this.backend); };
      } catch (_e) {
        this.backend = 'memory';
        resolve(this.backend);
      }
    });
    return this._openPromise;
  }

  async put(store, record) {
    this._assertStore(store);
    assertNoApiKey(record);
    const key = this.keyFor(store, record);
    await this.open();
    const value = structuredClone(record);
    if (!this._db) {
      this._memory.get(store).set(key, value);
      return key;
    }
    return new Promise((resolve, reject) => {
      const tx = this._db.transaction(store, 'readwrite');
      tx.objectStore(store).put(value, key);
      tx.oncomplete = () => resolve(key);
      tx.onerror = () => reject(tx.error);
    });
  }

  async get(store, keyRecord) {
    this._assertStore(store);
    const key = typeof keyRecord === 'string' ? keyRecord : this.keyFor(store, keyRecord);
    await this.open();
    if (!this._db) {
      const value = this._memory.get(store).get(key);
      return value ? structuredClone(value) : null;
    }
    return new Promise((resolve, reject) => {
      const tx = this._db.transaction(store, 'readonly');
      const req = tx.objectStore(store).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  }

  async delete(store, keyRecord) {
    this._assertStore(store);
    const key = typeof keyRecord === 'string' ? keyRecord : this.keyFor(store, keyRecord);
    await this.open();
    if (!this._db) return this._memory.get(store).delete(key);
    return new Promise((resolve, reject) => {
      const tx = this._db.transaction(store, 'readwrite');
      tx.objectStore(store).delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async list(store) {
    this._assertStore(store);
    await this.open();
    if (!this._db) {
      return [...this._memory.get(store).values()].map((v) => structuredClone(v));
    }
    return new Promise((resolve, reject) => {
      const tx = this._db.transaction(store, 'readonly');
      const req = tx.objectStore(store).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  // 仕様の版変更時に旧版の形状キャッシュを無効化する
  async invalidateMeshCacheForModel(modelId, keepVersion) {
    const specs = await this.list('specs');
    const staleHashes = new Set(
      specs.filter((s) => s.modelId === modelId && s.version !== keepVersion)
        .map((s) => s.specHash),
    );
    let removed = 0;
    for (const mesh of await this.list('meshes')) {
      if (staleHashes.has(mesh.specHash)) {
        await this.delete('meshes', mesh);
        removed += 1;
      }
    }
    return removed;
  }

  async counts() {
    const out = {};
    for (const store of MODELING_STORES) out[store] = (await this.list(store)).length;
    return out;
  }
}
