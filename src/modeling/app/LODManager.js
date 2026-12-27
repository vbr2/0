import { attachContracts } from '../../remote/operable-base.js';
import { getQualityPreset } from './Presets.js';
import { LOD_LEVELS, normalizeLod, meshBbox } from '../core/engine-base.js';

// LOD解決と版別キャッシュ照会。段階間で外形・寸法・色分けは不変で
// 詳細だけが増えることを照合できる。
export class LODManager {
  constructor(eventBus = null, profile = 'low', cacheStore = null) {
    this._eventBus = eventBus;
    this._profile = profile;
    this._state = 'ready';
    this._cacheStore = cacheStore;
    attachContracts(this, {
      stableId: 'modeling.LODManager',
      className: 'LODManager',
      systemId: 'modeling',
      contracts: [],
      operations: {
        selectLevel: {
          params: [{ name: 'distance', type: 'number', required: true }],
          handler: ({ distance }) => this.selectLevel(distance),
        },
      },
      snapshot: () => ({ state: this._state, profile: this._profile }),
    });
  }

  selectLevel(distance) {
    const [d0, d1, d2] = getQualityPreset(this._profile).lodDistances;
    const d = Number(distance || 0);
    if (d <= d0) return 0;
    if (d <= d1) return 1;
    if (d <= d2) return 2;
    return -1; // 距離間引き（非表示）
  }

  levelName(distance) {
    const level = this.selectLevel(distance);
    return level < 0 ? null : LOD_LEVELS[2 - level] === undefined ? 'simple' : ['high', 'standard', 'simple'][level];
  }

  resolveLod(lod) { return normalizeLod(lod); }

  // 3段階の外接矩形差±2%以内・色構成一致を照合する
  checkConsistency(meshesByLod) {
    const entries = LOD_LEVELS
      .filter((lod) => meshesByLod?.[lod])
      .map((lod) => {
        const mesh = meshesByLod[lod];
        const parts = mesh.parts || [];
        return {
          lod, bbox: meshBbox(parts),
          colors: [...new Set(parts.map((p) => p.color))].sort(),
          triangles: parts.reduce((s, p) => s + (p.faces?.length ?? (Number(p.triangles) || 0)), 0),
        };
      });
    if (entries.length < 2) return { ok: false, reason: 'LOD_MESHES_MISSING', entries };
    const base = entries[0].bbox;
    const bboxOk = entries.every((e) => ['width', 'height', 'depth'].every((f) => {
      if (!base[f]) return true;
      return Math.abs(e.bbox[f] - base[f]) <= Math.abs(base[f]) * 0.02 + 0.02;
    }));
    const colorSet = (colors) => colors.join('|');
    const colorsOk = entries.every((e) => {
      // 詳細段階で色が増えるのは許容し、簡易段階の色が消えないことを見る
      return entries[0].colors.every((c) => e.colors.includes(c));
    });
    const detailIncreases = entries.every((e, i) => i === 0 || e.triangles >= entries[i - 1].triangles);
    return {
      ok: bboxOk && colorsOk && detailIncreases,
      bboxWithin2Percent: bboxOk,
      colorCompositionConsistent: colorsOk,
      detailOnlyIncreases: detailIncreases,
      entries: entries.map(({ lod, triangles, colors }) => ({ lod, triangles, colors })),
      colorKey: colorSet(entries[0].colors),
    };
  }

  async getCached(specHash, lod, engineVersion) {
    if (!this._cacheStore) return null;
    return this._cacheStore.getMesh({ specHash, lod: normalizeLod(lod), engineVersion });
  }
}
