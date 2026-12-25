import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { START_STOP_CONTRACT } from '../remote/start-stop-contract.js';
import { attachContracts } from '../remote/operable-base.js';
import { applyScaleToTendonRow } from './tendon-math.js';
import { parseMusicXmlTimeline } from '../audio/music-xml-driver.js';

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
    return this._applyClip(intentId, clip, scaleFactor);
  }

  playByPoseName(poseName, scaleFactor = 1.0) {
    const clip = this._defs.poses[poseName];
    if (!clip) return false;
    return this._applyClip(poseName, clip, scaleFactor);
  }

  _applyClip(id, clip, scaleFactor) {
    this._currentClip = id;
    this._scaleFactor = scaleFactor;
    this._applyPoseValues(this._clipValues(clip, scaleFactor));
    const event = { type: 'engine.motion-started', sourceId: 'engine.MotionPlayer', clipId: id };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return true;
  }

  _clipValues(clip, scaleFactor = 1.0) {
    if (!clip?.skeletal) return null;
    return {
      skeletal: clip.skeletal.map((v) => applyScaleToTendonRow(v, scaleFactor, false)),
      expressions: Array.isArray(clip.expressions)
        ? clip.expressions.map((v) => applyScaleToTendonRow(v, scaleFactor, false)) : null,
      eyeLook: Array.isArray(clip.eyeLook)
        ? clip.eyeLook.map((v) => applyScaleToTendonRow(v, scaleFactor, true)) : null,
    };
  }
  _applyPoseValues(values) {
    if (!values) return;
    this._tendonMatrix.setMatrix(values.skeletal);
    if (values.expressions) this._tendonMatrix.setExpression(values.expressions);
    if (values.eyeLook) this._tendonMatrix.setEyeLook(values.eyeLook);
  }

  // タイムライン再生: events=[{timeSec,durationSec,midi,poseName,isRest}]
  playTimeline(intentId, events, options = {}) {
    if (!Array.isArray(events) || !events.length) return false;
    this._timeline = { intentId, events, loop: !!options.loop, position: 0, onEnded: options.onEnded || null, idlePose: options.idlePose || 'idle_skate' };
    this._currentClip = intentId;
    this._applyTimelineAt(0);
    return true;
  }
  _poseValues(poseName, midi) {
    const clip = this._defs.poses[poseName] || this._defs.poses.idle_skate || this._defs.poses.idle;
    if (!clip?.skeletal) return null;
    const scale = midi == null ? 1.0 : Math.max(0.1, Math.min(2.0, 1.0 + (midi - 60) * 0.05));
    return this._clipValues(clip, scale);
  }
  _applyTimelineAt(pos) {
    const tl = this._timeline; if (!tl) return;
    const evs = tl.events;
    let cur = evs[0], next = null;
    for (let i = 0; i < evs.length; i++) {
      if (pos >= evs[i].timeSec) { cur = evs[i]; next = evs[i + 1] || null; }
    }
    const from = this._poseValues(cur.isRest ? tl.idlePose : cur.poseName, cur.midi);
    if (!from) return;
    let values = from;
    if (next && cur.durationSec > 0) {
      const t = Math.max(0, Math.min(1, (pos - cur.timeSec) / cur.durationSec));
      const to = this._poseValues(next.isRest ? tl.idlePose : next.poseName, next.midi);
      if (to) {
        const mix = (a, b) => (a && b) ? a.map((v, i) => v + ((b[i] ?? v) - v) * t) : a;
        values = { skeletal: mix(from.skeletal, to.skeletal), expressions: mix(from.expressions, to.expressions), eyeLook: mix(from.eyeLook, to.eyeLook) };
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
      else { const cb = tl.onEnded; const idle = tl.idlePose; this._timeline = null; this._currentClip = null; this.playByPoseName(idle); cb?.(); return; }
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
