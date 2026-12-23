import { EVENT_SOURCE_CONTRACT } from '../../remote/event-source-contract.js';
import { attachContracts } from '../../remote/operable-base.js';

export class SpecValidator {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._state = 'ready';
    attachContracts(this, {
      stableId: 'modeling.SpecValidator',
      className: 'SpecValidator',
      systemId: 'modeling',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {
        validate: {
          params: [{ name: 'spec', type: 'object', required: true }],
          handler: ({ spec }) => this.validate(spec),
        },
      },
      snapshot: () => ({ state: this._state }),
    });
  }

  validate(spec) {
    const errors = [];
    if (!spec || typeof spec !== 'object') errors.push('INVALID_OBJECT');
    if (spec && !spec.name && !spec.modelId) errors.push('MISSING_IDENTIFIER');
    if (spec && 'textureUrl' in spec) errors.push('TEXTURE_FORBIDDEN');
    const ok = errors.length === 0;
    this._eventBus?.publish({
      type: 'modeling.spec-validated',
      sourceId: 'modeling.SpecValidator',
      ok,
      errors,
    });
    return { ok, errors };
  }
}
