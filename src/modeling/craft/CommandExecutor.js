import { EVENT_SOURCE_CONTRACT } from '../../remote/event-source-contract.js';
import { attachContracts } from '../../remote/operable-base.js';

// 素材別許可操作。許可されていない操作は道具API・職種APIの両方でエラー。
export const MATERIAL_OPERATIONS = {
  clay: ['add', 'carve', 'push', 'pull', 'smooth', '盛る', '削る', '押す', '引く'],
  marble: ['split', 'carve', 'chisel', 'polish', '割る', '削る', '彫る', '磨く'],
  stone: ['split', 'carve', 'chisel', 'polish', '割る', '削る', '彫る', '磨く'],
  ice: ['carve', 'chisel', 'polish', '削る', '彫る', '磨く'],
  wood: ['cut', 'carve', 'plane', 'drill', 'sand', '切る', '彫る', '削る', '研磨'],
  metal: ['cast', 'join', 'polish', 'paint', '鋳造', '接合', '研磨', '着色'],
  fabric: ['cut', 'sew', 'hem', '裁断', '縫製'],
};
export function assertMaterialOperation(material, operation) {
  const allowed = MATERIAL_OPERATIONS[material];
  if (!allowed) return { ok: true }; // 未登録素材は共通カタログ側で扱う
  if (!allowed.includes(operation)) {
    return {
      ok: false,
      reason: `MATERIAL_OPERATION_FORBIDDEN:${material}に「${operation}」はできない（許可: ${allowed.join('/')}）`,
    };
  }
  return { ok: true };
}

// JSONモデリング命令の実行と連番履歴・巻戻し・再開。
// 命令は {api, op, material?, params?} 形式。形状への反映は
// 呼び出し側の apply(command, state) が行い、ここでは素材制約検査と
// 連番履歴（operationLog）・任意地点からの再開／巻戻しを担う。
export class CommandExecutor {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._state = 'ready';
    this._history = [];
    this._snapshots = new Map(); // seq -> state snapshot
    this._currentState = null;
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

  setInitialState(state) {
    this._currentState = structuredClone(state);
    this._snapshots.set(0, structuredClone(state));
  }

  getState() { return this._currentState ? structuredClone(this._currentState) : null; }
  getOperationLog() { return structuredClone(this._history); }

  execute(command, apply = null) {
    if (!command || typeof command !== 'object' || !command.op) {
      return { ok: false, reason: 'INVALID_COMMAND' };
    }
    if (command.material) {
      const check = assertMaterialOperation(command.material, command.op);
      if (!check.ok) {
        this._eventBus?.publish({
          type: 'modeling.command-rejected', sourceId: 'modeling.CommandExecutor',
          command, reason: check.reason,
        });
        return { ok: false, reason: check.reason };
      }
    }
    let nextState = this._currentState;
    if (apply) {
      try {
        nextState = apply(structuredClone(this._currentState), command);
      } catch (err) {
        return { ok: false, reason: err?.message || 'APPLY_FAILED' };
      }
    }
    const seq = this._history.length + 1;
    const record = {
      seq, api: command.api || 'basic', op: command.op,
      material: command.material || null,
      params: command.params || {},
      at: new Date().toISOString(),
    };
    this._history.push(record);
    this._currentState = nextState ? structuredClone(nextState) : nextState;
    this._snapshots.set(seq, structuredClone(this._currentState));
    this._eventBus?.publish({
      type: 'modeling.command-executed', sourceId: 'modeling.CommandExecutor',
      cmd: command, seq,
    });
    return { ok: true, seq, state: this.getState() };
  }

  executeAll(commands, apply = null) {
    const results = [];
    for (const command of commands || []) {
      const result = this.execute(command, apply);
      results.push(result);
      if (!result.ok) break;
    }
    return results;
  }

  // 旧API互換
  executeCommand(cmd) {
    const result = this.execute(
      typeof cmd === 'object' ? cmd : { op: String(cmd) },
    );
    return result.ok;
  }

  rollbackTo(sequence) {
    const seq = Math.max(0, Math.floor(Number(sequence) || 0));
    if (!this._snapshots.has(seq)) return { ok: false, reason: `SNAPSHOT_NOT_FOUND:${seq}` };
    this._history = this._history.filter((r) => r.seq <= seq);
    for (const key of [...this._snapshots.keys()]) {
      if (key > seq) this._snapshots.delete(key);
    }
    this._currentState = structuredClone(this._snapshots.get(seq));
    this._eventBus?.publish({
      type: 'modeling.command-rolled-back', sourceId: 'modeling.CommandExecutor',
      sequence: seq,
    });
    return { ok: true, sequence: seq, state: this.getState() };
  }

  resumeFrom(sequence) {
    const seq = Math.max(0, Math.floor(Number(sequence) || 0));
    if (!this._snapshots.has(seq)) return { ok: false, reason: `SNAPSHOT_NOT_FOUND:${seq}` };
    return { ok: true, sequence: seq, state: structuredClone(this._snapshots.get(seq)) };
  }

  rollbackLast(reason = 'ERROR') {
    if (this._history.length === 0) return false;
    const result = this.rollbackTo(this._history.length - 1);
    if (result.ok) {
      this._eventBus?.publish({
        type: 'modeling.command-rolled-back', sourceId: 'modeling.CommandExecutor', reason,
      });
    }
    return result.ok;
  }
}
