/**
 * エリア層の配置情報（判断事項19件・3層境界、2026-12-27）。
 * モデル層JSONは配置（position/areaId）を持たず、配置は
 * src/assets/areas/placements.json（エリア層）が正本。
 * 本モジュールはその写しで、一致はテストで担保する。
 */
export const AREA_PLACEMENTS = [
  { modelId: 'skate-tree', areaId: 'skate', position: [22, 0.02, -22] },
  { modelId: 'kaitaku-music-ball', areaId: 'kaitaku', position: null },
  { modelId: 'kaitaku-shimanami-bridge', areaId: 'skate', position: [91, 0, 24] },
  { modelId: 'kaitaku-shimanami-strait', areaId: 'skate', position: [91, 0, 24] },
  { modelId: 'shop-building', areaId: 'shop', position: [-27, 0, -14] },
  { modelId: 'shop-interior', areaId: 'shop', position: null },
  { modelId: 'skate-road', areaId: 'skate', position: [0, 0, 0] },
  { modelId: 'sports-car', areaId: 'skate', position: [-18, 0, 25.5] },
  { modelId: 'kaitaku-scenery', areaId: 'kaitaku', position: [0, 0, 0] },
];
export function placementFor(modelId) {
  return AREA_PLACEMENTS.find((p) => p.modelId === modelId) || null;
}
