import {
  BaseEngine, boxGeometry, cylinderGeometry, sphereGeometry, latheGeometry,
  prismGeometry, gridGeometry, transformGeometry, makePart, specSize,
  specColor, seededRandom, LOD_INDEX, normalizeLod,
} from '../core/engine-base.js';

// 建物: 壁・屋根・開口部（建具を別部品）・床。軽量外観/詳細/空間アーチ/街並み
export class BuildingEngine extends BaseEngine {
  constructor() {
    super('building', {
      kinds: ['house', 'lodge', 'shop-space', 'arch-space', 'city', 'lisbon', 'building'],
      params: ['floors', 'roofForm', 'windowCount', 'buildingCount'],
      defaultSize: { width: 7.28, height: 5.6, depth: 5.46 },
    });
  }

  _house(spec, lod, size, offsetX = 0, suffix = '') {
    const s = [1, 2, 4][LOD_INDEX[lod]];
    const wallH = size.height * 0.68;
    const roofH = size.height - wallH;
    const body = specColor(spec, 'body', '#e5ddd0');
    const roofColor = specColor(spec, 'roof', '#8a4b3a');
    const parts = [];
    const add = (id, geom, opts) => parts.push(makePart(`${id}${suffix}`,
      transformGeometry(geom, { offset: [offsetX, 0, 0] }), opts));
    // 4面の壁（前面は開口部を避けて左右・上部に分割し、建具をはめ込む）
    const t = 0.15;
    add('wall-back', transformGeometry(boxGeometry(size.width, wallH, t, s), { offset: [0, wallH / 2, -size.depth / 2] }), { color: body, material: 'plaster' });
    add('wall-left', transformGeometry(boxGeometry(t, wallH, size.depth, s), { offset: [-size.width / 2, wallH / 2, 0] }), { color: body, material: 'plaster' });
    add('wall-right', transformGeometry(boxGeometry(t, wallH, size.depth, s), { offset: [size.width / 2, wallH / 2, 0] }), { color: body, material: 'plaster' });
    const doorW = Math.min(1.0, size.width * 0.22); const doorH = Math.min(2.0, wallH * 0.72);
    const sideW = (size.width - doorW) / 2;
    add('wall-front-left', transformGeometry(boxGeometry(sideW, wallH, t, s), { offset: [-(doorW / 2 + sideW / 2), wallH / 2, size.depth / 2] }), { color: body, material: 'plaster' });
    add('wall-front-right', transformGeometry(boxGeometry(sideW, wallH, t, s), { offset: [doorW / 2 + sideW / 2, wallH / 2, size.depth / 2] }), { color: body, material: 'plaster' });
    add('wall-front-top', transformGeometry(boxGeometry(doorW, wallH - doorH, t, s), { offset: [0, doorH + (wallH - doorH) / 2, size.depth / 2] }), { color: body, material: 'plaster' });
    add('door', transformGeometry(boxGeometry(doorW * 0.92, doorH, 0.06, s), { offset: [0, doorH / 2, size.depth / 2] }), { color: specColor(spec, 'door', '#6b4a2f'), material: 'wood' });
    add('floor', transformGeometry(boxGeometry(size.width, 0.12, size.depth, s), { offset: [0, 0.06, 0] }), { color: '#9a7a56', material: 'wood' });
    add('roof', transformGeometry(prismGeometry(size.width, roofH, size.depth, s), { offset: [0, wallH, 0] }), { color: roofColor, material: 'ceramic' });
    const windows = Number(spec.params?.windowCount ?? [0, 2, 4][LOD_INDEX[lod]]);
    for (let i = 0; i < windows; i += 1) {
      const x = windows === 1 ? size.width * 0.28 : -size.width * 0.32 + (size.width * 0.64 * i) / Math.max(1, windows - 1);
      if (Math.abs(x) < doorW * 0.8) continue;
      add(`window-${i + 1}`, transformGeometry(boxGeometry(0.7, 0.9, 0.05, s), { offset: [x, wallH * 0.58, size.depth / 2 + 0.03] }), { color: '#bcd8e8', material: 'ice' });
      add(`window-frame-${i + 1}`, transformGeometry(boxGeometry(0.82, 0.08, 0.07, 1), { offset: [x, wallH * 0.58 + 0.49, size.depth / 2 + 0.03] }), { material: 'wood' });
    }
    if (lod === 'high') {
      add('chimney', transformGeometry(boxGeometry(0.45, roofH * 1.1, 0.45, 2), { offset: [size.width * 0.28, wallH + roofH * 0.75, 0] }), { color: '#9a5a4a', material: 'ceramic' });
      add('eaves', transformGeometry(boxGeometry(size.width, 0.08, size.depth, 2), { offset: [0, wallH + 0.02, 0] }), { color: roofColor, material: 'wood' });
    }
    return parts;
  }

  buildParts(spec, lod) {
    if (Array.isArray(spec.parts) && spec.parts.length) return super.buildParts(spec, lod);
    const size = specSize(spec, this._defaultSize);
    if (spec.kind === 'city' || spec.kind === 'lisbon') {
      const count = Number(spec.params?.buildingCount ?? [3, 6, 12][LOD_INDEX[lod]]);
      const rand = seededRandom(spec.seed ?? 11);
      const parts = [];
      const unitW = size.width / count;
      for (let i = 0; i < count; i += 1) {
        const h = size.height * (0.55 + rand() * 0.45);
        parts.push(...this._house(spec, lod,
          { width: unitW * 0.92, height: h, depth: size.depth * (0.7 + rand() * 0.3) },
          -size.width / 2 + unitW * (i + 0.5), `-${i + 1}`));
      }
      // 坂道（街並みの基盤）
      const slope = transformGeometry(boxGeometry(size.width, 0.15, size.depth * 1.3, [2, 4, 8][LOD_INDEX[lod]]),
        { offset: [0, -0.08, size.depth * 0.2], rotateZ: 0.03 });
      parts.push(makePart('slope', slope, { color: '#8f969e', material: 'stone' }));
      return parts;
    }
    if (spec.kind === 'arch-space' || spec.kind === 'shop-space') {
      const parts = this._house(spec, lod, size);
      const archSeg = [4, 8, 16][LOD_INDEX[lod]];
      for (let i = 0; i < archSeg; i += 1) {
        const a = (i / (archSeg - 1)) * Math.PI;
        const segPart = transformGeometry(boxGeometry(size.width * 0.16, 0.18, 0.18, 1), {
          offset: [Math.cos(a) * size.width * 0.36, size.height * 0.45 + Math.sin(a) * size.height * 0.34, size.depth / 2 + 0.25],
          rotateZ: a + Math.PI / 2,
        });
        parts.push(makePart(`arch-${i + 1}`, segPart, { color: specColor(spec, 'accent', '#c0392b'), material: 'metal' }));
      }
      return parts;
    }
    return this._house(spec, lod, size);
  }
}
