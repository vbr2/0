// 時代差分の描画反映（段階4）: 色補間・線ジオメトリ・施設の作成/消滅年月日・
// 距離間引き（LOD）。[定義元: タイムマシン データベース設計書（経年段階表・時代差分）]
// テクスチャは使わず、色あせは材質色の補間、ひび等は細い線のジオメトリで表す。

// 開拓施設の作成年月日（開発用暫定値。作成前は配置しない）。
// 既存の承認済みモデル（橋1999・日本建築1900・道路1960）は era-projector 側が正本。
export const KAITAKU_FACILITIES = Object.freeze([
  { id: 'sawmill', label: '製材所', createdYear: 1950, disappearedYear: null },
  { id: 'work-cabin', label: '作業小屋', createdYear: 1960, disappearedYear: null },
  { id: 'camp', label: 'キャンプ場', createdYear: 1970, disappearedYear: null },
  { id: 'farm', label: '畑', createdYear: 1800, disappearedYear: null },
  { id: 'music-ball', label: 'ミュージックボール筐体', createdYear: null, disappearedYear: null }, // 作成年は登録年
  { id: 'wooden-bridge', label: '木の橋', createdYear: 1700, disappearedYear: null },
  { id: 'campfire', label: '焚き火場', createdYear: null, disappearedYear: null }, // 常時
]);

export function facilityVisibleAt(facility, year, registeredYear = null) {
  const created = facility.createdYear ?? registeredYear;
  if (created != null && Number(year) < created) return false;
  if (facility.disappearedYear != null && Number(year) >= facility.disappearedYear) return false;
  return true;
}

// 色あせ補間: 元色を灰色寄りへ colorFade（0〜0.6）だけ寄せる。
export function fadeColor(hex, colorFade) {
  const f = Math.max(0, Math.min(0.6, Number(colorFade) || 0));
  const r = (hex >> 16) & 0xff, g = (hex >> 8) & 0xff, b = hex & 0xff;
  const gray = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  const mix = (c) => Math.round(c + (gray - c) * f);
  return (mix(r) << 16) | (mix(g) << 8) | mix(b);
}

// 経年段階から色補間量を求める（AgingController.evaluateVisualAging と同じ暫定値）。
export function colorFadeForAge(ageYears) {
  return Math.min(0.6, Math.max(0, ageYears) / 100 * 0.6);
}

// ひび等の線ジオメトリ点列（決定的生成）。中心から放射状に折れ線を引く。
// 戻り値は LineSegments 用の頂点配列 [x,y,z, x,y,z, ...]。
export function crackLinePositions({ width = 2, height = 2, seed = 1, branches = 5 } = {}) {
  let s = seed >>> 0 || 1;
  const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const positions = [];
  for (let b = 0; b < branches; b++) {
    let x = 0, y = 0;
    const angle = (b / branches) * Math.PI * 2 + rand() * 0.5;
    const steps = 4;
    for (let i = 0; i < steps; i++) {
      const len = (Math.min(width, height) / 2) / steps * (0.7 + rand() * 0.6);
      const nx = x + Math.cos(angle + (rand() - 0.5) * 0.8) * len;
      const ny = y + Math.sin(angle + (rand() - 0.5) * 0.8) * len;
      positions.push(x, y, 0, nx, ny, 0);
      x = nx; y = ny;
    }
  }
  return positions;
}

// 距離間引き: 近い=通常 / 中間=簡略 / 遠い=非表示。ハブ主要対象は見失わせない。
export const LOD_DISTANCES = Object.freeze({ simpleFromM: 60, hideFromM: 140 });
export function lodLevelForDistance(distanceM, { essential = false } = {}) {
  const d = Number(distanceM);
  if (essential) return d >= LOD_DISTANCES.hideFromM ? 'simple' : 'normal';
  if (d >= LOD_DISTANCES.hideFromM) return 'hidden';
  if (d >= LOD_DISTANCES.simpleFromM) return 'simple';
  return 'normal';
}
