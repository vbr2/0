import { EVENT_SOURCE_CONTRACT } from '../../remote/event-source-contract.js';
import { attachContracts } from '../../remote/operable-base.js';

export class ModelManifestBridge {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._state = 'ready';
    this._published = new Set();
    this._approvedSamples = new Set();
    attachContracts(this, {
      stableId: 'modeling.ModelManifestBridge',
      className: 'ModelManifestBridge',
      systemId: 'modeling',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {},
      snapshot: () => ({
        state: this._state,
        publishedCount: this._published.size,
        approvedCount: this._approvedSamples.size,
      }),
    });
  }

  publishModel(modelId) {
    this._published.add(modelId);
    this._eventBus?.publish({
      type: 'modeling.model-published',
      sourceId: 'modeling.ModelManifestBridge',
      modelId,
    });
  }

  approveSample(modelId) {
    this._approvedSamples.add(modelId);
    this._eventBus?.publish({
      type: 'modeling.sample-approved',
      sourceId: 'modeling.ModelManifestBridge',
      modelId,
    });
  }
}
