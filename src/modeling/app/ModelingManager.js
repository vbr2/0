import { attachContracts } from '../../remote/operable-base.js';
import { EVENT_SOURCE_CONTRACT } from '../../remote/event-source-contract.js';
import { START_STOP_CONTRACT } from '../../remote/start-stop-contract.js';

export class ModelingManager {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._state = 'ready';
    attachContracts(this, {
      stableId: 'modeling.ModelingManager',
      className: 'ModelingManager',
      systemId: 'modeling',
      contracts: [EVENT_SOURCE_CONTRACT, START_STOP_CONTRACT],
      operations: {},
      snapshot: () => ({ state: this._state }),
    });
  }

  start() { this._state = 'running'; }
  stop() { this._state = 'stopped'; }

  pauseJob(jobId) {
    this._state = 'paused';
    this._eventBus?.publish({ type: 'modeling.job-paused', sourceId: 'modeling.ModelingManager', jobId });
  }
  resumeJob(jobId) {
    this._state = 'running';
    this._eventBus?.publish({ type: 'modeling.job-resumed', sourceId: 'modeling.ModelingManager', jobId });
  }
}
