import {
  BaseEngine, boxGeometry, cylinderGeometry, sphereGeometry, latheGeometry,
  prismGeometry, gridGeometry, transformGeometry, makePart, specSize,
  specColor, seededRandom, LOD_INDEX, normalizeLod,
} from '../core/engine-base.js';

// 家具・設備: Primitive合成、可動部（引き出し・扉）は別部品
export class FurnitureEngine extends BaseEngine {
  constructor() {
    super('furniture', {
      kinds: ['table', 'chair', 'shelf', 'counter', 'cabinet', 'bench', 'furniture'],
      params: ['shelves', 'drawers'],
      defaultSize: { width: 1.2, height: 0.75, depth: 0.7 },
    });
  }

  buildParts(spec, lod) {
    if (Array.isArray(spec.parts) && spec.parts.length) return super.buildParts(spec, lod);
    const size = specSize(spec, this._defaultSize);
    const s = [1, 2, 4][LOD_INDEX[lod]];
    const color = specColor(spec, 'body', '#7c5338');
    const parts = [];
    const add = (id, geom, offset, opts = {}) => parts.push(makePart(id,
      transformGeometry(geom, { offset }), { color, material: 'wood', ...opts }));
    if (spec.kind === 'chair') {
      add('seat', boxGeometry(size.width, 0.06, size.depth, s), [0, size.height * 0.62, 0]);
      add('back', boxGeometry(size.width, size.height * 0.38, 0.05, s), [0, size.height * 0.82, -size.depth / 2]);
      const slats = [0, 2, 4][LOD_INDEX[lod]];
      for (let i = 0; i < slats; i += 1) {
        add(`slat-${i + 1}`, boxGeometry(size.width * 0.9, 0.05, 0.03, 1),
          [0, size.height * (0.7 + 0.09 * i), -size.depth / 2 + 0.04]);
      }
    } else if (spec.kind === 'shelf' || spec.kind === 'cabinet') {
      add('side-left', boxGeometry(0.05, size.height, size.depth, s), [-size.width / 2, size.height / 2, 0]);
      add('side-right', boxGeometry(0.05, size.height, size.depth, s), [size.width / 2, size.height / 2, 0]);
      add('back', boxGeometry(size.width, size.height, 0.04, s), [0, size.height / 2, -size.depth / 2]);
      const shelves = Number(spec.params?.shelves ?? [1, 3, 5][LOD_INDEX[lod]]);
      for (let i = 0; i <= shelves; i += 1) {
        add(`shelf-${i + 1}`, boxGeometry(size.width, 0.04, size.depth, s),
          [0, (size.height * i) / shelves, 0]);
      }
      if (spec.kind === 'cabinet') {
        add('door-left', boxGeometry(size.width * 0.48, size.height * 0.92, 0.04, s), [-size.width * 0.25, size.height / 2, size.depth / 2]);
        add('door-right', boxGeometry(size.width * 0.48, size.height * 0.92, 0.04, s), [size.width * 0.25, size.height / 2, size.depth / 2]);
      }
    } else {
      // table / counter / bench
      add('top', boxGeometry(size.width, 0.07, size.depth, s), [0, size.height - 0.035, 0]);
      if (spec.kind === 'counter') {
        add('front', boxGeometry(size.width, size.height * 0.9, 0.06, s), [0, size.height * 0.45, size.depth / 2]);
        const drawers = Number(spec.params?.drawers ?? [0, 2, 4][LOD_INDEX[lod]]);
        for (let i = 0; i < drawers; i += 1) {
          add(`drawer-${i + 1}`, boxGeometry(size.width * 0.2, size.height * 0.18, 0.04, s),
            [-size.width * 0.36 + size.width * 0.24 * i, size.height * 0.72, size.depth / 2 + 0.04]);
        }
      }
    }
    if (spec.kind !== 'shelf' && spec.kind !== 'cabinet') {
      const legH = spec.kind === 'chair' ? size.height * 0.62 : size.height - 0.07;
      for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        add(`leg-${lx}-${lz}`, cylinderGeometry(0.035, 0.045, legH, [5, 8, 14][LOD_INDEX[lod]], 1),
          [lx * (size.width / 2 - 0.07), legH / 2, lz * (size.depth / 2 - 0.07)]);
      }
      if (lod === 'high') {
        add('stretcher', boxGeometry(size.width * 0.85, 0.04, 0.04, 2), [0, legH * 0.25, size.depth / 2 - 0.07]);
      }
    }
    return parts;
  }
}
