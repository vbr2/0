import { EVENT_SOURCE_CONTRACT } from '../../remote/event-source-contract.js';
import { attachContracts } from '../../remote/operable-base.js';
import { ModelValidationGate } from '../model-validation-gate.js';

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
    // 「部品があれば5点」の緩い判定を廃止し、9ゲート検証へ一本化する
    // （部品map付き・動物10,001三角形・NaN頂点が5点だった是正）。
    const gate = new ModelValidationGate(null, 'low');
    const result = gate.validateModelData(model);
    const passed = result.ok;
    const score = result.score ?? (passed ? 5 : 0);
    this._eventBus?.publish({
      type: 'modeling.verification-completed',
      sourceId: 'modeling.VerificationEngine',
      passed,
      score,
    });
    return { passed, score, failedGates: result.failedGates, reason: result.reason };
  }
}
