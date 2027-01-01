// スポーツカー往来（フィギュアスケート⇔開拓）。
// 道路は往来経路、両エリアに駐車・乗降位置を置き、車の現在位置を保持する。
// 1999年以降は車で往来可、1960〜1998年は橋がなく徒歩のみ（車は出発側に残る）、
// 1960年未満も徒歩のみ。エリア往来は経路到着、時代移動は速度しきい値超過で
// 判定して区別する。カーナビに現在西暦・往来可否・しきい値接近を表示する。
import {
  SPEED_DWELL_MAX_MPS, SPEED_SLOW_MAX_MPS, classifySpeedBand, formatYear,
} from '../time-machine/time-travel-rules.js';

export const ROAD_EXISTS_FROM_YEAR = 1960;
export const BRIDGE_EXISTS_FROM_YEAR = 1999;

export const PARKING_SPOTS = Object.freeze({
  skate: Object.freeze({ areaId: 'skate', label: 'スケート駐車・乗降位置',
    x: -18, y: 0, z: 25.5, heading: 'east' }),
  kaitaku: Object.freeze({ areaId: 'kaitaku', label: '開拓駐車・乗降位置',
    x: 188, y: 0, z: 25.5, heading: 'west' }),
});

// 時代別の往来可否。
export function travelAvailability(year) {
  const y = Math.trunc(Number(year) || 0);
  if (y >= BRIDGE_EXISTS_FROM_YEAR) {
    return { year: y, car: true, walk: true, road: true, bridge: true,
      reason: '橋があるため車で往来できます。' };
  }
  if (y >= ROAD_EXISTS_FROM_YEAR) {
    return { year: y, car: false, walk: true, road: true, bridge: false,
      reason: '橋がないため徒歩のみです。車は出発側に残ります。' };
  }
  return { year: y, car: false, walk: true, road: false, bridge: false,
    reason: '道路も橋もないため徒歩のみです。車は出発側に残ります。' };
}

// 往来（経路到着）と時代移動（速度しきい値超過）の区別。
export function classifyMotion(speedMps) {
  const absV = Math.abs(Number(speedMps) || 0);
  const band = classifySpeedBand(absV);
  return {
    speedMps: absV, band,
    eraMovement: absV >= SPEED_DWELL_MAX_MPS, // しきい値超過で時代移動
    thresholdMps: SPEED_DWELL_MAX_MPS,
    highThresholdMps: SPEED_SLOW_MAX_MPS,
    // しきい値への接近度 0..1（カーナビ表示用）。
    thresholdApproach: Math.min(1, absV / SPEED_DWELL_MAX_MPS),
    nearThreshold: absV >= SPEED_DWELL_MAX_MPS * 0.8 && absV < SPEED_DWELL_MAX_MPS,
  };
}

export class CarTravel {
  constructor({ year = 2026 } = {}) {
    this._year = year;
    this._carAreaId = 'skate'; // 車の現在位置（保持する）
    this._playerAreaId = 'skate';
    this._speedMps = 0;
  }

  setYear(year) { this._year = Math.trunc(Number(year) || this._year); }
  setSpeed(speedMps) { this._speedMps = Number(speedMps) || 0; }
  get carAreaId() { return this._carAreaId; }
  get playerAreaId() { return this._playerAreaId; }

  carPosition() {
    return { areaId: this._carAreaId, ...PARKING_SPOTS[this._carAreaId] };
  }

  // 往来を実行する。判定は経路到着。車往来不可の時代は徒歩のみで車は残る。
  travel(toAreaId, { byCar = true } = {}) {
    if (!PARKING_SPOTS[toAreaId]) return { ok: false, reason: 'unknown_area' };
    const fromAreaId = this._playerAreaId;
    if (toAreaId === fromAreaId) {
      return { ok: true, arrived: true, mode: 'already_there',
        fromAreaId, toAreaId, carAreaId: this._carAreaId };
    }
    const availability = travelAvailability(this._year);
    if (byCar && this._carAreaId !== fromAreaId) {
      return { ok: false, reason: 'car_not_here', carAreaId: this._carAreaId,
        message: 'スポーツカーは反対側にあります。徒歩で往来してください。' };
    }
    if (byCar && !availability.car) {
      // 徒歩で到着する。車は出発側に残る。
      this._playerAreaId = toAreaId;
      return { ok: true, arrived: true, mode: 'walk', requestedMode: 'car',
        fromAreaId, toAreaId, carAreaId: this._carAreaId,
        carLeftBehind: true, availability,
        message: availability.reason };
    }
    this._playerAreaId = toAreaId;
    if (byCar) this._carAreaId = toAreaId;
    return { ok: true, arrived: true, mode: byCar ? 'car' : 'walk',
      fromAreaId, toAreaId, carAreaId: this._carAreaId,
      carLeftBehind: !byCar && this._carAreaId !== toAreaId, availability };
  }

  // カーナビ表示（現在西暦・往来可否・しきい値接近）。
  carnavi() {
    const availability = travelAvailability(this._year);
    const motion = classifyMotion(this._speedMps);
    return {
      year: this._year, yearLabel: formatYear(this._year),
      carTravelAvailable: availability.car, walkAvailable: availability.walk,
      availabilityReason: availability.reason,
      carAreaId: this._carAreaId, playerAreaId: this._playerAreaId,
      speedMps: motion.speedMps, band: motion.band,
      eraMovement: motion.eraMovement,
      thresholdMps: motion.thresholdMps,
      thresholdApproach: motion.thresholdApproach,
      nearThreshold: motion.nearThreshold,
      surfaceId: 'carnavi', cameraId: 'carnavi-front',
    };
  }

  getState() {
    return { year: this._year, carPosition: this.carPosition(),
      playerAreaId: this._playerAreaId, carnavi: this.carnavi(),
      parkingSpots: PARKING_SPOTS };
  }
}
