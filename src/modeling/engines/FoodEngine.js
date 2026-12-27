import {
  BaseEngine, boxGeometry, cylinderGeometry, sphereGeometry, latheGeometry,
  prismGeometry, gridGeometry, transformGeometry, makePart, specSize,
  specColor, seededRandom, LOD_INDEX, normalizeLod,
} from '../core/engine-base.js';

// 食品・料理: Mesh造形と部品組み合わせ、断面切り分け・盛り付け（MeshとCurve）
export class FoodEngine extends BaseEngine {
  constructor() {
    super('food', {
      kinds: ['dish', 'fruit', 'bread', 'cake', 'vegetable', 'food'],
      params: ['servings'],
      defaultSize: { width: 0.28, height: 0.12, depth: 0.28 },
    });
  }

  buildParts(spec, lod) {
    if (Array.isArray(spec.parts) && spec.parts.length) return super.buildParts(spec, lod);
    const size = specSize(spec, this._defaultSize);
    const rand = seededRandom(spec.seed ?? 5);
    const parts = [];
    const radial = [8, 14, 24][LOD_INDEX[lod]];
    // 皿（Lathe）
    const plateProfile = [[0.001, 0], [size.width * 0.30, size.height * 0.08],
      [size.width * 0.48, size.height * 0.22], [size.width * 0.5, size.height * 0.30]];
    parts.push(makePart('plate', latheGeometry(plateProfile, radial), {
      color: specColor(spec, 'plate', '#f3e9d2'), material: 'ceramic',
    }));
    if (spec.kind === 'bread' || spec.kind === 'cake') {
      const loaf = transformGeometry(
        sphereGeometry(size.width * 0.36, size.height * 0.55, size.depth * 0.30, radial, [5, 9, 14][LOD_INDEX[lod]]),
        { offset: [0, size.height * 0.62, 0] },
      );
      parts.push(makePart('loaf', loaf, { color: specColor(spec, 'body', '#c98a4b'), material: 'clay' }));
      const cuts = [0, 2, 4][LOD_INDEX[lod]];
      for (let i = 0; i < cuts; i += 1) {
        const cut = transformGeometry(boxGeometry(size.width * 0.05, size.height * 0.2, size.depth * 0.4, 1),
          { offset: [-size.width * 0.18 + size.width * 0.12 * i, size.height * 1.02, 0], rotateZ: 0.4 });
        parts.push(makePart(`cut-${i + 1}`, cut, { color: '#e8c898', material: 'clay' }));
      }
      return parts;
    }
    const servings = Number(spec.params?.servings ?? [2, 5, 10][LOD_INDEX[lod]]);
    const colors = ['#d94f30', '#f5a623', '#7fb069', '#c0392b', '#f3e9d2'];
    for (let i = 0; i < servings; i += 1) {
      const a = rand() * Math.PI * 2;
      const r = size.width * 0.26 * rand();
      const piece = transformGeometry(
        sphereGeometry(size.width * 0.11, size.height * 0.34, size.width * 0.11, radial, [4, 7, 11][LOD_INDEX[lod]]),
        { offset: [Math.cos(a) * r, size.height * 0.55, Math.sin(a) * r] },
      );
      parts.push(makePart(`piece-${i + 1}`, piece, {
        color: specColor(spec, 'body', colors[i % colors.length]), material: 'clay',
      }));
    }
    if (spec.kind === 'fruit') {
      const stem = transformGeometry(cylinderGeometry(0.006, 0.009, size.height * 0.5, 6, 1),
        { offset: [0, size.height * 1.05, 0], rotateZ: 0.25 });
      parts.push(makePart('stem', stem, { color: '#5d4030', material: 'wood' }));
    }
    return parts;
  }
}
