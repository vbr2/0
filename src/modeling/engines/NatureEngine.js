import {
  BaseEngine, boxGeometry, cylinderGeometry, sphereGeometry, latheGeometry,
  prismGeometry, gridGeometry, transformGeometry, makePart, specSize,
  specColor, seededRandom, LOD_INDEX, normalizeLod,
} from '../core/engine-base.js';

// 木・植物: L-System分枝・樹冠層・季節色分け・インスタンス配置
export class NatureEngine extends BaseEngine {
  constructor() {
    super('nature', {
      kinds: ['tree', 'conifer', 'birch', 'plant', 'forest', 'nature'],
      params: ['season', 'treeCount', 'branchDepth'],
      defaultSize: { width: 2.4, height: 6, depth: 2.4 },
    });
  }

  _tree(spec, lod, size, offset, suffix, rand) {
    const parts = [];
    const seasonColors = { spring: '#7fb069', summer: '#1f5f3b', autumn: '#c46a1b', winter: '#9db8a4' };
    const leaf = specColor(spec, 'leaf', seasonColors[spec.params?.season] || '#1f5f3b');
    const trunkH = size.height * 0.42;
    const trunk = transformGeometry(
      cylinderGeometry(size.width * 0.05, size.width * 0.09, trunkH, [6, 10, 16][LOD_INDEX[lod]], [1, 2, 4][LOD_INDEX[lod]]),
      { offset: [offset[0], trunkH / 2 + (offset[1] || 0), offset[2]] },
    );
    parts.push(makePart(`trunk${suffix}`, trunk, { color: '#5d4030', material: 'wood' }));
    const branches = [0, 3, 7][LOD_INDEX[lod]];
    for (let i = 0; i < branches; i += 1) {
      const a = (i / Math.max(1, branches)) * Math.PI * 2 + rand();
      const branch = transformGeometry(
        cylinderGeometry(0.015, 0.04, size.height * 0.24, 5, 1),
        {
          offset: [offset[0] + Math.cos(a) * size.width * 0.16, trunkH + size.height * 0.1, offset[2] + Math.sin(a) * size.width * 0.16],
          rotateZ: Math.cos(a) * 0.7, rotateX: -Math.sin(a) * 0.7,
        },
      );
      parts.push(makePart(`branch-${i + 1}${suffix}`, branch, { color: '#5d4030', material: 'wood' }));
    }
    if (spec.kind === 'conifer') {
      const layers = [2, 4, 7][LOD_INDEX[lod]];
      for (let i = 0; i < layers; i += 1) {
        const t = i / layers;
        const cone = transformGeometry(
          cylinderGeometry(0.01, size.width * 0.5 * (1 - t * 0.72), size.height * 0.30, [7, 12, 20][LOD_INDEX[lod]], 1),
          { offset: [offset[0], trunkH + size.height * (0.14 + t * 0.44), offset[2]] },
        );
        parts.push(makePart(`canopy-${i + 1}${suffix}`, cone, { color: leaf, material: 'foliage' }));
      }
    } else {
      const blobs = [1, 3, 6][LOD_INDEX[lod]];
      for (let i = 0; i < blobs; i += 1) {
        const a = rand() * Math.PI * 2;
        const r = size.width * (0.30 - i * 0.02);
        const blob = transformGeometry(
          sphereGeometry(r, r * 0.82, r, [7, 12, 20][LOD_INDEX[lod]], [5, 9, 14][LOD_INDEX[lod]]),
          {
            offset: [
              offset[0] + (i === 0 ? 0 : Math.cos(a) * size.width * 0.22),
              trunkH + size.height * (0.30 + (i % 3) * 0.10),
              offset[2] + (i === 0 ? 0 : Math.sin(a) * size.width * 0.22),
            ],
          },
        );
        parts.push(makePart(`canopy-${i + 1}${suffix}`, blob, { color: leaf, material: 'foliage' }));
      }
    }
    return parts;
  }

  buildParts(spec, lod) {
    if (Array.isArray(spec.parts) && spec.parts.length) return super.buildParts(spec, lod);
    const size = specSize(spec, this._defaultSize);
    const rand = seededRandom(spec.seed ?? 3);
    if (spec.kind === 'forest') {
      const count = Number(spec.params?.treeCount ?? [3, 8, 20][LOD_INDEX[lod]]);
      const parts = [];
      for (let i = 0; i < count; i += 1) {
        const groundOffset = Math.max(-2, Math.min(2, (rand() - 0.5) * 2));
        const x = -size.width / 2 + size.width * rand();
        const z = -size.depth / 2 + size.depth * rand();
        const h = size.height * (0.7 + rand() * 0.5);
        parts.push(...this._tree(spec, lod,
          { width: size.width * 0.16, height: h, depth: size.depth * 0.16 },
          [x, groundOffset * 0.1, z], `-${i + 1}`, rand));
      }
      return parts;
    }
    if (spec.kind === 'plant') {
      const parts = [];
      const leaves = [3, 7, 14][LOD_INDEX[lod]];
      for (let i = 0; i < leaves; i += 1) {
        const a = (i / leaves) * Math.PI * 2;
        const leaf = transformGeometry(
          cylinderGeometry(0.001, size.width * 0.10, size.height, 5, [1, 2, 4][LOD_INDEX[lod]]),
          { offset: [Math.cos(a) * size.width * 0.18, size.height / 2, Math.sin(a) * size.width * 0.18], rotateZ: Math.cos(a) * 0.45, rotateX: -Math.sin(a) * 0.45 },
        );
        parts.push(makePart(`leaf-${i + 1}`, leaf, { color: specColor(spec, 'leaf', '#4a9a52'), material: 'foliage' }));
      }
      return parts;
    }
    return this._tree(spec, lod, size, [0, 0, 0], '', rand);
  }
}
