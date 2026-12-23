// ClassRegistry: §16.11。合成ルートが生成した全インスタンスを安定IDで登録・検索・列挙する。
// 取得コードは本登録簿と操作契約越しにのみ各クラスへ到達する（骨格では取得コード自体を含めない）。
import { OperableBase, isIdentityContract } from './identity-contract.js';

export class ClassRegistry extends OperableBase {
  #byId = new Map();
  #contractsById = new Map();
  #eventBus;

  constructor({ eventBus = null } = {}) {
    super({
      stableId: 'engine.ClassRegistry', className: 'ClassRegistry', systemId: 'engine',
      contracts: ['IdentityContract', 'OperationContract', 'SnapshotContract', 'EventSourceContract', 'DisposableContract'],
      operations: {
        list: { description: '登録クラスを列挙する', run: (a) => this.list(a) },
        snapshotAll: { description: '全登録クラスのスナップショットを集める', run: () => this.snapshotAll() },
        // register/unregister/get はインスタンス参照を伴うため遠隔操作の対象にしない（骨格判断）。
      },
    });
    this.#eventBus = eventBus;
  }

  register(instance) {
    if (!isIdentityContract(instance)) return { ok: false, error: 'identity-contract-missing' };
    const stableId = instance.getStableId();
    if (this.#byId.has(stableId)) return { ok: false, error: `duplicate-stable-id: ${stableId}` };
    this.#byId.set(stableId, instance);
    this.#contractsById.set(stableId, instance.listContracts());
    const event = { type: 'engine.class-registered', sourceStableId: this.getStableId(), payload: { stableId } };
    this._emit(event);
    this.#eventBus?.publish(event);
    return { ok: true, stableId };
  }

  unregister(stableId) {
    if (!this.#byId.delete(stableId)) return { ok: false, error: `not-registered: ${stableId}` };
    this.#contractsById.delete(stableId);
    const event = { type: 'engine.class-unregistered', sourceStableId: this.getStableId(), payload: { stableId } };
    this._emit(event);
    this.#eventBus?.publish(event);
    return { ok: true, stableId };
  }

  get(stableId) { return this.#byId.get(stableId) ?? null; }

  list(filter = {}) {
    return [...this.#byId.values()]
      .filter((i) => !filter.systemId || i.getSystemId() === filter.systemId)
      .filter((i) => !filter.className || i.getClassName() === filter.className)
      .filter((i) => !filter.contract || (this.#contractsById.get(i.getStableId()) ?? []).includes(filter.contract))
      .map((i) => ({ stableId: i.getStableId(), className: i.getClassName(), systemId: i.getSystemId(), contracts: this.#contractsById.get(i.getStableId()) }));
  }

  snapshotAll() {
    return [...this.#byId.values()]
      .filter((i) => typeof i.getSnapshot === 'function')
      .map((i) => i.getSnapshot());
  }

  getSnapshot() { return { ...super.getSnapshot(), registered: this.list() }; }
}
