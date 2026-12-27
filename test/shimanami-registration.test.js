import test from 'node:test';
import { placementFor } from '../src/modeling/area-placements.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generatePartList } from '../src/modeling/core/PartListGenerator.js';
import { ModelValidationGate } from '../src/modeling/model-validation-gate.js';
import {
  SHIMANAMI_BRIDGE_SPEC, SHIMANAMI_STRAIT_SPEC, SHIMANAMI_BRIDGE_CREATED_YEAR,
  SHIMANAMI_STRAIT, SHIMANAMI_BRIDGE, KAITAKU_WEST_BOUNDARY_X, EAST_APPROACH_ROAD,
  buildShimanami,
} from '../src/render/shimanami-model.js';
import { projectEra } from '../src/time-machine/era-projector.js';
import { judgeEntrance, ENTRANCES } from '../src/areas/area-navigation.js';
import { VisibilityEvaluator } from '../src/models/visibility-evaluator.js';
import * as THREE from '../src/vendor/three/three.module.min.js';

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));

test('しまなみ承認登録: 定義JSON・manifest・承認情報・エリア公開', () => {
  const bridge = readJson('../src/assets/models/kaitaku-shimanami-bridge.json');
  const strait = readJson('../src/assets/models/kaitaku-shimanami-strait.json');
  assert.deepEqual(bridge, SHIMANAMI_BRIDGE_SPEC);
  assert.deepEqual(strait, SHIMANAMI_STRAIT_SPEC);
  for (const def of [bridge, strait]) {
    assert.equal(def.published, true);
  }
  assert.equal(bridge.version, '4'); // 全区間歩道承認で橋上歩道追加
  assert.equal(strait.version, '3');
  for (const def of [bridge, strait]) {
    assert.equal(def.position, undefined); assert.deepEqual(placementFor(def.modelId).position, [91, 0, 24]);
    assert.equal(def.approval.date, '2026-12-24');
    assert.equal(def.approval.score, 4.0);
  }
  assert.equal(bridge.createdYear, 1999);
  assert.equal('createdYear' in strait, false); // 海峡・島は常時存在
  assert.deepEqual(bridge.bridgeTypes, ['cable-stayed', 'suspension', 'cable-stayed', 'arch', 'suspension']);
  const manifest = readJson('../src/assets/manifests/models-manifest.json');
  const byId = new Map(manifest.models.map((m) => [m.modelId, m]));
  assert.equal(byId.get('kaitaku-shimanami-bridge').triangles, 20064);
  assert.equal(byId.get('kaitaku-shimanami-bridge').createdYear, 1999);
  assert.equal(byId.get('kaitaku-shimanami-bridge').published, true);
  assert.equal(byId.get('kaitaku-shimanami-strait').triangles, 16044);
  assert.equal(byId.get('kaitaku-shimanami-strait').published, true);
  const areas = readJson('../src/config/area-registry.json');
  assert.ok(areas.areas.every((a) => a.published === true));
});

test('しまなみ承認登録: 生成実測（部品・三角形・bbox・飛び石68個・構造ゲート）', () => {
  const bridge = generatePartList(SHIMANAMI_BRIDGE_SPEC);
  const strait = generatePartList(SHIMANAMI_STRAIT_SPEC);
  assert.equal(bridge.parts.length, 52);
  assert.equal(bridge.triangles, 20064);
  assert.deepEqual(bridge.bbox.min, [-76, 0, -7]);
  assert.deepEqual(bridge.bbox.max, [76, 10, 7]);
  assert.equal(strait.parts.length, 11);
  assert.equal(strait.triangles, 16044);
  assert.equal(strait.parts.find((p) => p.id === 'stepping-stones').instances.length, 68);
  assert.equal(strait.parts.find((p) => p.id === 'settlement-walls').instances.length, 36);
  const gate = new ModelValidationGate(null, 'low');
  assert.equal(gate.validateModelData(bridge).ok, true);
  assert.equal(gate.validateModelData(strait).ok, true);
});

