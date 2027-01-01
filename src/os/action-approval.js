// 統一アクション／承認（OS層）。
// LLMは登録済みアクションの選択のみを行い、任意コード実行は禁止する。
// 承認区分は「取り消せるか」「外へ出るか」「他の人に影響するか」で判定し、
// どれかに当たれば承認必須、どれにも当たらなければ自動OK、
// 秘密情報の送信・承認回避・権限拡張は禁止とする。
// 承認画面には対象・変更要約・取り消し可否を表示し、承認／却下は
// ボタンで決定的に判定する。まとめ承認と失効付き事前許可を用意する。

export function classifyAction(def = {}) {
  if (def.sendsSecret || def.bypassesApproval || def.escalatesPrivilege) return 'forbidden';
  // 取り消せない／外へ出る／他者へ影響する、のどれかに当たれば承認必須。
  if (def.reversible === false || def.external || def.affectsOthers) return 'approval';
  return 'auto';
}

export class ActionApproval {
  constructor({ onQueueChange = null, now = () => Date.now() } = {}) {
    this._actions = new Map();
    this._queue = []; // 承認待ち
    this._executed = new Map(); // 実行済み（Undo用）
    this._audit = [];
    this._preapprovals = new Map(); // actionId -> 失効時刻
    this._seq = 0;
    this._onQueueChange = onQueueChange;
    this._now = now;
  }

  registerAction(id, def = {}) {
    if (!id || typeof def.execute !== 'function') {
      throw new Error(`INVALID_ACTION:${id}`);
    }
    const action = {
      id, title: def.title || id, target: def.target || '',
      summary: def.summary || '', reversible: def.reversible !== false,
      external: Boolean(def.external), affectsOthers: Boolean(def.affectsOthers),
      sendsSecret: Boolean(def.sendsSecret),
      bypassesApproval: Boolean(def.bypassesApproval),
      escalatesPrivilege: Boolean(def.escalatesPrivilege),
      execute: def.execute, undo: typeof def.undo === 'function' ? def.undo : null,
    };
    action.classification = classifyAction(action);
    this._actions.set(id, action);
    return { id, classification: action.classification };
  }

  registeredActionIds() { return [...this._actions.keys()]; }
  get pendingCount() { return this._queue.length; }
  auditLog() { return [...this._audit]; }

  _log(entry) { this._audit.push({ at: this._now(), ...entry }); }
  _notify() { this._onQueueChange?.(this._queue.length, this.pending()); }

  _preapproved(actionId) {
    const expiresAt = this._preapprovals.get(actionId);
    if (!expiresAt) return false;
    if (this._now() >= expiresAt) { this._preapprovals.delete(actionId); return false; }
    return true;
  }

  // 失効付き事前許可。禁止アクションには付けられない。
  preapprove(actionId, ttlMs) {
    const action = this._actions.get(actionId);
    if (!action) return { ok: false, reason: 'unregistered' };
    if (action.classification === 'forbidden') return { ok: false, reason: 'forbidden' };
    const expiresAt = this._now() + Math.max(0, Number(ttlMs) || 0);
    this._preapprovals.set(actionId, expiresAt);
    this._log({ type: 'preapprove', actionId, expiresAt });
    return { ok: true, actionId, expiresAt };
  }

  async _execute(action, params, via) {
    const result = await action.execute(params);
    const record = { id: `exec-${++this._seq}`, actionId: action.id,
      params, result, reversible: action.reversible && Boolean(action.undo),
      via, at: this._now(), undone: false };
    this._executed.set(record.id, record);
    this._log({ type: 'executed', actionId: action.id, via, executionId: record.id });
    return record;
  }

  // LLM（または利用者）の提案。登録済みアクション選択のみ受け付ける。
  async propose(actionId, params = {}, { source = 'llm' } = {}) {
    const action = this._actions.get(actionId);
    if (!action) {
      this._log({ type: 'rejected-unregistered', actionId, source });
      return { ok: false, reason: 'unregistered_action',
        message: '登録済みアクションの選択のみ可能です。' };
    }
    if (action.classification === 'forbidden') {
      this._log({ type: 'rejected-forbidden', actionId, source });
      return { ok: false, reason: 'forbidden',
        message: '秘密情報の送信・承認回避・権限拡張は禁止です。' };
    }
    if (action.classification === 'auto' || this._preapproved(actionId)) {
      const record = await this._execute(action, params,
        action.classification === 'auto' ? 'auto' : 'preapproved');
      return { ok: true, status: 'executed', executionId: record.id,
        classification: action.classification };
    }
    const item = {
      id: `approval-${++this._seq}`, actionId, params, source,
      title: action.title, target: action.target, summary: action.summary,
      reversible: action.reversible, undoable: action.reversible && Boolean(action.undo),
      external: action.external, affectsOthers: action.affectsOthers,
      classification: action.classification, proposedAt: this._now(),
    };
    this._queue.push(item);
    this._log({ type: 'queued', actionId, approvalId: item.id, source });
    this._notify();
    return { ok: true, status: 'pending_approval', approvalId: item.id,
      classification: action.classification };
  }

  // 承認画面に表示する内容（対象・変更要約・Undo可否）。
  pending() {
    return this._queue.map(({ id, actionId, title, target, summary,
      reversible, undoable, external, affectsOthers, source }) => ({
      id, actionId, title, target, summary, reversible, undoable,
      external, affectsOthers, source }));
  }

  // ボタンによる決定的判定。approve=true で実行、false で却下。
  async decide(approvalId, approve) {
    const index = this._queue.findIndex((item) => item.id === approvalId);
    if (index < 0) return { ok: false, reason: 'not_pending' };
    const [item] = this._queue.splice(index, 1);
    this._notify();
    if (!approve) {
      this._log({ type: 'rejected', actionId: item.actionId, approvalId });
      return { ok: true, status: 'rejected', approvalId };
    }
    const action = this._actions.get(item.actionId);
    const record = await this._execute(action, item.params, 'approved');
    return { ok: true, status: 'executed', approvalId, executionId: record.id };
  }

  // まとめ承認。
  async decideAll(approve) {
    const ids = this._queue.map((item) => item.id);
    const results = [];
    for (const id of ids) results.push(await this.decide(id, approve));
    return { ok: true, decided: results.length, results };
  }

  async undo(executionId) {
    const record = this._executed.get(executionId);
    if (!record) return { ok: false, reason: 'unknown_execution' };
    if (record.undone) return { ok: false, reason: 'already_undone' };
    if (!record.reversible) return { ok: false, reason: 'not_reversible' };
    const action = this._actions.get(record.actionId);
    await action.undo(record.params, record.result);
    record.undone = true;
    this._log({ type: 'undone', actionId: record.actionId, executionId });
    return { ok: true, status: 'undone', executionId };
  }

  getState() {
    return { registered: this.registeredActionIds(),
      pending: this.pending(), pendingCount: this.pendingCount,
      audit: this.auditLog() };
  }
}
