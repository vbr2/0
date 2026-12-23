import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { INITIALIZABLE_CONTRACT } from '../remote/initializable-contract.js';
import { attachContracts } from '../remote/operable-base.js';

export function midiToFrequency(midiNote) {
  return 440 * Math.pow(2, (Number(midiNote) - 69) / 12);
}

export class SpatialAudioEngine {
  constructor(cameraController = null, eventBus = null) {
    this._cameraController = cameraController;
    this._eventBus = eventBus;
    this._audioCtx = null;
    this._initialized = false;
    this._listener = { position: { x: 0, y: 1.6, z: 0 }, orientation: { x: 0, y: 0, z: -1 } };
    this._activeVoices = new Set();

    attachContracts(this, {
      stableId: 'engine.SpatialAudioEngine',
      className: 'SpatialAudioEngine',
      systemId: 'engine',
      contracts: [EVENT_SOURCE_CONTRACT, INITIALIZABLE_CONTRACT],
      operations: {
        stopAllNotes: { params: [], handler: () => this.stopAllNotes() },
      },
      snapshot: () => ({
        initialized: this._initialized,
        activeVoices: this._activeVoices.size,
        listenerPosition: { ...this._listener.position },
      }),
      onDispose: () => this.stopAllNotes(),
    });
  }

  initialize(audioContext = null) {
    if (audioContext) {
      this._audioCtx = audioContext;
    } else if (typeof globalThis.AudioContext !== 'undefined') {
      this._audioCtx = new globalThis.AudioContext();
    }
    this._initialized = true;
    const event = { type: 'engine.audio-initialized', sourceId: 'engine.SpatialAudioEngine' };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }

  updateListener(position, orientation) {
    if (position) this._listener.position = { ...position };
    if (orientation) this._listener.orientation = { ...orientation };
    const listener = this._audioCtx?.listener;
    if (listener?.positionX) {
      listener.positionX.value = this._listener.position.x;
      listener.positionY.value = this._listener.position.y;
      listener.positionZ.value = this._listener.position.z;
    }
  }

  triggerNote(pitch, velocity = 100, worldPosition = { x: 0, y: 0, z: 0 }) {
    if (!this._initialized) return false;
    const voice = { pitch, stopped: false };
    if (this._audioCtx?.createOscillator && this._audioCtx?.createGain && this._audioCtx?.createPanner) {
      const osc = this._audioCtx.createOscillator();
      const gain = this._audioCtx.createGain();
      const panner = this._audioCtx.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      if (panner.positionX) {
        panner.positionX.value = Number(worldPosition.x || 0);
        panner.positionY.value = Number(worldPosition.y || 0);
        panner.positionZ.value = Number(worldPosition.z || 0);
      }
      osc.frequency.value = midiToFrequency(pitch);
      gain.gain.value = Math.min(1, Math.max(0, Number(velocity) / 127)) * 0.25;
      osc.connect(gain);
      gain.connect(panner);
      panner.connect(this._audioCtx.destination);
      osc.start?.();
      voice.stop = () => { osc.stop?.(); osc.disconnect?.(); gain.disconnect?.(); panner.disconnect?.(); };
    }
    this._activeVoices.add(voice);
    return true;
  }

  stopAllNotes() {
    for (const v of this._activeVoices) {
      v.stop?.();
    }
    this._activeVoices.clear();
  }
}
