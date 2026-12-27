import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { attachContracts } from '../remote/operable-base.js';

// 画角自動拡大の共通確定値（共通基盤5カテゴリ「カメラ」、TI-E22-01）。
// 定義元: ゲームエンジン詳細設計書 第6章6.2節。
// 基準画角42°、基準アスペクト4:3、上限maxFov 88°、
// コンテナサイズ未確定時の概観ズーム fov 68°。
export const CAMERA_FOV = Object.freeze({
  baseDeg: 42,
  maxDeg: 88,
  overviewDeg: 68,
  baseAspect: 4 / 3,
});

// 縦長表示時の画角自動拡大（エンジン共通処理）。
// mode 'hub': 基準16:9で42°、縦長0.5で88°へ線形拡大（ハブ従来式）。
// mode 'shop': 基準4:3で42°、水平画角を保つ換算で上限88°（店舗従来式）。
// サイズ未確定（aspect不正）は概観68°（shop）／基準42°（hub、従来動作維持）。
export function computeFovForAspect(aspect, { mode = 'hub' } = {}) {
  const a = Number(aspect);
  if (mode === 'shop') {
    if (!a || !Number.isFinite(a) || a <= 0) return CAMERA_FOV.overviewDeg;
    if (a >= CAMERA_FOV.baseAspect) return CAMERA_FOV.baseDeg;
    const tanHalf = Math.tan((CAMERA_FOV.baseDeg * Math.PI / 180) / 2) * CAMERA_FOV.baseAspect / a;
    return Math.min(CAMERA_FOV.maxDeg, 2 * Math.atan(tanHalf) * 180 / Math.PI);
  }
  const valid = Number.isFinite(a) && a > 0 ? a : 16 / 9;
  const t = Math.min(1, Math.max(0, (16 / 9 - valid) / (16 / 9 - 0.5)));
  return Math.round((CAMERA_FOV.baseDeg + (CAMERA_FOV.maxDeg - CAMERA_FOV.baseDeg) * t) * 10) / 10;
}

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
  computeFov({ aspect = 16 / 9, overview = false, mode = 'hub' } = {}) {
    if (overview || this._mode === 'overview') { this._fov = CAMERA_FOV.overviewDeg; return this._fov; }
    this._fov = computeFovForAspect(aspect, { mode });
    return this._fov;
  }
  getFov() { return this._fov; }

  update(_deltaTime) {}
}
