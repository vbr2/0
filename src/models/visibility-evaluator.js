import { attachContracts } from '../remote/operable-base.js';

export class VisibilityEvaluator {
  constructor(agingEvaluator = null) {
    this._agingEvaluator = agingEvaluator;
    this._context = { currentYear: 2026, qualityProfile: 'low' };

    attachContracts(this, {
      stableId: 'engine.VisibilityEvaluator',
      className: 'VisibilityEvaluator',
      systemId: 'engine',
      contracts: [],
      operations: {
        isPublishable: {
          params: [{ name: 'modelMeta', type: 'object', required: true }],
          handler: ({ modelMeta }) => this.isPublishable(modelMeta),
        },
        updateContext: {
          params: [{ name: 'context', type: 'object', required: true }],
          handler: ({ context }) => this.updateContext(context),
        },
      },
      snapshot: () => ({ ...this._context }),
    });
  }

  updateContext(context = {}) {
    this._context = { ...this._context, ...context };
  }

  isPublishable(modelMeta, context = this._context) {
    if (!modelMeta || !modelMeta.published) return false;
    const year = Number(context.currentYear ?? 2026);
    // createdYear=null は常時存在（海峡・島等）。作成前は配置しない。
    if (modelMeta.createdYear != null && year < Number(modelMeta.createdYear)) return false;
    // 消滅年月日以降は配置しない（disappearedYear / removedYear 両対応）。
    const gone = modelMeta.disappearedYear ?? modelMeta.removedYear;
    if (gone != null && year >= Number(gone)) return false;
    return true;
  }
}
