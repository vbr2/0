import { EVENT_SOURCE_CONTRACT } from '../../remote/event-source-contract.js';
import { attachContracts } from '../../remote/operable-base.js';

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

export class EngineLoader {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._state = 'ready';
    this._loaded = new Set();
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

  loadEngine(name) {
    if (!name || !ENGINE_PATHS[name]) {
      this._eventBus?.publish({
        type: 'modeling.engine-load-failed',
        sourceId: 'modeling.EngineLoader',
        reason: name ? `UNKNOWN_ENGINE:${name}` : 'EMPTY_NAME',
      });
      return false;
    }
    this._loaded.add(name);
    this._eventBus?.publish({
      type: 'modeling.engine-loaded',
      sourceId: 'modeling.EngineLoader',
      name,
    });
    return true;
  }

  async importEngine(name) {
    const rel = ENGINE_PATHS[name];
    if (!rel) {
      this.loadEngine(name);
      return null;
    }
    const mod = await import(rel);
    this.loadEngine(name);
    return mod[`${name}Engine`] || null;
  }
}
