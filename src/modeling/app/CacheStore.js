import { INITIALIZABLE_CONTRACT } from '../../remote/initializable-contract.js';
import { attachContracts } from '../../remote/operable-base.js';

export class CacheStore {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._state = 'ready';
    this._map = new Map();
    attachContracts(this, {
      stableId: 'modeling.CacheStore',
      className: 'CacheStore',
      systemId: 'modeling',
      contracts: [INITIALIZABLE_CONTRACT],
      operations: {},
      snapshot: () => ({ state: this._state, size: this._map.size }),
      onDispose: () => this._map.clear(),
    });
  }

  initialize() { this._state = 'initialized'; }
  get(key) { return this._map.get(key) ?? null; }
  set(key, val) { this._map.set(key, val); }
  delete(key) { return this._map.delete(key); }
}
