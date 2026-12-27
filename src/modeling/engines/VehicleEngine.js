import {
  BaseEngine, boxGeometry, cylinderGeometry, sphereGeometry, latheGeometry,
  prismGeometry, gridGeometry, transformGeometry, makePart, specSize,
  specColor, seededRandom, LOD_INDEX, normalizeLod,
} from '../core/engine-base.js';

// 車・機械: 階層ノード（車輪・ドア可動部）・ベジェ曲線パス押し出し・機械4種別
export class VehicleEngine extends BaseEngine {
  constructor() {
    super('vehicle', {
      kinds: ['car', 'tram', 'sewing-machine', 'chainsaw', 'sawmill', 'lamp', 'vehicle'],
      params: ['doorForm'],
      defaultSize: { width: 1.85, height: 1.25, depth: 4.5 },
    });
  }

  buildParts(spec, lod) {
    if (Array.isArray(spec.parts) && spec.parts.length) return super.buildParts(spec, lod);
    const size = specSize(spec, this._defaultSize);
    const s = [1, 2, 4][LOD_INDEX[lod]];
    const parts = [];
    const add = (id, geom, offset, opts = {}) => parts.push(makePart(id,
      transformGeometry(geom, { offset }), opts));
    if (spec.kind === 'sewing-machine' || spec.kind === 'chainsaw' || spec.kind === 'sawmill' || spec.kind === 'lamp') {
      const color = specColor(spec, 'body', '#9ca3af');
      add('base', boxGeometry(size.width, size.height * 0.18, size.depth, s), [0, size.height * 0.09, 0], { color, material: 'metal' });
      add('body', boxGeometry(size.width * 0.72, size.height * 0.55, size.depth * 0.6, s), [0, size.height * 0.46, 0], { color, material: 'metal' });
      if (spec.kind === 'lamp') {
        add('pole', cylinderGeometry(0.04, 0.05, size.height * 0.8, [6, 10, 16][LOD_INDEX[lod]], 1), [0, size.height * 0.55, 0], { color: '#4b5563', material: 'metal' });
        add('shade', cylinderGeometry(size.width * 0.18, size.width * 0.42, size.height * 0.22, [8, 14, 24][LOD_INDEX[lod]], 1), [0, size.height * 0.95, 0], { color: specColor(spec, 'accent', '#f5c542'), material: 'accent' });
      } else if (spec.kind === 'chainsaw') {
        add('bar', boxGeometry(0.05, size.height * 0.16, size.depth * 0.85, s), [0, size.height * 0.42, size.depth * 0.62], { color: '#d1d5db', material: 'metal' });
        add('handle', cylinderGeometry(0.025, 0.025, size.width * 0.7, 8, 1), [0, size.height * 0.82, -size.depth * 0.1], { color: '#374151', material: 'metal' });
      } else if (spec.kind === 'sewing-machine') {
        add('arm', boxGeometry(size.width * 0.85, size.height * 0.2, size.depth * 0.3, s), [0, size.height * 0.82, 0], { color, material: 'metal' });
        add('needle-bar', cylinderGeometry(0.012, 0.012, size.height * 0.34, 6, 1), [-size.width * 0.36, size.height * 0.55, 0], { color: '#374151', material: 'metal' });
        if (lod !== 'simple') add('wheel', cylinderGeometry(size.height * 0.16, size.height * 0.16, 0.04, [8, 14, 24][LOD_INDEX[lod]], 1), [size.width * 0.5, size.height * 0.72, 0], { color: '#374151', material: 'metal' });
      } else {
        add('blade', cylinderGeometry(size.height * 0.34, size.height * 0.34, 0.03, [10, 18, 32][LOD_INDEX[lod]], 1), [0, size.height * 0.62, 0], { color: '#d1d5db', material: 'metal' });
        add('rail', boxGeometry(size.width * 0.2, 0.08, size.depth * 1.4, s), [0, size.height * 0.22, 0], { color: '#6b4a2f', material: 'wood' });
      }
      return parts;
    }
    // car / tram
    const bodyColor = specColor(spec, 'body', '#c0c6ce');
    const isTram = spec.kind === 'tram';
    add('body', boxGeometry(size.width, size.height * 0.52, size.depth, s), [0, size.height * 0.42, 0], { color: bodyColor, material: 'metal' });
    add('cabin', boxGeometry(size.width * 0.86, size.height * 0.38, size.depth * (isTram ? 0.9 : 0.48), s),
      [0, size.height * 0.84, isTram ? 0 : -size.depth * 0.04], { color: specColor(spec, 'glass', '#334155'), material: 'ice', opacity: 0.85 });
    const wheelR = size.height * (isTram ? 0.16 : 0.24);
    const wheelZ = isTram ? [-0.36, -0.12, 0.12, 0.36] : [-0.32, 0.32];
    for (const side of [-1, 1]) {
      for (const [i, zf] of wheelZ.entries()) {
        const wheel = transformGeometry(
          cylinderGeometry(wheelR, wheelR, size.width * 0.12, [8, 14, 24][LOD_INDEX[lod]], 1),
          { offset: [side * size.width * 0.48, wheelR, zf * size.depth], rotateZ: Math.PI / 2 },
        );
        parts.push(makePart(`wheel-${side}-${i + 1}`, wheel, { color: '#1f2937', material: 'metal' }));
        if (lod === 'high') {
          const hub = transformGeometry(cylinderGeometry(wheelR * 0.45, wheelR * 0.45, size.width * 0.13, 12, 1),
            { offset: [side * size.width * 0.48, wheelR, zf * size.depth], rotateZ: Math.PI / 2 });
          parts.push(makePart(`hub-${side}-${i + 1}`, hub, { color: '#d1d5db', material: 'metal' }));
        }
      }
      // ドアは可動ノードとして別部品（バタフライ/通常）
      add(`door-${side}`, boxGeometry(0.05, size.height * 0.44, size.depth * 0.30, s),
        [side * size.width * 0.51, size.height * 0.46, size.depth * 0.02], { color: bodyColor, material: 'metal' });
      add(`mirror-${side}`, boxGeometry(0.16, 0.09, 0.05, 1),
        [side * size.width * 0.58, size.height * 0.78, size.depth * 0.20], { color: bodyColor, material: 'metal' });
      add(`light-${side}`, boxGeometry(size.width * 0.22, size.height * 0.10, 0.05, 1),
        [side * size.width * 0.30, size.height * 0.50, size.depth / 2 + 0.02], { color: '#f8e08a', material: 'accent' });
    }
    if (isTram) {
      add('pantograph', boxGeometry(size.width * 0.5, 0.06, size.depth * 0.12, 1), [0, size.height * 1.12, 0], { color: '#374151', material: 'metal' });
      const windows = [2, 5, 9][LOD_INDEX[lod]];
      for (let i = 0; i < windows; i += 1) {
        add(`window-${i + 1}`, boxGeometry(size.width * 0.88, size.height * 0.2, size.depth * 0.06, 1),
          [0, size.height * 0.86, -size.depth * 0.4 + (size.depth * 0.8 * i) / Math.max(1, windows - 1)],
          { color: '#bcd8e8', material: 'ice' });
      }
    }
    return parts;
  }
}
