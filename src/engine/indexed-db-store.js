/**
 * エンジン共通の端末保存 Store 構成（データベース設計書 §5）:
 *   - player_state
 *   - area_cache
 *   - system_auth   (LLM APIキー専用。他Storeと混ぜず、外部出力しない)
 *   - startup_meta
 *   - kaitaku_state      (開拓進捗。index.html が保存・復元する)
 *   - timemachine_state  (図鑑登録。index.html が保存・復元する)
 * ブラウザ環境では IndexedDB、Node.js テスト環境ではインメモリへ透過フォールバックする。
 * kaitaku_state / timemachine_state が無い版では保存が UNKNOWN_STORE で失敗し
 * 呼び出し側に握り潰されて再読み込みで進捗が消えていたため、ストア追加に
 * 合わせて DB_VERSION を上げて既存DBでも onupgradeneeded で作成する。
 */
export const DB_NAME = 'ai-game-db';
export const DB_VERSION = 4;
export const ENGINE_STORES = [
  'player_state', 'area_cache', 'system_auth', 'startup_meta',
  'kaitaku_state', 'timemachine_state',
  // 段階4: 設計書の規定名ストア（公演・ミニゲーム・図鑑・年表・仕掛け・彫刻）
  'show_programs', 'minigame_states', 'animal_encyclopedia',
  'chronicle_timeline', 'era_interlock_records', 'sculpting_status',
  // スマホ風OS層: 設定・承認待ち等の端末内データ（localStorage不使用）
  'os_state',
];

export class IndexedDbStore {
  constructor() {
    this._memory = new Map(ENGINE_STORES.map((s) => [s, new Map()]));
    this._db = null;
    this._openPromise = null;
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
    if (this._openPromise) return this._openPromise;
    this._openPromise = new Promise((resolve) => {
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
    return this._openPromise;
  }

  async get(storeName, key) {
    this._assertStore(storeName);
    // open完了前にメモリへ落とすと保存済み値を読めず初期値で上書きする
    // 競合があったため、全操作でopen完了を待つ
    await this.open();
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
    await this.open();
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
    await this.open();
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
