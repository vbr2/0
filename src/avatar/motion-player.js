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

  syncToMusicTick(_tickInfo) {}

  stop() {
    if (!this._currentClip) return;
    const prev = this._currentClip;
    this._currentClip = null;
    const event = { type: 'engine.motion-stopped', sourceId: 'engine.MotionPlayer', clipId: prev };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }
}
