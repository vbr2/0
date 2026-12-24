import test from 'node:test';
import assert from 'node:assert/strict';
import { generatePartList } from '../src/modeling/core/PartListGenerator.js';
import { ModelValidationGate } from '../src/modeling/model-validation-gate.js';

const arch = { span: 8.0, yEnds: 0.45, yCenter: 1.20 };
const bridgeSpec = {
  modelId: 'kaitaku-bridge-sample', width: 8.0, height: 2.09, depth: 2.1,
  position: [29, 0, -4], published: false,
  parts: [
    { id: 'deck', geometry: 'box-instances', colors: ['#c9ad7d', '#b99a68'], params: { ...arch, rule: 'arch-planks', width: 2.0, count: 25, thickness: 0.12 } },
    { id: 'girder', geometry: 'box-instances', color: '#7a5230', params: { ...arch, rule: 'arch-beam', drop: 0.295, section: [0.18, 0.35], z: 0.92, segments: 24 } },
    { id: 'railing', geometry: 'cylinder-instances', color: '#4f3826', params: { ...arch, rule: 'arch-railing', height: 0.85, z: 0.95, posts: 9, postRadius: 0.055, railRadius: 0.04, railHeights: [0.85, 0.45], segments: 10 } },
  ],
};
const fordSpec = {
  modelId: 'kaitaku-ford-sample', width: 7.2, height: 0.22, depth: 2.8,
  position: [29, 0, 6], published: false,
  parts: [
    { id: 'stones', geometry: 'ellipsoid-instances', colors: ['#9aa0a3', '#7f868c'], params: { rule: 'stepping-stones', count: 8, xMin: -3.15, xMax: 3.15, topY: 0.22, zigzag: 0.32, radii: [[0.52, 0.17, 0.44]] } },
  ],
};

test('橋: アーチ橋面・欄干インスタンスと寸法', () => {
  const m = generatePartList(bridgeSpec);
  assert.equal(m.parts[0].instances.length, 25);
  // 中央の板が最も高く、両端が低い（放物線アーチ）
  const ys = m.parts[0].instances.map((i) => i.position[1]);
  assert.ok(ys[12] > ys[0] && ys[12] > ys[24]);
  assert.ok(Math.abs(ys[0] - ys[24]) < 0.01);
  // 欄干: 支柱9 + 桟2段×8区間 = 25
  assert.equal(m.parts[2].instances.length, 25);
  assert.equal(m.published, false);
  assert.deepEqual(generatePartList(bridgeSpec).parts[0].instances, m.parts[0].instances);
  assert.equal(new ModelValidationGate(null, 'low').validateModelData(m).ok, true);
});

test('浅瀬: 飛び石8個が東西方向に並ぶ', () => {
  const m = generatePartList(fordSpec);
  const stones = m.parts[0].instances;
  assert.equal(stones.length, 8);
  assert.ok(Math.abs(stones[0].position[0] + 3.15) < 1e-9);
  assert.ok(Math.abs(stones[7].position[0] - 3.15) < 1e-9);
  for (const s of stones) assert.ok(Math.abs(s.position[1] + s.radii[1] - 0.22) < 1e-9);
  assert.equal(m.published, false);
});

test('テクスチャ指定は拒否される', () => {
  assert.throws(() => generatePartList({ parts: [{ id: 'x', geometry: 'box-instances', textureUrl: 'a.png', params: { rule: 'explicit', instances: [] } }] }), /TEXTURE_FORBIDDEN/);
});
