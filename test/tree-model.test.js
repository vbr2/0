import test from 'node:test';
import { placementFor } from '../src/modeling/area-placements.js';
import assert from 'node:assert/strict';
import { generatePartList, lightingCoefficient } from '../src/modeling/core/PartListGenerator.js';
import { getQualityPreset } from '../src/modeling/app/Presets.js';
import { ModelValidationGate } from '../src/modeling/model-validation-gate.js';

const spec = {
  modelId: 'skate-tree-sample', width: 4.8, height: 12.0, depth: 4.8,
  position: [22, 0.02, -22], published: false,
  parts: [
    { id: 'trunk', geometry: 'cylinder', color: '#5c3a21', emissiveIntensity: 0, params: { radius: 0.28, height: 0.9, centerY: 0.45, segments: 16 } },
    { id: 'foliage', geometry: 'layered-cone', color: '#1f5a38', emissiveIntensity: 0, params: { layers: 13, baseRadius: 2.4, topRadius: 0.35, baseY: 0.55, layerHeight: 1.35, layerStep: 0.82, segments: 24 } },
    { id: 'garland-bulbs', geometry: 'sphere-instances', color: '#ffd27d', emissive: '#ffd27d', emissiveIntensity: 1.2, params: { rule: 'spiral', count: 420, ballRadius: 0.07, turns: 5.5, yMin: 0.9, yMax: 10.6, surfaceOffset: 0.02, ballTriangles: 36 } },
    { id: 'ornaments', geometry: 'sphere-instances', color: '#ff6b6b', colors: ['#ff6b6b', '#7dd3fc'], emissive: 'instance-color', emissiveIntensity: 1.0, params: { rule: 'surface-scatter', count: 110, ballRadiusMin: 0.16, ballRadiusMax: 0.22, yMin: 1.0, yMax: 10.4, ballTriangles: 80 } },
    { id: 'star', geometry: 'star', color: '#fff3b0', emissive: '#fff3b0', emissiveIntensity: 1.6, params: { points: 8, outerRadius: 0.55, innerRatio: 0.42, thickness: 0.12, centerY: 11.45 } },
  ],
};

test('部品リスト生成器: 5部品・寸法・三角形数', () => {
  const m = generatePartList(spec);
  assert.equal(m.parts.length, 5);
  assert.equal(m.triangles, 24668);
  assert.ok(Math.abs(m.bbox.max[1] - 12.0) < 1e-9);
  assert.ok(Math.abs((m.bbox.max[0] - m.bbox.min[0]) - 4.8) < 0.01);
  assert.equal(m.published, false);
  // 決定的再生成
  assert.deepEqual(generatePartList(spec).parts[3].instances, m.parts[3].instances);
});

test('Presets上限は定義元area_limitsと一致', () => {
  assert.equal(getQualityPreset('high').maxObjectsPerArea, 800);
  assert.equal(getQualityPreset('high').maxTrianglesPerArea, 1200000);
  assert.equal(getQualityPreset('low').maxObjectsPerArea, 400);
  assert.equal(getQualityPreset('low').maxTrianglesPerArea, 500000);
});

test('構造ゲート通過と点灯係数', () => {
  const m = generatePartList(spec);
  assert.equal(new ModelValidationGate(null, 'low').validateModelData(m).ok, true);
  assert.ok(Math.abs(lightingCoefficient({ elapsedSec: 0.6 }) - 1) < 1e-9);
  assert.ok(Math.abs(lightingCoefficient({ elapsedSec: 1.8 }) - 0.75) < 1e-9);
  assert.ok(Math.abs(lightingCoefficient({ elapsedSec: 0.6, cc11: 0 }) - 0.7) < 1e-9);
  assert.ok(Math.abs(lightingCoefficient({ elapsedSec: 0.6, cc11: 1 }) - 1.3) < 1e-9);
});

import fs from 'node:fs';
import { SKATE_TREE_SPEC, treeLightingCoefficient } from '../src/render/skate-tree-model.js';

test('承認済みツリー登録: 定義JSON・manifest・配置・エリア公開', () => {
  const def = JSON.parse(fs.readFileSync(new URL('../src/assets/models/skate-tree.json', import.meta.url), 'utf8'));
  assert.deepEqual(def, SKATE_TREE_SPEC);
  assert.equal(def.modelId, 'skate-tree');
  assert.equal(def.published, true);
  assert.equal(def.position, undefined); assert.deepEqual(placementFor('skate-tree').position, [22, 0.02, -22]);
  assert.equal(def.height, 12.0);
  assert.equal(def.width, 4.8);
  assert.equal(def.approval.score, 3.5);
  const man = JSON.parse(fs.readFileSync(new URL('../src/assets/manifests/models-manifest.json', import.meta.url), 'utf8'));
  const entry = man.models.find((m) => m.modelId === 'skate-tree');
  assert.equal(entry.triangles, 24668);
  assert.equal(entry.version, '3');
  assert.equal(entry.published, true);
  const areas = JSON.parse(fs.readFileSync(new URL('../src/config/area-registry.json', import.meta.url), 'utf8'));
  assert.ok(areas.areas.every((a) => a.published === true), 'エリアpublishedは公開（2026-12-27）');
  const generated = generatePartList(def);
  assert.equal(generated.triangles, 24668);
  assert.equal(generated.parts.length, 5);
});

test('ツリー点灯係数: 消灯0・呼吸75〜100%・CC11係数乗算', () => {
  assert.equal(treeLightingCoefficient({ lit: false, elapsedSec: 0.6, ccFactor: 1.3 }), 0);
  assert.ok(Math.abs(treeLightingCoefficient({ lit: true, elapsedSec: 0.6 }) - 1) < 1e-9);
  assert.ok(Math.abs(treeLightingCoefficient({ lit: true, elapsedSec: 1.8 }) - 0.75) < 1e-9);
  // 演奏中 CC11 e=0 → 0.7、e=1 → 1.3（呼吸最大時）
  assert.ok(Math.abs(treeLightingCoefficient({ lit: true, elapsedSec: 0.6, ccFactor: 0.7 }) - 0.7) < 1e-9);
  assert.ok(Math.abs(treeLightingCoefficient({ lit: true, elapsedSec: 0.6, ccFactor: 1.3 }) - 1.3) < 1e-9);
  // 周期2.4秒
  assert.ok(Math.abs(
    treeLightingCoefficient({ lit: true, elapsedSec: 0.6 }) -
    treeLightingCoefficient({ lit: true, elapsedSec: 3.0 })) < 1e-9);
});
