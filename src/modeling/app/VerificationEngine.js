import { EVENT_SOURCE_CONTRACT } from '../../remote/event-source-contract.js';
import { attachContracts } from '../../remote/operable-base.js';

export class VerificationEngine {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._state = 'ready';
    attachContracts(this, {
      stableId: 'modeling.VerificationEngine',
      className: 'VerificationEngine',
      systemId: 'modeling',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {
        verify: {
          params: [{ name: 'model', type: 'object', required: true }],
          handler: ({ model }) => this.verify(model),
        },
      },
      snapshot: () => ({ state: this._state }),
    });
  }

  verify(model) {
    const parts = Array.isArray(model?.parts) ? model.parts : [];
    const passed = Boolean(model && parts.length > 0 && !('textureUrl' in model));
    this._eventBus?.publish({
      type: 'modeling.verification-completed',
      sourceId: 'modeling.VerificationEngine',
      passed,
      score: passed ? 5 : 0,
    });
    return { passed, score: passed ? 5 : 0 };
  }
}
