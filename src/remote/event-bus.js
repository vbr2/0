// EventBus: §16.11。横断観測（低頻度の状態遷移・結果確定）専用。
// 高頻度の連続値（MIDI・ティック・毎フレーム更新）は流さない。
// イベントは { type: '<系統ID>.<イベント名>', sourceStableId, payload } とし、
// 秘密情報・会話内容を含めない。イベント種別ごとの発行元はちょうど1クラス。
import { OperableBase } from './identity-contract.js';

export class EventBus extends OperableBase {
  #subscribers = new Map();

  constructor() {
    super({
      stableId: 'engine.EventBus', className: 'EventBus', systemId: 'engine',
      contracts: ['IdentityContract', 'OperationContract', 'SnapshotContract', 'DisposableContract'],
      operations: {
        publish: { description: '横断観測イベントを発行する', args: { type: { type: 'string', required: true } },
          run: (a) => this.publish(a) },
        subscribe: { description: 'イベント種別を購読する（骨格: 遠隔購読は未実装）', run: () => ({ ok: false, error: 'not-implemented-skeleton' }) },
        unsubscribe: { description: '購読を解除する（骨格: 遠隔購読は未実装）', run: () => ({ ok: false, error: 'not-implemented-skeleton' }) },
      },
    });
  }

  publish(event) {
    if (!event || typeof event.type !== 'string' || !/^[a-z]+\.[a-z0-9-]+$/.test(event.type)) {
      return { ok: false, error: 'invalid-event-type' };
    }
    const normalized = { type: event.type, sourceStableId: event.sourceStableId ?? null, payload: event.payload ?? {} };
    for (const listener of [...(this.#subscribers.get(event.type) ?? [])]) listener(normalized);
    return { ok: true, delivered: (this.#subscribers.get(event.type) ?? new Set()).size };
  }

  subscribe(type, listener) {
    if (!this.#subscribers.has(type)) this.#subscribers.set(type, new Set());
    this.#subscribers.get(type).add(listener);
    return () => this.unsubscribe(type, listener);
  }

  unsubscribe(type, listener) {
    this.#subscribers.get(type)?.delete(listener);
  }

  getSnapshot() {
    return { ...super.getSnapshot(), subscriberCounts: Object.fromEntries([...this.#subscribers].map(([t, s]) => [t, s.size])) };
  }

  dispose() { this.#subscribers.clear(); super.dispose(); }
}
