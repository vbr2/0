import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  ACOUSTIC_ZONE_IDS,
  DEFAULT_ZONE_PARAMS,
  ZONE_PARAMS,
  judgeAcousticZone,
  getZoneParams,
} from '../src/audio/acoustic-zones.js';
import { AcousticZoneManager } from '../src/areas/acoustic-zone-manager.js';
import { PhysicsCore } from '../src/engine/physics-core.js';
import {
  SpatialAudioEngine,
  CHIME_FREQUENCIES_HZ,
  CHIME_INTERVAL_MS,
  CHIME_PEAK_GAIN,
  CHIME_ATTACK_SECONDS,
  CHIME_DECAY_SECONDS,
  PANNER_REF_DISTANCE,
  PANNER_ROLLOFF_FACTOR,
  pannerAttenuation,
} from '../src/audio/spatial-audio-engine.js';
import {
  LISTENER_CAMERA_RATIO,
  computeAudioListenerPose,
} from '../src/render/skate-stage.js';

test('10ゾーン判定（店舗7ゾーンは1階・2階共用、中庭・ベランダ追加）', () => {
  assert.equal(ACOUSTIC_ZONE_IDS.length, 10);
  assert.equal(judgeAcousticZone({ areaId: 'skate' }), 'skate');
  assert.equal(judgeAcousticZone({ areaId: 'kaitaku' }), 'kaitaku');
  assert.equal(judgeAcousticZone({ areaId: 'shop', position: { x: 0, y: 0, z: 8 } }), 'nokisaki');
  assert.equal(judgeAcousticZone({ areaId: 'shop', position: { x: 0, y: 3.45, z: 0 } }), 'doma');
  assert.equal(judgeAcousticZone({ areaId: 'shop', position: { x: 3.3, y: 0.66, z: -2.9 } }), 'stage');
  assert.equal(judgeAcousticZone({ areaId: 'shop', position: { x: 0, y: 3.35, z: -8 } }), 'zashiki');
  assert.equal(judgeAcousticZone({ areaId: 'shop', position: { x: 0, y: 0.35, z: -18.15 } }), 'engawa_garden');
  assert.equal(judgeAcousticZone({ areaId: 'shop', position: { x: 4.5, y: 0, z: -8 } }), 'courtyard');
  assert.equal(judgeAcousticZone({ areaId: 'shop', position: { x: 0, y: 3.35, z: -18.3 } }), 'balcony');
  assert.equal(judgeAcousticZone({ areaId: 'shop', year: 1800 }), 'shop_past');
});

test('ゾーンパラメータは10件×7値、skateはニュートラル既定', () => {
  assert.equal(Object.keys(ZONE_PARAMS).length, 10);
  for (const id of ACOUSTIC_ZONE_IDS) {
    assert.deepEqual(Object.keys(ZONE_PARAMS[id]).sort(),
      ['delayFb', 'delayMs', 'dry', 'hpHz', 'lpHz', 'rt60', 'wet']);
  }
  // 段階4でゾーン名案内（label）を追加したため、音響7値はDEFAULTと一致しlabelが付く
  const { label, ...params } = getZoneParams('skate');
  assert.deepEqual(params, DEFAULT_ZONE_PARAMS);
  assert.equal(label, 'スケートリンク');
});

test('AcousticZoneManagerのprevZone退避と復元', () => {
  const m = new AcousticZoneManager(null);
  m.applyZone('stage');
  m.applyZone('zashiki');
  assert.equal(m.getCurrentZone(), 'zashiki');
  m.restorePrevZone();
  assert.equal(m.getCurrentZone(), 'stage');
  assert.equal(m._prevZone, null);
});

test('Rapier初期化失敗時はフォールバックで静止配置', async () => {
  const pc = new PhysicsCore(null, { loader: async () => { throw new Error('load failed'); } });
  assert.equal(await pc.initialize(), 'fallback');
  pc.addBall({ id: 'b', radius: 0.5, position: { x: 1, y: 5, z: 0 } });
  pc.step(1 / 60);
  assert.equal(pc.getBodyStates().find((s) => s.id === 'b').position.y, 5);
});

test('実Rapierで球が落下・氷面接触・反発して静止する', async () => {
  const pc = new PhysicsCore(null);
  assert.equal(await pc.initialize(), 'ready');
  pc.addGround({ id: 'ice', halfExtents: { x: 20, y: 0.5, z: 20 }, position: { x: 0, y: -0.5, z: 0 }, friction: 0.02 });
  pc.addBall({ id: 'ball', radius: 0.5, position: { x: 0, y: 5, z: 0 }, restitution: 0.6 });
  let minY = Infinity;
  let bounceY = 0;
  for (let i = 0; i < 360; i++) {
    pc.step(1 / 60);
    const y = pc.getBodyStates().find((s) => s.id === 'ball').position.y;
    minY = Math.min(minY, y);
    if (i > 70) bounceY = Math.max(bounceY, y);
  }
  const finalY = pc.getBodyStates().find((s) => s.id === 'ball').position.y;
  assert.ok(minY < 0.6, `minY=${minY}`);
  assert.ok(bounceY > 0.65, `bounceY=${bounceY}`);
  assert.ok(Math.abs(finalY - 0.5) < 0.1, `finalY=${finalY}`);
});

