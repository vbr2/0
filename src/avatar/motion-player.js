import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { START_STOP_CONTRACT } from '../remote/start-stop-contract.js';
import { attachContracts } from '../remote/operable-base.js';
import { applyScaleToTendonRow } from './tendon-math.js';

export class MotionPlayer {
  constructor(tendonMatrix, eventBus = null) {
    this._tendonMatrix = tendonMatrix;
    this._eventBus = eventBus;
    this._defs = { intents: {}, poses: {} };
    this._currentClip = null;
    this._scaleFactor = 1.0;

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

  playByIntent(intentId, scaleFactor = 1.0) {
    const clip = this._defs.intents[intentId];
    if (!clip) return false;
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
    if (Array.isArray(clip.skeletal)) {
      this._tendonMatrix.setMatrix(clip.skeletal.map((v) => applyScaleToTendonRow(v, scaleFactor, false)));
    }
    const event = { type: 'engine.motion-started', sourceId: 'engine.MotionPlayer', clipId: id };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return true;
  }

  // タイムライン再生: events=[{timeSec,durationSec,midi,poseName,isRest}]
  playTimeline(intentId, events, options = {}) {
    if (!Array.isArray(events) || !events.length) return false;
    this._timeline = { intentId, events, loop: !!options.loop, position: 0, onEnded: options.onEnded || null };
    this._currentClip = intentId;
    this._applyTimelineAt(0);
    return true;
  }
  _poseValues(poseName, midi) {
    const clip = this._defs.poses[poseName] || this._defs.poses.idle_skate || this._defs.poses.idle;
    if (!clip?.skeletal) return null;
    const scale = midi == null ? 1.0 : Math.max(0.1, Math.min(2.0, 1.0 + (midi - 60) * 0.05));
    return clip.skeletal.map((v) => applyScaleToTendonRow(v, scale, false));
  }
  _applyTimelineAt(pos) {
    const tl = this._timeline; if (!tl) return;
    const evs = tl.events;
    let cur = evs[0], next = null;
    for (let i = 0; i < evs.length; i++) {
      if (pos >= evs[i].timeSec) { cur = evs[i]; next = evs[i + 1] || null; }
    }
    const from = this._poseValues(cur.isRest ? 'idle_skate' : cur.poseName, cur.midi);
    if (!from) return;
    let values = from;
    if (next && cur.durationSec > 0) {
      const t = Math.max(0, Math.min(1, (pos - cur.timeSec) / cur.durationSec));
      const to = this._poseValues(next.isRest ? 'idle_skate' : next.poseName, next.midi);
      if (to) values = from.map((v, i) => v + ((to[i] ?? v) - v) * t);
    }
    this._tendonMatrix.setMatrix(values);
  }
  update(deltaTime) {
    const tl = this._timeline; if (!tl) return;
    tl.position += Number(deltaTime || 0);
    const last = tl.events[tl.events.length - 1];
    const total = last.timeSec + last.durationSec;
    if (tl.position >= total) {
      if (tl.loop) tl.position -= total;
      else { const cb = tl.onEnded; this._timeline = null; this._currentClip = null; this.playByPoseName('idle_skate'); cb?.(); return; }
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
