import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { attachContracts } from '../remote/operable-base.js';
import { eraForYear, DEFAULT_ERAS } from './era-projector.js';

// 図鑑の登録・検索。[定義元: タイムマシン データベース設計書]
// 記録項目は5区分: 名称／生息年代または作成年月日（と消滅年月日）／
// 作成した人／配置場所（エリアと座標）／出会った・作成したの別。
// 保管は端末側（animal_encyclopedia）とし、同期・ワールド送受信の対象外とする。
// 年表は chronicle_timeline（chronicle.js）が保持する。
// 検索は時代（西暦・時代区分）と場所（エリア）で行う。
// 定義の正本データは src/assets/time-machine/encyclopedia.json。
// 本モジュールの既定値はその写しで、テストで一致を確認する。
export const DEFAULT_ENCYCLOPEDIA_ENTRIES = [
  { id: 'symbol-tree', name: 'シンボルツリー', label: 'シンボルツリー', areaId: 'skate', position: { x: 22, z: -22 }, createdYear: 1980, disappearedYear: null, creator: '公式（代替形状）', recordKind: 'encountered' },
  { id: 'mammoth', name: 'マンモス（絶滅動物・代替形状）', label: 'マンモス（絶滅動物・代替形状）', areaId: 'kaitaku', position: { x: -14, z: -2 }, createdYear: -3000, disappearedYear: -2000, creator: '公式（代替形状）', recordKind: 'encountered' },
  { id: 'dodo', name: 'ドードー（絶滅動物・代替形状）', label: 'ドードー（絶滅動物・代替形状）', areaId: 'skate', position: { x: 18, z: -14 }, createdYear: 1500, disappearedYear: 1682, creator: '公式（代替形状）', recordKind: 'encountered' },
  { id: 'tyrannosaurus', name: 'ティラノサウルス（絶滅動物・白亜紀）', label: 'ティラノサウルス（絶滅動物・白亜紀）', areaId: 'kaitaku', position: { x: 12, z: -6 }, createdYear: -68000000, disappearedYear: -66000000, creator: '公式（承認待ち仮出現）', recordKind: 'encountered' },
  { id: 'music-ball-housing', name: 'ミュージックボール筐体', label: 'ミュージックボール筐体', areaId: 'kaitaku', position: { x: 0, z: 6 }, createdYear: 2026, disappearedYear: null, creator: 'プレイヤー', recordKind: 'created' },
  { id: 'japanese-building', name: '日本建築（店舗入口）', label: '日本建築（店舗入口）', areaId: 'skate', position: { x: -27, z: -14 }, createdYear: 1900, disappearedYear: null, creator: '公式（承認済みモデル）', recordKind: 'encountered' },
  { id: 'shimanami-strait', name: 'しまなみ海道モデル 海峡・島', label: 'しまなみ海道モデル 海峡・島', areaId: 'skate', position: { x: 91, z: 24 }, createdYear: null, disappearedYear: null, creator: '公式（承認済みモデル）', recordKind: 'encountered' },
  { id: 'bridge', name: 'しまなみ海道モデル 連続橋（開拓入口）', label: 'しまなみ海道モデル 連続橋（開拓入口）', areaId: 'skate', position: { x: 91, z: 24 }, createdYear: 1999, disappearedYear: null, creator: '公式（承認済みモデル）', recordKind: 'encountered' },
  { id: 'skate-road', name: '道路（全区間歩道）', label: '道路（全区間歩道）', areaId: 'skate', position: { x: 86, z: 24 }, createdYear: 1960, disappearedYear: null, creator: '公式（承認済みモデル）', recordKind: 'encountered' },
];

export class EncyclopediaManager {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._defs = new Map();
    this._registered = new Map();
    this.loadDefinitions({ entries: DEFAULT_ENCYCLOPEDIA_ENTRIES });

    attachContracts(this, {
      stableId: 'timemachine.EncyclopediaManager',
      className: 'EncyclopediaManager',
      systemId: 'timemachine',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {
        registerEntry: {
          params: [{ name: 'entryId', type: 'string', required: true }],
          handler: ({ entryId }) => this.registerEntry(entryId),
        },
        listEntries: {
          params: [{ name: 'filter', type: 'object', required: false }],
          handler: ({ filter } = {}) => this.listEntries(filter),
        },
      },
      snapshot: () => ({
        definitionCount: this._defs.size,
        registeredCount: this._registered.size,
      }),
    });
  }

  loadDefinitions(data = { entries: [] }) {
    this._defs.clear();
    for (const entry of data.entries || []) {
      if (entry?.id) this._defs.set(entry.id, entry);
    }
  }

  // 登録対象は「出会った・作成した」動物・モデル。
  // options: { recordKind: 'encountered'|'created', year, areaId, creator }
  registerEntry(entryId, options = {}) {
    const def = this._defs.get(entryId) || { id: entryId, name: entryId, label: entryId };
    const year = options.year != null ? Number(options.year) : (def.createdYear ?? 2026);
    const record = {
      ...def,
      name: def.name || def.label || entryId,
      areaId: options.areaId || def.areaId || null,
      creator: options.creator || def.creator || '不明',
      recordKind: options.recordKind || def.recordKind || 'encountered',
      registeredYear: year,
      eraId: eraForYear(year).id,
      registeredAt: new Date().toISOString(),
    };
    const isNew = !this._registered.has(entryId);
    this._registered.set(entryId, record);
    if (isNew) {
      const event = {
        type: 'timemachine.encyclopedia-registered',
        sourceId: 'timemachine.EncyclopediaManager',
        entryId,
        recordKind: record.recordKind,
      };
      this._emitDirectEvent(event);
      this._eventBus?.publish(event);
    }
    return record;
  }

  getEntry(entryId) {
    return this._registered.get(entryId) || null;
  }

  // 時代（西暦・時代区分）と場所（エリア）で検索する。
  // year 指定時は、その西暦に存在した（作成以降・消滅より前）記録を返す。
  listEntries(filter = {}) {
    return Array.from(this._registered.values()).filter((e) => {
      if (filter.areaId && e.areaId !== filter.areaId) return false;
      if (filter.eraId) {
        // 時代区分検索は登録年でなく生息年代／作成〜消滅と時代区分の重なりで判定する
        const era = DEFAULT_ERAS.find((x) => x.id === filter.eraId);
        if (!era) return false;
        const from = e.createdYear ?? -Infinity;
        const to = e.disappearedYear ?? Infinity;
        if (!(from <= era.endYear && to > era.startYear)) return false;
      }
      if (filter.recordKind && e.recordKind !== filter.recordKind) return false;
      if (filter.year != null) {
        const y = Number(filter.year);
        if (e.createdYear != null && y < e.createdYear) return false;
        if (e.disappearedYear != null && y >= e.disappearedYear) return false;
      }
      return true;
    });
  }

  // 端末保存用の直列化（同期・送受信には使わない）
  serialize() {
    return Array.from(this._registered.values());
  }

  restore(records = []) {
    this._registered.clear();
    for (const r of records || []) {
      if (r?.id) this._registered.set(r.id, r);
    }
    return this._registered.size;
  }
}
