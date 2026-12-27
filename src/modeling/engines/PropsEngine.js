import {
  BaseEngine, boxGeometry, cylinderGeometry, sphereGeometry, latheGeometry,
  prismGeometry, gridGeometry, transformGeometry, makePart, specSize,
  specColor, seededRandom, LOD_INDEX, normalizeLod,
} from '../core/engine-base.js';

// 小物・道具: Lathe回転体（断面関数）・Extrude板状・丸太/薪/炎
export class PropsEngine extends BaseEngine {
  constructor() {
    super('props', {
      kinds: ['bowl', 'bottle', 'cup', 'box', 'tool', 'log', 'firewood', 'flame', 'props'],
      params: ['phase', 'stackForm'],
      defaultSize: { width: 0.24, height: 0.10, depth: 0.24 },
    });
  }

  buildParts(spec, lod) {
    if (Array.isArray(spec.parts) && spec.parts.length) return super.buildParts(spec, lod);
    const size = specSize(spec, this._defaultSize);
    const parts = [];
    if (spec.kind === 'bowl' || spec.kind === 'cup' || !spec.kind) {
      // 断面 y(r) は三次式。外壁と内壁（色分け）を法線方向の壁厚で作る
      const radial = [8, 14, 28][LOD_INDEX[lod]];
      const profilePts = [3, 5, 9][LOD_INDEX[lod]];
      const R = size.width / 2; const H = size.height;
      const outer = []; const inner = [];
      for (let i = 0; i < profilePts; i += 1) {
        const t = i / (profilePts - 1);
        const r = R * (0.32 + 0.68 * Math.pow(t, 0.62));
        const y = H * t * t * (3 - 2 * t) * 0.92 + H * 0.04;
        outer.push([r, y]);
        inner.push([Math.max(0.01, r - 0.008), y + 0.006]);
      }
      outer[0] = [0.001, 0];
      parts.push(makePart('bowl-outer', latheGeometry(outer, radial), {
        color: specColor(spec, 'body', '#c0392b'), material: 'ceramic',
      }));
      parts.push(makePart('bowl-inner', latheGeometry(inner.reverse(), radial), {
        color: specColor(spec, 'inner', '#f3e9d2'), material: 'ceramic',
      }));
      return parts;
    }
    if (spec.kind === 'bottle') {
      const radial = [8, 14, 28][LOD_INDEX[lod]];
      const pts = [5, 8, 12][LOD_INDEX[lod]];
      const profile = [[0.001, 0]];
      for (let i = 0; i < pts; i += 1) {
        const t = i / (pts - 1);
        const r = size.width / 2 * (t < 0.62 ? 1 : Math.max(0.28, 1 - (t - 0.62) * 2.1));
        profile.push([r, size.height * t]);
      }
      parts.push(makePart('bottle', latheGeometry(profile, radial), {
        color: specColor(spec, 'body', '#3a6b4f'), material: 'ceramic',
      }));
      return parts;
    }
    if (spec.kind === 'log' || spec.kind === 'firewood') {
      const radial = [7, 12, 20][LOD_INDEX[lod]];
      const count = spec.kind === 'firewood' ? [3, 5, 9][LOD_INDEX[lod]] : 1;
      for (let i = 0; i < count; i += 1) {
        const row = Math.floor(i / 3); const col = i % 3;
        const geom = transformGeometry(
          cylinderGeometry(size.width / 2, size.width / 2, size.depth, radial, [1, 2, 4][LOD_INDEX[lod]]),
          { offset: [(col - 1) * size.width * 0.95, size.width / 2 + row * size.width * 0.82, 0], rotateX: Math.PI / 2 },
        );
        parts.push(makePart(`log-${i + 1}`, geom, { color: specColor(spec, 'body', '#6b4a2f'), material: 'wood' }));
        const endGeom = transformGeometry(
          cylinderGeometry(size.width * 0.42, size.width * 0.42, 0.012, radial, 1),
          { offset: [(col - 1) * size.width * 0.95, size.width / 2 + row * size.width * 0.82, size.depth / 2], rotateX: Math.PI / 2 },
        );
        parts.push(makePart(`log-end-${i + 1}`, endGeom, { color: '#d9b98a', material: 'wood' }));
      }
      return parts;
    }
    if (spec.kind === 'flame') {
      // 炎は3層の舌と青い基部円盤。揺らぎは決定的 phase（0〜1）で再生成
      const phase = Math.min(1, Math.max(0, Number(spec.params?.phase ?? spec.phase ?? 0)));
      const sway = Math.sin(phase * Math.PI * 2) * size.width * 0.12;
      const layers = [
        ['flame-outer', '#e86a17', 1.0], ['flame-mid', '#f5a623', 0.68], ['flame-core', '#f8e08a', 0.4],
      ];
      for (const [id, color, k] of layers) {
        const geom = transformGeometry(
          cylinderGeometry(0.001, size.width * 0.5 * k, size.height * k, [6, 10, 16][LOD_INDEX[lod]], [1, 3, 5][LOD_INDEX[lod]]),
          { offset: [sway * k, size.height * k * 0.5, 0], rotateZ: sway * 0.6 },
        );
        parts.push(makePart(id, geom, { color, material: 'accent', opacity: 0.9 }));
      }
      const base = transformGeometry(cylinderGeometry(size.width * 0.42, size.width * 0.5, size.height * 0.08, [8, 12, 20][LOD_INDEX[lod]], 1),
        { offset: [0, size.height * 0.04, 0] });
      parts.push(makePart('flame-base', base, { color: '#2e6fd8', material: 'accent' }));
      return parts;
    }
    // box / tool: 板状押し出し＋取っ手
    const s = [1, 2, 4][LOD_INDEX[lod]];
    parts.push(makePart('body', transformGeometry(boxGeometry(size.width, size.height, size.depth, s),
      { offset: [0, size.height / 2, 0] }), { color: specColor(spec, 'body', '#7c5338'), material: spec.material || 'wood' }));
    if (spec.kind === 'tool') {
      const handle = transformGeometry(cylinderGeometry(0.02, 0.025, size.height * 1.6, [6, 10, 16][LOD_INDEX[lod]], 1),
        { offset: [size.width * 0.7, size.height * 0.8, 0], rotateZ: -0.5 });
      parts.push(makePart('handle', handle, { material: 'wood' }));
    }
    return parts;
  }
}
