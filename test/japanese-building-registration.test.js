import test from 'node:test';
import { resolveSharedParts } from '../src/render/shop-shared-parts.js';
import { placementFor } from '../src/modeling/area-placements.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generatePartList } from '../src/modeling/core/PartListGenerator.js';
import { ModelValidationGate } from '../src/modeling/model-validation-gate.js';
import {
  JAPANESE_BUILDING_SPEC, JAPANESE_BUILDING_CREATED_YEAR,
  JAPANESE_BUILDING_POSITION, buildJapaneseBuilding,
} from '../src/render/japanese-building-model.js';
import { projectEra } from '../src/time-machine/era-projector.js';
import { judgeEntrance, ENTRANCES } from '../src/areas/area-navigation.js';
import { VisibilityEvaluator } from '../src/models/visibility-evaluator.js';
import * as THREE from '../src/vendor/three/three.module.min.js';

const readJson = (rel) => { const data = JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
  // TI-S-I15: 共有部品参照（shop-shared-parts）を解決する
  return Array.isArray(data.parts) ? { ...data, parts: resolveSharedParts(data.parts) } : data; };

test('日本建築承認登録: 定義JSON・manifest・承認情報・エリア公開', () => {
  const def = readJson('../src/assets/models/shop-building.json');
  assert.deepEqual(def, JAPANESE_BUILDING_SPEC);
  assert.equal(def.modelId, 'shop-building');
  assert.equal(def.published, true);
  assert.equal(def.version, '11'); // 2026-12-25 店舗内部承認に合わせ左右反転
  assert.equal(def.createdYear, 1900);
  assert.equal(def.position, undefined); assert.deepEqual(placementFor('shop-building').position, [-27, 0, -14]);
  assert.equal(def.width, 10.8); // 土間間口
  assert.equal(def.roomWidth, 5.4);
  assert.equal(def.depth, 21);
  assert.equal(def.height, 7.2);
  assert.equal(def.eaveProjection, 1.8); // 軒の出＝中庭幅（部屋壁起点）
  assert.equal(def.approval.date, '2026-12-24');
  assert.equal(def.approval.approver, 'Bacon');
  assert.equal(def.approval.score, 4.0);
  const manifest = readJson('../src/assets/manifests/models-manifest.json');
  const entry = manifest.models.find((m) => m.modelId === 'shop-building');
  assert.equal(entry.triangles, 15524);
  assert.equal(entry.createdYear, 1900);
  assert.equal(entry.version, '11');
  assert.equal(entry.published, true);
  assert.equal(entry.approval.score, 4.0);
  const areas = readJson('../src/config/area-registry.json');
  assert.ok(areas.areas.every((a) => a.published === true));
});

test('日本建築承認登録: 生成実測（部品・三角形・bbox・構造ゲート）', () => {
  const gen = generatePartList(JAPANESE_BUILDING_SPEC);
  assert.equal(gen.parts.length, 40);
  assert.equal(gen.triangles, 15524);
  assert.equal(gen.bbox.min[0], -5.7);
  assert.equal(gen.bbox.max[0], 5.7);
  assert.equal(gen.bbox.max[1], 7.2);
  assert.ok(Math.abs(gen.bbox.min[2] - -18.91) < 1e-9);
  assert.ok(Math.abs(gen.bbox.max[2] - 2.4) < 1e-9);
  const ids = gen.parts.map((p) => p.id);
  assert.ok(ids.includes('balcony-floor'));
  assert.ok(ids.includes('balcony-railing'));
  const gate = new ModelValidationGate(null, 'low');
  assert.equal(gate.validateModelData(gen).ok, true);
  assert.equal(gate.canPlaceInArea(gen).ok ?? gate.canPlaceInArea(gen), true);
});

test('日本建築時代投影: 1900年以前は配置せず店舗入場停止、1900年以降は入場可', () => {
  assert.equal(JAPANESE_BUILDING_CREATED_YEAR, 1900);
  assert.deepEqual(JAPANESE_BUILDING_POSITION, [-27, 0, -14]);
  for (const year of [-3000, 1800, 1899]) {
    const proj = projectEra(year);
    assert.equal(proj.hasJapaneseBuilding, false, String(year));
    const judge = judgeEntrance({ areaId: 'shop', published: true, year });
    assert.equal(judge.allowed, false, String(year));
    assert.equal(judge.reason, 'era_mismatch', String(year));
  }
  for (const year of [1900, 2026]) {
    const proj = projectEra(year);
    assert.equal(proj.hasJapaneseBuilding, true, String(year));
    assert.equal(judgeEntrance({ areaId: 'shop', published: true, year }).allowed, true);
    // 未公開優先は不変
    assert.equal(judgeEntrance({ areaId: 'shop', published: false, year }).reason, 'not_published');
  }
  assert.deepEqual(ENTRANCES.shop.position, { x: -27, y: 0, z: -10 });
  assert.equal(ENTRANCES.shop.buildingFromYear, 1900);
  const vis = new VisibilityEvaluator(null);
  assert.equal(vis.isPublishable(JAPANESE_BUILDING_SPEC, { currentYear: 1899 }), false);
  assert.equal(vis.isPublishable(JAPANESE_BUILDING_SPEC, { currentYear: 1900 }), true);
});

test('日本建築描画: 本物Group生成と時代切替', () => {
  const building = buildJapaneseBuilding(THREE);
  assert.equal(building.generated.triangles, 15524);
  assert.deepEqual(building.getState(), {
    present: true, visible: true, position: [-27, 0, -14], triangles: 15524,
  });
  building.setEraState({ present: false });
  assert.equal(building.getState().visible, false);
  building.setEraState({ present: true });
  assert.equal(building.getState().visible, true);
  building.dispose();
});

test('日本建築: 壁・支柱が主屋根面から飛び出さない（2026-12-24指摘修正）', () => {
  const def = readJson('../src/assets/models/shop-building.json');
  const roofY = (x) => 7.2 - 0.45 * Math.abs(x); // 主屋根面（棟7.20・軒先X=±4.50で5.175）
  const exclude = new Set(['main-roof', 'tile-rows', 'ridge-tiles', 'gable-walls', 'eave-rafters', 'lower-roof']);
  for (const part of def.parts) {
    if (exclude.has(part.id)) continue;
    for (const inst of part.params.instances) {
      if (!inst.size || inst.rotation) continue;
      const [x, y, z] = inst.position; const [sx, sy, sz] = inst.size;
      if (z + sz / 2 < -17.7 || z - sz / 2 > -2.0) continue; // 主屋根の範囲外
      if (x + sx / 2 <= -4.5) continue; // 片流れ屋根の下（2026-12-25左右反転で-X側）
      const xe = Math.min(Math.max(Math.abs(x - sx / 2), Math.abs(x + sx / 2)), 4.5);
      assert.ok(y + sy / 2 <= roofY(xe) + 0.02, `${part.id} x=${x} z=${z} top=${y + sy / 2} roof=${roofY(xe)}`);
    }
  }
  // 2階前側壁（Z=-2.00）は段状上端で屋根勾配以下
  const front = def.parts.find((p) => p.id === 'side-walls').params.instances
    .filter((i) => Math.abs(i.position[2] + 2) < 0.01 && i.position[1] > 4);
  assert.ok(front.length >= 8);
  for (const i of front) {
    const xe = Math.min(Math.max(Math.abs(i.position[0] - i.size[0] / 2), Math.abs(i.position[0] + i.size[0] / 2)), 4.5);
    if (i.position[0] + i.size[0] / 2 > -4.5) assert.ok(i.position[1] + i.size[1] / 2 <= roofY(xe) + 0.02);
  }
});
