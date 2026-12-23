import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { attachContracts } from '../remote/operable-base.js';

export class ModelPlacementManager {
  constructor(manifestLoader, validationGate, visibilityEvaluator, eventBus = null) {
    this._manifestLoader = manifestLoader;
    this._validationGate = validationGate;
    this._visibilityEvaluator = visibilityEvaluator;
    this._eventBus = eventBus;
    this._instances = new Map();
    this._qualityProfile = 'low';
    this._seq = 0;

    attachContracts(this, {
      stableId: 'engine.ModelPlacementManager',
      className: 'ModelPlacementManager',
      systemId: 'engine',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {
        placeModel: {
          params: [
            { name: 'modelId', type: 'string', required: true },
            { name: 'transform', type: 'object', required: false },
          ],
          handler: ({ modelId, transform }) => this.placeModel(modelId, transform),
        },
        removeModel: {
          params: [{ name: 'instanceId', type: 'string', required: true }],
          handler: ({ instanceId }) => this.removeModel(instanceId),
        },
        clearArea: { params: [], handler: () => this.clearArea() },
        getCurrentBudgetUsage: { params: [], handler: () => this.getCurrentBudgetUsage() },
      },
      snapshot: () => ({
        instanceCount: this._instances.size,
        usage: this.getCurrentBudgetUsage(),
        qualityProfile: this._qualityProfile,
      }),
      onDispose: () => this._instances.clear(),
    });
  }

  getCurrentBudgetUsage() {
    let triangles = 0;
    for (const item of this._instances.values()) {
      triangles += Number(item.triangles || 0);
    }
    return { objects: this._instances.size, triangles };
  }

  placeModel(modelId, transform = {}) {
    const def = this._manifestLoader?.getModelDefinition?.(modelId) || { modelId, published: true, triangles: 0 };
    if (this._visibilityEvaluator && !this._visibilityEvaluator.isPublishable(def)) {
      return { ok: false, reason: 'NOT_VISIBLE' };
    }
    const usage = this.getCurrentBudgetUsage();
    if (this._validationGate && !this._validationGate.canPlaceInArea(def, usage)) {
      const event = {
        type: 'engine.budget-exceeded',
        sourceId: 'engine.ModelPlacementManager',
        modelId,
        usage,
      };
      this._emitDirectEvent(event);
      this._eventBus?.publish(event);
      return { ok: false, reason: 'BUDGET_EXCEEDED' };
    }
    this._seq += 1;
    const instanceId = `inst-${this._seq}`;
    this._instances.set(instanceId, { instanceId, modelId, transform, triangles: Number(def.triangles || 0) });
    const event = {
      type: 'engine.model-placed',
      sourceId: 'engine.ModelPlacementManager',
      instanceId,
      modelId,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return { ok: true, instanceId };
  }

  removeModel(instanceId) {
    const removed = this._instances.delete(instanceId);
    if (removed) {
      const event = {
        type: 'engine.model-removed',
        sourceId: 'engine.ModelPlacementManager',
        instanceId,
      };
      this._emitDirectEvent(event);
      this._eventBus?.publish(event);
    }
    return removed;
  }

  clearArea() {
    this._instances.clear();
  }
}
