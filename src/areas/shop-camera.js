// 店舗カメラ追随（段階4）。
// [定義元: 店舗詳細設計書 第6.5節・第9章]
// 1階標準アンカー position(0,1.75,4.10) lookAt(0,0.95,-2.50) fov42°、
// 2階標準アンカー position(0,4.85,-0.60) lookAt(0,3.95,-6.75) fov42°。
// 階間はアバター床高さで補間し、時定数0.35秒の指数平滑・最大速度1.80m/sで追随する。
// 縦長時はFOVを上限88°まで自動拡大し、画面サイズ未確定時は概観ズーム68°。
// チャットの表示／非表示切替で表示範囲は変えない。

export const SHOP_CAMERA = Object.freeze({
  floor1: Object.freeze({ position: Object.freeze({ x: 0, y: 1.75, z: 4.10 }), lookAt: Object.freeze({ x: 0, y: 0.95, z: -2.50 }) }),
  floor2: Object.freeze({ position: Object.freeze({ x: 0, y: 4.85, z: -0.60 }), lookAt: Object.freeze({ x: 0, y: 3.95, z: -6.75 }) }),
  baseFovDeg: 42,
  maxFovDeg: 88,
  overviewFovDeg: 68,
  baseAspect: 4 / 3,
  timeConstantSec: 0.35,
  maxSpeedMps: 1.80,
  floor2Y: 3.35,
});

function lerp(a, b, t) { return a + (b - a) * t; }
function lerpVec(a, b, t) { return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) }; }

// アバター床高さ（1階0〜2階3.35）から階間補間した目標アンカー。
export function shopCameraTarget(avatarY = 0) {
  const t = Math.max(0, Math.min(1, Number(avatarY) / SHOP_CAMERA.floor2Y));
  return {
    position: lerpVec(SHOP_CAMERA.floor1.position, SHOP_CAMERA.floor2.position, t),
    lookAt: lerpVec(SHOP_CAMERA.floor1.lookAt, SHOP_CAMERA.floor2.lookAt, t),
    floorBlend: t,
  };
}

// 縦長時のFOV自動拡大。基準アスペクト4/3で42°、細くなるほど上限88°まで。
export function shopCameraFov(aspect) {
  if (!aspect || !Number.isFinite(aspect) || aspect <= 0) return SHOP_CAMERA.overviewFovDeg;
  if (aspect >= SHOP_CAMERA.baseAspect) return SHOP_CAMERA.baseFovDeg;
  // 水平画角を保つ換算: tan(v/2) = tan(42/2) * (4/3) / aspect、上限88°
  const tanHalf = Math.tan((SHOP_CAMERA.baseFovDeg * Math.PI / 180) / 2) * SHOP_CAMERA.baseAspect / aspect;
  const fov = 2 * Math.atan(tanHalf) * 180 / Math.PI;
  return Math.min(SHOP_CAMERA.maxFovDeg, fov);
}

export class ShopCameraFollow {
  constructor() {
    this._position = { ...SHOP_CAMERA.floor1.position };
    this._lookAt = { ...SHOP_CAMERA.floor1.lookAt };
    this._lastSpeed = 0;
  }

  reset() {
    this._position = { ...SHOP_CAMERA.floor1.position };
    this._lookAt = { ...SHOP_CAMERA.floor1.lookAt };
    return this.getState();
  }

  // 時定数0.35秒の指数平滑＋最大速度1.80m/sで目標へ追随する。
  update(dtSec, avatarY = 0) {
    const dt = Math.max(0, Number(dtSec) || 0);
    const target = shopCameraTarget(avatarY);
    const k = 1 - Math.exp(-dt / SHOP_CAMERA.timeConstantSec);
    const move = (cur, goal) => {
      const dx = (goal.x - cur.x) * k, dy = (goal.y - cur.y) * k, dz = (goal.z - cur.z) * k;
      const dist = Math.hypot(dx, dy, dz);
      const maxDist = SHOP_CAMERA.maxSpeedMps * dt;
      const scale = dist > maxDist && dist > 0 ? maxDist / dist : 1;
      return {
        next: { x: cur.x + dx * scale, y: cur.y + dy * scale, z: cur.z + dz * scale },
        speed: dt > 0 ? (dist * scale) / dt : 0,
      };
    };
    const p = move(this._position, target.position);
    const l = move(this._lookAt, target.lookAt);
    this._position = p.next;
    this._lookAt = l.next;
    this._lastSpeed = Math.max(p.speed, l.speed);
    return { ...this.getState(), floorBlend: target.floorBlend };
  }

  getState() {
    return {
      position: { ...this._position },
      lookAt: { ...this._lookAt },
      lastSpeedMps: this._lastSpeed,
    };
  }
}
