import { INITIALIZABLE_CONTRACT } from '../../remote/initializable-contract.js';
import { attachContracts } from '../../remote/operable-base.js';
import { ModelingDb, MODELING_STORES } from './ModelingDb.js';

// modeling_db_v1 6ストアへの窓口＋版別形状キャッシュ。
// 仕様の版・仕様ハッシュ・エンジン実装識別が変われば旧キャッシュを無効化する。
export class CacheStore {
  constructor(eventBus = null, db = null) {
    this._eventBus = eventBus;
    this._state = 'ready';
    this._map = new Map();
    this.db = db || new ModelingDb();
    this.dbName = this.db.dbName;
    this.stores = [...MODELING_STORES];
    attachContracts(this, {
      stableId: 'modeling.CacheStore',
      className: 'CacheStore',
      systemId: 'modeling',
      contracts: [INITIALIZABLE_CONTRACT],
      operations: {},
      snapshot: () => ({ state: this._state, size: this._map.size, stores: this.stores }),
      onDispose: () => this._map.clear(),
    });
  }

  initialize() { this._state = 'initialized'; }
  get(key) { return this._map.get(key) ?? null; }
  set(key, val) { this._map.set(key, val); }
  delete(key) { return this._map.delete(key); }

  // 6ストア読み書き（modeling_db_v1）
  putRecord(store, record) { return this.db.put(store, record); }
  getRecord(store, keyRecord) { return this.db.get(store, keyRecord); }
  deleteRecord(store, keyRecord) { return this.db.delete(store, keyRecord); }
  listRecords(store) { return this.db.list(store); }

  meshCacheKey({ specHash, lod, engineVersion }) {
    return `${specHash}\u0000${lod}\u0000${engineVersion}`;
  }

  async getMesh({ specHash, lod, engineVersion }) {
    const record = await this.db.get('meshes', { specHash, lod, engineVersion });
    return record || null;
  }

  async putMesh({ specHash, lod, engineVersion, triangles, meshes, modelId, version }) {
    // 同一モデルの旧版キャッシュは無効化してから保存する
    if (modelId && version) await this.db.invalidateMeshCacheForModel(modelId, version);
    await this.db.put('meshes', { specHash, lod, engineVersion, triangles, meshes });
    this._eventBus?.publish({
      type: 'modeling.mesh-cached', sourceId: 'modeling.CacheStore', specHash, lod,
    });
    return true;
  }

  async invalidateForVersion(modelId, keepVersion) {
    const removed = await this.db.invalidateMeshCacheForModel(modelId, keepVersion);
    if (removed) {
      this._eventBus?.publish({
        type: 'modeling.cache-invalidated', sourceId: 'modeling.CacheStore',
        modelId, keepVersion, removed,
      });
    }
    return removed;
  }
}
