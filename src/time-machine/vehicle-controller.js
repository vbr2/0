// スポーツカー走行の純粋ロジック（DOM / 描画非依存）
// 道路の定義元はフィギュアスケートエリア詳細設計書12.2節:
// 南側東西直線、中心線 Z=+24.0、X=-42.0〜+42.0、直線長84.0m、幅6.0m、
// 両端に転回部。車両位置・速度は同期対象外で端末ごとに独立に保持する
// （タイムマシン詳細設計書）。最高速度・加減速度は設計書未決のため開発用暫定値。
export const ROAD_CENTER_Z = 24.0;
export const ROAD_HALF_LENGTH_M = 42.0;
export const VEHICLE_MAX_SPEED_MPS = 15.0; // 開発用暫定値（高速帯飽和速度と一致）
export const VEHICLE_ACCEL_MPS2 = 6.0; // 開発用暫定値
export const VEHICLE_BRAKE_MPS2 = 10.0; // 開発用暫定値
export const VEHICLE_DRAG_MPS2 = 2.0; // 開発用暫定値（入力なし時の自然減速）
const LANE_OFFSET_M = 1.5; // 2車線の車線中心（道路幅6.0mの1/4）

export class VehicleController {
  constructor() {
    this.reset();
  }

  reset() {
    // 駐車位置 (16, 0, +24) 東向き（スケート詳細12.2節の初期確定配置）
    this.x = 16;
    this.direction = 1; // +1 東向き / -1 西向き（転回部で反転）
    this.speed = 0; // 進行方向への速度 m/s（前進が正・後退が負）
  }

  get position() {
    return { x: this.x, y: 0, z: ROAD_CENTER_Z + (this.direction > 0 ? LANE_OFFSET_M : -LANE_OFFSET_M) };
  }

  get headingRad() {
    return this.direction > 0 ? 0 : Math.PI;
  }

  // input: { throttle: -1..1（前進/後退）, brake: boolean }
  update(dtSec, input = {}) {
    const dt = Math.min(0.25, Math.max(0, Number(dtSec) || 0));
    if (dt === 0) return this.getState();
    const throttle = Math.max(-1, Math.min(1, Number(input.throttle) || 0));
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
    this.x += this.direction * this.speed * dt;
    // 転回部（両端）で向きを変える骨格。後退で端に達した場合も反転する。
    if (this.x > ROAD_HALF_LENGTH_M) {
      this.x = ROAD_HALF_LENGTH_M - (this.x - ROAD_HALF_LENGTH_M);
      this.direction = -1;
    } else if (this.x < -ROAD_HALF_LENGTH_M) {
      this.x = -ROAD_HALF_LENGTH_M - (this.x + ROAD_HALF_LENGTH_M);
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
    };
  }
}
