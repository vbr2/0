import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { attachContracts } from '../remote/operable-base.js';

export class CameraController {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._mode = 'follow'; // follow | overview | fixed
    this._fov = 42; // 基準42度→上限88度へ自動拡大、概観68度（段階5）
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
        fov: this._fov,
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

  /** 画角自動拡大: 縦長ほど広げ、基準42度から上限88度。概観は68度。 */
  computeFov({ aspect = 16 / 9, overview = false } = {}) {
    if (overview || this._mode === 'overview') { this._fov = 68; return this._fov; }
    const a = Number(aspect) || 16 / 9;
    // aspect>=16/9で42度、aspect<=0.5（縦長）で88度へ線形拡大
    const t = Math.min(1, Math.max(0, (16 / 9 - a) / (16 / 9 - 0.5)));
    this._fov = Math.round((42 + (88 - 42) * t) * 10) / 10;
    return this._fov;
  }
  getFov() { return this._fov; }

  update(_deltaTime) {}
}
