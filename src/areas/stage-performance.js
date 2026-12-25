// 舞台講談・落語の局面制御（2026-12-25 Bacon承認・本登録）
// 講談=男性1人、落語=女性1人。もう一方は全局面で一階中部座敷待機。
// 演者は接続廊下を通らず座敷から回り舞台の裏へ上がり、180度・6.0秒反転して
// 演目を始め、終了後は再び反転して裏から座敷へ戻る。
import { playStageMusicCue } from '../audio/stage-music-cue.js';

export const STAGE_WAITING_POSITIONS = Object.freeze({
  male: Object.freeze({ x: 0.55, z: -8.0, y: 0.35 }),
  female: Object.freeze({ x: -0.55, z: -8.0, y: 0.35 }),
});
export const TURNTABLE = Object.freeze({
  center: Object.freeze({ x: 3.3, z: -2.9, y: 0.66 }),
  radiusMeters: 1.8,
  backSeat: Object.freeze({ x: 4.2, z: -2.9, y: 0.66 }),
  frontSeat: Object.freeze({ x: 2.4, z: -2.9, y: 0.66 }),
  flipAngleRadians: Math.PI,
  flipDurationSeconds: 6.0,
});
export const STAGE_PERFORMANCES = Object.freeze({
  kodan: Object.freeze({
    presetId: 'kodan', intentId: 'stage_kodan', performer: 'male',
    musicCue: 'harisen-rhythm', acousticZone: 'stage',
    routeLengthMeters: 7.169,
  }),
  rakugo: Object.freeze({
    presetId: 'rakugo', intentId: 'stage_rakugo', performer: 'female',
    musicCue: 'debayashi-shamisen', acousticZone: 'stage',
    routeLengthMeters: 8.024,
  }),
});
export const STAGE_PHASES = Object.freeze([
  'zashiki-waiting', 'move-to-turntable-back', 'turntable-flip-in',
  'stage-performance', 'turntable-flip-out', 'move-back-to-zashiki', 'zashiki-return',
]);

function routePoints(performer) {
  const w = STAGE_WAITING_POSITIONS[performer];
  return [
    { label: 'zashiki-waiting', ...w },
    { label: 'zashiki-back-entrance', x: 3.3, z: -5.35, y: 0.35 },
    { label: 'stage-south-edge', x: 3.3, z: -4.85, y: 0.6 },
    { label: 'stage-south-edge-east', x: 4.2, z: -4.85, y: 0.6 },
    { label: 'turntable-back-seat', ...TURNTABLE.backSeat },
  ];
}
function routePosition(points, ratio) {
  const segs = [];
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const len = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].z - points[i].z);
    segs.push(len); total += len;
  }
  let d = Math.max(0, Math.min(1, ratio)) * total;
  for (let i = 0; i < segs.length; i++) {
    if (d <= segs[i] || i === segs.length - 1) {
      const t = segs[i] > 0 ? d / segs[i] : 0;
      const a = points[i], b = points[i + 1];
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: a.y + (b.y - a.y) * t };
    }
    d -= segs[i];
  }
  return { ...points[points.length - 1] };
}
const easeInOut = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

export class StagePerformance {
  constructor({ walkSpeed = 0.8, performanceSeconds = 13.33, musicCuePlayer = null } = {}) {
    this._walkSpeed = walkSpeed;
    this._performanceSeconds = performanceSeconds;
    this._musicCuePlayer = musicCuePlayer;
    this._active = null;
    this._cueResult = null;
  }
  start(presetId) {
    const def = STAGE_PERFORMANCES[presetId];
    if (!def) return { success: false, reason: 'not_stage_performance', presetId };
    if (this._active) return { success: false, reason: 'already_performing', presetId: this._active.def.presetId };
    this._active = { def, phaseIndex: 1, elapsed: 0 }; // move-to-turntable-back から開始
    this._cueResult = null;
    return { success: true, presetId, performer: def.performer, phase: STAGE_PHASES[1] };
  }
  _phaseDuration(phase, def) {
    if (phase === 'move-to-turntable-back' || phase === 'move-back-to-zashiki') {
      return def.routeLengthMeters / this._walkSpeed;
    }
    if (phase === 'turntable-flip-in' || phase === 'turntable-flip-out') return TURNTABLE.flipDurationSeconds;
    if (phase === 'stage-performance') return this._performanceSeconds;
    return 0;
  }
  update(dt) {
    if (!this._active) return this.getState();
    let rest = Math.max(0, Number(dt) || 0);
    while (rest > 0 && this._active) {
      const phase = STAGE_PHASES[this._active.phaseIndex];
      const dur = this._phaseDuration(phase, this._active.def);
      const remain = dur - this._active.elapsed;
      if (rest < remain) { this._active.elapsed += rest; rest = 0; break; }
      rest -= remain;
      this._active.phaseIndex += 1;
      this._active.elapsed = 0;
      const next = STAGE_PHASES[this._active.phaseIndex];
      if (next === 'stage-performance') {
        const cue = this._active.def.musicCue;
        this._cueResult = this._musicCuePlayer
          ? this._musicCuePlayer(cue)
          : playStageMusicCue(cue);
      }
      if (!next || next === 'zashiki-return') { this._active = null; break; }
    }
    return this.getState();
  }
  getState() {
    const waiting = {
      male: { ...STAGE_WAITING_POSITIONS.male, onStage: false, position: 'zashiki-1f', role: 'waiting' },
      female: { ...STAGE_WAITING_POSITIONS.female, onStage: false, position: 'zashiki-1f', role: 'waiting' },
    };
    if (!this._active) {
      return {
        active: false, phase: 'zashiki-waiting', presetId: null, performer: null,
        turntableAngleRad: 0, positions: waiting, musicCue: this._cueResult,
      };
    }
    const { def, phaseIndex, elapsed } = this._active;
    const phase = STAGE_PHASES[phaseIndex];
    const dur = this._phaseDuration(phase, def) || 1;
    const t = Math.max(0, Math.min(1, elapsed / dur));
    const route = routePoints(def.performer);
    let pos; let angle = 0;
    if (phase === 'move-to-turntable-back') pos = routePosition(route, t);
    else if (phase === 'move-back-to-zashiki') pos = routePosition([...route].reverse(), t);
    else if (phase === 'turntable-flip-in' || phase === 'turntable-flip-out') {
      const e = easeInOut(t);
      angle = (phase === 'turntable-flip-in' ? e : 1 - e) * Math.PI;
      // 演者座位は回り舞台中心まわりに追従（裏側座位から反転）
      const r = TURNTABLE.backSeat.x - TURNTABLE.center.x;
      pos = {
        x: TURNTABLE.center.x + r * Math.cos(angle),
        z: TURNTABLE.center.z - r * Math.sin(angle),
        y: TURNTABLE.center.y,
      };
    } else { pos = { ...TURNTABLE.frontSeat }; angle = Math.PI; }
    const positions = { ...waiting };
    positions[def.performer] = {
      ...pos, onStage: phase !== 'move-to-turntable-back' && phase !== 'move-back-to-zashiki',
      position: phase === 'stage-performance' ? 'stage-front-seat' : 'stage-back', role: 'performer',
    };
    return {
      active: true, phase, presetId: def.presetId, intentId: def.intentId,
      performer: def.performer, solo: true, performerCount: 1,
      waitingArea: 'zashiki-1f', accessRoute: 'turntable-back-from-zashiki',
      turntableAngleRad: angle, positions, musicCue: this._cueResult,
    };
  }
}
