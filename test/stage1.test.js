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
import { SpatialAudioEngine } from '../src/audio/spatial-audio-engine.js';

test('8ゾーン判定（店舗5ゾーンは1階・2階共用）', () => {
  assert.equal(ACOUSTIC_ZONE_IDS.length, 8);
  assert.equal(judgeAcousticZone({ areaId: 'skate' }), 'skate');
  assert.equal(judgeAcousticZone({ areaId: 'kaitaku' }), 'kaitaku');
  assert.equal(judgeAcousticZone({ areaId: 'shop', position: { x: 0, y: 0, z: 8 } }), 'nokisaki');
  assert.equal(judgeAcousticZone({ areaId: 'shop', position: { x: 0, y: 3.45, z: 4 } }), 'doma');
  assert.equal(judgeAcousticZone({ areaId: 'shop', position: { x: 0, y: 0, z: 0 } }), 'stage');
  assert.equal(judgeAcousticZone({ areaId: 'shop', position: { x: 0, y: 3.45, z: -4 } }), 'zashiki');
  assert.equal(judgeAcousticZone({ areaId: 'shop', position: { x: 0, y: 0, z: -8 } }), 'engawa_garden');
  assert.equal(judgeAcousticZone({ areaId: 'shop', year: 1800 }), 'shop_past');
});

test('ゾーンパラメータは8件×7値、skateはニュートラル既定', () => {
  assert.equal(Object.keys(ZONE_PARAMS).length, 8);
  for (const id of ACOUSTIC_ZONE_IDS) {
    assert.deepEqual(Object.keys(ZONE_PARAMS[id]).sort(),
      ['delayFb', 'delayMs', 'dry', 'hpHz', 'lpHz', 'rt60', 'wet']);
  }
  assert.deepEqual(getZoneParams('skate'), DEFAULT_ZONE_PARAMS);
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

test('全エリア未公開のまま', () => {
  const reg = JSON.parse(readFileSync(new URL('../src/config/area-registry.json', import.meta.url), 'utf8'));
  assert.ok(reg.areas.every((a) => a.published === false));
});

test('空間音響は初期化だけでは開始しない（自動再生なし）', () => {
  const engine = new SpatialAudioEngine(null, null);
  engine.initialize();
  assert.equal(engine.isRunning(), false);
});
