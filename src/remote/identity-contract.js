// 識別契約（IdentityContract）: ゲームエンジン詳細設計書 §16.11
// 登録対象の全クラスが実装する。安定IDは `<系統ID>.<クラス名>`（役割付きは末尾に役割）。
export const IdentityContract = Object.freeze({
  name: 'IdentityContract',
  operations: ['getStableId', 'getClassName', 'getSystemId', 'listContracts'],
});

export function isIdentityContract(obj) {
  return !!obj && IdentityContract.operations.every((m) => typeof obj[m] === 'function');
}

/**
 * 共通操作契約のうち識別・操作・状態・破棄（全クラス共通）と、
 * 必要な場合のみ購読（onEvent）を実装する骨格基底。
 * 初期化・開始停止は該当クラスが initialize/start/stop を定義し、
 * listContracts() に契約名を含めることで表す（空実装を強いない）。
 */
export class OperableBase {
  #listeners = new Set();
  #disposed = false;

  constructor({ stableId, className, systemId, contracts, operations = {} }) {
    this._stableId = stableId;
    this._className = className;
    this._systemId = systemId;
    this._contracts = [...contracts];
    this._operations = operations; // { name: {description, args, run} }
  }

  getStableId() { return this._stableId; }
  getClassName() { return this._className; }
  getSystemId() { return this._systemId; }
  listContracts() { return [...this._contracts]; }
  get disposed() { return this.#disposed; }

  listOperations() {
    return Object.entries(this._operations).map(([name, spec]) => ({
      name,
      description: spec.description ?? '',
      args: spec.args ?? {},
    }));
  }

  // 能力として明示された操作だけを実行する。未明示・引数不正は実行せず失敗を返す。
  invokeOperation(name, args = {}) {
    if (this.#disposed) return { ok: false, error: 'disposed' };
    const spec = this._operations[name];
    if (!spec) return { ok: false, error: `operation-not-declared: ${name}` };
    for (const [key, rule] of Object.entries(spec.args ?? {})) {
      if (rule.required && (args == null || args[key] === undefined)) {
        return { ok: false, error: `missing-arg: ${key}` };
      }
      if (args?.[key] !== undefined && rule.type && typeof args[key] !== rule.type) {
        return { ok: false, error: `invalid-arg-type: ${key}` };
      }
    }
    try {
      return { ok: true, result: spec.run.call(this, args ?? {}) ?? null };
    } catch (e) {
      return { ok: false, error: String(e?.message ?? e) };
    }
  }

  // 状態契約: 秘密情報と会話内容を含めない要約。派生クラスが上書きする。
  getSnapshot() {
    return { stableId: this._stableId, className: this._className, systemId: this._systemId, disposed: this.#disposed };
  }

  // 購読契約（実装契約に EventSourceContract を含むクラスだけが使う）
  onEvent(listener) {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  _emit(event) {
    if (this.#disposed) return;
    for (const listener of [...this.#listeners]) listener(event);
  }

  dispose() {
    this.#disposed = true;
    this.#listeners.clear();
  }
}
