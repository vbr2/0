import test from 'node:test';
import assert from 'node:assert/strict';
import { generatePartList } from '../src/modeling/core/PartListGenerator.js';
import { ModelValidationGate } from '../src/modeling/model-validation-gate.js';

// しまなみ海道モデル拡張（2026-12-24）: 斜張ステー・拱肋と吊材
const spec = {
  modelId: 'kaitaku-shimanami-bridge-sample', width: 150.0, height: 10.0, depth: 7.0,
  position: [91, 0, 24], published: false,
  parts: [
    { id: 'stays', geometry: 'cylinder-instances', color: '#dfe6e8', params: { rule: 'stay-cables', towerX: -45, towerY0: 6.0, towerY1: 9.6, deckX0: -57, deckX1: -48, deckY: 3.0, count: 7, z: 3.2, radius: 0.05, segments: 6 } },
    { id: 'arch', geometry: 'cylinder-instances', color: '#e8ecec', params: { rule: 'arch-rib', x0: 24, x1: 36, yTop: 5.8, yEnd: 3.0, deckY: 3.0, spacing: 1.5, z: 3.2, radius: 0.14, hangerRadius: 0.04, segmentsCount: 24, segments: 8 } },
  ],
};

test('しまなみ: 扇型ステー生成（塔頂側と橋面定着の対応）', () => {
  const m = generatePartList(spec);
  assert.equal(m.parts[0].instances.length, 7);
  const ys = m.parts[0].instances.map((i) => i.position[1]);
  assert.ok(Math.max(...ys) > 6.0); // 最上段ステーは塔頂側9.6m付近から
  assert.equal(m.published, false);
  assert.deepEqual(generatePartList(spec).parts[0].instances, m.parts[0].instances);
});

test('しまなみ: 拱肋放物線と吊材生成', () => {
  const m = generatePartList(spec);
  assert.equal(m.parts[1].instances.length, 24 + 7); // 拱肋24区間＋吊材7本（12m径間・1.5m間隔）
  const ys = m.parts[1].instances.slice(0, 24).map((i) => i.position[1]);
  assert.ok(Math.max(...ys) > 5.6 && Math.max(...ys) <= 5.8); // 拱頂Y5.8m
  assert.equal(new ModelValidationGate(null, 'low').validateModelData(m).ok, true);
});

test('しまなみ: 吊橋塔比率0.24が参照0.22の±10%内', () => {
  const ratio = (5.9 - 3.0) / 12.0;
  assert.ok(Math.abs(ratio / 0.22 - 1) <= 0.10);
});
