/**
 * 段階5: 入退場順序の明示配線。
 * 入場3分岐（接続中/演奏中/通常）と退場順序
 * ①腱解除②購読解除③音響復元④タイマー初期化⑤破棄を
 * 順序どおり実行し、記録を返す。MIDI本体は切断しない。
 */
export const EXIT_ORDER = ['tendon-release', 'unsubscribe', 'audio-restore', 'timer-reset', 'dispose'];

export function judgeEntryBranch({ connected = false, performing = false, mirror = false } = {}) {
  if (performing) return { branch: 'performing', sync: 'show-priority', mirrorKept: mirror, message: '演奏中のため公演優先で入場します。' };
  if (connected) return { branch: 'connected', sync: 'same-year-shared', mirrorKept: mirror, message: '接続中のため同じ西暦の共有状態へ同期して入場します。' };
  return { branch: 'normal', sync: 'local', mirrorKept: mirror, message: '通常入場します。' };
}

export class EntryExitSequencer {
  constructor(hooks = {}) { this._hooks = hooks; this._log = []; }
  getLog() { return [...this._log]; }

  async enter(areaId, context = {}) {
    const branch = judgeEntryBranch(context);
    const steps = [];
    const run = async (name, fn) => { steps.push(name); this._log.push(`enter:${areaId}:${name}`); await fn?.(); };
    await run('judge-entrance', () => this._hooks.judgeEntrance?.(areaId, context));
    await run('load-area-modules', () => this._hooks.loadArea?.(areaId, context));
    await run('sync-branch', () => this._hooks.syncBranch?.(branch, context));
    await run('restore-audio-zone', () => this._hooks.applyAudioZone?.(areaId, context));
    await run('register-tendon-targets', () => this._hooks.registerTendon?.(context));
    return { ok: true, areaId, branch, steps };
  }

  async exit(areaId, context = {}) {
    const steps = [];
    const hookFor = {
      'tendon-release': () => this._hooks.releaseTendon?.(context),
      'unsubscribe': () => this._hooks.unsubscribe?.(context),
      'audio-restore': () => this._hooks.restoreAudio?.(context),
      'timer-reset': () => this._hooks.resetTimers?.(context),
      'dispose': () => this._hooks.dispose?.(areaId, context),
    };
    for (const step of EXIT_ORDER) {
      steps.push(step);
      this._log.push(`exit:${areaId}:${step}`);
      await hookFor[step]?.();
    }
    return { ok: true, areaId, steps, midiDisconnected: false };
  }
}

/** 近接案内: 入口座標への距離で案内文を出す（ボタン代替に頼らない）。 */
export function proximityGuidance(position, entrance, radius = 6) {
  if (!position || !entrance?.position) return { near: false, message: null };
  const d = Math.hypot(position.x - entrance.position.x, position.z - entrance.position.z);
  return d <= radius
    ? { near: true, distance: d, message: `${entrance.name}の入口です。入場できます。` }
    : { near: false, distance: d, message: null };
}
