// 全アプリ共通2D表示（ゲームエンジン提供）。
// 画面はアプリごとに1つだけ作り、表示面はリンク中央／回り舞台の壁／
// スポーツカーのカーナビ。カーナビサイズ基準で作り他表示面では拡大表示する。
// 縦横比をそろえ、調整は拡大率とタップ位置の割り戻しだけとする。
// 文字と図形はベクターで描き直し、レトロで簡素（紺・白・黄・青、角四角、大きい文字）。
import { CARNAVI_BASE, STANDARD_SCREEN } from './os-settings.js';

export const RETRO_PALETTE = Object.freeze({
  navy: '#10243e', white: '#ffffff', yellow: '#ffd83d', blue: '#2f6fb2',
});
export const RETRO_STYLE = Object.freeze({
  palette: RETRO_PALETTE, cornerRadius: 0, shadow: 'none', vector: true,
});

// 表示面。scale はカーナビ基準に対する拡大率。
export const DISPLAY_SURFACES = Object.freeze({
  'rink-center': Object.freeze({ id: 'rink-center', label: 'スケートリンク中央', scale: 3.2, flat: true }),
  'stage-wall': Object.freeze({ id: 'stage-wall', label: '回り舞台の壁', scale: 2.4, flat: true }),
  carnavi: Object.freeze({ id: 'carnavi', label: 'スポーツカーのカーナビ', scale: 1.0, flat: true }),
});

// カメラは4か所だけ。ハブ単体では真上2か所、全エリアでは舞台壁正面・
// カーナビ正面を加える。斜めカメラは置かない。
export const OS_CAMERAS = Object.freeze({
  'menu-top': Object.freeze({ id: 'menu-top', label: 'メニューエリア真上', tiltDeg: 0, hub: true }),
  'center-top': Object.freeze({ id: 'center-top', label: 'リンク中央真上', tiltDeg: 0, hub: true }),
  'stage-wall-front': Object.freeze({ id: 'stage-wall-front', label: '舞台壁正面', tiltDeg: 0, hub: false }),
  'carnavi-front': Object.freeze({ id: 'carnavi-front', label: 'カーナビ正面', tiltDeg: 0, hub: false }),
});

export class CommonScreen {
  constructor(settings = null) {
    this._settings = settings; // OsSettingsStore または設定オブジェクト
    this._surfaceId = 'rink-center';
    this._cameraId = 'center-top';
    this._content = null; // アプリごとに1つだけ作る画面の中身
    this._appId = null;
  }

  _screenSettings() {
    const s = this._settings?.settings || this._settings || {};
    return {
      scalePercent: s.screenScalePercent ?? STANDARD_SCREEN.scalePercent,
      aspectW: s.aspectW ?? STANDARD_SCREEN.aspectW,
      aspectH: s.aspectH ?? STANDARD_SCREEN.aspectH,
    };
  }

  // 標準サイズ（起動直後・設定変更前の既定）。
  standardSize() {
    return { ...STANDARD_SCREEN, base: { ...CARNAVI_BASE },
      aspect: STANDARD_SCREEN.aspectW / STANDARD_SCREEN.aspectH };
  }

  // 指定サイズ（設定アプリで指定された画面サイズ・縦横比）。
  configuredSize() {
    const s = this._screenSettings();
    return { scalePercent: s.scalePercent, aspectW: s.aspectW, aspectH: s.aspectH,
      base: { ...CARNAVI_BASE }, aspect: s.aspectW / s.aspectH };
  }

  // 表示面での実寸（論理単位）。縦横比は全表示面でそろえる。
  surfaceSize(surfaceId = this._surfaceId) {
    const surface = DISPLAY_SURFACES[surfaceId];
    if (!surface) throw new Error(`UNKNOWN_SURFACE:${surfaceId}`);
    const { aspect } = this.configuredSize();
    const width = CARNAVI_BASE.width * surface.scale;
    return { width, height: width / aspect, scale: surface.scale, aspect };
  }

  // タップ位置の割り戻し：表示面座標 → 論理画面座標（拡大率で割るだけ）。
  mapTapToLogical(surfaceId, point) {
    const size = this.surfaceSize(surfaceId);
    const x = (Number(point?.x) || 0) / size.scale;
    const y = (Number(point?.y) || 0) / size.scale;
    return { x, y,
      inside: x >= 0 && y >= 0 && x <= CARNAVI_BASE.width
        && y <= CARNAVI_BASE.width / size.aspect };
  }

  mapLogicalToSurface(surfaceId, point) {
    const size = this.surfaceSize(surfaceId);
    return { x: (Number(point?.x) || 0) * size.scale,
      y: (Number(point?.y) || 0) * size.scale };
  }

  // 画面は1つだけ。アプリ切替では同じ画面の中身を差し替える。
  show(appId, content, surfaceId = 'rink-center') {
    if (!DISPLAY_SURFACES[surfaceId]) throw new Error(`UNKNOWN_SURFACE:${surfaceId}`);
    this._appId = appId;
    this._content = content;
    this._surfaceId = surfaceId;
    this._cameraId = surfaceId === 'stage-wall' ? 'stage-wall-front'
      : surfaceId === 'carnavi' ? 'carnavi-front' : 'center-top';
    return this.getState();
  }

  setCamera(cameraId) {
    if (!OS_CAMERAS[cameraId]) throw new Error(`UNKNOWN_CAMERA:${cameraId}`);
    this._cameraId = cameraId;
    return OS_CAMERAS[cameraId];
  }

  getState() {
    return {
      appId: this._appId, content: this._content,
      surfaceId: this._surfaceId, cameraId: this._cameraId,
      size: this.configuredSize(), style: RETRO_STYLE,
    };
  }
}
