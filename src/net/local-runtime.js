/**
 * 段階5: wllama／MediaPipe／TF.js の決定不要な配線。
 * 配布方法・モデル選定が未決定のため外部URLや捏造した配布元は使わず、
 * 同梱自体は判断事項とする。ここでは同時ロード禁止・切替時解放・
 * 未同梱フォールバック・ランドマーク変換・Worker遅延検知を実装する。
 */
export const LOCAL_RUNTIME_DECISION_PENDING = {
  wllama: '配布方法・モデル選定が未決定（判断事項）。同梱まではLLMなしへフォールバックする。',
  mediapipe: '配布方法・モデル選定が未決定（判断事項）。同梱までは収録を行わず既存ポーズを使う。',
};
export const GAME_LLM_RESTRICTIONS = {
  // ゲーム別LLM提供制限: 提供範囲はゲームごと。No.11相当（簡易）はLLMなしのみ。
  skate: ['none', 'local', 'api'],
  kaitaku: ['none', 'local', 'api'],
  shop: ['none', 'local', 'api'],
  modeling: ['none', 'local', 'api'],
  timemachine: ['none', 'local', 'api'],
  simple: ['none'],
};

export function allowedLlmModes(gameId) {
  return [...(GAME_LLM_RESTRICTIONS[gameId] || ['none'])];
}
export function judgeGameLlmMode(gameId, mode) {
  const allowed = allowedLlmModes(gameId);
  return allowed.includes(mode)
    ? { ok: true, allowed }
    : { ok: false, allowed, reason: 'GAME_LLM_RESTRICTED', message: `このゲームではLLM方式「${mode}」は提供されません（提供: ${allowed.join('/')}）。` };
}

export class LocalRuntimeManager {
  constructor({ bundled = { wllama: false, mediapipe: false, tfjs: true }, loaders = {} } = {}) {
    this._bundled = { ...bundled };
    this._loaders = loaders;
    this._active = null; // 同時ロードは1つだけ
    this._worker = null;
    this._lastTokenAt = null;
  }
  getState() {
    return { active: this._active, bundled: { ...this._bundled }, decisionPending: { ...LOCAL_RUNTIME_DECISION_PENDING } };
  }
  isBundled(name) { return Boolean(this._bundled[name]); }

  /** 排他ロード: 別ランタイムが有効なら先に解放する。未同梱はフォールバック。 */
  async activate(name) {
    if (!this._bundled[name]) {
      return { ok: false, fallback: 'none', reason: 'NOT_BUNDLED', notice: LOCAL_RUNTIME_DECISION_PENDING[name] || '未同梱のためLLMなしで継続します。' };
    }
    if (this._active && this._active !== name) this.release(this._active);
    if (this._loaders[name]) this._worker = await this._loaders[name]();
    this._active = name;
    this._lastTokenAt = Date.now();
    return { ok: true, active: name };
  }
  release(name = this._active) {
    if (this._worker?.terminate) this._worker.terminate();
    if (this._worker?.close) this._worker.close();
    this._worker = null;
    if (this._active === name) this._active = null;
    return { ok: true, released: name };
  }

  /** Worker遅延検知（45秒無応答）とソフト再初期化。 */
  noteToken(now = Date.now()) { this._lastTokenAt = now; }
  checkLatency(now = Date.now(), limitMs = 45000) {
    if (!this._active || this._lastTokenAt == null) return { ok: true, stalled: false };
    const stalled = now - this._lastTokenAt > limitMs;
    return { ok: !stalled, stalled, elapsedMs: now - this._lastTokenAt };
  }
  async softReinitialize() {
    const name = this._active;
    if (!name) return { ok: false, reason: 'NO_ACTIVE_RUNTIME' };
    this.release(name);
    return this.activate(name);
  }
}

/**
 * MediaPipeランドマーク（33点）から腱行列の主要行への変換配線。
 * 同梱前でも変換自体は決定的に検証できる。表情12行・眼球4行は
 * 顔ランドマーク未同梱のため中立値を保持する（全108行を返す）。
 */
export function landmarksToTendonRows(landmarks = [], tendonNames = []) {
  const rows = {};
  for (const name of tendonNames) rows[name] = 0;
  const p = (i) => landmarks[i] || { x: 0.5, y: 0.5, z: 0 };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  // 肘・膝の屈曲を上腕/前腕・大腿/下腿の長さ比から近似する
  const bend = (a, b, c) => {
    const ab = dist(a, b); const bc = dist(b, c); const ac = dist(a, c);
    if (!ab || !bc) return 0;
    return clamp01(1 - ac / (ab + bc));
  };
  const set = (name, v) => { if (name in rows) rows[name] = clamp01(v); };
  set('biceps_brachii_l', bend(p(11), p(13), p(15)));
  set('biceps_brachii_r', bend(p(12), p(14), p(16)));
  set('hamstrings_l', bend(p(23), p(25), p(27)));
  set('hamstrings_r', bend(p(24), p(26), p(28)));
  set('quadriceps_l', 1 - bend(p(23), p(25), p(27)));
  set('quadriceps_r', 1 - bend(p(24), p(26), p(28)));
  return rows;
}
