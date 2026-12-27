// スポーツカー（一体成形方式）の承認登録・走行接続の検証。
// 2026-12-24 Bacon承認（評点4.5）。駐車位置と存在開始年は初期確定値。
import test from 'node:test';
import { placementFor } from '../src/modeling/area-placements.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generatePartList } from '../src/modeling/core/PartListGenerator.js';
import { ModelValidationGate } from '../src/modeling/model-validation-gate.js';
import { SPORTS_CAR_SPEC, SPORTS_CAR, buildSportsCar, doorPhase } from '../src/render/sports-car-model.js';
import { buildHubScenery } from '../src/render/area-scenery.js';
import { VehicleController, VEHICLE_PARKING } from '../src/time-machine/vehicle-controller.js';
import { TimeMachineService } from '../src/time-machine/time-machine-service.js';
import { projectEra } from '../src/time-machine/era-projector.js';
import * as THREE from '../src/vendor/three/three.module.min.js';

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));

test('スポーツカー承認登録: 定義JSON・manifest・承認情報・初期確定値・エリア公開', () => {
  const car = readJson('../src/assets/models/sports-car.json');
  assert.deepEqual(car, SPORTS_CAR_SPEC);
  assert.equal(car.modelId, 'sports-car');
  assert.equal(car.published, true);
  assert.equal(car.version, '2');
  assert.equal(car.construction, 'unibody-boundary-split');
  assert.equal(car.position, undefined); assert.deepEqual(placementFor('sports-car').position, [-18, 0, 25.5]);
  assert.equal(car.createdYear, null); // 時代投影対象外（初期確定値）
  assert.equal(car.approval.date, '2026-12-24');
  assert.equal(car.approval.score, 4.5);
  assert.equal(car.initialDeterminedValues.parking.position[0], -18);
  const manifest = readJson('../src/assets/manifests/models-manifest.json');
  const entry = manifest.models.find((m) => m.modelId === 'sports-car');
  assert.equal(entry.triangles, 116676);
  assert.equal(entry.createdYear, null);
  assert.equal(entry.published, true);
  const areas = readJson('../src/config/area-registry.json');
  assert.ok(areas.areas.every((a) => a.published === true));
});

test('スポーツカー生成実測: 一体成形・80部品種・色・寸法・構造ゲート', () => {
  const generated = generatePartList(SPORTS_CAR_SPEC);
  assert.equal(generated.parts.length, 80);
  assert.equal(generated.triangles, 116676);
  assert.deepEqual(generated.bbox, { min: [-2.25, 0, -0.95], max: [2.25, 1.25, 0.95] });
  assert.equal(generated.unibodyStats.unmatchedFaces, 0);
  assert.ok(generated.unibodyStats.boundaryPairs.every((b) => b.maxStep === 0 && b.maxSharedVertexGap === 0));
  const byId = new Map(generated.parts.map((p) => [p.id, p]));
  assert.equal(byId.get('body-nose').color, '#C7CCD4');
  assert.equal(byId.get('windshield').opacity, 0.45);
  assert.equal(byId.get('wheel-well-fl').color, '#DC2626');
  assert.equal(byId.get('front-splitter').color, '#FACC15');
  assert.ok(byId.has('door-mirror-glass-l'));
  assert.equal(SPORTS_CAR.bridgeMarginEach, 0.85);
  const gate = new ModelValidationGate(null, 'low');
  assert.equal(gate.validateModelData(generated).ok, true);
  assert.equal(gate.canPlaceInArea(generated), true);
});

test('スポーツカー描画: ドア開閉・車輪回転・操舵', () => {
  const car = buildSportsCar(THREE);
  assert.equal(car.generated.triangles, 116676);
  assert.deepEqual(car.getState().doorOpen, { left: 0, right: 0 });
  car.setDoorOpen(1);
  assert.deepEqual(car.getState().doorOpen, { left: 1, right: 1 });
  car.setDoorOpen({ left: 0.5, right: 0 });
  assert.deepEqual(car.getState().doorOpen, { left: 0.5, right: 0 });
  car.setWheelState({ spinRad: -2.5, steerRad: 1 });
  assert.equal(car.getState().wheelSpinRad, -2.5);
  assert.equal(car.getState().steerRad, 0.45); // 最大操舵角でクランプ
  const door = SPORTS_CAR_SPEC.articulation.doors[0];
  assert.equal(doorPhase(0, door).slide, 0);
  assert.ok(doorPhase(0.5, door).slide > 0.18);
  assert.ok(doorPhase(1, door).slide < doorPhase(0.5, door).slide);
  car.dispose();
});

test('車両接続: 駐車位置・加速と西暦進行・転回・ドア自動閉鎖・車輪回転', () => {
  const v = new VehicleController();
  assert.deepEqual(v.position, { x: VEHICLE_PARKING.x, y: 0, z: 25.5 });
  // 停車時のみドアを開ける
  assert.equal(v.toggleDoors().ok, true);
  for (let i = 0; i < 30; i++) v.update(0.1, {});
  assert.equal(v.doorOpen.left, 1);
  // 発進操作で自動閉鎖し、閉まるまで発進しない
  v.update(0.1, { throttle: 1 });
  assert.equal(v.speed, 0);
  for (let i = 0; i < 30 && !v.doorsClosed; i++) v.update(0.1, { throttle: 1 });
  assert.equal(v.doorsClosed, true);
  const before = v.travelDistanceM;
  for (let i = 0; i < 20; i++) v.update(0.1, { throttle: 1, steer: 1 });
  assert.ok(v.speed > 0);
  assert.ok(v.travelDistanceM > before);
  assert.ok(v.getState().wheelSpinRad < 0);
  assert.equal(v.steerRad, 0.45);
  // 走行中はドアを開けられない
  assert.equal(v.toggleDoors().ok, false);
  // 転回部で反転する
  v.x = 195.9; v.speed = 10; v.direction = 1;
  v.update(0.1, {});
  assert.equal(v.direction, -1);
});

test('ハブ配置: 承認モデルが駐車位置に置かれ時代投影対象外', () => {
  const hub = buildHubScenery(THREE);
  const tm = new TimeMachineService(null, 2026);
  hub.update({ eraProjection: projectEra(2026), vehicle: tm.getVehicleState() }, 0, 0);
  const state = hub.getSportsCarState();
  assert.equal(state.triangles, 116676);
  assert.equal(state.partKinds, 80);
  assert.deepEqual(state.position, [-18, 0, 25.5]);
  assert.equal(state.createdYear, null);
  // 時代投影対象外のため過去でも車両は配置される（走行範囲のみ橋で制限）
  tm.setCurrentYear(1600);
  hub.update({ eraProjection: projectEra(1600), vehicle: tm.getVehicleState() }, 0, 0);
  assert.deepEqual(hub.getSportsCarState().position, [-18, 0, 25.5]);
  hub.dispose();
});
