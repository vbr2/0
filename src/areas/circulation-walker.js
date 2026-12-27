import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { attachContracts } from '../remote/operable-base.js';

// [定義元: 店舗内部要件定義書第3章・第20章（承認平面への再配置、2026-12-25承認・本登録）]
// 左右反転（第13章・AC-I12）：平面図左側=+X、平面図右側=-X。舞台は+X側、右廊下1階は-X側。
// yawは atan2(dx,dz) 規約（+Z向き=0、+X向き=π/2、-Z向き=π、-X向き=-π/2）
export const TOPIC_ANCHORS = {
  craft_wood: { // 木工作業台（土間・平面図右側 X=-4.35, Z=-1.15）前
    male: { x: -3.55, z: -0.60, y: 0, yaw: -Math.PI / 2 },
    female: { x: -3.55, z: -1.70, y: 0, yaw: -Math.PI / 2 },
  },
  craft_sew: { // 型紙裁断台（土間・平面図右側 X=-4.35, Z=-3.35）前
    male: { x: -3.55, z: -2.80, y: 0, yaw: -Math.PI / 2 },
    female: { x: -3.55, z: -3.90, y: 0, yaw: -Math.PI / 2 },
  },
  welcome: { // 土間入口前
    male: { x: 0.55, z: -0.20, y: 0, yaw: 0 },
    female: { x: -0.55, z: -0.20, y: 0, yaw: 0 },
  },
  stage: { // 回り舞台φ3.60m（中心+3.30,-2.90）上、直径線X=+3.30を挟む対向配置
    male: { x: 2.4, z: -2.90, y: 0.66, yaw: Math.PI / 2 },
    female: { x: 4.2, z: -2.90, y: 0.66, yaw: -Math.PI / 2 },
  },
  zashiki: { // 中部座敷1階（畳床Y=+0.35）
    male: { x: 0.55, z: -8.00, y: 0.35, yaw: Math.PI },
    female: { x: -0.55, z: -8.00, y: 0.35, yaw: Math.PI },
  },
  garden: { // ベランダ（床Y=+3.35、日本庭園側を向く）。旧・縁側庭園アンカーの後継
    male: { x: 0.55, z: -18.30, y: 3.35, yaw: Math.PI },
    female: { x: -0.55, z: -18.30, y: 3.35, yaw: Math.PI },
  },
  idle: { // 土間中央、舞台側を向く
    male: { x: 0.55, z: -2.90, y: 0, yaw: Math.PI / 2 },
    female: { x: -0.55, z: -2.90, y: 0, yaw: Math.PI / 2 },
  },
};

// [定義元: 店舗内部要件定義書第2章・第20章（承認一周経路、中心線水平投影55.40m）]
// 区間長は水平投影で定義し、Yは区間内で線形補間する（階段区間を含む）
export const ROUTE_POINTS = [
  { x: 1.65, z: -4.55, y: 0.60 },  // 舞台南西部（接続廊下・平面図左端）
  { x: -3.15, z: -4.55, y: 0.60 },   // 接続廊下を平面図右へ進み・右廊下前端扉前
  { x: -3.15, z: -17.25, y: 0.35 },  // 右廊下1階南下
  { x: -2.7, z: -17.25, y: 0.35 },  // 奥階段下端
  { x: 1.53, z: -17.25, y: 3.35 }, // 奥階段15段を平面図左へ上る・上端踊り場
  { x: 3.15, z: -17.25, y: 3.35 }, // 左廊下2階後端
  { x: 3.15, z: -2.45, y: 3.35 },  // 左廊下・接続を北上し前廊下・平面図左端
  { x: -4.95, z: -2.45, y: 3.35 },   // 前廊下を右端（平面図右）まで進む
  { x: -4.95, z: -4.55, y: 1.975 },  // くの字階段第1 flight南下・踊り場
  { x: -3.24, z: -4.55, y: 0.60 },   // くの字階段第2 flightを平面図左へ進み・接続廊下合流
];
export const ROUTE_SEGMENT_LENGTHS = [4.80, 12.70, 0.45, 4.23, 1.62, 14.80, 8.10, 2.10, 1.71, 4.89];
export const ROUTE_LENGTH = 55.40;

// 入口枝（主経路外、8.60m）。X=+1.65線は回り舞台・平面図右縁へ最大0.15m掛かる（初期確定値として承認経路どおり維持）
export const ENTRANCE_BRANCH_POINTS = [
  { x: 0, z: 2.40, y: 0 },
  { x: 0, z: -1.15, y: 0 },
  { x: 1.65, z: -1.15, y: 0.60 },
  { x: 1.65, z: -4.55, y: 0.60 },
];
export const ENTRANCE_BRANCH_SEGMENT_LENGTHS = [3.55, 1.65, 3.40];
export const ENTRANCE_BRANCH_LENGTH = 8.60;

// MusicXMLリズム骨格に基づくパターン（true=音符で進む, false=休符で止まる）
export const RHYTHM_PATTERN = [
  true, true, false, true, true, true, false, false,
  true, false, true, true, true, false, true, false
];

