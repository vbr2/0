// RemoteCommandExecutor: §16.11。コマンド（対象ID・操作名・引数）を検証して実行し、記録を残す。
// 開始・停止・初期化等の契約操作は、対象がその契約を実装していない場合は実行せず失敗を返す。
import { OperableBase } from './identity-contract.js';

const CONTRACT_OPERATIONS = { initialize: 'InitializableContract', start: 'StartStopContract', stop: 'StartStopContract' };

export class RemoteCommandExecutor extends OperableBase {
  #registry; #eventBus; #records = [];

  constructor({ registry, eventBus = null }) {
    super({
      stableId: 'engine.RemoteCommandExecutor', className: 'RemoteCommandExecutor', systemId: 'engine',
      contracts: ['IdentityContract', 'OperationContract', 'SnapshotContract', 'EventSourceContract', 'DisposableContract'],
      operations: {
        execute: { description: 'コマンドを1件実行する', args: { targetId: { type: 'string', required: true }, operation: { type: 'string', required: true } },
          run: (a) => this.execute(a) },
        listRecords: { description: '実行記録の要約を返す', run: () => this.listRecords() },
      },
    });
    this.#registry = registry;
    this.#eventBus = eventBus;
  }

  execute(command) {
    const { targetId, operation, args = {} } = command ?? {};
    const target = this.#registry.get(targetId);
    let result;
    if (!target) {
      result = { ok: false, error: `target-not-found: ${targetId}` };
    } else if (CONTRACT_OPERATIONS[operation]) {
      result = target.listContracts().includes(CONTRACT_OPERATIONS[operation]) && typeof target[operation] === 'function'
        ? { ok: true, result: target[operation]() ?? null }
        : { ok: false, error: `contract-not-implemented: ${CONTRACT_OPERATIONS[operation]}` };
    } else {
      result = target.invokeOperation(operation, args);
    }
    const record = { targetId, operation, ok: result.ok, at: new Date().toISOString() };
    this.#records.push(record);
    this.#eventBus?.publish({ type: 'engine.remote-command-executed', sourceStableId: this.getStableId(), payload: { targetId, operation, ok: result.ok } });
    return result;
  }

  executeAll(commands) { return commands.map((c) => this.execute(c)); }
  listRecords() { return [...this.#records]; }
  start() { return { ok: true, skeleton: true }; }
  stop() { return { ok: true, skeleton: true }; }
  getSnapshot() { return { ...super.getSnapshot(), recordCount: this.#records.length }; }
}
