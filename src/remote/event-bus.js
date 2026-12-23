import { attachContracts } from './operable-base.js';

export class EventBus {
  constructor() {
    this._subscribers = new Map();
    attachContracts(this, {
      stableId: 'engine.EventBus',
      className: 'EventBus',
      systemId: 'engine',
      contracts: [],
      operations: {
        publish: {
          params: [{ name: 'event', type: 'object', required: true }],
          handler: ({ event }) => this.publish(event),
        },
        subscribe: {
          params: [{ name: 'type', type: 'string', required: true }],
          handler: () => ({ ok: false, reason: 'Use direct API for listeners' }),
        },
        unsubscribe: {
          params: [{ name: 'type', type: 'string', required: true }],
          handler: () => ({ ok: false, reason: 'Use direct API for listeners' }),
        },
      },
      snapshot: () => {
        const counts = {};
        for (const [type, set] of this._subscribers.entries()) {
          counts[type] = set.size;
        }
        return { subscriberCounts: counts };
      },
      onDispose: () => {
        this._subscribers.clear();
      },
    });
  }

  publish(event) {
    if (this._isDisposed() || !event || typeof event.type !== 'string') return;
    const set = this._subscribers.get(event.type);
    if (!set) return;
    for (const listener of Array.from(set)) {
      listener(event);
    }
  }

  subscribe(type, listener) {
    if (this._isDisposed() || typeof type !== 'string' || typeof listener !== 'function') {
      return () => {};
    }
    if (!this._subscribers.has(type)) {
      this._subscribers.set(type, new Set());
    }
    this._subscribers.get(type).add(listener);
    return () => this.unsubscribe(type, listener);
  }

  unsubscribe(type, listener) {
    const set = this._subscribers.get(type);
    if (!set) return;
    set.delete(listener);
    if (set.size === 0) {
      this._subscribers.delete(type);
    }
  }
}