test('同梱ライブラリの版とSHA-256が実ファイルと一致する', () => {
  const libs = JSON.parse(readFileSync(new URL('../src/config/libraries.json', import.meta.url), 'utf8'));
  const three = libs.libraries.find((l) => l.name === 'three');
  const rapier = libs.libraries.find((l) => l.name === '@dimforge/rapier3d-compat');
  assert.equal(three.version, '0.170.0');
  assert.equal(rapier.version, '0.21.0');
  for (const lib of [three, rapier]) {
    const bytes = readFileSync(new URL(`../${lib.path}`, import.meta.url));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), lib.sha256);
  }
});

test('全エリア公開', () => {
  const reg = JSON.parse(readFileSync(new URL('../src/config/area-registry.json', import.meta.url), 'utf8'));
  assert.ok(reg.areas.every((a) => a.published === true));
});

test('空間音響は初期化だけでは開始しない（自動再生なし）', () => {
  const engine = new SpatialAudioEngine(null, null);
  engine.initialize();
  assert.equal(engine.isRunning(), false);
});

// --- 空間音響チャイム用モック AudioContext ---
class MockAudioParam {
  constructor(value = 0) {
    this.value = value;
    this.calls = [];
  }
  setValueAtTime(value, time) { this.calls.push(['setValueAtTime', value, time]); this.value = value; }
  linearRampToValueAtTime(value, time) { this.calls.push(['linearRampToValueAtTime', value, time]); }
  exponentialRampToValueAtTime(value, time) { this.calls.push(['exponentialRampToValueAtTime', value, time]); }
  setTargetAtTime(value, time, tc) { this.calls.push(['setTargetAtTime', value, time, tc]); this.value = value; }
}
class MockNode {
  constructor() {
    this.connections = [];
    this.disconnected = false;
  }
  connect(node) { this.connections.push(node); }
  disconnect() { this.disconnected = true; }
}
class MockOscillator extends MockNode {
  constructor() {
    super();
    this.type = 'sine';
    this.frequency = new MockAudioParam(440);
    this.startCalls = [];
    this.stopCalls = [];
    this.onended = null;
  }
  start(when) { this.startCalls.push(when); }
  stop(when) { this.stopCalls.push(when); }
}
class MockGain extends MockNode {
  constructor() { super(); this.gain = new MockAudioParam(1); }
}
class MockPanner extends MockNode {
  constructor() {
    super();
    this.positionX = new MockAudioParam(0);
    this.positionY = new MockAudioParam(0);
    this.positionZ = new MockAudioParam(0);
  }
}
function createMockAudioContextClass(initialState) {
  const instances = [];
  class MockAudioContext {
    constructor() {
      this.state = initialState;
      this.currentTime = 10;
      this.sampleRate = 48000;
      this.destination = new MockNode();
      this.listener = {
        positionX: new MockAudioParam(0), positionY: new MockAudioParam(0), positionZ: new MockAudioParam(0),
        forwardX: new MockAudioParam(0), forwardY: new MockAudioParam(0), forwardZ: new MockAudioParam(-1),
        upX: new MockAudioParam(0), upY: new MockAudioParam(1), upZ: new MockAudioParam(0),
      };
      this.oscillators = [];
      this.gains = [];
      this.panners = [];
      this.resumeCalls = 0;
      this.suspendCalls = 0;
      instances.push(this);
    }
    async resume() { this.resumeCalls += 1; this.state = 'running'; }
    async suspend() { this.suspendCalls += 1; this.state = 'suspended'; }
    createGain() { const n = new MockGain(); this.gains.push(n); return n; }
    createOscillator() { const n = new MockOscillator(); this.oscillators.push(n); return n; }
    createPanner() { const n = new MockPanner(); this.panners.push(n); return n; }
    createBiquadFilter() { const n = new MockNode(); n.type = ''; n.frequency = new MockAudioParam(0); return n; }
    createDelay() { const n = new MockNode(); n.delayTime = new MockAudioParam(0); return n; }
    createConvolver() { const n = new MockNode(); n.buffer = null; return n; }
    createBuffer(channels, length) {
      return { getChannelData: () => new Float32Array(length) };
    }
  }
  return { MockAudioContext, instances };
}
// AudioContext とタイマーを差し替え、後始末関数と観測用オブジェクトを返す
function installAudioMocks(initialState) {
  const { MockAudioContext, instances } = createMockAudioContextClass(initialState);
  const timers = { callback: null, intervalMs: null, setCalls: 0, clearedIds: [] };
  const saved = {
    AudioContext: globalThis.AudioContext,
    setInterval: globalThis.setInterval,
    clearInterval: globalThis.clearInterval,
  };
  globalThis.AudioContext = MockAudioContext;
  globalThis.setInterval = (cb, ms) => {
    timers.callback = cb;
    timers.intervalMs = ms;
    timers.setCalls += 1;
    return 4242;
  };
  globalThis.clearInterval = (id) => { timers.clearedIds.push(id); };
  const restore = () => {
    if (saved.AudioContext === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = saved.AudioContext;
    globalThis.setInterval = saved.setInterval;
    globalThis.clearInterval = saved.clearInterval;
  };
  return { instances, timers, restore };
}

test('チャイムと距離減衰の定数が聴取位置で聞こえる水準', () => {
  assert.deepEqual([...CHIME_FREQUENCIES_HZ], [523.25, 659.25, 783.99]); // C5→E5→G5
  assert.equal(CHIME_INTERVAL_MS, 1600);
  assert.equal(CHIME_PEAK_GAIN, 0.35);
  assert.equal(PANNER_REF_DISTANCE, 2);
  assert.equal(PANNER_ROLLOFF_FACTOR, 1);
  assert.equal(LISTENER_CAMERA_RATIO, 0.2);
  // 聴取位置（注視点からカメラ方向へ20%）での初期ピークが聞こえる水準
  // 横画面: 距離約5.57m、縦画面: 約8.35m
  assert.ok(CHIME_PEAK_GAIN * pannerAttenuation(5.57) > 0.1);
  assert.ok(CHIME_PEAK_GAIN * pannerAttenuation(8.35) > 0.07);
});

test('移動で音量差と方位角差が知覚できる水準になる', () => {
  const source = { x: 0, y: 1, z: 0 };
  const elevation = 1.05;
  // 横画面（カメラ距離30）と縦画面（44）の両方で確認する
  for (const cameraDistance of [30, 44]) {
    const cameraOffset = {
      x: 0,
      y: cameraDistance * Math.cos(elevation),
      z: cameraDistance * Math.sin(elevation),
    };
    const measure = (target) => {
      const camera = {
        x: target.x + cameraOffset.x,
        y: target.y + cameraOffset.y,
        z: target.z + cameraOffset.z,
      };
      const pose = computeAudioListenerPose(target, camera);
      const dx = source.x - pose.position.x;
      const dy = source.y - pose.position.y;
      const dz = source.z - pose.position.z;
      const distance = Math.hypot(dx, dy, dz);
      // 水平面での方位角（正面=0、音源が右側で正。←移動では音源は右へ寄る）
      const fx = pose.orientation.x;
      const fz = pose.orientation.z;
      const azimuth = Math.atan2(-fz * dx + fx * dz, fx * dx + fz * dz) * 180 / Math.PI;
      return { distance, gain: CHIME_PEAK_GAIN * pannerAttenuation(distance), azimuth };
    };
    const base = measure({ x: 0, y: 0, z: 0 });
    const db = (m) => 20 * Math.log10(m.gain / base.gain);
    // 初期ピークは聞こえる水準（約0.08〜0.13）
    assert.ok(base.gain > 0.07 && base.gain < 0.14, `dist=${cameraDistance} peak=${base.gain}`);
    // ↑1回（2m近づく）で音量差2dB以上
    assert.ok(db(measure({ x: 0, y: 0, z: -2 })) >= 2, `dist=${cameraDistance} up1=${db(measure({ x: 0, y: 0, z: -2 }))}`);
    // ←1回で方位角15°近く（縦画面14.7°）以上、→1回は逆符号
    assert.ok(Math.abs(measure({ x: -2, y: 0, z: 0 }).azimuth) >= 14, `dist=${cameraDistance}`);
    assert.ok(measure({ x: -2, y: 0, z: 0 }).azimuth * measure({ x: 2, y: 0, z: 0 }).azimuth < 0);
    // ↓5回で音量差6dB以上小さく、←5回で方位角45°以上
    assert.ok(db(measure({ x: 0, y: 0, z: 10 })) <= -6, `dist=${cameraDistance}`);
    assert.ok(Math.abs(measure({ x: -10, y: 0, z: 0 }).azimuth) >= 45, `dist=${cameraDistance}`);
  }
});

test('空間音響は初期化だけではAudioContextもチャイムも作らない', () => {
  const { instances, timers, restore } = installAudioMocks('suspended');
  try {
    const engine = new SpatialAudioEngine(null, null);
    engine.initialize();
    assert.equal(engine.isRunning(), false);
    assert.equal(instances.length, 0);
    assert.equal(timers.setCalls, 0);
  } finally {
    restore();
  }
});

test('startでチャイムがC5→E5→G5とスケジュールされstopで止まる', async () => {
  for (const initialState of ['suspended', 'interrupted']) {
    const { instances, timers, restore } = installAudioMocks(initialState);
    try {
      const engine = new SpatialAudioEngine(null, null);
      engine.initialize();
      assert.equal(await engine.start(), true, initialState);
      const ctx = instances[0];
      // suspended / interrupted のどちらでも resume される（iOS対応）
      assert.equal(ctx.resumeCalls, 1, initialState);
      assert.equal(ctx.state, 'running');
      assert.equal(engine.isRunning(), true);

      // 距離減衰定数がメインパナーに効いている
      assert.equal(engine._pannerNode.refDistance, PANNER_REF_DISTANCE);
      assert.equal(engine._pannerNode.rolloffFactor, PANNER_ROLLOFF_FACTOR);

      // 最初の音（C5）がすぐスケジュールされ、タイマーは約1.6秒間隔
      assert.equal(timers.intervalMs, CHIME_INTERVAL_MS);
      assert.equal(ctx.oscillators.length, 1);
      const first = ctx.oscillators[0];
      assert.equal(first.type, 'sine');
      assert.equal(first.frequency.value, 523.25);
      assert.deepEqual(first.startCalls, [ctx.currentTime]);
      assert.deepEqual(first.stopCalls, [ctx.currentTime + CHIME_DECAY_SECONDS + 0.05]);
      // 減衰エンベロープ: 0 → ピーク → 0.0001
      const chimeGain = first.connections[0];
      assert.deepEqual(chimeGain.gain.calls, [
        ['setValueAtTime', 0, ctx.currentTime],
        ['linearRampToValueAtTime', CHIME_PEAK_GAIN, ctx.currentTime + CHIME_ATTACK_SECONDS],
        ['exponentialRampToValueAtTime', 0.0001, ctx.currentTime + CHIME_DECAY_SECONDS],
      ]);
      // sourceBus 経由（ゾーンパラメータと定位が効く経路）
      assert.deepEqual(chimeGain.connections, [engine._sourceBus]);

      // タイマー発火で E5 → G5 → C5 と順に鳴る
      timers.callback();
      timers.callback();
      timers.callback();
      assert.deepEqual(
        ctx.oscillators.map((o) => o.frequency.value),
        [523.25, 659.25, 783.99, 523.25],
      );
      assert.ok(ctx.oscillators.every((o) => o.type === 'sine'));

      // triggerNote 側のパナーも同じ距離減衰定数を使う
      assert.equal(engine.triggerNote(69, 100, { x: 0, y: 1, z: 0 }), true);
      const notePanner = ctx.panners[ctx.panners.length - 1];
      assert.equal(notePanner.refDistance, PANNER_REF_DISTANCE);
      assert.equal(notePanner.rolloffFactor, PANNER_ROLLOFF_FACTOR);

      // 割り込み後の再startは resume のみで、チャイムを二重に始めない
      ctx.state = 'interrupted';
      const oscCount = ctx.oscillators.length;
      assert.equal(await engine.start(), true);
      assert.equal(ctx.resumeCalls, 2);
      assert.equal(timers.setCalls, 1);
      assert.equal(ctx.oscillators.length, oscCount);

      // stopでタイマーと鳴動中のチャイムが止まり、以後スケジュールされない
      await engine.stop();
      assert.deepEqual(timers.clearedIds, [4242]);
      assert.equal(engine.isRunning(), false);
      assert.equal(ctx.suspendCalls, 1);
      const chimeOscs = ctx.oscillators.slice(0, 4);
      assert.ok(chimeOscs.every((o) => o.stopCalls.includes(undefined) && o.disconnected));
      const afterStop = ctx.oscillators.length;
      timers.callback();
      assert.equal(ctx.oscillators.length, afterStop);

      // 停止後の再startでチャイムが最初（C5）から再開する
      assert.equal(await engine.start(), true);
      assert.equal(timers.setCalls, 2);
      assert.equal(ctx.oscillators.length, afterStop + 1);
      assert.equal(ctx.oscillators[ctx.oscillators.length - 1].frequency.value, 523.25);
      await engine.stop();
      assert.deepEqual(timers.clearedIds, [4242, 4242]);
    } finally {
      restore();
    }
  }
});
