// 絶滅動物との出会い（段階4）: 生息年代・出現範囲・観察・エサやり・図鑑連動。
// [定義元: タイムマシン データベース設計書・同詳細設計書]
// マンモス=氷河期、ティラノサウルス=白亜紀、ドードー=近代。生息年代別・非同時表示。
// 出現先はスケートと開拓のみで、店舗の過去には出現させない。
// 1体10,000三角形上限、テクスチャ不使用、動きは定型動作（ポーズとMusicXML）。
// 新規モデルはサンプル承認が要るため本登録せず、段階3のAnimalEngine生成形状を
// 承認待ち仮出現として描画する（承認材料は報告に提示）。
//
// 年代の扱い: マンモス・ドードーの数値は既存の開発用暫定値（era-projector）を
// そのまま使う。ティラノサウルスの白亜紀は到達範囲（紀元前3000年〜西暦3000年）
// の外であり、数値を捏造して範囲内へ寄せない。生息年代は白亜紀の実年代として
// 記録し、到達範囲内では出現しないことを判断事項として明記する。

export const EXTINCT_ANIMALS = Object.freeze([
  {
    id: 'mammoth', species: 'mammoth', name: 'マンモス', eraLabel: '氷河期',
    createdYear: -3000, disappearedYear: -2000, // 開発用暫定値（既存投影と同一）
    areas: ['skate', 'kaitaku'], position: { x: -14, z: -2 },
    size: { width: 3.2, height: 3.4, depth: 5.2 },
    intentId: 'glide_deep',
  },
  {
    id: 'tyrannosaurus', species: 'tyrannosaurus', name: 'ティラノサウルス', eraLabel: '白亜紀',
    // 白亜紀末期の実年代。到達範囲外のため現行の時代移動では出現しない。
    createdYear: -68000000, disappearedYear: -66000000,
    areas: ['skate', 'kaitaku'], position: { x: 12, z: -6 },
    size: { width: 2.4, height: 4.0, depth: 9.0 },
    intentId: 'jump_arc',
    reachable: false,
  },
  {
    id: 'dodo', species: 'dodo', name: 'ドードー', eraLabel: '近代',
    createdYear: 1500, disappearedYear: 1682, // 開発用暫定値（既存投影と同一）
    areas: ['skate', 'kaitaku'], position: { x: 18, z: -14 },
    size: { width: 0.7, height: 1.1, depth: 0.9 },
    intentId: 'ice_dance_step',
  },
]);

export function animalVisibleAt(animal, year, areaId) {
  if (areaId === 'shop') return false; // 店舗の過去には出現させない
  if (!animal.areas.includes(areaId)) return false;
  const y = Number(year);
  return y >= animal.createdYear && y < animal.disappearedYear;
}

export function animalsAt(year, areaId) {
  return EXTINCT_ANIMALS.filter((a) => animalVisibleAt(a, year, areaId));
}

// 観察・エサやり。図鑑登録と年表記録へ連動させるための結果を返す。
export class AnimalEncounter {
  constructor({ encyclopedia = null, chronicle = null } = {}) {
    this._encyclopedia = encyclopedia;
    this._chronicle = chronicle;
    this._fedCount = {};
    this._observed = new Set();
  }

  async observe(animalId, { year, areaId } = {}) {
    const animal = EXTINCT_ANIMALS.find((a) => a.id === animalId);
    if (!animal) return { ok: false, reason: 'unknown_animal' };
    if (!animalVisibleAt(animal, year, areaId)) {
      return { ok: false, reason: 'not_present', message: `${animal.name}はこの時代・場所にはいません。` };
    }
    this._observed.add(animalId);
    this._encyclopedia?.registerEntry?.(animalId,
      { recordKind: 'encountered', year, areaId, creator: '公式（承認待ち仮出現）' });
    await this._chronicle?.recordEvent?.({
      year, label: `${animal.name}（${animal.eraLabel}）に出会った`, kind: 'encountered', areaId,
    });
    return {
      ok: true, animalId, action: 'observe',
      message: `${animal.name}を観察しました。図鑑と年表に記録しました。`,
      intentId: animal.intentId,
    };
  }

  async feed(animalId, { year, areaId } = {}) {
    const animal = EXTINCT_ANIMALS.find((a) => a.id === animalId);
    if (!animal) return { ok: false, reason: 'unknown_animal' };
    if (!animalVisibleAt(animal, year, areaId)) {
      return { ok: false, reason: 'not_present', message: `${animal.name}はこの時代・場所にはいません。` };
    }
    this._fedCount[animalId] = (this._fedCount[animalId] || 0) + 1;
    this._encyclopedia?.registerEntry?.(animalId,
      { recordKind: 'encountered', year, areaId, creator: '公式（承認待ち仮出現）' });
    await this._chronicle?.recordEvent?.({
      year, label: `${animal.name}にエサをあげた`, kind: 'encountered', areaId,
    });
    return {
      ok: true, animalId, action: 'feed', fedCount: this._fedCount[animalId],
      message: `${animal.name}にエサをあげました（${this._fedCount[animalId]}回目）。`,
      intentId: animal.intentId,
    };
  }

  getState() {
    return { observed: [...this._observed], fedCount: { ...this._fedCount } };
  }
}
