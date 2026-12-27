// 年表・時代仕掛け・彫刻状態・所持品（段階4）。
// [定義元: タイムマシン データベース設計書]
// chronicle_timeline: 年表骨格と出来事・作成・出会いの時系列記録（端末側、同期対象外）。
// era_interlock_records: 過去に植えた苗が未来で大木になる等の仕掛け記録。
// sculpting_status: 「氷・木の彫刻」は当面「準備中」。独立エリアのミニゲームは置かない。
// 所持品（楽器・服）は配置オブジェクトと区別し、時代をまたいで引き継ぎ端末へ永続化する。
import { DEFAULT_CHRONICLE } from './era-projector.js';

export const SCULPTING_STATUS = Object.freeze({
  id: 'sculpting_status',
  label: '氷・木の彫刻',
  status: '準備中',
  note: '実施エリアとルールは未決事項。独立エリア前提のミニゲームは置かない。',
});

export class ChronicleTimeline {
  constructor(store = null) {
    this._store = store;
    this._skeleton = [...DEFAULT_CHRONICLE];
    this._events = []; // {year, label, kind, areaId, recordedAt}
  }

  async load() {
    if (this._store) {
      const saved = await this._store.get('chronicle_timeline', 'timeline').catch(() => null);
      if (saved?.events) this._events = saved.events;
    }
    return this.list();
  }

  async _save() {
    if (this._store) {
      await this._store.set('chronicle_timeline', 'timeline',
        { skeleton: this._skeleton, events: this._events }).catch(() => {});
    }
  }

  // 出会った・作成した出来事を年表へ記録する（図鑑登録と連動）。
  async recordEvent({ year, label, kind = 'encountered', areaId = null } = {}) {
    const event = {
      year: Number(year), label: String(label || ''), kind, areaId,
      recordedAt: new Date().toISOString(),
    };
    const dup = this._events.some((e) => e.year === event.year && e.label === event.label && e.kind === kind);
    if (!dup) {
      this._events.push(event);
      await this._save();
    }
    return { recorded: !dup, event };
  }

  list() {
    return [...this._skeleton.map((c) => ({ ...c, kind: 'skeleton' })), ...this._events]
      .sort((a, b) => a.year - b.year);
  }

  serialize() { return { skeleton: this._skeleton, events: this._events }; }
  restore(data) {
    if (data?.events) this._events = data.events;
    return this._events.length;
  }
}

export class EraInterlock {
  constructor(store = null) {
    this._store = store;
    this._records = []; // {id, action, createdYear, disappearedYear, condition, areaId, position}
  }

  async load() {
    if (this._store) {
      const saved = await this._store.get('era_interlock_records', 'records').catch(() => null);
      if (Array.isArray(saved)) this._records = saved;
    }
    return [...this._records];
  }

  async _save() {
    if (this._store) {
      await this._store.set('era_interlock_records', 'records', this._records).catch(() => {});
    }
  }

  // 苗を植える等の行動を仕掛けとして記録する。
  async plantSapling({ year, areaId = 'kaitaku', position = { x: 0, z: 0 } } = {}) {
    const record = {
      id: `sapling-${this._records.length + 1}`,
      action: 'plant-sapling',
      createdYear: Number(year),
      disappearedYear: null,
      condition: '経年で苗→若木→大木へ成長する',
      areaId, position,
    };
    this._records.push(record);
    await this._save();
    return record;
  }

  // 別時代での状態反映: 作成前は無し、経年で成長段階が進む。
  stateAt(record, year) {
    const y = Number(year);
    if (y < record.createdYear) return { visible: false, stage: 'unbuilt', scaleFactor: 0 };
    if (record.disappearedYear != null && y >= record.disappearedYear) {
      return { visible: false, stage: 'gone', scaleFactor: 0 };
    }
    const age = y - record.createdYear;
    const stage = age < 5 ? 'sapling' : age < 30 ? 'young-tree' : 'big-tree';
    const scaleFactor = Math.min(1, 0.3 + age / 50 * 0.7); // 苗0.3→大木1.0（経年段階表）
    return { visible: true, stage, ageYears: age, scaleFactor };
  }

  listAt(year) {
    return this._records.map((r) => ({ ...r, state: this.stateAt(r, year) }));
  }

  serialize() { return [...this._records]; }
  restore(records) {
    if (Array.isArray(records)) this._records = records;
    return this._records.length;
  }
}

// 所持品（楽器・持ち帰り服）。時代・エリアをまたいで引き継ぎ、端末へ永続化する。
export class Possessions {
  constructor(store = null) {
    this._store = store;
    this._items = { instruments: {}, clothes: {} };
  }

  async load() {
    if (this._store) {
      const saved = await this._store.get('player_state', 'possessions').catch(() => null);
      if (saved) this._items = { instruments: {}, clothes: {}, ...saved };
    }
    return this.getState();
  }

  async _save() {
    if (this._store) {
      await this._store.set('player_state', 'possessions', this._items).catch(() => {});
    }
  }

  async setInstrument(instrumentId, owned = true) {
    this._items.instruments[instrumentId] = Boolean(owned);
    await this._save();
    return this.getState();
  }

  async addClothes(clothesId) {
    this._items.clothes[clothesId] = true;
    await this._save();
    return this.getState();
  }

  getState() {
    return {
      instruments: { ...this._items.instruments },
      clothes: { ...this._items.clothes },
    };
  }
}
