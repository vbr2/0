import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import * as THREE from '../src/vendor/three/three.module.min.js';
import {
  enqueueDeferred, markHubInteractive, hubInteractiveAt, resetBootScheduleForTest,
} from '../src/engine/boot-schedule.js';
import { buildHubScenery } from '../src/render/hub-scenery.js';
import { generateSportsCar } from '../src/render/sports-car-model.js';
import { buildSkateTree } from '../src/render/skate-tree-model.js';
import { PhysicsCore } from '../src/engine/physics-core.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const readText = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('TTI段階分割: 合成ルートは系統別グループの動的importで評価する', () => {
  const html = readText('index.html');
  assert.ok(!html.includes("import './src/main.js';"), 'main.jsの静的importが残っている');
  assert.ok(html.includes('moduleGroups'), '系統別モジュールグループがない');
  for (const group of ['モデリング系', 'エリア系', '描画系']) {
    assert.ok(html.includes(group), `${group}グループがない`);
  }
  assert.ok(html.includes("await import('./src/main.js')"), '合成ルートを最後に評価していない');
  assert.ok(html.includes('markHubInteractive()'), '操作可能の合図がない');
  assert.ok(html.includes('await yieldToMain()'), '配線の細切れ化がない');
});

test('TTI段階分割: 遅延初期化スケジューラは非ブラウザで即時実行し合図を記録する', async () => {
  resetBootScheduleForTest();
  assert.equal(hubInteractiveAt(), null);
  const order = [];
  await enqueueDeferred('a', 10, () => { order.push('a'); return 1; });
  assert.deepEqual(order, ['a']);
  const at = markHubInteractive();
  assert.ok(at !== null && hubInteractiveAt() === at);
  assert.equal(markHubInteractive(), at, '合図は冪等であること');
  resetBootScheduleForTest();
});

test('TTI段階分割: 物理初期化は遅延キュー経由でも到達する', async () => {
  const physics = new PhysicsCore(null, {
    loader: async () => ({
      Vector3: class { constructor(x, y, z) { this.x = x; this.y = y; this.z = z; } },
      World: class { createRigidBody() { return {}; } createCollider() { return {}; } },
      RigidBodyDesc: { fixed: () => ({ setTranslation() { return this; } }) },
      ColliderDesc: { cuboid: () => ({ setFriction() { return this; } }) },
    }),
  });
  const status = await physics.initialize();
  assert.equal(status, 'ready');
});

test('TTI段階分割: スポーツカーは遅延構築でき配置と車両状態が維持される', () => {
  const hub = buildHubScenery(THREE, { deferCar: true });
  assert.equal(hub.isCarBuilt(), false);
  assert.equal(hub.getSportsCarState().built, false);
  assert.deepEqual(hub.getSportsCarState().position, [-18, 0, 25.5]);
  // 遅延中の車両状態は保持され、構築時に適用される
  hub.update({
    vehicle: {
      position: { x: -10, y: 0, z: 25.5 }, direction: 1, pitchRad: 0,
      doorOpen: 0, wheelSpinRad: 1.2, steerRad: 0.2,
    },
  }, 0.016, 0);
  hub.prepareCar();
  assert.equal(hub.isCarBuilt(), false, '生成だけでは描画構築しない');
  hub.ensureCar();
  assert.equal(hub.isCarBuilt(), true);
  const state = hub.getSportsCarState();
  assert.equal(state.built, true);
  assert.deepEqual(state.position, [-10, 0, 25.5]);
  let meshes = 0;
  hub.group.traverse((o) => { if (o.isMesh) meshes++; });
  assert.ok(meshes > 300, `ハブ全体のメッシュ数 ${meshes}`);
  hub.dispose();
});

test('TTI高速化: 一体成形生成の形状と境界統計は従来どおり', () => {
  const generated = generateSportsCar();
  assert.equal(generated.triangles, 116676);
  assert.equal(generated.parts.length, 80);
  // 境界統計は初回アクセス時に計算され、従来の実測値を返す
  const stats = generated.unibodyStats;
  assert.equal(stats.unmatchedFaces, 0);
  assert.ok(stats.boundaryPairs.every((b) => b.maxStep === 0 && b.maxSharedVertexGap === 0));
  assert.equal(generated.unibodyStats, stats, '統計はキャッシュされる');
});

test('TTI高速化: マテリアル共有でツリー点灯が他部品へ波及しない', () => {
  const tree = buildSkateTree(THREE);
  const materials = new Set();
  let meshes = 0;
  tree.group.traverse((o) => { if (o.isMesh) { meshes++; materials.add(o.material); } });
  assert.ok(materials.size < meshes, `共有後マテリアル ${materials.size} / メッシュ ${meshes}`);
  tree.setLighting({ lit: true, elapsedSec: 0, ccFactor: 1 });
  assert.ok(tree.getCoefficient() > 0);
  tree.setLighting({ lit: false });
  assert.equal(tree.getCoefficient(), 0);
  tree.dispose();
});
