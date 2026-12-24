import test from 'node:test';
import assert from 'node:assert/strict';
import { generatePartList } from '../src/modeling/core/PartListGenerator.js';
import { ModelValidationGate } from '../src/modeling/model-validation-gate.js';

// 海峡・小島拡張（2026-12-24）: 塔間放物線・多径間ハンガー・島円錐台・樹木円錐・複数区間飛び石
const bridgeSpec = {
  modelId: 'kaitaku-strait-bridge-sample', width: 90.0, height: 10.0, depth: 7.0,
  position: [61, 0, 24], published: false,
  parts: [
    { id: 'main-cable', geometry: 'cylinder-instances', color: '#e8ecec', params: { rule: 'cable-parabola-span', x0: -17, x1: 1, yTop: 10.0, yCenter: 5.0, z: 3.2, radius: 0.11, segmentsCount: 36, segments: 8 } },
    { id: 'hangers', geometry: 'cylinder-instances', color: '#b8bec2', params: { rule: 'hangers-span', x0: -17, x1: 1, yTop: 10.0, yCenter: 5.0, deckY: 3.0, spacing: 1.5, z: 3.2, radius: 0.045, segments: 6 } },
    { id: 'side-hangers', geometry: 'cylinder-instances', color: '#b8bec2', params: { rule: 'hangers-line', from: [-43, 3.0], to: [-17, 10.0], deckY: 3.0, spacing: 1.5, z: 3.2, radius: 0.045, segments: 6 } },
  ],
};
const straitSpec = {
  modelId: 'kaitaku-strait-islands-sample', width: 72.0, height: 1.3, depth: 140.0,
  position: [62, 0, 24], published: false,
  parts: [
    { id: 'island-rock', geometry: 'frustum-instances', color: '#7a7d78', params: { rule: 'explicit', segments: 28, instances: [{ position: [-18, 0.45, 0], size: [10, 1.5, 14], topRatio: 0.55 }] } },
    { id: 'island-trees', geometry: 'cone-instances', color: '#3e7d3a', params: { rule: 'explicit', segments: 10, instances: [{ position: [-18, 3.0, 4.6], radius: 0.85, height: 2.6 }] } },
    { id: 'stepping-stones', geometry: 'ellipsoid-instances', color: '#8a8d90', params: { rule: 'stepping-stones-ranges', ranges: [[-36, -23], [-13, -4.5], [4.5, 13], [23, 36]], spacing: 0.9, topY: 0.22, zigzag: 0.35, radii: [[0.42, 0.3, 0.36]], ballTriangles: 80 } },
  ],
};

test('海峡吊り橋: 塔間放物線・多径間ハンガー生成', () => {
  const m = generatePartList(bridgeSpec);
  assert.equal(m.parts[0].instances.length, 36);
  const ys = m.parts[0].instances.map((i) => i.position[1]);
  assert.ok(Math.min(...ys) > 5.0 && Math.min(...ys) < 5.15); // 塔間中央で最低（中央Y5.0）
  assert.ok(Math.max(...ys) > 9.5); // 塔頂付近
  assert.equal(m.parts[1].instances.length, 11); // 18m径間・1.5m間隔・両端塔を除く
  assert.ok(m.parts[2].instances.length >= 15); // 側径間直線ケーブルから
  assert.equal(m.published, false);
  assert.deepEqual(generatePartList(bridgeSpec).parts[0].instances, m.parts[0].instances);
  assert.equal(new ModelValidationGate(null, 'low').validateModelData(m).ok, true);
});

test('海峡・小島: 円錐台島・樹木円錐・複数区間飛び石50個', () => {
  const m = generatePartList(straitSpec);
  assert.equal(m.parts[0].triangles, 28 * 4);
  assert.equal(m.parts[1].triangles, 10 * 2);
  assert.equal(m.parts[2].instances.length, 50); // 15+10+10+15
  const xs = m.parts[2].instances.map((i) => i.position[0]);
  assert.ok(Math.min(...xs) >= -36 && Math.max(...xs) <= 36);
  assert.equal(m.published, false);
  assert.equal(new ModelValidationGate(null, 'low').validateModelData(m).ok, true);
});

test('海峡吊り橋: 車で渡れる幅員・取付緩和の前提値', () => {
  const carriageway = 3.6, carWidth = 1.9;
  assert.ok((carriageway - carWidth) / 2 >= 0.8); // 左右余裕0.85m
  assert.ok(3.0 / 30.0 <= 0.10); // 取付段差3.00mを30.0m以上で緩和（勾配10%以下）
});
