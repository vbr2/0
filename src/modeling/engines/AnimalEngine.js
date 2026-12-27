import {
  BaseEngine, boxGeometry, cylinderGeometry, sphereGeometry, latheGeometry,
  prismGeometry, gridGeometry, transformGeometry, makePart, specSize,
  specColor, seededRandom, LOD_INDEX, normalizeLod,
} from '../core/engine-base.js';

// 動物: MeshとHierarchyによる部位階層、左右対称は片側生成して反転複製。
// 1体10,000三角形上限（高精細でも超過不可）。絶滅動物の実体登録は
// サンプル承認が要るため、ここでは生成能力のみを持つ。
export class AnimalEngine extends BaseEngine {
  constructor() {
    super('animal', {
      kinds: ['animal', 'mammoth', 'dodo', 'tyrannosaurus', 'quadruped', 'bird'],
      params: ['species'],
      defaultSize: { width: 0.9, height: 1.6, depth: 2.2 },
    });
  }

  buildParts(spec, lod) {
    if (Array.isArray(spec.parts) && spec.parts.length) return super.buildParts(spec, lod);
    const size = specSize(spec, this._defaultSize);
    const species = spec.params?.species || spec.kind || 'quadruped';
    const color = specColor(spec, 'body',
      species === 'mammoth' ? '#6b4a35' : species === 'dodo' ? '#8a97a5' : '#7a8a5a');
    const parts = [];
    const add = (id, geom, offset, opts = {}) => parts.push(makePart(id,
      transformGeometry(geom, { offset }), { color, material: 'fabric', ...opts }));
    const radial = [7, 12, 20][LOD_INDEX[lod]];
    const bodyY = size.height * 0.62;
    add('body', sphereGeometry(size.width * 0.5, size.height * 0.30, size.depth * 0.42, radial, [6, 10, 16][LOD_INDEX[lod]]), [0, bodyY, 0]);
    add('head', sphereGeometry(size.width * 0.30, size.height * 0.20, size.depth * 0.20, radial, [5, 9, 14][LOD_INDEX[lod]]),
      [0, bodyY + size.height * 0.22, size.depth * 0.48]);
    // 左右対称部品（耳・目・脚）は片側を作って反転複製する
    for (const side of [-1, 1]) {
      add(`ear-${side}`, sphereGeometry(size.width * 0.14, size.height * 0.16, 0.04, radial, [4, 7, 10][LOD_INDEX[lod]]),
        [side * size.width * 0.34, bodyY + size.height * 0.26, size.depth * 0.42]);
      add(`eye-${side}`, sphereGeometry(0.035, 0.035, 0.02, 8, 6),
        [side * size.width * 0.16, bodyY + size.height * 0.28, size.depth * 0.62], { color: '#1f2937', material: 'metal' });
      for (const zf of [0.30, -0.30]) {
        add(`leg-${side}-${zf}`, cylinderGeometry(size.width * 0.10, size.width * 0.12, bodyY, radial, [1, 2, 3][LOD_INDEX[lod]]),
          [side * size.width * 0.30, bodyY / 2, zf * size.depth]);
      }
    }
    // 尾（節で曲げる）
    const tailSegs = [1, 3, 5][LOD_INDEX[lod]];
    for (let i = 0; i < tailSegs; i += 1) {
      add(`tail-${i + 1}`, cylinderGeometry(size.width * 0.05 * (1 - i * 0.12), size.width * 0.06, size.depth * 0.16, 7, 1),
        [0, bodyY + size.height * 0.08 - i * size.height * 0.05, -size.depth * (0.48 + i * 0.13)]);
    }
    if (species === 'mammoth') {
      // 鼻（節）と牙（左右反転複製）
      const trunkSegs = [2, 4, 7][LOD_INDEX[lod]];
      for (let i = 0; i < trunkSegs; i += 1) {
        add(`trunk-${i + 1}`, cylinderGeometry(size.width * 0.07, size.width * 0.09, size.height * 0.16, 8, 1),
          [0, bodyY + size.height * 0.16 - i * size.height * 0.13, size.depth * (0.60 + i * 0.035)]);
      }
      for (const side of [-1, 1]) {
        const tusk = transformGeometry(cylinderGeometry(0.008, size.width * 0.045, size.depth * 0.42, 8, [1, 2, 4][LOD_INDEX[lod]]),
          { offset: [side * size.width * 0.24, bodyY + size.height * 0.02, size.depth * 0.66], rotateX: 1.15 });
        parts.push(makePart(`tusk-${side}`, tusk, { color: '#efe6d0', material: 'ceramic' }));
      }
    }
    if (species === 'dodo' || species === 'bird') {
      const beak = transformGeometry(cylinderGeometry(0.005, size.width * 0.10, size.depth * 0.30, 8, 1),
        { offset: [0, bodyY + size.height * 0.20, size.depth * 0.68], rotateX: Math.PI / 2 });
      parts.push(makePart('beak', beak, { color: '#d9a441', material: 'ceramic' }));
      for (const side of [-1, 1]) {
        add(`wing-${side}`, sphereGeometry(0.05, size.height * 0.22, size.depth * 0.30, radial, [5, 8, 12][LOD_INDEX[lod]]),
          [side * size.width * 0.52, bodyY + size.height * 0.05, -size.depth * 0.05]);
      }
    }
    if (species === 'tyrannosaurus') {
      const jaw = transformGeometry(boxGeometry(size.width * 0.34, size.height * 0.10, size.depth * 0.34, [1, 2, 3][LOD_INDEX[lod]]),
        { offset: [0, bodyY + size.height * 0.10, size.depth * 0.62] });
      parts.push(makePart('jaw', jaw, { color, material: 'fabric' }));
      const teeth = [0, 6, 12][LOD_INDEX[lod]];
      for (let i = 0; i < teeth; i += 1) {
        add(`tooth-${i + 1}`, cylinderGeometry(0.001, 0.018, size.height * 0.07, 5, 1),
          [(i % 2 ? 1 : -1) * size.width * 0.12, bodyY + size.height * 0.045, size.depth * (0.48 + 0.035 * i)],
          { color: '#efe6d0', material: 'ceramic' });
      }
    }
    return parts;
  }
}
