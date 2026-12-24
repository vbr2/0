import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { attachContracts } from '../remote/operable-base.js';

// [定義元: 店舗詳細第4章初期確定座標]
export const TOPIC_ANCHORS = {
  craft_wood: {
    male: { x: -2.90, z: -0.20, y: 0, yaw: -Math.PI / 2 },
    female: { x: -2.90, z: 0.90, y: 0, yaw: -Math.PI / 2 },
  },
  craft_sew: {
    male: { x: 2.90, z: 0.90, y: 0, yaw: Math.PI / 2 },
    female: { x: 2.90, z: -0.20, y: 0, yaw: Math.PI / 2 },
  },
  welcome: {
    male: { x: -0.55, z: 1.55, y: 0, yaw: 0 },
    female: { x: 0.55, z: 1.55, y: 0, yaw: 0 },
  },
  stage: {
    male: { x: -1.85, z: -3.25, y: 0.40, yaw: Math.PI / 2 },
    female: { x: 1.85, z: -3.25, y: 0.40, yaw: -Math.PI / 2 },
  },
  zashiki: {
    male: { x: -0.55, z: -5.60, y: 0.45, yaw: Math.PI },
    female: { x: 0.55, z: -5.60, y: 0.45, yaw: Math.PI },
  },
  garden: {
    male: { x: -0.55, z: -7.65, y: 0.35, yaw: Math.PI },
    female: { x: 0.55, z: -7.65, y: 0.35, yaw: Math.PI },
  },
  idle: {
    male: { x: -0.55, z: 0.45, y: 0, yaw: 0 },
    female: { x: 0.55, z: 0.45, y: 0, yaw: 0 },
  },
};

// [定義元: 店舗詳細第6章回遊経路P1〜P10]
export const ROUTE_POINTS = [
  { x: 0, z: 0.45, y: 0 },       // P1
  { x: 2.70, z: -1.20, y: 0 },   // P2
  { x: 3.95, z: -2.00, y: 0.40 },// P3
  { x: 3.95, z: -6.30, y: 3.40 },// P4
  { x: 3.95, z: -7.65, y: 3.35 },// P5
  { x: 0, z: -7.65, y: 3.35 },   // P6
  { x: -3.95, z: -7.65, y: 3.35 },// P7
  { x: -3.95, z: -6.30, y: 3.40 },// P8
  { x: -3.95, z: -2.00, y: 0.40 },// P9
  { x: -2.70, z: -1.20, y: 0 },   // P10
];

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
    let len = 0;
    for (let i = 0; i < ROUTE_POINTS.length; i++) {
      const p1 = ROUTE_POINTS[i];
      const p2 = ROUTE_POINTS[(i + 1) % ROUTE_POINTS.length];
      const dx = p2.x - p1.x;
      const dz = p2.z - p1.z;
      const dy = p2.y - p1.y;
      len += Math.sqrt(dx * dx + dz * dz + dy * dy);
    }
    return len;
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
      const dx = p2.x - p1.x;
      const dz = p2.z - p1.z;
      const dy = p2.y - p1.y;
      const segLen = Math.sqrt(dx * dx + dz * dz + dy * dy);

      if (acc + segLen >= d || i === ROUTE_POINTS.length - 1) {
        const ratio = segLen > 0 ? (d - acc) / segLen : 0;
        return {
          x: p1.x + dx * ratio,
          z: p1.z + dz * ratio,
          y: p1.y + dy * ratio,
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
    const femaleDist = this.rhythmDistanceAt(seconds, 2.0); // 女性の位相差（開発用暫定値）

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