// 回遊速度の初期確定値（店舗詳細設計書第4章）: 四分音符0.60mの音価比例、
// 歩行速度0.40〜1.20m/sクランプ、男女離隔0.72m以上を各フレーム保つ。
export const WALK_SPEED = Object.freeze({ min: 0.40, max: 1.20, quarterNoteM: 0.60, bpm: 120 });
export const MIN_SEPARATION_M = 0.72;
// フレーズ（リズムパターン4周期）ごとに進行方向を反転する
export const PHRASE_CYCLES = 4;

export class CirculationWalker {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._topicTarget = 'idle';
    this._totalRouteLength = this._calcTotalRouteLength();
    this._topicPositions = null; // 話題アンカー歩行の現在位置（瞬間移動しない）

    attachContracts(this, {
      stableId: 'shop.CirculationWalker',
      className: 'CirculationWalker',
      systemId: 'shop',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {
        setTopicTarget: {
          params: [{ name: 'targetId', type: 'string', required: true }],
          handler: ({ targetId }) => this.setTopicTarget(targetId),
        },
      },
      snapshot: () => ({
        topicTarget: this._topicTarget,
      }),
    });
  }

  _calcTotalRouteLength() {
    return ROUTE_SEGMENT_LENGTHS.reduce((a, b) => a + b, 0);
  }

  /**
   * 経路上の位置を距離に基づいて算出する（折れ線等速・閉路）
   */
  positionAt(distance) {
    const d = ((distance % this._totalRouteLength) + this._totalRouteLength) % this._totalRouteLength;
    let acc = 0;
    for (let i = 0; i < ROUTE_POINTS.length; i++) {
      const p1 = ROUTE_POINTS[i];
      const p2 = ROUTE_POINTS[(i + 1) % ROUTE_POINTS.length];
      const segLen = ROUTE_SEGMENT_LENGTHS[i];
      if (acc + segLen >= d || i === ROUTE_POINTS.length - 1) {
        const ratio = segLen > 0 ? (d - acc) / segLen : 0;
        return {
          x: p1.x + (p2.x - p1.x) * ratio,
          z: p1.z + (p2.z - p1.z) * ratio,
          y: p1.y + (p2.y - p1.y) * ratio,
        };
      }
      acc += segLen;
    }
    return { ...ROUTE_POINTS[0] };
  }

  /**
   * MusicXMLリズム骨格に基づく時刻からの進行距離算出
   * 音符(true)で進み、休符(false)で止まる。男女位相差を考慮。
   * @param {number} seconds - 経過秒数
   * @param {number} phaseOffset - 位相差 (例: 男性0, 女性8拍分など)
   * @param {number} speed - 移動速度 (m/s)
   */
  rhythmDistanceAt(seconds, phaseOffset = 0, speed = 1.2) {
    speed = Math.max(WALK_SPEED.min, Math.min(WALK_SPEED.max, speed)); // 速度クランプ
    const beatDuration = 60 / WALK_SPEED.bpm; // 120BPMで1拍0.5秒、四分音符0.60m（速度1.20m/s時）
    const totalBeats = RHYTHM_PATTERN.length;
    const patternCycleTime = totalBeats * beatDuration;
    
    const adjustedSeconds = Math.max(0, seconds + phaseOffset);
    const cycleCount = Math.floor(adjustedSeconds / patternCycleTime);
    const timeInCycle = adjustedSeconds % patternCycleTime;
    
    let distanceCoveredInFullCycles = cycleCount * this._calcActiveDistanceInPattern(beatDuration, speed);
    
    let currentDistInCycle = 0;
    let accumulatedTime = 0;
    
    for (let i = 0; i < totalBeats; i++) {
      const isNote = RHYTHM_PATTERN[i];
      const stepDuration = beatDuration;
      
      if (timeInCycle <= accumulatedTime) {
        break;
      }
      
      const timeInStep = Math.min(stepDuration, timeInCycle - accumulatedTime);
      if (isNote) {
        currentDistInCycle += speed * timeInStep;
      }
      accumulatedTime += stepDuration;
    }
    
    return distanceCoveredInFullCycles + currentDistInCycle;
  }

  _calcActiveDistanceInPattern(beatDuration, speed) {
    let activeBeats = 0;
    for (const isNote of RHYTHM_PATTERN) {
      if (isNote) activeBeats += 1;
    }
    return activeBeats * beatDuration * speed;
  }

  /**
   * 男女アバターの位置と向き（姿勢）を取得する
   * @param {number} seconds
   */
  // フレーズ切れ目で方向転換する実効距離（経路上で往復する）
  _phraseDistance(rawDistance, seconds, phaseOffset) {
    const cycleTime = RHYTHM_PATTERN.length * (60 / WALK_SPEED.bpm);
    const phraseIndex = Math.floor(Math.max(0, seconds + phaseOffset) / (cycleTime * PHRASE_CYCLES));
    const phraseLength = this.rhythmDistanceAt(cycleTime * PHRASE_CYCLES, 0);
    const within = rawDistance - phraseIndex * phraseLength;
    const base = phraseIndex * phraseLength;
    // 偶数フレーズは前進、奇数フレーズは反転して戻る
    return phraseIndex % 2 === 0 ? base + within : base + (phraseLength - within);
  }

  _yawAt(distance) {
    const a = this.positionAt(distance);
    const b = this.positionAt(distance + 0.1);
    return Math.atan2(b.x - a.x, b.z - a.z);
  }

  /**
   * 男女アバターの位置と向き（姿勢）を取得する。
   * 各フレームで互いに0.72m以上の離隔を保つ（不足時は女性側の経路位置をずらす）。
   */
  getWalkerPoses(seconds) {
    const maleDist = this._phraseDistance(this.rhythmDistanceAt(seconds, 0), seconds, 0);
    let femaleDist = this._phraseDistance(this.rhythmDistanceAt(seconds, 2.0), seconds, 2.0);
    const malePos = this.positionAt(maleDist);
    let femalePos = this.positionAt(femaleDist);
    const horiz = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    if (horiz(malePos, femalePos) < MIN_SEPARATION_M) {
      // 女性の経路位置を前後へずらして離隔0.72m以上を確保する
      let found = false;
      for (let shift = 0.05; shift <= 4 && !found; shift += 0.05) {
        for (const cand of [femaleDist - shift, femaleDist + shift]) {
          const pos = this.positionAt(cand);
          if (horiz(malePos, pos) >= MIN_SEPARATION_M) {
            femaleDist = cand; femalePos = pos; found = true; break;
          }
        }
      }
    }
    return {
      topicTarget: this._topicTarget,
      male: { ...malePos, yaw: this._yawAt(maleDist) },
      female: { ...femalePos, yaw: this._yawAt(femaleDist) },
      separationM: horiz(malePos, femalePos),
    };
  }

  // 話題アンカーへ歩いて移動する（並走レーンX=±0.40mを経由し交差を避ける）。
  // dt秒進めた男女位置を返す。到達後はアンカーの向きへ向き直る。
  updateTopicWalk(dtSec) {
    const anchor = TOPIC_ANCHORS[this._topicTarget] || TOPIC_ANCHORS.idle;
    if (!this._topicPositions) {
      const idle = TOPIC_ANCHORS.idle;
      this._topicPositions = {
        male: { ...idle.male }, female: { ...idle.female },
      };
    }
    const dt = Math.max(0, Number(dtSec) || 0);
    const speed = 0.8; // 歩行速度（0.40〜1.20m/sの範囲内）
    for (const variant of ['male', 'female']) {
      const cur = this._topicPositions[variant];
      const goal = anchor[variant];
      // 経由ウェイポイント: 現在Xの符号側の並走レーン（X=±0.40m）
      const laneX = (cur.x >= 0 ? 1 : -1) * 0.40;
      const waypoint = Math.abs(cur.z - goal.z) > 0.5 && Math.abs(cur.x) > 0.6
        ? { x: laneX, z: cur.z, y: cur.y } : goal;
      const dx = waypoint.x - cur.x, dz = waypoint.z - cur.z;
      const dist = Math.hypot(dx, dz);
      const step = Math.min(dist, speed * dt);
      if (dist > 1e-6) {
        cur.x += dx / dist * step;
        cur.z += dz / dist * step;
        cur.yaw = Math.atan2(dx, dz);
      } else {
        cur.yaw = goal.yaw;
      }
      cur.y += ((goal.y || 0) - cur.y) * Math.min(1, dt * 2);
    }
    // 離隔0.72m保証（互いに押し離す）
    const m = this._topicPositions.male, f = this._topicPositions.female;
    const dx = f.x - m.x, dz = f.z - m.z;
    const dist = Math.hypot(dx, dz);
    if (dist < MIN_SEPARATION_M) {
      const push = (MIN_SEPARATION_M - dist) / 2;
      const nx = dist > 1e-6 ? dx / dist : 1, nz = dist > 1e-6 ? dz / dist : 0;
      m.x -= nx * push; m.z -= nz * push;
      f.x += nx * push; f.z += nz * push;
    }
    return {
      topicTarget: this._topicTarget,
      male: { ...m }, female: { ...f },
      separationM: Math.hypot(f.x - m.x, f.z - m.z),
      arrived: Math.hypot(anchor.male.x - m.x, anchor.male.z - m.z) < 0.05
        && Math.hypot(anchor.female.x - f.x, anchor.female.z - f.z) < 0.05,
    };
  }

  getState() { return { topicTarget: this._topicTarget, routeLength: this._totalRouteLength }; }

  setTopicTarget(targetId) {
    this._topicTarget = TOPIC_ANCHORS[targetId] ? targetId : 'idle';
    const event = {
      type: 'shop.topic-target-changed',
      sourceId: 'shop.CirculationWalker',
      targetId: this._topicTarget,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }
}
