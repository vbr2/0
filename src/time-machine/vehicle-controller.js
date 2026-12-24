// スポーツカー走行の純粋ロジック（DOM / 描画非依存）
// 道路の定義元はフィギュアスケートエリア詳細設計書12.2節:
// 南側東西直線、中心線 Z=+24.0、X=-42.0〜+42.0、直線長84.0m、幅6.0m、
// 両端に転回部。車両位置・速度は同期対象外で端末ごとに独立に保持する
// （タイムマシン詳細設計書）。最高速度・加減速度は設計書未決のため開発用暫定値。
export const ROAD_CENTER_Z = 24.0;
export const ROAD_HALF_LENGTH_M = 42.0; // 旧・地面道路のみの範囲（西端転回部X=-42）
// しまなみ連続橋（1999年以降）への接続。橋面Y=3.00m、取付勾配は東西とも
// 30.0mで段差3.00mを緩和（勾配10%）。定数は shimanami-model.js と一致させる。
export const BRIDGE_DECK_Y_M = 3.0;
export const WEST_RAMP = { xMin: -14, xMax: 16 };
export const BRIDGE_SPAN = { xMin: 16, xMax: 166 };
export const EAST_RAMP = { xMin: 166, xMax: 196 };
export const ROAD_X_MIN_M = -42.0;
export const ROAD_X_MAX_WITH_BRIDGE_M = 196.0; // 東側取付道路東端（転回部）
export const ROAD_X_MAX_NO_BRIDGE_M = 12.0; // 橋なし時代は西岸転回部（中心X=12）まで。海面西端X=26へは徒歩路のみ

// 路面高さ。橋なし時代は地面道路のみ（Y=0）。
export function roadHeightAt(x, bridgeAvailable = true) {
  if (!bridgeAvailable) return 0;
  if (x <= WEST_RAMP.xMin) return 0;
  if (x < WEST_RAMP.xMax) return BRIDGE_DECK_Y_M * (x - WEST_RAMP.xMin) / (WEST_RAMP.xMax - WEST_RAMP.xMin);
  if (x <= EAST_RAMP.xMin) return BRIDGE_DECK_Y_M;
  if (x < EAST_RAMP.xMax) return BRIDGE_DECK_Y_M * (EAST_RAMP.xMax - x) / (EAST_RAMP.xMax - EAST_RAMP.xMin);
  return 0;
}
// 路面勾配 dy/dx（車体のピッチ用）
export function roadSlopeAt(x, bridgeAvailable = true) {
  if (!bridgeAvailable) return 0;
  if (x > WEST_RAMP.xMin && x < WEST_RAMP.xMax) return BRIDGE_DECK_Y_M / (WEST_RAMP.xMax - WEST_RAMP.xMin);
  if (x > EAST_RAMP.xMin && x < EAST_RAMP.xMax) return -BRIDGE_DECK_Y_M / (EAST_RAMP.xMax - EAST_RAMP.xMin);
  return 0;
}
export const VEHICLE_MAX_SPEED_MPS = 15.0; // 開発用暫定値（高速帯飽和速度と一致）
export const VEHICLE_ACCEL_MPS2 = 6.0; // 開発用暫定値
export const VEHICLE_BRAKE_MPS2 = 10.0; // 開発用暫定値
export const VEHICLE_DRAG_MPS2 = 2.0; // 開発用暫定値（入力なし時の自然減速）
// スポーツカー承認登録（2026-12-24、評点4.5・一体成形方式）の初期確定値。
export const VEHICLE_PARKING = { x: -18, y: 0, z: 25.5, heading: 'east' };
export const VEHICLE_WHEEL_RADIUS_M = 0.34;
export const VEHICLE_STEER_MAX_RAD = 0.45;
export const DOOR_OPEN_SEC = 1.8;
export const DOOR_CLOSE_SEC = 1.5;
export const DOOR_OPEN_MAX_SPEED_MPS = 0.5; // 停車時のみ開閉（0.5m/s以上では開けない）
const LANE_OFFSET_M = 1.5; // 2車線の車線中心（道路幅6.0mの1/4）

export class VehicleController {
  constructor() {
    this.bridgeAvailable = true; // 現在西暦で橋が存在するか（1999年以降）
    this.reset();
  }

  // 時代切替で橋の有無を反映する。橋が消えた時点で橋上にいる場合は
  // 西岸の橋西端位置へ戻す（落下させない）。
  setBridgeAvailable(available) {
    this.bridgeAvailable = Boolean(available);
    if (!this.bridgeAvailable && this.x > ROAD_X_MAX_NO_BRIDGE_M) {
      this.x = ROAD_X_MAX_NO_BRIDGE_M;
      this.stop();
    }
  }

  get xMax() {
    return this.bridgeAvailable ? ROAD_X_MAX_WITH_BRIDGE_M : ROAD_X_MAX_NO_BRIDGE_M;
  }

  reset() {
    // 駐車位置は西側平坦部X=-18・東向き・Z=25.5を初期確定値として採用
    // （2026-12-24スポーツカー承認登録。旧・橋西端X=16配置を置き換える）。
    this.x = VEHICLE_PARKING.x;
    this.direction = 1; // +1 東向き / -1 西向き（転回部で反転）
    this.speed = 0; // 進行方向への速度 m/s（前進が正・後退が負）
    this.travelDistanceM = 0; // 前進方向の累積走行距離（車輪回転用、同期対象外）
    this.steerRad = 0; // 前輪操舵角（表示用、直線道路のため進路は変えない）
    this.doorOpen = { left: 0, right: 0 }; // バタフライドア開度0..1
    this.doorTarget = { left: 0, right: 0 };
  }

