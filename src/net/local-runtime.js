/**
 * wllama／MediaPipe／TF.js の排他ロード管理（同梱済み）。
 * - 同時にメモリへロードしない。切替時は使用しない側の解放
 *   （wllama exit・MediaPipe close・TF.js dispose）を完了してから次を初期化する。
 * - 資産欠落・検証失敗時はLLMなしへフォールバックし、理由を案内する。
 * - Worker遅延検知（総応答45秒／TTFTが max(20秒, 基準TTFT×4)）と
 *   ソフト再初期化（180msのGC待機）を行う。
 * 同梱物：wllama @wllama/wllama 4.1.0、MediaPipe @mediapipe/tasks-vision 1.5.0
 * ＋Holisticモデル（src/vendor/、資産マニフェストで実測bytes／SHA-256固定）。
 * 遅延ロードのみで、初期表示では読まない。
 */
export const LOCAL_RUNTIME_BUNDLED = { wllama: true, mediapipe: true, tfjs: true };
// 旧配布未決定時の案内文。資産検証失敗時の安全側フォールバック説明に使う。
export const LOCAL_RUNTIME_DECISION_PENDING = {
  wllama: 'ローカルLLM資産を利用できないためLLMなしへフォールバックします。',
  mediapipe: 'MediaPipe資産を利用できないため収録を行わず既存ポーズを使います。',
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

/** 遅延判定の初期確定値（TI-S-I04）。閾値は緩めない。 */
export const LATENCY_LIMITS = { totalMs: 45000, ttftFloorMs: 20000, ttftFactor: 4, softReinitWaitMs: 180 };

export function judgeLatency({ totalMs = null, ttftMs = null, baselineTtftMs = null } = {}) {
  const ttftLimit = Math.max(LATENCY_LIMITS.ttftFloorMs,
    baselineTtftMs != null ? baselineTtftMs * LATENCY_LIMITS.ttftFactor : 0);
  const stalledByTotal = totalMs != null && totalMs >= LATENCY_LIMITS.totalMs;
  const stalledByTtft = ttftMs != null && ttftMs >= ttftLimit;
  return {
    stalled: stalledByTotal || stalledByTtft,
    stalledByTotal, stalledByTtft, ttftLimitMs: ttftLimit,
  };
}

export class LocalRuntimeManager {
  constructor({ bundled = { ...LOCAL_RUNTIME_BUNDLED }, loaders = {}, releasers = {},
    sleepImpl = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) } = {}) {
    this._bundled = { ...bundled };
    this._loaders = { ...loaders };
    this._releasers = { ...releasers };
    this._sleepImpl = sleepImpl;
    this._active = null; // 同時ロードは1つだけ
    this._handle = null;
    this._lastTokenAt = null;
    this._baselineTtftMs = null;
    this._pendingSoftReinit = false;
  }

  getState() {
    return {
      active: this._active,
      bundled: { ...this._bundled },
      pendingSoftReinit: this._pendingSoftReinit,
      baselineTtftMs: this._baselineTtftMs,
    };
  }

  isBundled(name) { return Boolean(this._bundled[name]); }
  isActive(name) { return this._active === name; }
  get handle() { return this._handle; }

  hasLoader(name) { return typeof this._loaders[name] === 'function'; }

  setLoader(name, loader, releaser = null) {
    this._loaders[name] = loader;
    if (releaser) this._releasers[name] = releaser;
  }

  /** 排他ロード: 別ランタイムが有効なら解放を完了してから初期化する。 */
  async activate(name) {
    if (!this._bundled[name]) {
      return { ok: false, fallback: 'none', reason: 'NOT_BUNDLED', notice: LOCAL_RUNTIME_DECISION_PENDING[name] || '未同梱のためLLMなしで継続します。' };
    }
    if (this._active === name && this._handle) {
      return { ok: true, active: name, handle: this._handle, reused: true };
    }
    if (this._active && this._active !== name) await this.release(this._active);
    let handle = null;
    if (this._loaders[name]) {
      try {
        handle = await this._loaders[name]();
      } catch (err) {
        this._active = null;
        this._handle = null;
        return {
          ok: false, fallback: 'none',
          reason: err?.reason || 'RUNTIME_LOAD_FAILED',
          notice: err?.notice || `${name}の初期化に失敗しました。LLMなしで継続します。`,
        };
      }
    }
    this._handle = handle;
    this._active = name;
    this._lastTokenAt = Date.now();
    return { ok: true, active: name, handle };
  }

  /** 解放を完了してから状態を落とす（切替時の同時ロード防止）。 */
  async release(name = this._active) {
    if (!name) return { ok: true, released: null };
    const handle = this._active === name ? this._handle : null;
    try {
      if (this._releasers[name]) await this._releasers[name](handle);
      else if (handle?.exit) await handle.exit();
      else if (handle?.close) await handle.close();
      else if (handle?.dispose) await handle.dispose();
      else if (handle?.terminate) handle.terminate();
    } catch { /* 解放失敗でも次へ進む（参照は落とす） */ }
    if (this._active === name) {
      this._active = null;
      this._handle = null;
    }
    return { ok: true, released: name };
  }

  /** 生成の時刻記録と遅延判定。基準TTFTは初回正常生成で確定する。 */
  noteToken(now = Date.now()) { this._lastTokenAt = now; }
  noteGeneration({ ttftMs = null, totalMs = null } = {}) {
    const judged = judgeLatency({ totalMs, ttftMs, baselineTtftMs: this._baselineTtftMs });
    if (!judged.stalled && ttftMs != null && this._baselineTtftMs == null) {
      this._baselineTtftMs = ttftMs;
    }
    if (judged.stalled) this._pendingSoftReinit = true;
    return judged;
  }

  checkLatency(now = Date.now(), limitMs = LATENCY_LIMITS.totalMs) {
    if (!this._active || this._lastTokenAt == null) return { ok: true, stalled: false };
    const stalled = now - this._lastTokenAt > limitMs;
    return { ok: !stalled, stalled, elapsedMs: now - this._lastTokenAt };
  }

  /** 次回送信前のソフト再初期化（180ms待機してから再ロード）。 */
  async softReinitialize() {
    const name = this._active;
    if (!name) return { ok: false, reason: 'NO_ACTIVE_RUNTIME' };
    await this.release(name);
    await this._sleepImpl(LATENCY_LIMITS.softReinitWaitMs);
    const result = await this.activate(name);
    if (result.ok) this._pendingSoftReinit = false;
    return result;
  }

  async consumePendingSoftReinit() {
    if (!this._pendingSoftReinit) return { ok: true, reinitialized: false };
    const result = await this.softReinitialize();
    return { ...result, reinitialized: Boolean(result.ok) };
  }
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));

