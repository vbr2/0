import { IDENTITY_CONTRACT } from './identity-contract.js';
import { OPERATION_CONTRACT } from './operation-contract.js';
import { SNAPSHOT_CONTRACT } from './snapshot-contract.js';
import { EVENT_SOURCE_CONTRACT } from './event-source-contract.js';
import { DISPOSABLE_CONTRACT } from './disposable-contract.js';

/**
 * 共通操作契約（分割7契約）を最小構成で実装するヘルパー基底。
 * 継承はドメインの抽象基底 BaseArea のみに限定する方針に従い、
 * 本ヘルパーは各クラス内部での契約管理を統一するために用いる。
 */
export function attachContracts(target, options) {
  const {
    stableId,
    className,
    systemId,
    contracts,
    operations = {},
    snapshot = () => ({}),
    onDispose = () => {},
  } = options;

  const contractSet = new Set([
    IDENTITY_CONTRACT,
    OPERATION_CONTRACT,
    SNAPSHOT_CONTRACT,
    DISPOSABLE_CONTRACT,
    ...(contracts || []),
  ]);

  let disposed = false;
  const listeners = new Set();

  target.getStableId = () => stableId;
  target.getClassName = () => className;
  target.getSystemId = () => systemId;
  target.listContracts = () => Array.from(contractSet);

  target.listOperations = () =>
    Object.entries(operations).map(([name, spec]) => ({
      name,
      params: spec.params || [],
      description: spec.description || '',
    }));

  target.invokeOperation = (name, args = {}) => {
    if (disposed) {
      return { ok: false, error: 'DISPOSED', stableId, operation: name };
    }
    const spec = operations[name];
    if (!spec) {
      return { ok: false, error: 'UNKNOWN_OPERATION', stableId, operation: name };
    }
    for (const p of spec.params || []) {
      if (p.required && !(p.name in args)) {
        return { ok: false, error: `MISSING_PARAM:${p.name}`, stableId, operation: name };
      }
      if (p.name in args && p.type && typeof args[p.name] !== p.type) {
        return { ok: false, error: `INVALID_TYPE:${p.name}`, stableId, operation: name };
      }
    }
    try {
      const value = spec.handler(args);
      return { ok: true, value, stableId, operation: name };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : String(err),
        stableId,
        operation: name,
      };
    }
  };

  target.getSnapshot = () => (disposed ? { disposed: true } : snapshot());

  if (contractSet.has(EVENT_SOURCE_CONTRACT)) {
    target.onEvent = (listener) => {
      if (disposed || typeof listener !== 'function') return () => {};
      listeners.add(listener);
      return () => listeners.delete(listener);
    };
  }

  target._emitDirectEvent = (event) => {
    if (disposed) return;
    for (const listener of listeners) {
      listener(event);
    }
  };

  target._isDisposed = () => disposed;

  target.dispose = () => {
    if (disposed) return;
    disposed = true;
    listeners.clear();
    onDispose();
  };
}