test('しまなみ時代投影: 1999年以前は橋なし飛び石、1999年以降は橋あり', () => {
  assert.equal(SHIMANAMI_BRIDGE_CREATED_YEAR, 1999);
  for (const year of [-3000, 1800, 1998]) {
    const proj = projectEra(year);
    assert.equal(proj.hasBridge, false, String(year));
    assert.equal(proj.kaitakuEntrance, 'stepping-stones', String(year));
    assert.ok(proj.visibleIds.includes('shimanami-strait'), String(year)); // 海峡・島は常時
  }
  for (const year of [1999, 2026]) {
    const proj = projectEra(year);
    assert.equal(proj.hasBridge, true, String(year));
    assert.equal(proj.kaitakuEntrance, 'bridge', String(year));
    assert.ok(proj.visibleIds.includes('shimanami-strait'), String(year));
  }
  // 開拓入口は公開状態で両時代とも入場可、未公開優先は不変
  for (const year of [1800, 1998, 1999, 2026]) {
    assert.equal(judgeEntrance({ areaId: 'kaitaku', published: true, year }).allowed, true);
    assert.equal(judgeEntrance({ areaId: 'kaitaku', published: false, year }).allowed, false);
  }
  assert.deepEqual(ENTRANCES.kaitaku.position, { x: 16, y: 0, z: 24 });
  const vis = new VisibilityEvaluator(null);
  assert.equal(vis.isPublishable(SHIMANAMI_BRIDGE_SPEC, { currentYear: 1998 }), false);
  assert.equal(vis.isPublishable(SHIMANAMI_BRIDGE_SPEC, { currentYear: 1999 }), true);
  assert.equal(vis.isPublishable(SHIMANAMI_STRAIT_SPEC, { currentYear: -3000 }), true);
});

test('しまなみ配置・道路接続: 海峡130m・橋150m・東側取付道路・開拓西境界', () => {
  assert.deepEqual(SHIMANAMI_STRAIT, { width: 130.0, xMin: 26, xMax: 156, islandsX: [46, 76, 106, 136] });
  assert.equal(SHIMANAMI_BRIDGE.length, 150.0);
  assert.equal(SHIMANAMI_BRIDGE.xMax - SHIMANAMI_BRIDGE.xMin, 150.0);
  assert.equal(SHIMANAMI_BRIDGE.deckWidth, 6.0);
  assert.equal(SHIMANAMI_BRIDGE.carriagewayWidth, 3.6);
  assert.equal(SHIMANAMI_BRIDGE.centerZ, 24.0);
  assert.equal(KAITAKU_WEST_BOUNDARY_X, 156);
  assert.deepEqual(EAST_APPROACH_ROAD, { xMin: 166, xMax: 196, centerZ: 24.0, width: 6.0, yMin: 3.0, yMax: 0 });
  // 車で渡れる前提: 車幅1.90m・左右余裕各0.85m・橋面勾配0%
  assert.equal(SHIMANAMI_BRIDGE_SPEC.vehicle.width, 1.9);
  assert.ok(Math.abs((3.6 - 1.9) / 2 - 0.85) < 1e-9);
  assert.equal(SHIMANAMI_BRIDGE_SPEC.vehicle.deckGradePercent, 0);
});

test('しまなみ描画: 本物Group生成と橋／飛び石の時代切替', () => {
  const shimanami = buildShimanami(THREE);
  assert.equal(shimanami.steppingStoneCount, 68);
  assert.equal(shimanami.bridgeGenerated.triangles, 20064);
  assert.equal(shimanami.straitGenerated.triangles, 16044);
  assert.deepEqual(shimanami.getState(), { hasBridge: true, bridgeVisible: true, steppingStonesVisible: false });
  shimanami.setEraState({ hasBridge: false });
  assert.deepEqual(shimanami.getState(), { hasBridge: false, bridgeVisible: false, steppingStonesVisible: true });
  shimanami.setEraState({ hasBridge: true });
  assert.deepEqual(shimanami.getState(), { hasBridge: true, bridgeVisible: true, steppingStonesVisible: false });
  shimanami.dispose();
});
