// 景観モジュールの互換再輸出。起動経路は hub-scenery のみを静的に読み、
// 開拓・店舗は入場時に kaitaku-scenery / shop-scenery を遅延読み込みする。
export { buildHubScenery, WEST_FLAT_ROAD } from './hub-scenery.js';
export { buildKaitakuScenery, GRASS_GRID, grassCellKeys, grassMeshKeyForCell } from './kaitaku-scenery.js';
export { buildShopScenery } from './shop-scenery.js';
