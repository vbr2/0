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

export class CirculationWalker {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._topicTarget = 'idle';
    this._totalRouteLength = this._calcTotalRouteLength();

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
    const beatDuration = 0.5; // 1拍の秒数 (例: 120BPM = 0.5s/beat)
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
  getWalkerPoses(seconds) {
    const maleDist = this.rhythmDistanceAt(seconds, 0);
    const femaleDist = this.rhythmDistanceAt(seconds, 2.0); // 女性の位相差+2.0秒（初期確定値、2026-12-25承認）

    const malePos = this.positionAt(maleDist);
    const femalePos = this.positionAt(femaleDist);

    // 話題アンカーが指定されている場合は、アンカー位置を優先・適用することも可能
    const anchor = TOPIC_ANCHORS[this._topicTarget] || TOPIC_ANCHORS.idle;

    return {
      topicTarget: this._topicTarget,
      male: { ...malePos, yaw: anchor.male.yaw },
      female: { ...femalePos, yaw: anchor.female.yaw },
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
