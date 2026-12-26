import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { START_STOP_CONTRACT } from '../remote/start-stop-contract.js';
import { attachContracts } from '../remote/operable-base.js';
import { applyScaleToTendonRow } from './tendon-math.js';
import { parseMusicXmlTimeline } from '../audio/music-xml-driver.js';
import { poseRows } from './tendon-avatar-solver.js';

export class MotionPlayer {
  constructor(tendonMatrix, eventBus = null) {
    this._tendonMatrix = tendonMatrix;
    this._eventBus = eventBus;
    this._defs = { intents: {}, poses: {} };
    this._currentClip = null;
    this._scaleFactor = 1.0;
    this._scoreTimelines = {};
    this._timeline = null;

    attachContracts(this, {
      stableId: 'engine.MotionPlayer',
      className: 'MotionPlayer',
      systemId: 'engine',
      contracts: [EVENT_SOURCE_CONTRACT, START_STOP_CONTRACT],
      operations: {
        playByIntent: {
          params: [
            { name: 'intentId', type: 'string', required: true },
            { name: 'scaleFactor', type: 'number', required: false },
          ],
          handler: ({ intentId, scaleFactor }) => this.playByIntent(intentId, scaleFactor),
        },
        playByPoseName: {
          params: [
            { name: 'poseName', type: 'string', required: true },
            { name: 'scaleFactor', type: 'number', required: false },
          ],
          handler: ({ poseName, scaleFactor }) => this.playByPoseName(poseName, scaleFactor),
        },
        stop: { params: [], handler: () => this.stop() },
      },
      snapshot: () => ({
        currentClip: this._currentClip,
        scaleFactor: this._scaleFactor,
      }),
    });
  }

  start() {}

  loadMotionDefinitions(json = {}) {
    this._defs = {
      intents: { ...(json.intents || {}) },
      poses: { ...(json.poses || {}) },
    };
  }

  // 楽譜XMLを意図IDへ登録する（本登録時に定義と合わせて読み込む。未登録は再生しない）
  // 男女別バリアントがある意図IDは variant（male／female）ごとに登録する
  loadScoreXml(intentId, xmlString, variant = null) {
    const events = parseMusicXmlTimeline(xmlString);
    if (!events.length) return false;
    this._scoreTimelines[variant ? `${intentId}:${variant}` : intentId] = events;
    return true;
  }

  playByIntent(intentId, scaleFactor = 1.0, variant = null) {
    const clip = this._defs.intents[intentId];
    if (!clip) return false;
    // 男女別バリアント: 意図IDは同一、楽譜と待機ポーズだけ男女で選ぶ。未登録バリアントは再生しない
    const variantDef = clip.variants ? (variant ? clip.variants[variant] : null) : null;
    if (clip.variants && !variantDef) return false;
    const events = this._scoreTimelines[variantDef ? `${intentId}:${variant}` : intentId];
    if (events) {
      const ok = this.playTimeline(intentId, events, {
        loop: !!clip.loop,
        variant,
        idlePose: (variantDef && variantDef.idlePose) || clip.idlePose || 'idle_skate',
      });
      if (ok) {
        const event = { type: 'engine.motion-started', sourceId: 'engine.MotionPlayer', clipId: intentId };
        this._emitDirectEvent(event);
        this._eventBus?.publish(event);
      }
      return ok;
    }
    if (clip.score || variantDef) return false; // 楽譜未読み込みは再生しない（全体版フォールバックなし）
    return this._applyClip(intentId, clip, scaleFactor, variant);
  }

  playByPoseName(poseName, scaleFactor = 1.0, variant = null) {
    const clip = this._defs.poses[poseName];
    if (!clip) return false;
    return this._applyClip(poseName, clip, scaleFactor, variant);
  }

  _applyClip(id, clip, scaleFactor, variant = null) {
    this._currentClip = id;
    this._scaleFactor = scaleFactor;
    this._applyPoseValues(this._clipValues(clip, scaleFactor, variant));
    const event = { type: 'engine.motion-started', sourceId: 'engine.MotionPlayer', clipId: id };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return true;
  }

