import { assertIdentityContract } from './identity-contract.js';
import { EVENT_SOURCE_CONTRACT } from './event-source-contract.js';
import { attachContracts } from './operable-base.js';

export class ClassRegistry {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._byId = new Map();
    this._meta = new Map();

    attachContracts(this, {
      stableId: 'engine.ClassRegistry',
      className: 'ClassRegistry',
      systemId: 'engine',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {
        list: {
          params: [{ name: 'filter', type: 'object', required: false }],
          handler: ({ filter } = {}) => this.list(filter).map((m) => m.stableId),
        },
        snapshotAll: {
          params: [],
          handler: () => this.snapshotAll(),
        },
      },
      snapshot: () => ({
        registeredCount: this._byId.size,
        classes: Array.from(this._meta.values()),
      }),
      onDispose: () => {
        this._byId.clear();
        this._meta.clear();
      },
    });
  }

  register(instance) {
    assertIdentityContract(instance);
    const stableId = instance.getStableId();
    if (this._byId.has(stableId)) {
      throw new Error(`Duplicate stableId: ${stableId}`);
    }
    const meta = {
      stableId,
      className: instance.getClassName(),
      systemId: instance.getSystemId(),
      contracts: instance.listContracts(),
    };
    this._byId.set(stableId, instance);
    this._meta.set(stableId, meta);
    const event = { type: 'engine.class-registered', sourceId: 'engine.ClassRegistry', stableId, className: meta.className };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return meta;
  }

  unregister(stableId) {
    if (!this._byId.has(stableId)) return false;
    this._byId.delete(stableId);
    this._meta.delete(stableId);
    const event = { type: 'engine.class-unregistered', sourceId: 'engine.ClassRegistry', stableId };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return true;
  }

  get(stableId) {
    return this._byId.get(stableId) || null;
  }

  list(filter = {}) {
    const out = [];
    for (const meta of this._meta.values()) {
      if (filter.systemId && meta.systemId !== filter.systemId) continue;
      if (filter.className && meta.className !== filter.className) continue;
      if (filter.contract && !meta.contracts.includes(filter.contract)) continue;
      out.push(meta);
    }
    return out;
  }

  snapshotAll() {
    const result = {};
    for (const [stableId, instance] of this._byId.entries()) {
      if (typeof instance.getSnapshot === 'function') {
        result[stableId] = instance.getSnapshot();
      }
    }
    return result;
  }
}