  get doorsClosed() {
    return this.doorOpen.left <= 0 && this.doorOpen.right <= 0
      && this.doorTarget.left <= 0 && this.doorTarget.right <= 0;
  }

  // ドア開閉要求。開くのは停車時（速度0.5m/s未満）のみ。
  setDoorTarget(open, side = 'both') {
    const target = open ? 1 : 0;
    if (target === 1 && Math.abs(this.speed) >= DOOR_OPEN_MAX_SPEED_MPS) {
      return { ok: false, reason: 'moving', message: '走行中はドアを開けられません（停車してください）。' };
    }
    if (side === 'both' || side === 'left') this.doorTarget.left = target;
    if (side === 'both' || side === 'right') this.doorTarget.right = target;
    return { ok: true, doorTarget: { ...this.doorTarget } };
  }

  toggleDoors() {
    const opening = this.doorTarget.left <= 0 && this.doorTarget.right <= 0;
    return this.setDoorTarget(opening, 'both');
  }

  updateDoors(dt) {
    for (const side of ['left', 'right']) {
      const cur = this.doorOpen[side];
      const target = this.doorTarget[side];
      if (cur === target) continue;
      const rate = dt / (target > cur ? DOOR_OPEN_SEC : DOOR_CLOSE_SEC);
      this.doorOpen[side] = target > cur ? Math.min(target, cur + rate) : Math.max(target, cur - rate);
    }
  }

  get position() {
    return { x: this.x, y: roadHeightAt(this.x, this.bridgeAvailable), z: ROAD_CENTER_Z + (this.direction > 0 ? LANE_OFFSET_M : -LANE_OFFSET_M) };
  }

  get headingRad() {
    return this.direction > 0 ? 0 : Math.PI;
  }

  // input: { throttle: -1..1（前進/後退）, brake: boolean, steer: -1..1 }
  update(dtSec, input = {}) {
    const dt = Math.min(0.25, Math.max(0, Number(dtSec) || 0));
    if (dt === 0) return this.getState();
    let throttle = Math.max(-1, Math.min(1, Number(input.throttle) || 0));
    // ドア開放中は発進しない。発進操作時は自動で閉鎖完了してから発進する。
    if (throttle !== 0 && !this.doorsClosed) {
      this.doorTarget.left = 0;
      this.doorTarget.right = 0;
      throttle = 0;
    }
    this.updateDoors(dt);
    if (this.doorOpen.left > 0 || this.doorOpen.right > 0) throttle = 0;
    // 前輪操舵（表示用）。入力が無ければ中立へ戻る。
    if (input.steer != null) {
      const steer = Math.max(-1, Math.min(1, Number(input.steer) || 0));
      this.steerRad = steer * VEHICLE_STEER_MAX_RAD;
    } else if (this.steerRad !== 0) {
      const dec = VEHICLE_STEER_MAX_RAD * dt / 0.4;
      this.steerRad = Math.abs(this.steerRad) <= dec ? 0 : this.steerRad - Math.sign(this.steerRad) * dec;
    }
    if (input.brake) {
      const dec = VEHICLE_BRAKE_MPS2 * dt;
      this.speed = Math.abs(this.speed) <= dec ? 0 : this.speed - Math.sign(this.speed) * dec;
    } else if (throttle !== 0) {
      this.speed += throttle * VEHICLE_ACCEL_MPS2 * dt;
    } else if (this.speed !== 0) {
      const dec = VEHICLE_DRAG_MPS2 * dt;
      this.speed = Math.abs(this.speed) <= dec ? 0 : this.speed - Math.sign(this.speed) * dec;
    }
    this.speed = Math.max(-VEHICLE_MAX_SPEED_MPS, Math.min(VEHICLE_MAX_SPEED_MPS, this.speed));
    this.travelDistanceM += this.speed * dt;
    this.x += this.direction * this.speed * dt;
    // 転回部（両端）で向きを変える骨格。後退で端に達した場合も反転する。
    if (this.x > this.xMax) {
      this.x = this.xMax - (this.x - this.xMax);
      this.direction = -1;
    } else if (this.x < ROAD_X_MIN_M) {
      this.x = ROAD_X_MIN_M - (this.x - ROAD_X_MIN_M);
      this.direction = 1;
    }
    return this.getState();
  }

  stop() {
    this.speed = 0;
    return this.getState();
  }

  getState() {
    return {
      position: this.position,
      headingRad: this.headingRad,
      direction: this.direction,
      speedMps: this.speed,
      bridgeAvailable: this.bridgeAvailable,
      roadSlope: roadSlopeAt(this.x, this.bridgeAvailable),
      travelDistanceM: this.travelDistanceM,
      wheelSpinRad: -this.travelDistanceM / VEHICLE_WHEEL_RADIUS_M,
      steerRad: this.steerRad,
      doorOpen: { ...this.doorOpen },
      doorTarget: { ...this.doorTarget },
      doorsClosed: this.doorsClosed,
    };
  }
}
