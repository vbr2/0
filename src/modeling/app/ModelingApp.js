import { attachContracts } from '../../remote/operable-base.js';
import { EVENT_SOURCE_CONTRACT } from '../../remote/event-source-contract.js';
import { START_STOP_CONTRACT } from '../../remote/start-stop-contract.js';

export class ModelingApp {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._state = 'ready';
    attachContracts(this, {
      stableId: 'modeling.ModelingApp',
      className: 'ModelingApp',
      systemId: 'modeling',
      contracts: [EVENT_SOURCE_CONTRACT, START_STOP_CONTRACT],
      operations: {},
      snapshot: () => ({ state: this._state }),
    });
  }

  start() { this._state = 'running'; }
  stop() { this._state = 'stopped'; }

  setState(nextState) {
    this._state = nextState;
    this._eventBus?.publish({ type: 'modeling.app-state-changed', sourceId: 'modeling.ModelingApp', state: nextState });
  }
}
