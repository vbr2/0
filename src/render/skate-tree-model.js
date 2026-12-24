/**
 * 巨大クリスマスツリー（承認済みモデル定義 skate-tree）の描画。
 * 仕様は src/assets/models/skate-tree.json と同一内容を保持し、
 * テストで一致を確認する（ブラウザでJSON importに依存しないため）。
 * 生産はモデリングエンジンの部品リスト生成器＋ThreeAdapter経由。
 * 承認記録: 2026-12-24 Bacon承認（評点3.5・設計寸法12.0m×4.8m維持・設計優先）。
 */
import { generatePartList, lightingCoefficient } from '../modeling/core/PartListGenerator.js';
import { ThreeAdapter } from '../modeling/core/ThreeAdapter.js';

export const SKATE_TREE_SPEC = {
  modelId: 'skate-tree',
  name: '巨大クリスマスツリー',
  type: 'prop',
  areaId: 'skate',
  version: '2',
  published: true,
  position: [22, 0.02, -22],
  width: 4.8,
  height: 12.0,
  depth: 4.8,
  createdYear: 1980,
  reference: { main: 'C 赤金伝統オーナメント', sub: 'A ウォームゴールド点灯' },
  approval: { date: '2026-12-24', score: 3.5, note: '設計寸法維持・設計優先で承認' },
  animation: { breathingMin: 0.75, breathingPeriodSec: 2.4, cc11Coefficient: '0.7+0.6e' },
  parts: [
    { id: 'trunk', geometry: 'cylinder', color: '#5c3a21', emissive: '#000000', emissiveIntensity: 0,
      params: { centerY: 0.45, height: 0.9, radius: 0.28, segments: 16 } },
    { id: 'foliage', geometry: 'layered-cone', color: '#1f5a38', emissive: '#000000', emissiveIntensity: 0, roughness: 0.9,
      params: { baseRadius: 2.4, baseY: 0.55, layerHeight: 1.35, layerStep: 0.82, layers: 13, segments: 24, topRadius: 0.35 } },
    { id: 'garland-bulbs', geometry: 'sphere-instances', color: '#ffd27d', emissive: '#ffd27d', emissiveIntensity: 1.2,
      params: { rule: 'spiral', count: 420, ballRadius: 0.07, ballSegments: [6, 4], ballTriangles: 36, turns: 5.5, yMin: 0.9, yMax: 10.6, surfaceOffset: 0.02 } },
    { id: 'ornaments', geometry: 'sphere-instances', color: '#ff6b6b', colors: ['#ff6b6b', '#7dd3fc'], emissive: 'instance-color', emissiveIntensity: 1.0,
      params: { rule: 'surface-scatter', count: 110, ballRadiusMin: 0.16, ballRadiusMax: 0.22, ballSegments: [8, 6], ballTriangles: 80, yMin: 1.0, yMax: 10.4 } },
    { id: 'star', geometry: 'star', color: '#fff3b0', emissive: '#fff3b0', emissiveIntensity: 1.6,
      params: { centerY: 11.45, innerRatio: 0.42, outerRadius: 0.55, points: 8, thickness: 0.12 } },
  ],
};

/**
 * 点灯係数。消灯（未接続・切断後）は0。
 * 点灯中は呼吸（周期2.4秒・75〜100%）×CC11係数。
 * ccFactor は演奏中の 0.7+0.6e、非演奏時は1。
 */
export function treeLightingCoefficient({ lit = false, elapsedSec = 0, ccFactor = 1 } = {}) {
  if (!lit) return 0;
  const breathing = lightingCoefficient({
    elapsedSec,
    breathingPeriodSec: SKATE_TREE_SPEC.animation.breathingPeriodSec,
    breathingMin: SKATE_TREE_SPEC.animation.breathingMin,
    cc11: null,
  });
  return breathing * ccFactor;
}

/**
 * 本物ツリーのGroupを生成する。配置は呼び出し側のラッパーが行うため
 * 返却Groupの位置は原点。setLightingで点灯・呼吸・CC11係数を反映する。
 */
export function buildSkateTree(THREE) {
  const generated = generatePartList(SKATE_TREE_SPEC);
  const adapter = new ThreeAdapter(null);
  adapter.attachThree(THREE);
  const res = adapter.addModel(generated);
  if (!res.ok) throw new Error(`skate-tree build failed: ${res.reason}`);
  const entry = adapter.getObjectEntry(SKATE_TREE_SPEC.modelId);
  const group = entry.group;
  group.position.set(0, 0, 0);

  // 部品ごとの基準emissiveIntensityを保持（葉・幹は0）
  const baseIntensity = new Map();
  for (const part of generated.parts) baseIntensity.set(part.id, part.emissiveIntensity ?? 0);
  const litMaterials = [];
  for (const mesh of entry.meshes) {
    const partId = String(mesh.name).split(':').pop();
    const base = baseIntensity.get(partId) ?? 0;
    if (base > 0 && mesh.material) litMaterials.push({ material: mesh.material, base });
  }

  let coefficient = 0;
  function setLighting({ lit = false, elapsedSec = 0, ccFactor = 1 } = {}) {
    coefficient = treeLightingCoefficient({ lit, elapsedSec, ccFactor });
    for (const { material, base } of litMaterials) {
      material.emissiveIntensity = base * coefficient;
    }
    return coefficient;
  }
  setLighting({ lit: false });

  return {
    group,
    generated,
    setLighting,
    getCoefficient: () => coefficient,
    litMaterialCount: litMaterials.length,
    dispose() {
      for (const geo of entry.geometries) geo.dispose?.();
      for (const mat of entry.materials) mat.dispose?.();
    },
  };
}
