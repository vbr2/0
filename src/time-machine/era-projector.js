// 時代投影の純粋関数モジュール（DOM / 描画非依存）
// [定義元: タイムマシン データベース設計書]
// すべてのオブジェクトに作成年月日と消滅年月日を記録し、
// 作成年月日より前（currentEraYear < 作成年月日）は配置せず、
// 消滅年月日以降（currentEraYear >= 消滅年月日）も配置しない。
// 絶滅動物は生息年代を作成・消滅の記録として同じ規則で扱い、
// 出現先はスケートと開拓のみ（店舗の過去には出現させない）。
// 時代区分・環境色・投影オブジェクトの正本データは
// src/assets/time-machine/eras.json。本モジュールの既定値はその写しで、
// テストで一致を確認する。存在開始年などの未決値は開発用暫定値。
import { clampYear } from './time-travel-rules.js';

export const DEFAULT_ERAS = [
  { id: 'ancient', label: '古代', startYear: -3000, endYear: 1602, sky: '#87b5c9', ground: '#5d7350', fog: '#9db8a6', fogDensity: 0.010, sunColor: '#ffe8c0', sunAngleDeg: 35, vegetation: 'dense' },
  { id: 'edo', label: '江戸', startYear: 1603, endYear: 1867, sky: '#a8c8dd', ground: '#66795a', fog: '#b6c9bd', fogDensity: 0.008, sunColor: '#fff0d0', sunAngleDeg: 45, vegetation: 'managed' },
  { id: 'modern', label: '現代', startYear: 1868, endYear: 2050, sky: '#16324f', ground: '#2c4a63', fog: '#16324f', fogDensity: 0.006, sunColor: '#ffffff', sunAngleDeg: 55, vegetation: 'urban' },
  { id: 'future', label: '未来', startYear: 2051, endYear: 3000, sky: '#2b2350', ground: '#3d4a6b', fog: '#3a3266', fogDensity: 0.005, sunColor: '#d8ccff', sunAngleDeg: 60, vegetation: 'restored' },
];

// 投影オブジェクト。しまなみ海道モデルは2026-12-24承認済み（存在開始年1999年）。
// 日本建築も2026-12-24承認済み（存在開始年1900年、それ以前は店舗入場停止）。
// 道路（全区間歩道）も2026-12-24承認済み（存在開始年1960年、橋上歩道は1999年）。
// 海峡・島は常時存在（createdYear: null）。その他の createdYear は開発用暫定値。
export const DEFAULT_ERA_OBJECTS = [
  { id: 'japanese-building', label: '日本建築（店舗入口）', areaId: 'skate', kind: 'building', createdYear: 1900, disappearedYear: null },
  { id: 'shimanami-strait', label: 'しまなみ海道モデル 海峡・島', areaId: 'skate', kind: 'terrain', createdYear: null, disappearedYear: null },
  { id: 'bridge', label: 'しまなみ海道モデル 連続橋（開拓入口）', areaId: 'skate', kind: 'bridge', createdYear: 1999, disappearedYear: null },
  { id: 'skate-road', label: '道路（全区間歩道）', areaId: 'skate', kind: 'road', createdYear: 1960, disappearedYear: null },
  { id: 'symbol-tree', label: 'シンボルツリー', areaId: 'skate', kind: 'tree', createdYear: 1980, disappearedYear: null },
  { id: 'mammoth', label: 'マンモス（絶滅動物・代替形状）', areaId: 'kaitaku', kind: 'animal', createdYear: -3000, disappearedYear: -2000 },
  { id: 'dodo', label: 'ドードー（絶滅動物・代替形状）', areaId: 'skate', kind: 'animal', createdYear: 1500, disappearedYear: 1682 },
  { id: 'tyrannosaurus', label: 'ティラノサウルス（絶滅動物・白亜紀）', areaId: 'kaitaku', kind: 'animal', createdYear: -68000000, disappearedYear: -66000000 },
  { id: 'future-tower', label: '未来の塔（代替形状）', areaId: 'skate', kind: 'building', createdYear: 2100, disappearedYear: null },
];

// 年表骨格（公式側は時代区分・年表の骨格のみ持つ。開発用暫定値）
export const DEFAULT_CHRONICLE = [
  { year: -3000, label: '到達範囲の下限（紀元前3000年）' },
  { year: 1500, label: 'ドードーの生息年代（代替）' },
  { year: 1603, label: '江戸時代の始まり' },
  { year: 1868, label: '近代の始まり' },
  { year: 1900, label: '日本建築の存在開始（2026-12-24承認）' },
  { year: 1960, label: '道路（全区間歩道）の存在開始（2026-12-24承認）。それ以前は舗装道路なし' },
  { year: 1980, label: 'シンボルツリーの作成（開発用暫定値）' },
  { year: 1999, label: 'しまなみ海道モデル連続橋の存在開始。それ以前は飛び石と島を渡る徒歩のみ' },
  { year: 2026, label: '現在' },
  { year: 2100, label: '未来の塔の作成（開発用暫定値）' },
];

export function eraForYear(year, eras = DEFAULT_ERAS) {
  const y = clampYear(year);
  return eras.find((e) => y >= e.startYear && y <= e.endYear) || eras[eras.length - 1];
}

export function isObjectVisibleAt(obj, year) {
  const y = clampYear(year);
  if (obj.createdYear != null && y < obj.createdYear) return false;
  if (obj.disappearedYear != null && y >= obj.disappearedYear) return false;
  return true;
}

// 現在西暦に対する時代投影一式を返す。
export function projectEra(year, data = {}) {
  const y = Math.trunc(clampYear(year));
  const eras = data.eras || DEFAULT_ERAS;
  const objects = data.objects || DEFAULT_ERA_OBJECTS;
  const era = eraForYear(y, eras);
  const visible = objects.filter((o) => isObjectVisibleAt(o, y));
  const visibleIds = visible.map((o) => o.id);
  const hasBridge = visibleIds.includes('bridge');
  return {
    year: y,
    eraId: era.id,
    eraLabel: era.label,
    sky: era.sky,
    ground: era.ground,
    fog: era.fog, fogDensity: era.fogDensity,
    sunColor: era.sunColor, sunAngleDeg: era.sunAngleDeg,
    vegetation: era.vegetation,
    visibleIds,
    visibleObjects: visible,
    hasJapaneseBuilding: visibleIds.includes('japanese-building'),
    hasBridge,
    hasRoad: visibleIds.includes('skate-road'),
    // 橋が無い時代は飛び石68個＋島通過の徒歩で開拓へ入る（全時代入場できる）
    kaitakuEntrance: hasBridge ? 'bridge' : 'stepping-stones',
    animals: visible.filter((o) => o.kind === 'animal'),
  };
}
