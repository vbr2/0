import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { attachContracts } from '../remote/operable-base.js';

export class CameraController {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._mode = 'follow'; // follow | overview | fixed
    this._position = { x: 0, y: 2, z: 6 };
    this._target = { x: 0, y: 1, z: 0 };

    attachContracts(this, {
      stableId: 'engine.CameraController',
      className: 'CameraController',
      systemId: 'engine',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {
        setMode: {
          params: [{ name: 'mode', type: 'string', required: true }],
          handler: ({ mode }) => this.setMode(mode),
        },
        applyAreaPreset: {
          params: [{ name: 'preset', type: 'object', required: true }],
          handler: ({ preset }) => this.applyAreaPreset(preset),
        },
      },
      snapshot: () => ({
        mode: this._mode,
        position: { ...this._position },
        target: { ...this._target },
      }),
    });
  }

  setTarget(targetRef) {
    if (targetRef) this._target = { ...this._target, ...targetRef };
  }

  setMode(mode) {
    if (!['follow', 'overview', 'fixed'].includes(mode)) {
      throw new Error(`Invalid camera mode: ${mode}`);
    }
    this._mode = mode;
    const event = {
      type: 'engine.camera-mode-changed',
      sourceId: 'engine.CameraController',
      mode,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }

  applyAreaPreset(preset) {
    if (preset?.position) this._position = { ...preset.position };
    if (preset?.target) this._target = { ...preset.target };
  }

  update(_deltaTime) {}
}
