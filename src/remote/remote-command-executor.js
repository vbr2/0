import { EVENT_SOURCE_CONTRACT } from './event-source-contract.js';
import { INITIALIZABLE_CONTRACT } from './initializable-contract.js';
import { START_STOP_CONTRACT } from './start-stop-contract.js';
import { DISPOSABLE_CONTRACT } from './disposable-contract.js';
import { attachContracts } from './operable-base.js';

const CONTRACT_OPS = {
  initialize: INITIALIZABLE_CONTRACT,
  start: START_STOP_CONTRACT,
  stop: START_STOP_CONTRACT,
  dispose: DISPOSABLE_CONTRACT,
};

export class RemoteCommandExecutor {
  constructor(classRegistry, eventBus) {
    this._registry = classRegistry;
    this._eventBus = eventBus;
    this._records = [];

    attachContracts(this, {
      stableId: 'engine.RemoteCommandExecutor',
      className: 'RemoteCommandExecutor',
      systemId: 'engine',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {
        execute: {
          params: [{ name: 'command', type: 'object', required: true }],
          handler: ({ command }) => this.execute(command),
        },
        executeAll: {
          params: [{ name: 'commands', type: 'object', required: true }],
          handler: ({ commands }) => this.executeAll(commands),
        },
        listRecords: {
          params: [],
          handler: () => this.listRecords(),
        },
      },
      snapshot: () => ({
        recordCount: this._records.length,
        recent: this._records.slice(-10),
      }),
      onDispose: () => {
        this._records.length = 0;
      },
    });
  }

  execute(command) {
    const timestamp = new Date().toISOString();
    const targetId = command?.targetId || '';
    const operation = command?.operation || '';
    const args = command?.args || {};

    const target = this._registry.get(targetId);
    let outcome;
    if (!target) {
      outcome = { ok: false, error: 'TARGET_NOT_FOUND', targetId, operation };
    } else if (operation in CONTRACT_OPS) {
      const requiredContract = CONTRACT_OPS[operation];
      const implemented = target.listContracts();
      if (!implemented.includes(requiredContract)) {
        outcome = { ok: false, error: `CONTRACT_NOT_IMPLEMENTED:${requiredContract}`, targetId, operation };
      } else {
        try {
          const value = target[operation]();
          outcome = { ok: true, value, targetId, operation };
        } catch (err) {
          outcome = { ok: false, error: err instanceof Error ? err.message : String(err), targetId, operation };
        }
      }
    } else if (operation === 'getSnapshot') {
      outcome = { ok: true, value: target.getSnapshot(), targetId, operation };
    } else {
      outcome = target.invokeOperation(operation, args);
    }

    const record = { targetId, operation, ok: Boolean(outcome.ok), error: outcome.error || null, timestamp };
    this._records.push(record);
    const event = {
      type: 'engine.remote-command-executed',
      sourceId: 'engine.RemoteCommandExecutor',
      targetId,
      operation,
      ok: record.ok,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return outcome;
  }

  executeAll(commands = []) {
    return commands.map((cmd) => this.execute(cmd));
  }

  listRecords() {
    return this._records.slice();
  }
}
