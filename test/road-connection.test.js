// 地面道路と連続橋の接続（取付勾配）の検証。
// 段差3.00mを30.0mで緩和（勾配10%）し、車が地面道路から橋へ滑らかに入れる。
import test from 'node:test';
import assert from 'node:assert/strict';
import { WEST_APPROACH_RAMP, EAST_APPROACH_ROAD, SHIMANAMI_BRIDGE } from '../src/render/shimanami-model.js';
import {
  VehicleController, roadHeightAt, roadSlopeAt,
  WEST_RAMP, EAST_RAMP, BRIDGE_SPAN, BRIDGE_DECK_Y_M,
} from '../src/time-machine/vehicle-controller.js';
import { TimeMachineService } from '../src/time-machine/time-machine-service.js';

test('取付勾配の定数が橋・道路と一致し勾配10%以下', () => {
  assert.equal(WEST_APPROACH_RAMP.xMax, SHIMANAMI_BRIDGE.xMin);
  assert.equal(WEST_APPROACH_RAMP.yMax, SHIMANAMI_BRIDGE.deckY);
  assert.equal(WEST_APPROACH_RAMP.yMin, 0);
  assert.equal(EAST_APPROACH_ROAD.xMin, SHIMANAMI_BRIDGE.xMax);
  assert.equal(EAST_APPROACH_ROAD.yMin, SHIMANAMI_BRIDGE.deckY);
  assert.equal(EAST_APPROACH_ROAD.yMax, 0);
  for (const r of [WEST_APPROACH_RAMP, EAST_APPROACH_ROAD]) {
    assert.equal(r.xMax - r.xMin, 30.0);
    assert.ok(Math.abs(r.yMax - r.yMin) / (r.xMax - r.xMin) <= 0.10);
    assert.equal(r.centerZ, SHIMANAMI_BRIDGE.centerZ);
    assert.equal(r.width, SHIMANAMI_BRIDGE.deckWidth);
  }
  // 車両側の路面プロファイル定数と一致
  assert.deepEqual(WEST_RAMP, { xMin: WEST_APPROACH_RAMP.xMin, xMax: WEST_APPROACH_RAMP.xMax });
  assert.deepEqual(EAST_RAMP, { xMin: EAST_APPROACH_ROAD.xMin, xMax: EAST_APPROACH_ROAD.xMax });
  assert.deepEqual(BRIDGE_SPAN, { xMin: SHIMANAMI_BRIDGE.xMin, xMax: SHIMANAMI_BRIDGE.xMax });
  assert.equal(BRIDGE_DECK_Y_M, SHIMANAMI_BRIDGE.deckY);
});

test('路面高さが地面→勾配→橋面→勾配→地面と連続する（段差なし）', () => {
  assert.equal(roadHeightAt(-42), 0);
  assert.equal(roadHeightAt(-14), 0);
  assert.equal(roadHeightAt(1), 1.5); // 西側勾配の中点
  assert.equal(roadHeightAt(16), 3.0); // 橋西端＝橋面
  assert.equal(roadHeightAt(91), 3.0);
  assert.equal(roadHeightAt(166), 3.0); // 橋東端＝橋面
  assert.equal(roadHeightAt(181), 1.5); // 東側勾配の中点
  assert.equal(roadHeightAt(196), 0);
  // 接続点前後で跳びがない
  for (const x of [-14, 16, 166, 196]) {
    assert.ok(Math.abs(roadHeightAt(x + 0.01) - roadHeightAt(x - 0.01)) < 0.01, `x=${x}`);
  }
  assert.equal(roadSlopeAt(1), 0.1);
  assert.equal(roadSlopeAt(181), -0.1);
  assert.equal(roadSlopeAt(91), 0);
  // 橋なし時代は平坦
  assert.equal(roadHeightAt(16, false), 0);
  assert.equal(roadSlopeAt(1, false), 0);
});

test('車が地面道路から勾配・橋上・東側勾配を走行できる', () => {
  const v = new VehicleController();
  v.x = -30; v.direction = 1; v.speed = 10;
  const heights = [];
  for (let i = 0; i < 3000 && v.x < 195; i++) {
    v.speed = 10;
    v.update(0.1, {});
    heights.push([v.x, v.position.y]);
  }
  assert.ok(v.x >= 195);
  const at = (x) => heights.reduce((a, b) => Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a)[1];
  assert.ok(Math.abs(at(-20)) < 0.01);
  assert.ok(Math.abs(at(1) - 1.5) < 0.15);
  assert.ok(Math.abs(at(91) - 3.0) < 0.01);
  assert.ok(Math.abs(at(181) - 1.5) < 0.15);
  assert.ok(Math.abs(at(195)) < 0.15);
});

test('橋なし時代は西岸までで転回し、橋が消えたら西岸へ戻る', () => {
  const v = new VehicleController();
  v.setBridgeAvailable(false);
  v.x = 11.9; v.speed = 15; v.direction = 1;
  v.update(0.1, {});
  assert.equal(v.direction, -1);
  assert.ok(v.x <= 12);
  assert.equal(v.position.y, 0);
  // 橋上にいる状態で橋が消えたら西岸へ戻して停止
  const v2 = new VehicleController();
  v2.x = 91; v2.speed = 10;
  v2.setBridgeAvailable(false);
  assert.equal(v2.x, 12);
  assert.equal(v2.speed, 0);
});

test('現在西暦1999年を境に橋の有無が車両へ反映される', () => {
  const tm = new TimeMachineService(null, 2026);
  assert.equal(tm.getVehicleState().bridgeAvailable, true);
  assert.deepEqual(tm.getVehicleState().position, { x: -18, y: 0, z: 25.5 }); // 駐車位置は西側平坦部（初期確定値）
  tm.setCurrentYear(1998);
  assert.equal(tm.getVehicleState().bridgeAvailable, false);
  assert.equal(tm.getVehicleState().position.y, 0);
  tm.setCurrentYear(1999);
  assert.equal(tm.getVehicleState().bridgeAvailable, true);
});
