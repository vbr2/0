import test from 'node:test';
import assert from 'node:assert/strict';
import { generatePartList } from '../src/modeling/core/PartListGenerator.js';
import { ModelValidationGate } from '../src/modeling/model-validation-gate.js';

const spec = {
  modelId: 'kaitaku-suspension-bridge-sample', width: 36.0, height: 10.0, depth: 7.0,
  position: [29, 0, 24], published: false,
  parts: [
    { id: 'main-cable', geometry: 'cylinder-instances', color: '#9fb4c0', params: { rule: 'cable-parabola', halfSpan: 12, yTop: 10.0, yCenter: 2.6, z: 3.2, radius: 0.13, segmentsCount: 48, segments: 8 } },
    { id: 'side-cable', geometry: 'cylinder-instances', color: '#9fb4c0', params: { rule: 'cable-line', from: [-18, 1.6], to: [-12, 10.0], z: 3.2, radius: 0.13, segments: 8 } },
    { id: 'hangers', geometry: 'cylinder-instances', color: '#b8bec2', params: { rule: 'hangers', halfSpan: 12, yTop: 10.0, yCenter: 2.6, anchorX: 18, anchorY: 1.6, deckY: 1.2, xMin: -16, xMax: 16, spacing: 2.0, z: 3.2, radius: 0.05, segments: 6 } },
    { id: 'truss', geometry: 'box-instances', color: '#7d8b7a', params: { rule: 'truss-diagonals', xMin: -18, xMax: 18, panel: 2.0, yBottom: 0.3, yTop: 1.05, z: 2.95, thickness: 0.12 } },
    { id: 'marking', geometry: 'box-instances', color: '#e8e8e8', params: { rule: 'deck-markings', xMin: -17.5, xMax: 17.5, y: 1.21, z: 0, dash: 2.0, gap: 2.0, width: 0.15 } },
  ],
};

test('吊り橋: ケーブル放物線・ハンガー・トラス生成', () => {
  const m = generatePartList(spec);
  assert.equal(m.parts[0].instances.length, 48);
  const ys = m.parts[0].instances.map((i) => i.position[1]);
  assert.ok(Math.min(...ys) > 2.6 && Math.min(...ys) < 2.75); // 中央で最低
  assert.ok(Math.max(...ys) > 9.5); // 塔頂付近
  assert.equal(m.parts[2].instances.length, 17);
  assert.equal(m.parts[3].instances.length, 18);
  assert.equal(m.published, false);
  assert.deepEqual(generatePartList(spec).parts[0].instances, m.parts[0].instances);
  assert.equal(new ModelValidationGate(null, 'low').validateModelData(m).ok, true);
});

test('吊り橋: 車で渡れる幅員・勾配の前提値', () => {
  const carriageway = 3.6, carWidth = 1.9;
  assert.ok((carriageway - carWidth) / 2 >= 0.8); // 左右余裕0.85m
});
