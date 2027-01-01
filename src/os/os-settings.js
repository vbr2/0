// スマホ風OS層 設定（画面サイズ・縦横比・ストーン音符）。
// 定義元: ゲームエンジン要件定義書「スマホ風OS層（要件）」章。
// 端末内データはIndexedDB（大きなモデル等は任意OPFS）に統一し、localStorageは使わない。
// 標準サイズは共通2D表示の標準（カーナビサイズ基準、設定変更前の既定）。

export const NOTE_FREQUENCIES = Object.freeze({
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23,
  G4: 392.0, A4: 440.0, B4: 493.88, C5: 523.25,
});
export const NOTE_NAMES = Object.freeze(Object.keys(NOTE_FREQUENCIES));

// カーナビサイズ基準の論理画面（ベクター描画の基準寸法）。
export const CARNAVI_BASE = Object.freeze({ width: 600, height: 800 });

export const STANDARD_SCREEN = Object.freeze({
  scalePercent: 76, // リンク中央表示面に対する割合（カーナビ基準の既定）
  aspectW: 3,
  aspectH: 4,
});

export const DEFAULT_STONE_NOTES = Object.freeze({
  shop: 'C4', kaitaku: 'D4', modeling: 'E4', chat: 'F4', approval: 'G4',
  history: 'A4', settings: 'B4', data: 'C5', timemachine: 'E4',
});

export function defaultOsSettings() {
  return {
    screenScalePercent: STANDARD_SCREEN.scalePercent,
    aspectW: STANDARD_SCREEN.aspectW,
    aspectH: STANDARD_SCREEN.aspectH,
    notes: { ...DEFAULT_STONE_NOTES },
  };
}

const clamp = (v, lo, hi, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
};

// 設定値を検証・正規化する。不正値は既定へ戻し、範囲外はクランプする。
export function normalizeOsSettings(input = {}) {
  const base = defaultOsSettings();
  const notes = { ...base.notes };
  if (input && typeof input.notes === 'object' && input.notes) {
    for (const [id, note] of Object.entries(input.notes)) {
      if (NOTE_NAMES.includes(note)) notes[id] = note;
    }
  }
  return {
    screenScalePercent: clamp(input?.screenScalePercent, 50, 96, base.screenScalePercent),
    aspectW: clamp(input?.aspectW, 2, 6, base.aspectW),
    aspectH: clamp(input?.aspectH, 2, 6, base.aspectH),
    notes,
  };
}

export class OsSettingsStore {
  // store は IndexedDbStore（os_state ストア）。Nodeテストではインメモリ実装が入る。
  constructor(store = null) {
    this._store = store;
    this._settings = defaultOsSettings();
    this._loaded = false;
  }

  get settings() { return structuredClone(this._settings); }
  get loaded() { return this._loaded; }

  async load() {
    if (this._store) {
      const saved = await this._store.get('os_state', 'os-settings').catch(() => null);
      if (saved) this._settings = normalizeOsSettings(saved);
    }
    this._loaded = true;
    return this.settings;
  }

  async save(patch = {}) {
    this._settings = normalizeOsSettings({ ...this._settings, ...patch,
      notes: { ...this._settings.notes, ...(patch.notes || {}) } });
    if (this._store) {
      await this._store.set('os_state', 'os-settings', this._settings);
    }
    return this.settings;
  }

  // 大きなモデル等の任意OPFS保存入口。非対応環境では理由を返して継続する。
  async saveLargeObject(name, data) {
    const storage = globalThis.navigator?.storage;
    if (!storage?.getDirectory) return { ok: false, reason: 'OPFS_UNSUPPORTED' };
    try {
      const root = await storage.getDirectory();
      const handle = await root.getFileHandle(String(name), { create: true });
      const writable = await handle.createWritable();
      await writable.write(data);
      await writable.close();
      return { ok: true, storage: 'opfs', name: String(name) };
    } catch (err) {
      return { ok: false, reason: 'OPFS_FAILED', error: String(err?.message || err) };
    }
  }
}
