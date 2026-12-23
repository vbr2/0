import { attachContracts } from '../remote/operable-base.js';
import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { START_STOP_CONTRACT } from '../remote/start-stop-contract.js';

export class ArtisanPresenter {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._state = 'ready';
    attachContracts(this, {
      stableId: 'modeling.ArtisanPresenter',
      className: 'ArtisanPresenter',
      systemId: 'modeling',
      contracts: [EVENT_SOURCE_CONTRACT, START_STOP_CONTRACT],
      operations: {},
      snapshot: () => ({ state: this._state }),
    });
  }

  start() { this._state = 'idle'; }
  stop() { this._state = 'stopped'; }
  startCrafting(request) {
    this._state = 'crafting';
    this._eventBus?.publish({ type: 'modeling.crafting-started', sourceId: 'modeling.ArtisanPresenter', request });
  }
  update(_dt) {}
  onPerformanceStateChanged(isActive, _reason) {
    if (isActive) {
      this._state = 'paused';
      this._eventBus?.publish({ type: 'modeling.crafting-paused', sourceId: 'modeling.ArtisanPresenter' });
    }
  }
  completeCrafting(result) {
    this._state = 'idle';
    this._eventBus?.publish({ type: 'modeling.crafting-completed', sourceId: 'modeling.ArtisanPresenter', result });
  }
}
