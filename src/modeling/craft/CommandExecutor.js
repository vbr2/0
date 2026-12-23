import { EVENT_SOURCE_CONTRACT } from '../../remote/event-source-contract.js';
import { attachContracts } from '../../remote/operable-base.js';

export class CommandExecutor {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._state = 'ready';
    this._history = [];

    attachContracts(this, {
      stableId: 'modeling.CommandExecutor',
      className: 'CommandExecutor',
      systemId: 'modeling',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {
        getHistoryCount: { params: [], handler: () => this._history.length },
      },
      snapshot: () => ({ state: this._state, historyCount: this._history.length }),
      onDispose: () => { this._history.length = 0; },
    });
  }

  executeCommand(cmd) {
    this._history.push(cmd);
    this._eventBus?.publish({
      type: 'modeling.command-executed',
      sourceId: 'modeling.CommandExecutor',
      cmd,
    });
    return true;
  }

  rollbackLast(reason = 'ERROR') {
    if (this._history.length === 0) return false;
    this._history.pop();
    this._eventBus?.publish({
      type: 'modeling.command-rolled-back',
      sourceId: 'modeling.CommandExecutor',
      reason,
    });
    return true;
  }
}
