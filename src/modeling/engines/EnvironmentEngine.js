import {
  BaseEngine, boxGeometry, cylinderGeometry, sphereGeometry, latheGeometry,
  prismGeometry, gridGeometry, transformGeometry, makePart, specSize,
  specColor, seededRandom, LOD_INDEX, normalizeLod,
} from '../core/engine-base.js';

// 背景・地形: Heightmap格子（LODは格子分割数）・水面・丘・畑の畝・橋・取付地形
export class EnvironmentEngine extends BaseEngine {
  constructor() {
    super('environment', {
      kinds: ['terrain', 'lake', 'snowfield', 'slope', 'garden', 'ford', 'riverbank', 'approach', 'bridge', 'field'],
      params: ['relief', 'waterLevel', 'bridgeForm', 'ridgeType'],
      defaultSize: { width: 20, height: 3, depth: 14 },
    });
  }

  buildParts(spec, lod) {
    if (Array.isArray(spec.parts) && spec.parts.length) return super.buildParts(spec, lod);
    const size = specSize(spec, this._defaultSize);
    const rand = seededRandom(spec.seed ?? 7);
    const relief = Number(spec.params?.relief ?? size.height * 0.6);
    const gridSeg = [6, 14, 32][LOD_INDEX[lod]];
    const phase = rand() * 6.28;
    const ground = gridGeometry(size.width, size.depth, gridSeg, Math.max(4, Math.round(gridSeg * 0.7)),
      (u, v) => Math.max(0, relief * (0.5 + 0.5 * Math.sin(u * 5.1 + phase) * Math.cos(v * 4.3 + phase))));
    const parts = [makePart('terrain', ground, {
      color: specColor(spec, 'body', '#5d8a4a'), material: 'foliage',
    })];
    if (spec.kind === 'lake' || spec.kind === 'ford' || spec.kind === 'riverbank' || spec.params?.waterLevel !== undefined) {
      const water = transformGeometry(
        gridGeometry(size.width * 0.9, size.depth * 0.55, gridSeg, 4, () => 0),
        { offset: [0, Number(spec.params?.waterLevel ?? relief * 0.35), size.depth * 0.15] },
      );
      parts.push(makePart('water', water, { color: specColor(spec, 'water', '#2e7fb8'), material: 'water', opacity: 0.75 }));
    }
    if (spec.kind === 'bridge') {
      // 木橋: 支間6.0m・幅2.0m・主桁3本・高欄1.10m（詳細設計書）。平橋/反り橋
      const span = Math.min(size.width, 6.0); const width = 2.0;
      const arch = spec.params?.bridgeForm === 'arched' ? 0.45 : 0.08;
      const deckSeg = [4, 8, 16][LOD_INDEX[lod]];
      for (let i = 0; i < deckSeg; i += 1) {
        const t = (i + 0.5) / deckSeg;
        const y = relief + arch * Math.sin(t * Math.PI);
        const plank = transformGeometry(boxGeometry(span / deckSeg, 0.12, width, 1),
          { offset: [-span / 2 + (span * (i + 0.5)) / deckSeg, y, 0] });
        parts.push(makePart(`deck-${i + 1}`, plank, { color: specColor(spec, 'body', '#7c5338'), material: 'wood' }));
      }
      for (const gz of [-width / 2 + 0.15, 0, width / 2 - 0.15]) {
        const girder = transformGeometry(boxGeometry(span, 0.28, 0.18, [1, 2, 4][LOD_INDEX[lod]]),
          { offset: [0, relief - 0.2, gz] });
        parts.push(makePart(`girder-${gz}`, girder, { material: 'wood' }));
      }
      for (const side of [-1, 1]) {
        const rail = transformGeometry(boxGeometry(span, 0.08, 0.08, [2, 4, 8][LOD_INDEX[lod]]),
          { offset: [0, relief + arch * 0.6 + 1.10, side * (width / 2 - 0.05)] });
        parts.push(makePart(`rail-${side}`, rail, { material: 'wood' }));
        const posts = [2, 4, 8][LOD_INDEX[lod]];
        for (let i = 0; i <= posts; i += 1) {
          const post = transformGeometry(boxGeometry(0.09, 1.10, 0.09, 1),
            { offset: [-span / 2 + (span * i) / posts, relief + 0.55, side * (width / 2 - 0.05)] });
          parts.push(makePart(`post-${side}-${i}`, post, { material: 'wood' }));
        }
      }
    }
    if (spec.kind === 'field') {
      // 畑の畝: 台形断面（天面幅0.75m・平畝0.10m/高畝0.25m・通路幅0.45m）
      const ridgeH = spec.params?.ridgeType === 'high' ? 0.25 : 0.10;
      const rows = Math.max(1, Math.floor(size.depth / 1.2));
      for (let i = 0; i < rows; i += 1) {
        const ridge = transformGeometry(prismGeometry(0.75, ridgeH, size.width * 0.9, [1, 2, 4][LOD_INDEX[lod]]),
          { offset: [0, relief * 0.4, -size.depth / 2 + 0.6 + i * 1.2], rotateY: Math.PI / 2 });
        parts.push(makePart(`ridge-${i + 1}`, ridge, { color: '#6b4a2f', material: 'clay' }));
      }
    }
    const hills = [1, 3, 6][LOD_INDEX[lod]];
    for (let i = 0; i < hills; i += 1) {
      const hill = transformGeometry(
        cylinderGeometry(0.01, size.width * (0.10 + rand() * 0.08), relief * (0.7 + rand() * 0.6),
          [6, 10, 18][LOD_INDEX[lod]], 1),
        { offset: [-size.width / 2 + size.width * (0.15 + 0.7 * rand()), relief * 0.5, -size.depth * 0.3] },
      );
      parts.push(makePart(`hill-${i + 1}`, hill, { color: specColor(spec, 'hill', '#4a7a52'), material: 'foliage' }));
    }
    return parts;
  }
}
