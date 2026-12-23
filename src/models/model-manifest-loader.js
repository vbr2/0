import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { attachContracts } from '../remote/operable-base.js';

export class ModelManifestLoader {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._index = new Map();
    this._cache = new Map();

    attachContracts(this, {
      stableId: 'engine.ModelManifestLoader',
      className: 'ModelManifestLoader',
      systemId: 'engine',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {
        loadManifest: {
          params: [{ name: 'manifest', type: 'object', required: false }],
          handler: ({ manifest } = {}) => this.loadManifest(manifest),
        },
        listAvailableModels: {
          params: [{ name: 'filter', type: 'object', required: false }],
          handler: ({ filter } = {}) => this.listAvailableModels(filter),
        },
      },
      snapshot: () => ({
        manifestCount: this._index.size,
        cacheCount: this._cache.size,
      }),
    });
  }

  loadManifest(manifest = { models: [] }) {
    this._index.clear();
    for (const model of manifest.models || []) {
      if (!model?.published) continue; // 未公開モデルは読み込まない
      this._index.set(model.modelId, model);
    }
    const event = {
      type: 'engine.manifest-loaded',
      sourceId: 'engine.ModelManifestLoader',
      count: this._index.size,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return this._index.size;
  }

  getModelDefinition(modelId) {
    return this._cache.get(modelId) || this._index.get(modelId) || null;
  }

  listAvailableModels(filter = {}) {
    const out = [];
    for (const model of this._index.values()) {
      if (filter.areaId && model.areaId !== filter.areaId) continue;
      out.push(model);
    }
    return out;
  }
}
