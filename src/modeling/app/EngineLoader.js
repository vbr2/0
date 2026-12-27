import { EVENT_SOURCE_CONTRACT } from '../../remote/event-source-contract.js';
import { attachContracts } from '../../remote/operable-base.js';

// 職人標準選択（SL-01）。Physics・Materialは職人の選択によらず常時読み込む。
export const ARTISAN_ENGINE_SELECTION = {
  carpenter: ['Building', 'Furniture', 'Environment'],
  sculptor: ['Props'],
  tailor: ['Character'],
  gardener: ['Environment', 'Nature'],
  farmer: ['Animal', 'Nature', 'Character', 'Food'],
  karakuri: ['Vehicle'],
};
export const ALWAYS_LOADED_ENGINES = ['Physics', 'Material'];
const ENGINE_PATHS = {
  Environment: '../engines/EnvironmentEngine.js',
  Building: '../engines/BuildingEngine.js',
  Furniture: '../engines/FurnitureEngine.js',
  Props: '../engines/PropsEngine.js',
  Nature: '../engines/NatureEngine.js',
  Character: '../engines/CharacterEngine.js',
  Vehicle: '../engines/VehicleEngine.js',
  Food: '../engines/FoodEngine.js',
  Animal: '../engines/AnimalEngine.js',
  Physics: '../engines/PhysicsEngine.js',
  Material: '../engines/MaterialEngine.js',
};
export const ENGINE_MODULE_IDS = Object.fromEntries(
  Object.keys(ENGINE_PATHS).map((name) => [name, `modeling-${name.toLowerCase()}`]),
);
const NAME_BY_MODULE_ID = Object.fromEntries(
  Object.entries(ENGINE_MODULE_IDS).map(([name, id]) => [id, name]),
);
// 橋の主担当（担当職人の変更でエンジンの種別は変更しない）
export const BRIDGE_ARTISANS = {
  wooden: 'carpenter',
  stone: 'sculptor',
  ice: 'sculptor',
  ford: 'gardener',
  riverbank: 'gardener',
  approach: 'gardener',
};

export class EngineLoader {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._state = 'ready';
    this._loaded = new Set();
    this._status = new Map(); // name -> loading|ready|failed
    this._instances = new Map();
    this._factories = new Map(); // 差し替え用（登録情報の変更のみ）
    attachContracts(this, {
      stableId: 'modeling.EngineLoader',
      className: 'EngineLoader',
      systemId: 'modeling',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {
        listLoaded: { params: [], handler: () => Array.from(this._loaded) },
      },
      snapshot: () => ({ state: this._state, loadedCount: this._loaded.size }),
    });
  }

  _resolveName(nameOrModuleId) {
    if (ENGINE_PATHS[nameOrModuleId]) return nameOrModuleId;
    return NAME_BY_MODULE_ID[nameOrModuleId] || null;
  }

  standardSelection(craftType) {
    return [...(ARTISAN_ENGINE_SELECTION[craftType] || [])];
  }

  // 職種が決まった時点で標準選択＋Physics・Materialだけを読み込む
  async loadForArtisan(craftType) {
    const names = [...this.standardSelection(craftType), ...ALWAYS_LOADED_ENGINES];
    const results = [];
    for (const name of names) results.push(await this.importEngine(name));
    return {
      craftType,
      loaded: this.listLoaded(),
      ok: results.every((r) => r !== null),
    };
  }

  loadEngine(nameOrModuleId) {
    const name = this._resolveName(nameOrModuleId);
    if (!name) {
      this._status.set(String(nameOrModuleId), 'failed');
      this._eventBus?.publish({
        type: 'modeling.engine-load-failed',
        sourceId: 'modeling.EngineLoader',
        reason: nameOrModuleId ? `UNKNOWN_ENGINE:${nameOrModuleId}` : 'EMPTY_NAME',
      });
      return false;
    }
    this._loaded.add(name);
    this._status.set(name, 'ready');
    this._eventBus?.publish({
      type: 'modeling.engine-loaded',
      sourceId: 'modeling.EngineLoader',
      name,
      moduleId: ENGINE_MODULE_IDS[name],
    });
    return { ok: true, moduleId: ENGINE_MODULE_IDS[name], required: ['modeling-core'] };
  }

  async importEngine(nameOrModuleId) {
    const name = this._resolveName(nameOrModuleId);
    if (!name) {
      this.loadEngine(nameOrModuleId);
      return null;
    }
    if (this._instances.has(name)) {
      this.loadEngine(name);
      return this._instances.get(name).constructor;
    }
    this._status.set(name, 'loading');
    try {
      const factory = this._factories.get(name);
      const EngineClass = factory
        ? factory
        : (await import(ENGINE_PATHS[name]))[`${name}Engine`];
      if (!EngineClass) throw new Error(`ENGINE_EXPORT_MISSING:${name}`);
      this._instances.set(name, new EngineClass());
      this.loadEngine(name);
      return EngineClass;
    } catch (err) {
      this._status.set(name, 'failed');
      this._eventBus?.publish({
        type: 'modeling.engine-load-failed',
        sourceId: 'modeling.EngineLoader',
        reason: err?.message || `LOAD_FAILED:${name}`,
      });
      return null;
    }
  }

  // 追加読み込み（複合モデルで未読み込みエンジンが必要な場合）
  async ensureEngine(nameOrModuleId) {
    const name = this._resolveName(nameOrModuleId);
    if (!name) return null;
    if (!this._instances.has(name)) await this.importEngine(name);
    return this._instances.get(name) || null;
  }

  getEngine(nameOrModuleId) {
    const name = this._resolveName(nameOrModuleId);
    return name ? this._instances.get(name) || null : null;
  }

  // エンジン単体差し替え: 登録情報の変更だけで完結し、他エンジン・
  // 管理システムは無変更。差し替え後は追加読み込みで生成を継続できる。
  registerEngine(nameOrModuleId, EngineClass) {
    const name = this._resolveName(nameOrModuleId);
    if (!name || typeof EngineClass !== 'function') return false;
    this._factories.set(name, EngineClass);
    this._instances.set(name, new EngineClass());
    this.loadEngine(name);
    this._eventBus?.publish({
      type: 'modeling.engine-replaced',
      sourceId: 'modeling.EngineLoader',
      name, moduleId: ENGINE_MODULE_IDS[name],
    });
    return true;
  }

  unloadEngine(nameOrModuleId) {
    const name = this._resolveName(nameOrModuleId);
    if (!name || ALWAYS_LOADED_ENGINES.includes(name)) return false;
    this._loaded.delete(name);
    this._instances.delete(name);
    this._status.delete(name);
    return true;
  }

  listLoaded() { return Array.from(this._loaded); }
  getStatus(nameOrModuleId) {
    const name = this._resolveName(nameOrModuleId);
    return name ? this._status.get(name) || 'not-loaded' : 'failed';
  }

  bridgeArtisan(bridgeKind) {
    return BRIDGE_ARTISANS[bridgeKind] || null;
  }
}
