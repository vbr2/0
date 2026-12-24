// 道路（全区間歩道）の承認登録・時代投影の検証。
// 2026-12-24 Bacon承認（評点4.0・橋モデル差し替え・存在開始年1960年）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generatePartList } from '../src/modeling/core/PartListGenerator.js';
import { ModelValidationGate } from '../src/modeling/model-validation-gate.js';
import { SKATE_ROAD_SPEC, SKATE_ROAD, SKATE_ROAD_CREATED_YEAR, buildSkateRoad } from '../src/render/road-model.js';
import { SHIMANAMI_BRIDGE_SPEC } from '../src/render/shimanami-model.js';
import { buildHubScenery } from '../src/render/area-scenery.js';
import { projectEra } from '../src/time-machine/era-projector.js';
import { VisibilityEvaluator } from '../src/models/visibility-evaluator.js';
import * as THREE from '../src/vendor/three/three.module.min.js';

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));

test('道路承認登録: 定義JSON・manifest・承認情報・エリア未公開維持', () => {
  const road = readJson('../src/assets/models/skate-road.json');
  assert.deepEqual(road, SKATE_ROAD_SPEC);
  assert.equal(road.modelId, 'skate-road');
  assert.equal(road.published, true);
  assert.equal(road.version, '4');
  assert.equal(road.createdYear, 1960);
  assert.equal(road.approval.date, '2026-12-24');
  assert.equal(road.approval.score, 4.0);
  const manifest = readJson('../src/assets/manifests/models-manifest.json');
  const entry = manifest.models.find((m) => m.modelId === 'skate-road');
  assert.equal(entry.triangles, 7392);
  assert.equal(entry.createdYear, 1960);
  assert.equal(entry.published, true);
  const bridgeEntry = manifest.models.find((m) => m.modelId === 'kaitaku-shimanami-bridge');
  assert.equal(bridgeEntry.version, '3');
  assert.equal(bridgeEntry.triangles, 20064);
  const areas = readJson('../src/config/area-registry.json');
  assert.ok(areas.areas.every((a) => a.published === false));
});

test('道路生成実測: 全区間歩道・三角形・構造ゲート・橋上歩道', () => {
  const road = generatePartList(SKATE_ROAD_SPEC);
  assert.equal(road.parts.length, 21);
  assert.equal(road.triangles, 7392);
  assert.equal(SKATE_ROAD.sidewalkWidth, 3.0);
  assert.equal(SKATE_ROAD.bufferWidth, 1.0);
  assert.equal(SKATE_ROAD.crossSectionWidth, 14.0);
  assert.deepEqual(SKATE_ROAD.pedestrianRouteX, [-42, 214]);
  assert.equal(SKATE_ROAD.bridgeCarriagewayWidth, 3.6);
  const bridge = generatePartList(SHIMANAMI_BRIDGE_SPEC);
  assert.equal(bridge.parts.length, 52);
  assert.equal(bridge.triangles, 20064);
  assert.equal(SHIMANAMI_BRIDGE_SPEC.version, '3');
  assert.equal(SHIMANAMI_BRIDGE_SPEC.sidewalk.sidewalkWidth, 3);
  assert.equal(SHIMANAMI_BRIDGE_SPEC.sidewalk.totalWidth, 14);
  const gate = new ModelValidationGate(null, 'low');
  assert.equal(gate.validateModelData(road).ok, true);
  assert.equal(gate.validateModelData(bridge).ok, true);
});

test('道路時代投影: 1960年以前なし、1960〜1998年は西側のみ、1999年以降は全区間', () => {
  assert.equal(SKATE_ROAD_CREATED_YEAR, 1960);
  for (const year of [-3000, 1900, 1959]) {
    const proj = projectEra(year);
    assert.equal(proj.hasRoad, false, String(year));
    assert.equal(proj.hasBridge, false, String(year));
    assert.equal(proj.kaitakuEntrance, 'stepping-stones', String(year));
  }
  for (const year of [1960, 1998]) {
    const proj = projectEra(year);
    assert.equal(proj.hasRoad, true, String(year));
    assert.equal(proj.hasBridge, false, String(year));
    assert.equal(proj.kaitakuEntrance, 'stepping-stones', String(year));
  }
  for (const year of [1999, 2026]) {
    const proj = projectEra(year);
    assert.equal(proj.hasRoad, true, String(year));
    assert.equal(proj.hasBridge, true, String(year));
    assert.equal(proj.kaitakuEntrance, 'bridge', String(year));
  }
  const vis = new VisibilityEvaluator(null);
  assert.equal(vis.isPublishable(SKATE_ROAD_SPEC, { currentYear: 1959 }), false);
  assert.equal(vis.isPublishable(SKATE_ROAD_SPEC, { currentYear: 1960 }), true);
});

test('道路描画: 本物Group生成と時代切替（道路なし／橋なし／現在）', () => {
  const road = buildSkateRoad(THREE);
  assert.equal(road.generated.triangles, 7392);
  assert.deepEqual(
    (({ present, hasBridge, westVisible, approachVisible }) => ({ present, hasBridge, westVisible, approachVisible }))(road.getState()),
    { present: true, hasBridge: true, westVisible: true, approachVisible: true });
  road.setEraState({ present: true, hasBridge: false });
  assert.equal(road.getState().westVisible, true);
  assert.equal(road.getState().approachVisible, false);
  road.setEraState({ present: false, hasBridge: false });
  assert.equal(road.getState().visible, false);
  road.dispose();

  const hub = buildHubScenery(THREE);
  hub.update({ eraProjection: projectEra(2026) }, 0, 0);
  assert.equal(hub.getRoadState().approachVisible, true);
  assert.equal(hub.getRoadState().footpathVisible, false);
  hub.update({ eraProjection: projectEra(1998) }, 0, 0);
  assert.equal(hub.getRoadState().westVisible, true);
  assert.equal(hub.getRoadState().approachVisible, false);
  assert.equal(hub.getRoadState().westFlatVisible, true);
  assert.equal(hub.getRoadState().footpathVisible, true);
  assert.equal(hub.getShimanamiState().bridgeVisible, false);
  assert.equal(hub.getShimanamiState().steppingStonesVisible, true);
  hub.update({ eraProjection: projectEra(1959) }, 0, 0);
  assert.equal(hub.getRoadState().visible, false);
  assert.equal(hub.getRoadState().westFlatVisible, false);
  assert.equal(hub.getRoadState().footpathVisible, true);
  hub.dispose();
});
