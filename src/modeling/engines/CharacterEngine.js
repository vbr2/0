import {
  BaseEngine, boxGeometry, cylinderGeometry, sphereGeometry, latheGeometry,
  prismGeometry, gridGeometry, transformGeometry, makePart, specSize,
  specColor, seededRandom, LOD_INDEX, normalizeLod,
} from '../core/engine-base.js';

// 人物: 標準ベース素体（衣装なし・髪なし・全身単色が現行）・トルソー・型紙衣装部品
// 現行アバターへ眼球色・髪・衣装を戻す生成は行わない（色は単色指定に従う）
export class CharacterEngine extends BaseEngine {
  constructor() {
    super('character', {
      kinds: ['human', 'torso', 'garment', 'character'],
      params: ['sex', 'build'],
      defaultSize: { width: 0.46, height: 1.72, depth: 0.26 },
    });
  }

  buildParts(spec, lod) {
    if (Array.isArray(spec.parts) && spec.parts.length) return super.buildParts(spec, lod);
    const size = specSize(spec, this._defaultSize);
    const H = size.height;
    const color = specColor(spec, 'body', spec.params?.sex === 'female' ? '#f09199' : '#87ceeb');
    const parts = [];
    const add = (id, geom, offset, opts = {}) => parts.push(makePart(id,
      transformGeometry(geom, { offset }), { color, material: 'fabric', ...opts }));
    const radial = [7, 12, 20][LOD_INDEX[lod]];
    if (spec.kind === 'torso') {
      // 展示用人台（トルソー）＋支柱・台座
      add('torso', sphereGeometry(size.width * 0.5, H * 0.30, size.depth * 0.5, radial, [6, 10, 16][LOD_INDEX[lod]]), [0, H * 0.66, 0]);
      add('neck', cylinderGeometry(size.width * 0.11, size.width * 0.13, H * 0.08, radial, 1), [0, H * 0.98, 0]);
      add('pole', cylinderGeometry(0.025, 0.025, H * 0.42, 8, 1), [0, H * 0.21, 0], { color: '#6b7280', material: 'metal' });
      add('stand', cylinderGeometry(size.width * 0.42, size.width * 0.48, 0.05, radial, 1), [0, 0.025, 0], { color: '#6b7280', material: 'metal' });
      return parts;
    }
    if (spec.kind === 'garment') {
      // 型紙から作る衣装部品（前身頃・後身頃・袖・襟）。着用先アバターは変更しない
      const s = [1, 2, 4][LOD_INDEX[lod]];
      add('front-panel', boxGeometry(size.width, H * 0.52, 0.02, s), [0, H * 0.62, size.depth / 2]);
      add('back-panel', boxGeometry(size.width, H * 0.52, 0.02, s), [0, H * 0.62, -size.depth / 2]);
      add('sleeve-left', cylinderGeometry(size.width * 0.16, size.width * 0.20, H * 0.34, radial, s), [-size.width * 0.68, H * 0.72, 0]);
      add('sleeve-right', cylinderGeometry(size.width * 0.16, size.width * 0.20, H * 0.34, radial, s), [size.width * 0.68, H * 0.72, 0]);
      add('collar', cylinderGeometry(size.width * 0.20, size.width * 0.26, H * 0.07, radial, 1), [0, H * 0.91, 0]);
      if (lod !== 'simple') {
        const buttons = lod === 'high' ? 5 : 3;
        for (let i = 0; i < buttons; i += 1) {
          add(`button-${i + 1}`, sphereGeometry(0.012, 0.012, 0.006, 8, 6),
            [0, H * (0.82 - i * 0.09), size.depth / 2 + 0.015], { color: '#f3e9d2', material: 'ceramic' });
        }
        add('pocket', boxGeometry(size.width * 0.24, H * 0.09, 0.012, s), [-size.width * 0.24, H * 0.70, size.depth / 2 + 0.012]);
      }
      return parts;
    }
    // human: 頭・胴・腕・脚（61骨リグ対応の部位分割。髪・衣装なし）
    add('head', sphereGeometry(H * 0.065, H * 0.082, H * 0.072, radial, [6, 10, 16][LOD_INDEX[lod]]), [0, H * 0.915, 0]);
    add('neck', cylinderGeometry(H * 0.032, H * 0.038, H * 0.05, radial, 1), [0, H * 0.845, 0]);
    add('torso', cylinderGeometry(size.width * 0.42, size.width * 0.34, H * 0.30, radial, [1, 2, 4][LOD_INDEX[lod]]), [0, H * 0.68, 0]);
    add('pelvis', sphereGeometry(size.width * 0.40, H * 0.075, size.depth * 0.42, radial, [5, 8, 12][LOD_INDEX[lod]]), [0, H * 0.515, 0]);
    for (const side of [-1, 1]) {
      add(`upper-arm-${side}`, cylinderGeometry(H * 0.032, H * 0.028, H * 0.17, radial, 1),
        [side * size.width * 0.58, H * 0.735, 0]);
      add(`forearm-${side}`, cylinderGeometry(H * 0.026, H * 0.022, H * 0.16, radial, 1),
        [side * size.width * 0.62, H * 0.575, 0]);
      add(`hand-${side}`, sphereGeometry(H * 0.030, H * 0.045, H * 0.016, radial, [4, 7, 10][LOD_INDEX[lod]]),
        [side * size.width * 0.64, H * 0.465, 0]);
      add(`thigh-${side}`, cylinderGeometry(H * 0.055, H * 0.042, H * 0.24, radial, [1, 2, 3][LOD_INDEX[lod]]),
        [side * size.width * 0.22, H * 0.375, 0]);
      add(`shin-${side}`, cylinderGeometry(H * 0.040, H * 0.028, H * 0.23, radial, [1, 2, 3][LOD_INDEX[lod]]),
        [side * size.width * 0.24, H * 0.145, 0]);
      add(`foot-${side}`, boxGeometry(H * 0.05, H * 0.03, H * 0.14, [1, 2, 3][LOD_INDEX[lod]]),
        [side * size.width * 0.24, H * 0.015, H * 0.03]);
    }
    return parts;
  }
}
