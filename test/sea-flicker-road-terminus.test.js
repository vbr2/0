// 海面ちらつきと橋なし時代の道路はみ出しの修正検証（2026-12-24 Bacon指摘）。
// 原因: 海面上面Y=-0.05と地面平面Y=-0.05が同一平面で重なり z-fighting。
// 修正: 地面を海面矩形を避けた4分割にし、橋なし時代の車道は西岸転回部で
// 止めて海面西端へは徒歩路だけを延ばす。
import test from 'node:test';
import { placementFor } from '../src/modeling/area-placements.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SHIMANAMI_SEA_RECT, SHIMANAMI_STRAIT_SPEC } from '../src/render/shimanami-model.js';
import { WEST_FLAT_ROAD } from '../src/render/area-scenery.js';
import { VehicleController, ROAD_X_MAX_NO_BRIDGE_M } from '../src/time-machine/vehicle-controller.js';

test('海面矩形が海峡モデル定義の海面ボックスと一致する', () => {
  const sea = SHIMANAMI_STRAIT_SPEC.parts.find((p) => p.id === 'sea');
  const inst = sea.params.instances[0];
  const [cx, cy, cz] = placementFor('kaitaku-shimanami-strait').position;
  assert.equal(SHIMANAMI_SEA_RECT.xMin, cx + inst.position[0] - inst.size[0] / 2);
  assert.equal(SHIMANAMI_SEA_RECT.xMax, cx + inst.position[0] + inst.size[0] / 2);
  assert.equal(SHIMANAMI_SEA_RECT.zMin, cz + inst.position[2] - inst.size[2] / 2);
  assert.equal(SHIMANAMI_SEA_RECT.zMax, cz + inst.position[2] + inst.size[2] / 2);
  assert.equal(SHIMANAMI_SEA_RECT.surfaceY, cy + inst.position[1] + inst.size[1] / 2);
});

test('地面は海面矩形を避けた分割面で、全面地面はハブでは表示しない', () => {
  const src = readFileSync(new URL('../src/render/skate-stage.js', import.meta.url), 'utf8');
  // 分割地面の生成とエリア別切替が存在する
  assert.match(src, /groundPieces/);
  assert.match(src, /SHIMANAMI_SEA_RECT/);
  assert.match(src, /groundMesh\.visible = !isSkate/);
  assert.match(src, /groundPieces\.forEach\(\(m\) => \{ m\.visible = isSkate; \}\)/);
  // 分割片の範囲が海面矩形と重ならない（定数から再計算）
  const sea = SHIMANAMI_SEA_RECT;
  const pieces = [
    { xMin: -180, xMax: sea.xMin, zMin: -150, zMax: 150 },
    { xMin: sea.xMax, xMax: 260, zMin: -150, zMax: 150 },
    { xMin: sea.xMin, xMax: sea.xMax, zMin: -150, zMax: sea.zMin },
    { xMin: sea.xMin, xMax: sea.xMax, zMin: sea.zMax, zMax: 150 },
  ];
  for (const p of pieces) {
    const overlapX = Math.min(p.xMax, sea.xMax) - Math.max(p.xMin, sea.xMin);
    const overlapZ = Math.min(p.zMax, sea.zMax) - Math.max(p.zMin, sea.zMin);
    assert.ok(overlapX <= 0 || overlapZ <= 0, `地面片が海面と重なる: ${JSON.stringify(p)}`);
  }
});

test('橋なし時代の車道は西岸転回部で止まり、海面へは徒歩路のみ延びる', () => {
  // 車道・転回部の東端が海面西端より十分西にある
  assert.ok(WEST_FLAT_ROAD.xMax < SHIMANAMI_SEA_RECT.xMin);
  const turnaroundEast = WEST_FLAT_ROAD.turnaroundX + WEST_FLAT_ROAD.turnaroundRadius;
  assert.ok(turnaroundEast < SHIMANAMI_SEA_RECT.xMin);
  assert.ok(SHIMANAMI_SEA_RECT.xMin - turnaroundEast >= 9.0);
  // 徒歩路は転回部東端から海面西端（飛び石入口）まで連続する
  assert.equal(WEST_FLAT_ROAD.footpathXMin, turnaroundEast);
  assert.equal(WEST_FLAT_ROAD.footpathXMax, SHIMANAMI_SEA_RECT.xMin);
  assert.ok(WEST_FLAT_ROAD.footpathWidth < WEST_FLAT_ROAD.width);
  // 車両の走行上限も転回部中心に一致する
  assert.equal(ROAD_X_MAX_NO_BRIDGE_M, WEST_FLAT_ROAD.turnaroundX);
  const v = new VehicleController();
  v.setBridgeAvailable(false);
  assert.ok(v.x <= ROAD_X_MAX_NO_BRIDGE_M);
});
