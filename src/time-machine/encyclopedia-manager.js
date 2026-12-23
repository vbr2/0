import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { attachContracts } from '../remote/operable-base.js';

export class EncyclopediaManager {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._defs = new Map();
    this._registered = new Map();

    attachContracts(this, {
      stableId: 'timemachine.EncyclopediaManager',
      className: 'EncyclopediaManager',
      systemId: 'timemachine',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {
        registerEntry: {
          params: [{ name: 'entryId', type: 'string', required: true }],
          handler: ({ entryId }) => this.registerEntry(entryId),
        },
        listEntries: {
          params: [{ name: 'filter', type: 'object', required: false }],
          handler: ({ filter } = {}) => this.listEntries(filter),
        },
      },
      snapshot: () => ({
        definitionCount: this._defs.size,
        registeredCount: this._registered.size,
      }),
    });
  }

  loadDefinitions(data = { entries: [] }) {
    this._defs.clear();
    for (const entry of data.entries || []) {
      if (entry?.id) this._defs.set(entry.id, entry);
    }
  }

  registerEntry(entryId) {
    const def = this._defs.get(entryId) || { id: entryId };
    this._registered.set(entryId, { ...def, registeredAt: new Date().toISOString() });
    const event = {
      type: 'timemachine.encyclopedia-registered',
      sourceId: 'timemachine.EncyclopediaManager',
      entryId,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return true;
  }

  getEntry(entryId) {
    return this._registered.get(entryId) || null;
  }

  listEntries(filter = {}) {
    return Array.from(this._registered.values()).filter((e) => {
      if (filter.areaId && e.areaId !== filter.areaId) return false;
      if (filter.eraId && e.eraId !== filter.eraId) return false;
      return true;
    });
  }
}
