import test from 'node:test';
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

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));

test('日本建築承認登録: 定義JSON・manifest・承認情報・エリア未公開維持', () => {
  const def = readJson('../src/assets/models/shop-building.json');
  assert.deepEqual(def, JAPANESE_BUILDING_SPEC);
  assert.equal(def.modelId, 'shop-building');
  assert.equal(def.published, true);
  assert.equal(def.version, '8');
  assert.equal(def.createdYear, 1900);
  assert.deepEqual(def.position, [-27, 0, -14]);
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
  assert.equal(entry.triangles, 15380);
  assert.equal(entry.createdYear, 1900);
  assert.equal(entry.version, '8');
  assert.equal(entry.published, true);
  assert.equal(entry.approval.score, 4.0);
  const areas = readJson('../src/config/area-registry.json');
  assert.ok(areas.areas.every((a) => a.published === false));
});

test('日本建築承認登録: 生成実測（部品・三角形・bbox・構造ゲート）', () => {
  const gen = generatePartList(JAPANESE_BUILDING_SPEC);
  assert.equal(gen.parts.length, 40);
  assert.equal(gen.triangles, 15380);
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
    const judge = judgeEntrance({ areaId: 'shop', published: false, devEntry: true, year });
    assert.equal(judge.allowed, false, String(year));
    assert.equal(judge.reason, 'era_mismatch', String(year));
  }
  for (const year of [1900, 2026]) {
    const proj = projectEra(year);
    assert.equal(proj.hasJapaneseBuilding, true, String(year));
    assert.equal(judgeEntrance({ areaId: 'shop', published: false, devEntry: true, year }).allowed, true);
    // 未公開優先は不変
    assert.equal(judgeEntrance({ areaId: 'shop', published: false, devEntry: false, year }).reason, 'not_published');
  }
  assert.deepEqual(ENTRANCES.shop.position, { x: -27, y: 0, z: -10 });
  assert.equal(ENTRANCES.shop.buildingFromYear, 1900);
  const vis = new VisibilityEvaluator(null);
  assert.equal(vis.isPublishable(JAPANESE_BUILDING_SPEC, { currentYear: 1899 }), false);
  assert.equal(vis.isPublishable(JAPANESE_BUILDING_SPEC, { currentYear: 1900 }), true);
});

test('日本建築描画: 本物Group生成と時代切替', () => {
  const building = buildJapaneseBuilding(THREE);
  assert.equal(building.generated.triangles, 15380);
  assert.deepEqual(building.getState(), {
    present: true, visible: true, position: [-27, 0, -14], triangles: 15380,
  });
  building.setEraState({ present: false });
  assert.equal(building.getState().visible, false);
  building.setEraState({ present: true });
  assert.equal(building.getState().visible, true);
  building.dispose();
});
