import test from 'node:test';
import assert from 'node:assert/strict';
import { generatePartList } from '../src/modeling/core/PartListGenerator.js';
import { ModelValidationGate } from '../src/modeling/model-validation-gate.js';

// 日本建築外観拡張（2026-12-24）: 屋根プリズム prism-instances
const spec = {
  modelId: 'shop-building-exterior', width: 9.0, height: 7.2, depth: 10.5,
  position: null, published: false,
  parts: [
    { id: 'main-roof', geometry: 'prism-instances', color: '#4a5258', params: { rule: 'explicit', instances: [
      { position: [0, 6.525, -4.75], size: [9.6, 1.35, 6.7], ridgeRatio: 1 },
    ] } },
    { id: 'lower-roof', geometry: 'prism-instances', color: '#4a5258', params: { rule: 'explicit', instances: [
      { position: [0, 3.5, 0.2], size: [9.6, 1.1, 4.4], ridgeRatio: 0.55 },
      { position: [0, 3.5, 0.2], size: [1, 1, 1], ridgeRatio: 0 },
    ] } },
    { id: 'gable-wall', geometry: 'prism-instances', color: '#c2a267', params: { rule: 'explicit', instances: [
      { position: [4.42, 6.525, -4.75], size: [6.7, 1.35, 0.15], ridgeRatio: 1, rotation: [0, Math.PI / 2, 0] },
    ] } },
  ],
};

test('日本建築: 切妻・寄棟・四角錐プリズムの三角形数と棟高bbox', () => {
  const m = generatePartList(spec);
  assert.equal(m.parts[0].triangles, 8);
  assert.equal(m.parts[1].triangles, 8 + 6);
  assert.ok(Math.abs(m.bbox.max[1] - 7.2) < 1e-9); // 棟高7.20m
  assert.ok(Math.abs(m.bbox.max[0] - 4.8) < 1e-9); // 軒の出込み半幅
  assert.equal(m.published, false);
  assert.deepEqual(generatePartList(spec).parts, m.parts); // 決定的再生成
});

test('日本建築: ridgeRatio範囲外は弾き、構造ゲートを通過する', () => {
  const bad = structuredClone(spec);
  bad.parts[0].params.instances[0].ridgeRatio = 1.2;
  assert.throws(() => generatePartList(bad), /ridgeRatio/);
  assert.equal(new ModelValidationGate(null, 'low').validateModelData(generatePartList(spec)).ok, true);
});
