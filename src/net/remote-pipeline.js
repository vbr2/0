/**
 * 段階5: 取得コードの次回適用・無効化・課題/解析送信配線。
 * 署名鍵保管が後回しのため未署名実行経路を作らず、本番公開鍵が
 * 登録されるまでは取得コードを実行しない。送信はGAS入口
 * （種別code/issue/access/healthのみ許可）へ行う配線とし、
 * テストではfetchを差し替えて検証する（実送信はしない）。
 */
export class RemotePipeline {
  constructor({ store = null, endpoint = '', fetchImpl = null, publicKeyCount = 0, executor = null } = {}) {
    this._store = store;
    this._endpoint = endpoint;
    this._fetch = fetchImpl || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
    this._publicKeyCount = publicKeyCount;
    this._executor = executor; // 登録簿/契約越しの実行器（署名検証通過時のみ）
    this._memoryPending = null;
    this._disabled = false;
  }

  /** 新版は次回アクセスから適用するため永続化する（当回は実行しない）。 */
  async stageForNextAccess(bundle) {
    const record = { ...bundle, stagedAt: Date.now(), applyOn: 'next-access' };
    this._memoryPending = record;
    await this._store?.set('startup_meta', 'remoteCodePending', record).catch(() => {});
    return { ok: true, staged: true, version: bundle?.version ?? null };
  }
  async getPending() {
    return this._memoryPending
      || await this._store?.get('startup_meta', 'remoteCodePending').catch(() => null);
  }
  async disable(reason = 'REMOTE_CODE_DISABLED') {
    this._disabled = true;
    this._memoryPending = null;
    await this._store?.delete('startup_meta', 'remoteCodePending').catch(() => {});
    return { ok: true, disabled: true, reason, fallback: 'builtin' };
  }
  isDisabled() { return this._disabled; }

  /**
   * 次回アクセス時の適用。署名検証通過（verified=true）かつ本番
   * 公開鍵が登録済みの場合のみ、登録簿/契約越しに実行する。
   * 未署名・鍵未登録では組み込みへフォールバックし実行しない。
   */
  async applyPendingOnStartup({ verified = false } = {}) {
    const pending = await this.getPending();
    if (!pending) return { ok: true, applied: false, mode: 'builtin', reason: 'NO_PENDING' };
    if (this._disabled || pending.disabled) {
      await this.disable('REMOTE_CODE_DISABLED');
      return { ok: true, applied: false, mode: 'builtin', reason: 'REMOTE_CODE_DISABLED' };
    }
    if (!verified) return { ok: false, applied: false, mode: 'builtin', reason: 'SIGNATURE_NOT_VERIFIED' };
    if (this._publicKeyCount === 0) {
      return { ok: false, applied: false, mode: 'builtin', reason: 'PUBLIC_KEY_NOT_REGISTERED', notice: '署名鍵保管が未決定のため取得コードは実行しません（判断事項）。' };
    }
    if (!this._executor) return { ok: false, applied: false, mode: 'builtin', reason: 'NO_EXECUTOR' };
    const result = await this._executor(pending);
    this._memoryPending = null;
    await this._store?.delete('startup_meta', 'remoteCodePending').catch(() => {});
    return { ok: true, applied: true, mode: 'remote', version: pending.version ?? null, result };
  }

  /** GAS入口への送信配線（issue/access）。入口が種別外を拒否する前提。 */
  async sendToGas(kind, rows) {
    if (!['issue', 'access', 'code', 'health'].includes(kind)) {
      return { ok: false, reason: 'KIND_NOT_ALLOWED' };
    }
    if (!this._endpoint || !this._fetch) return { ok: false, reason: 'NO_GAS_ENDPOINT' };
    try {
      const res = await this._fetch(this._endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ kind, rows }),
      });
      return { ok: Boolean(res?.ok), status: res?.status ?? null, kind, count: Array.isArray(rows) ? rows.length : 1 };
    } catch (e) {
      return { ok: false, reason: 'SEND_FAILED', error: String(e?.message || e) };
    }
  }
}
