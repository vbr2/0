import { attachContracts } from '../../remote/operable-base.js';
import { EVENT_SOURCE_CONTRACT } from '../../remote/event-source-contract.js';

export class CraftFramework {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._state = 'ready';
    attachContracts(this, {
      stableId: 'modeling.CraftFramework',
      className: 'CraftFramework',
      systemId: 'modeling',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {},
      snapshot: () => ({ state: this._state }),
    });
  }


  setStage(stage) {
    this._state = stage;
    this._eventBus?.publish({ type: 'modeling.craft-stage-changed', sourceId: 'modeling.CraftFramework', stage });
  }
}