  // 全108行（腱92＋表情12＋眼球4）。音階伸縮率は眼球行のみ0.5基準、他は0基準。
  _clipValues(clip, scaleFactor = 1.0, variant = null) {
    if (!clip || (!clip.bySex && !clip.rows && !clip.skeletal)) return null;
    const rows = poseRows(clip, variant || 'male')
      .map((v, i) => applyScaleToTendonRow(v, scaleFactor, i >= 104));
    return { rows, skeletal: rows.slice(0, 92), expressions: rows.slice(92, 104), eyeLook: rows.slice(104) };
  }
  _applyPoseValues(values) {
    if (!values) return;
    if (values.rows && typeof this._tendonMatrix.setRows === 'function') this._tendonMatrix.setRows(values.rows);
    else {
      this._tendonMatrix.setMatrix(values.skeletal);
      if (values.expressions) this._tendonMatrix.setExpression(values.expressions);
      if (values.eyeLook) this._tendonMatrix.setEyeLook(values.eyeLook);
    }
  }

  // タイムライン再生: events=[{timeSec,durationSec,midi,poseName,isRest}]
  playTimeline(intentId, events, options = {}) {
    if (!Array.isArray(events) || !events.length) return false;
    this._timeline = { intentId, events, loop: !!options.loop, position: 0, onEnded: options.onEnded || null, idlePose: options.idlePose || 'idle_skate', variant: options.variant || null };
    this._currentClip = intentId;
    this._applyTimelineAt(0);
    return true;
  }
  _poseValues(poseName, midi, variant = null) {
    const clip = this._defs.poses[poseName] || this._defs.poses.idle_skate || this._defs.poses.idle;
    if (!clip) return null;
    const scale = midi == null ? 1.0 : Math.max(0.1, Math.min(2.0, 1.0 + (midi - 60) * 0.05));
    return this._clipValues(clip, scale, variant);
  }
  _applyTimelineAt(pos) {
    const tl = this._timeline; if (!tl) return;
    const evs = tl.events;
    let cur = evs[0], next = null;
    for (let i = 0; i < evs.length; i++) {
      if (pos >= evs[i].timeSec) { cur = evs[i]; next = evs[i + 1] || null; }
    }
    const from = this._poseValues(cur.isRest ? tl.idlePose : cur.poseName, cur.midi, tl.variant);
    if (!from) return;
    let values = from;
    if (next && cur.durationSec > 0) {
      const t = Math.max(0, Math.min(1, (pos - cur.timeSec) / cur.durationSec));
      const to = this._poseValues(next.isRest ? tl.idlePose : next.poseName, next.midi, tl.variant);
      if (to) {
        const mix = (a, b) => (a && b) ? a.map((v, i) => v + ((b[i] ?? v) - v) * t) : a;
        const rows = mix(from.rows, to.rows); values = { rows, skeletal: rows.slice(0, 92), expressions: rows.slice(92, 104), eyeLook: rows.slice(104) };
      }
    }
    this._applyPoseValues(values);
  }
  update(deltaTime) {
    const tl = this._timeline; if (!tl) return;
    tl.position += Number(deltaTime || 0);
    const last = tl.events[tl.events.length - 1];
    const total = last.timeSec + last.durationSec;
    if (tl.position >= total) {
      if (tl.loop) tl.position -= total;
      else { const cb = tl.onEnded; const idle = tl.idlePose; const variant = tl.variant; this._timeline = null; this._currentClip = null; this.playByPoseName(idle, 1.0, variant); cb?.(); return; }
    }
    this._applyTimelineAt(tl.position);
  }
  syncToMusicTick(tickInfo) {
    if (tickInfo?.poseName) this.playByPoseName(tickInfo.poseName);
    else if (tickInfo?.isRest) this.playByPoseName('idle_skate');
  }

  stop() {
    if (!this._currentClip) return;
    const prev = this._currentClip;
    this._currentClip = null;
    const event = { type: 'engine.motion-stopped', sourceId: 'engine.MotionPlayer', clipId: prev };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }
}
