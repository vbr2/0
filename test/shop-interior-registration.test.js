import test from 'node:test';
import { resolveSharedParts } from '../src/render/shop-shared-parts.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generatePartList } from '../src/modeling/core/PartListGenerator.js';
import { ModelValidationGate } from '../src/modeling/model-validation-gate.js';
import {
  SHOP_INTERIOR_SPEC, SHOP_INTERIOR_CREATED_YEAR, SHOP_TURNTABLE_CENTER,
  buildShopInterior,
} from '../src/render/shop-interior-model.js';
import { JAPANESE_BUILDING_SPEC } from '../src/render/japanese-building-model.js';
import { buildShopScenery } from '../src/render/area-scenery.js';
import {
  CirculationWalker, TOPIC_ANCHORS, ENTRANCE_BRANCH_POINTS,
} from '../src/areas/circulation-walker.js';
import { ACOUSTIC_ZONE_IDS, judgeAcousticZone } from '../src/audio/acoustic-zones.js';
import * as THREE from '../src/vendor/three/three.module.min.js';

const readJson = (rel) => { const data = JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
  // TI-S-I15: 共有部品参照（shop-shared-parts）を解決する
  return Array.isArray(data.parts) ? { ...data, parts: resolveSharedParts(data.parts) } : data; };

test('店舗内部承認登録: 定義JSON・manifest・承認情報・エリア公開', () => {
  const def = readJson('../src/assets/models/shop-interior.json');
  assert.deepEqual(def, SHOP_INTERIOR_SPEC);
  assert.equal(def.modelId, 'shop-interior');
  assert.equal(def.published, true); // モデルとして公開（エリア公開は別判断）
  assert.equal(def.version, '2');
  assert.equal(def.createdYear, 1900);
  assert.equal(SHOP_INTERIOR_CREATED_YEAR, 1900);
  assert.equal(def.width, 10.8);
  assert.equal(def.depth, 21);
  assert.equal(def.approval.date, '2026-12-25');
  assert.equal(def.approval.approver, 'Bacon');
  assert.equal(def.approval.score, 4.0);
  const manifest = readJson('../src/assets/manifests/models-manifest.json');
  assert.equal(manifest.version, '16'); // 2026-12-27 TI-K03-01開拓景観パイプライン登録で15→16
  const entry = manifest.models.find((m) => m.modelId === 'shop-interior');
  assert.equal(entry.triangles, 15692);
  assert.equal(entry.createdYear, 1900);
  assert.equal(entry.version, '2');
  assert.equal(entry.published, true);
  assert.equal(entry.approval.score, 4.0);
  const areas = readJson('../src/config/area-registry.json');
  assert.ok(areas.areas.every((a) => a.published === true)); // 全エリア公開
});

test('店舗内部承認登録: 生成実測（30部品種・900インスタンス・15,692三角形・構造ゲート）', () => {
  const gen = generatePartList(SHOP_INTERIOR_SPEC);
  assert.equal(gen.parts.length, 30);
  assert.equal(gen.parts.reduce((s, p) => s + p.instances.length, 0), 900);
  assert.equal(gen.triangles, 15692);
  assert.ok(Math.abs(gen.bbox.min[0] - -5.47) < 1e-9);
  assert.ok(Math.abs(gen.bbox.max[0] - 5.47) < 1e-9);
  assert.ok(Math.abs(gen.bbox.max[1] - 5.85) < 1e-9);
  assert.ok(Math.abs(gen.bbox.min[2] - -18.91) < 1e-9);
  const ids = gen.parts.map((p) => p.id);
  for (const id of ['stage-turntable', 'interior-shoji-panels', 'shoji-frames', 'workbench',
    'cutting-table', 'tokonoma', 'balcony-floor', 'stairs-doma', 'stairs-rear']) {
    assert.ok(ids.includes(id), id);
  }
  assert.ok(!ids.includes('corridor-doors')); // 茶色扉は全削除済み
  const shoji = SHOP_INTERIOR_SPEC.parts.find((p) => p.id === 'interior-shoji-panels');
  const frames = SHOP_INTERIOR_SPEC.parts.find((p) => p.id === 'shoji-frames');
  assert.equal(shoji.params.instances.length, 21);
  assert.equal(frames.params.instances.length, 242);
  assert.ok(!JSON.stringify(SHOP_INTERIOR_SPEC).includes('texture')); // テクスチャ不使用
  const gate = new ModelValidationGate(null, 'low');
  assert.equal(gate.validateModelData(gen).ok, true);
  assert.equal(gate.validateModelData(gen).score, 5);
  assert.equal(gate.canPlaceInArea(gen).ok ?? gate.canPlaceInArea(gen), true);
});

