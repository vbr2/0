/**
 * エンジン共通の端末保存 Store 構成（データベース設計書 §5）:
 *   - player_state
 *   - area_cache
 *   - system_auth   (LLM APIキー専用。他Storeと混ぜず、外部出力しない)
 *   - startup_meta
 * ブラウザ環境では IndexedDB、Node.js テスト環境ではインメモリへ透過フォールバックする。
 */
export const DB_NAME = 'ai-game-db';
export const DB_VERSION = 1;
export const ENGINE_STORES = ['player_state', 'area_cache', 'system_auth', 'startup_meta'];

export class IndexedDbStore {
  constructor() {
    this._memory = new Map(ENGINE_STORES.map((s) => [s, new Map()]));
    this._db = null;
  }

  _assertStore(storeName) {
    if (!ENGINE_STORES.includes(storeName)) {
      throw new Error(`UNKNOWN_STORE:${storeName}`);
    }
  }

  async open() {
    if (typeof globalThis.indexedDB === 'undefined') {
      return 'memory';
    }
    if (this._db) return 'indexeddb';
    return new Promise((resolve) => {
      try {
        const req = globalThis.indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (ev) => {
          const db = ev.target.result;
          for (const store of ENGINE_STORES) {
            if (!db.objectStoreNames.contains(store)) {
              db.createObjectStore(store);
            }
          }
        };
        req.onsuccess = () => {
          this._db = req.result;
          resolve('indexeddb');
        };
        req.onerror = () => resolve('memory');
      } catch (_err) {
        resolve('memory');
      }
    });
  }

  async get(storeName, key) {
    this._assertStore(storeName);
    if (!this._db) {
      return this._memory.get(storeName).get(key) ?? null;
    }
    return new Promise((resolve, reject) => {
      const tx = this._db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  }

  async set(storeName, key, value) {
    this._assertStore(storeName);
    if (!this._db) {
      this._memory.get(storeName).set(key, value);
      return true;
    }
    return new Promise((resolve, reject) => {
      const tx = this._db.transaction(storeName, 'readwrite');
      const req = tx.objectStore(storeName).put(value, key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  }

  async delete(storeName, key) {
    this._assertStore(storeName);
    if (!this._db) {
      return this._memory.get(storeName).delete(key);
    }
    return new Promise((resolve, reject) => {
      const tx = this._db.transaction(storeName, 'readwrite');
      const req = tx.objectStore(storeName).delete(key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  }
}
