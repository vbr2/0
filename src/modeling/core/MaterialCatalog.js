/**
 * テクスチャ不使用の色分け・質感カタログ（3Dモデリング設計規約準拠）。
 */
export const MATERIAL_CATALOG = {
  wood: { color: '#7c5338', roughness: 0.85, metalness: 0.0 },
  foliage: { color: '#1f5f3b', roughness: 0.82, metalness: 0.0 },
  stone: { color: '#8f969e', roughness: 0.9, metalness: 0.05 },
  plaster: { color: '#e5ddd0', roughness: 0.88, metalness: 0.0 },
  metal: { color: '#9ca3af', roughness: 0.35, metalness: 0.85 },
  ice: { color: '#dbeafe', roughness: 0.15, metalness: 0.1 },
  fabric: { color: '#b45309', roughness: 0.95, metalness: 0.0 },
  accent: { color: '#38bdf8', roughness: 0.45, metalness: 0.15 },
};

export function getMaterialSpec(name) {
  const spec = MATERIAL_CATALOG[name] || MATERIAL_CATALOG.stone;
  return { ...spec }; // 常に map / texture なし
}