test('店舗内部承認登録: 初期確定値（音響ゾーン店舗7・計10、gardenベランダ、入口枝干渉、男女位相差）', () => {
  assert.equal(ACOUSTIC_ZONE_IDS.length, 10);
  const shopZones = ['nokisaki', 'doma', 'stage', 'zashiki', 'engawa_garden', 'courtyard', 'balcony'];
  for (const id of shopZones) assert.ok(ACOUSTIC_ZONE_IDS.includes(id), id);
  assert.equal(judgeAcousticZone({ areaId: 'shop', position: { x: 0, y: 3.35, z: -18.3 }, year: 2026 }), 'balcony');
  // gardenアンカーはベランダへ移設済み（床Y=+3.35、庭園側を向く）
  assert.equal(TOPIC_ANCHORS.garden.male.y, 3.35);
  assert.equal(TOPIC_ANCHORS.garden.female.y, 3.35);
  assert.equal(TOPIC_ANCHORS.garden.male.z, -18.3);
  // 入口枝の回り舞台縁への干渉は承認経路どおり最大0.15m（初期確定値として維持）
  const distSegPoint = (a, b, p) => {
    const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz;
    const t = L2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / L2)) : 0;
    return Math.hypot(p.x - (a.x + dx * t), p.z - (a.z + dz * t));
  };
  const clearance = Math.min(...ENTRANCE_BRANCH_POINTS.slice(0, -1).map(
    (p, i) => distSegPoint(p, ENTRANCE_BRANCH_POINTS[i + 1], { x: 3.3, z: -2.9 }))) - 1.8;
  assert.ok(Math.abs(clearance - -0.15) < 1e-9, `clearance ${clearance}`);
  // 男女位相差は女性+2.0秒を維持（初期確定値）
  const w = new CirculationWalker();
  assert.equal(w.rhythmDistanceAt(12, 2.0), w.rhythmDistanceAt(14, 0));
  const poses = w.getWalkerPoses(10);
  assert.notDeepEqual([poses.male.x, poses.male.z], [poses.female.x, poses.female.z]);
});

test('日本建築外観左右反転: 内部（平面図左側=+X）と一致し寸法・三角形数不変', () => {
  const def = readJson('../src/assets/models/shop-building.json');
  assert.deepEqual(def, JAPANESE_BUILDING_SPEC);
  assert.equal(def.version, '11');
  assert.equal(def.createdYear, 1900);
  assert.equal(def.published, true);
  const gen = generatePartList(def);
  assert.equal(gen.parts.length, 40);
  assert.equal(gen.triangles, 15524);
  assert.equal(gen.bbox.min[0], -5.7);
  assert.equal(gen.bbox.max[0], 5.7);
  assert.equal(gen.bbox.max[1], 7.2);
  const part = (id) => def.parts.find((p) => p.id === id);
  const xs = (id) => part(id).params.instances.map((i) => i.position[0]);
  // 舞台・左廊下2階は平面図左（+X）、くの字階段・右廊下1階・片流れ屋根は平面図右（-X）
  assert.ok(Math.min(...xs('stage-platform')) > 0);
  assert.ok(Math.max(...xs('stairs-doma')) < 0);
  assert.ok(Math.max(...xs('lower-roof')) <= 0);
  assert.ok(part('stage-turntable').params.instances[0].position[0] > 0);
  const manifest = readJson('../src/assets/manifests/models-manifest.json');
  const entry = manifest.models.find((m) => m.modelId === 'shop-building');
  assert.equal(entry.version, '11');
  assert.equal(entry.triangles, 15524);
  assert.equal(entry.createdYear, 1900);
  const gate = new ModelValidationGate(null, 'low');
  assert.equal(gate.validateModelData(gen).ok, true);
});

test('店舗内部描画: 承認モデルGroup・回り舞台回転・2階床半透明・buildShopScenery差し替え', () => {
  assert.deepEqual(SHOP_TURNTABLE_CENTER, [3.3, 0, -2.9]);
  const interior = buildShopInterior(THREE);
  assert.equal(interior.generated.triangles, 15692);
  assert.equal(interior.getState().partKinds, 30);
  // 2階床は半透明表示（内部確認優先、形状は承認仕様のまま）
  let transparent = 0;
  interior.group.traverse((o) => {
    if (o.material?.transparent && Math.abs(o.material.opacity - 0.55) < 1e-9) transparent++;
  });
  assert.ok(transparent > 0);
  interior.update({ stagePresetIndex: 1 }, 1);
  assert.ok(Math.abs(interior.getState().turntableAngle - -Math.PI / 3) < 1e-9);
  interior.update({ stagePresetIndex: 0 }, 1);
  assert.ok(Math.abs(interior.getState().turntableAngle) < 1e-9);
  interior.dispose();

  const scenery = buildShopScenery(THREE);
  assert.equal(scenery.interior.generated.triangles, 15692);
  scenery.update({ stagePresetIndex: 2, topicTarget: 'garden' }, 1, 0);
  assert.ok(Math.abs(scenery.interior.getState().turntableAngle - -2 * Math.PI / 3) < 1e-9);
  scenery.dispose();
});