/**
 * MediaPipe姿勢ランドマーク（33点）から腱行への変換。
 * 既存配線を維持し、Holistic結果全体の変換は holisticToTendonRows が担う。
 */
export function landmarksToTendonRows(landmarks = [], tendonNames = []) {
  const rows = {};
  for (const name of tendonNames) rows[name] = 0;
  const p = (i) => landmarks[i] || { x: 0.5, y: 0.5, z: 0 };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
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

/**
 * Holistic結果（姿勢33＋顔478＋両手42＝553点、表情ブレンドシェイプ52）から
 * 全108行（腱92＋表情12＋眼球4）への変換。
 * 表情12行はブレンドシェイプの代表値、眼球4行は虹彩位置から求める。
 * 検出できない部位は中立値を保持し、全行を必ず返す。
 */
const EXPRESSION_BLENDSHAPES = [
  'browInnerUp', 'browDownLeft', 'browDownRight', 'eyeBlinkLeft', 'eyeBlinkRight',
  'cheekPuff', 'mouthSmileLeft', 'mouthSmileRight', 'mouthFrownLeft', 'mouthFrownRight',
  'jawOpen', 'mouthPucker',
];

export function holisticToTendonRows(result = {}, tendonNames = []) {
  const pose = result.poseLandmarks?.[0] || result.poseLandmarks || [];
  const skeletal = landmarksToTendonRows(Array.isArray(pose) ? pose : [], tendonNames);
  const blend = new Map();
  const categories = result.faceBlendshapes?.[0]?.categories || result.faceBlendshapes?.categories || [];
  for (const c of categories) blend.set(c.categoryName, c.score);
  const expressions = EXPRESSION_BLENDSHAPES.map((name) => clamp01(blend.get(name) ?? 0));
  // 眼球4行（左右×左右・上下、0.5が正面）: 虹彩中心と目尻・目頭・上下瞼の相対位置
  const face = result.faceLandmarks?.[0] || result.faceLandmarks || [];
  const eyeRow = (iris, inner, outer, upper, lower) => {
    const p = (i) => (Array.isArray(face) ? face[i] : null);
    if (!p(iris) || !p(inner) || !p(outer) || !p(upper) || !p(lower)) return [0.5, 0.5];
    const spanX = Math.abs(p(outer).x - p(inner).x) || 1e-6;
    const spanY = Math.abs(p(lower).y - p(upper).y) || 1e-6;
    const cx = (p(inner).x + p(outer).x) / 2;
    const cy = (p(upper).y + p(lower).y) / 2;
    return [
      clamp01(0.5 + (p(iris).x - cx) / spanX),
      clamp01(0.5 + (p(iris).y - cy) / spanY),
    ];
  };
  const [eyeLx, eyeLy] = eyeRow(468, 133, 33, 159, 145);
  const [eyeRx, eyeRy] = eyeRow(473, 362, 263, 386, 374);
  const eyeLook = [eyeLx, eyeLy, eyeRx, eyeRy];
  const skeletalValues = tendonNames.map((name) => skeletal[name] ?? 0);
  return {
    skeletal,
    expressions,
    eyeLook,
    rows: [...skeletalValues, ...expressions, ...eyeLook],
    detected: {
      pose: Array.isArray(pose) && pose.length >= 33,
      face: Array.isArray(face) && face.length >= 478,
      leftHand: Boolean(result.leftHandLandmarks?.length),
      rightHand: Boolean(result.rightHandLandmarks?.length),
    },
  };
}
