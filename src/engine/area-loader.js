/**
 * 段階5「基盤の仕上げ」: エリア取得分離・版キャッシュ・入場時動的取得。
 * ハブ必須モジュールのみ先行取得し、エリア固有モジュールは入場時に
 * 動的importする。版一致時はarea_cacheを再利用し、版不一致・公開
 * フラグ変化時は再取得する。取得順はキャッシュ→接続端末→Pages。
 * 通信失敗時はキャッシュで継続し、未公開停止とは区別する
 * （取得失敗を全公開フォールバックにしない）。
 */
export const HUB_REQUIRED_MODULES = [
  'src/main.js', 'src/render/skate-stage.js', 'src/areas/skate-area.js',
  'src/areas/ice-surface-monitor.js', 'src/engine/game-engine.js',
  'src/engine/area-manager.js', 'src/engine/camera-controller.js',
];
// 店舗モジュール20件の割当（先行7・遅延13）。実在ファイルへの割当であり、
// 先行は入場直後に必要な描画・回遊・音響、遅延は残りとする。
export const SHOP_MODULE_ALLOCATION = {
  eager: [
    'src/areas/shop-area.js', 'src/areas/shop-renderer.js',
    'src/render/shop-interior-model.js', 'src/render/japanese-building-model.js',
    'src/areas/circulation-walker.js', 'src/areas/acoustic-zone-manager.js',
    'src/audio/acoustic-zones.js',
  ],
  lazy: [
    'src/areas/instruments.js', 'src/areas/topic-classifier.js',
    'src/areas/shop-camera.js', 'src/areas/stage-performance.js',
    'src/audio/stage-music-cue.js', 'src/avatar/motion-player.js',
    'src/avatar/avatar-controller.js', 'src/avatar/tendon-matrix.js',
    'src/models/model-manifest-loader.js', 'src/models/visibility-evaluator.js',
    'src/models/model-placement-manager.js', 'src/modeling/artisan-presenter.js',
    'src/net/intent-classifier.js',
  ],
};
export const AREA_MODULES = {
  skate: ['src/areas/skate-area.js', 'src/areas/show-program.js', 'src/areas/curling.js', 'src/areas/skate-formation.js'],
  kaitaku: ['src/areas/kaitaku-area.js', 'src/areas/kaitaku-renderer.js', 'src/areas/music-ball-attraction.js'],
  shop: [...SHOP_MODULE_ALLOCATION.eager, ...SHOP_MODULE_ALLOCATION.lazy],
  modeling: ['src/modeling/app/ModelingApp.js', 'src/modeling/app/ModelingManager.js'],
};

export class AreaLoader {
  constructor({ store = null, fetchImpl = null, peerFetch = null, importImpl = null, onProgress = null } = {}) {
    this._store = store; // IndexedDbStore（area_cache）
    this._fetch = fetchImpl || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
    this._peerFetch = peerFetch; // 接続端末からの取得（P2P）。未接続時はnull
    this._import = importImpl || ((path) => import(/* @vite-ignore */ path));
    this._onProgress = onProgress;
    this._loaded = new Map(); // areaId -> {version, published, source, modules}
    this._loading = { active: false, areaId: null, done: 0, total: 0, percent: 0 };
    this._registry = null; // 直近に取得できたarea-registry（失敗時に保持）
    this._startupVersion = null;
  }

  getLoadingState() { return { ...this._loading }; }
  getLoadedAreas() { return [...this._loaded.entries()].map(([areaId, v]) => ({ areaId, ...v, modules: [...v.modules] })); }

  _progress(areaId, done, total) {
    this._loading = { active: done < total, areaId, done, total, percent: total ? Math.round((done / total) * 100) : 100 };
    this._onProgress?.({ ...this._loading });
  }

  /** 起動データ版を共有する（P2P相手と版を照合できる）。 */
  shareStartupVersion(version) { this._startupVersion = String(version); return this._startupVersion; }
  getStartupVersion() { return this._startupVersion; }

  /**
   * area-registry取得。通信失敗時は直近取得分（キャッシュ）で継続し、
   * キャッシュも無い場合は「不明」として入場を止める側へ倒す
   * （全公開フォールバックにしない）。
   */
  async fetchRegistry(url = './src/config/area-registry.json') {
    try {
      if (!this._fetch) throw new Error('NO_FETCH');
      const res = await this._fetch(url, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP_${res.status}`);
      const data = await res.json();
      this._registry = data;
      await this._store?.set('area_cache', 'area-registry', data).catch(() => {});
      return { ok: true, source: 'pages', registry: data };
    } catch (e) {
      const cached = this._registry || await this._store?.get('area_cache', 'area-registry').catch(() => null);
      if (cached) return { ok: true, source: 'cache', registry: cached, error: String(e?.message || e) };
      return { ok: false, source: 'none', registry: null, reason: 'REGISTRY_UNAVAILABLE', error: String(e?.message || e) };
    }
  }

  _areaEntry(registry, areaId) {
    return registry?.areas?.find((a) => a.id === areaId) || null;
  }

  /**
   * 入場時取得。版一致キャッシュは再利用、版不一致・公開フラグ変化は
   * 再取得。未公開は取得せず入場停止（通信失敗の継続と区別する）。
   */
  async loadArea(areaId, { registry = null, basePath = '../../' } = {}) {
    const reg = registry || this._registry;
    const entry = this._areaEntry(reg, areaId);
    if (entry && entry.published === false) {
      return { ok: false, reason: 'not_published', message: 'このエリアはまだ公開されていません。', source: 'registry' };
    }
    const version = String(entry?.version ?? '1');
    const cached = await this._store?.get('area_cache', `area:${areaId}`).catch(() => null);
    const modules = AREA_MODULES[areaId] || [];
    if (cached && cached.version === version && cached.published === (entry?.published ?? true)
        && this._loaded.has(areaId)) {
      return { ok: true, areaId, version, source: 'cache', modules: [...modules], reused: true };
    }
    // 取得順: キャッシュ（版一致のみ）→接続端末→Pages（動的import）
    let source = 'pages';
    if (this._peerFetch) {
      const peer = await this._peerFetch(areaId, version).catch(() => null);
      if (peer?.ok && String(peer.version) === version) source = 'peer';
    }
    // 店舗は先行7件で初期描画を可能にし、遅延13件は表示後に非同期反映する
    // （TI-E23-01／TI-S-I14）。各モジュールは5秒タイムアウト＋再試行1回。
    const eager = areaId === 'shop' ? SHOP_MODULE_ALLOCATION.eager : modules;
    const lazy = areaId === 'shop' ? SHOP_MODULE_ALLOCATION.lazy : [];
    const importWithTimeout = async (path) => {
      let lastError = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          await Promise.race([
            this._import(basePath + path),
            new Promise((_, reject) => setTimeout(
              () => reject(new Error(`MODULE_LOAD_TIMEOUT:${path}`)), 5000)),
          ]);
          return path;
        } catch (e) { lastError = e; }
      }
      throw lastError;
    };
    this._progress(areaId, 0, modules.length);
    let done = 0;
    const loadBatch = async (paths) => {
      const results = await Promise.allSettled(paths.map(async (path) => {
        const loaded = await importWithTimeout(path);
        done += 1;
        this._progress(areaId, done, modules.length);
        return loaded;
      }));
      const failed = results.filter((r) => r.status === 'rejected');
      if (failed.length) throw failed[0].reason;
      return results.map((r) => r.value);
    };
    let eagerLoaded;
    try {
      eagerLoaded = await loadBatch(eager);
    } catch (e) {
      // 通信失敗時はキャッシュ継続（版が古くても表示を壊さない）
      if (cached) {
        this._progress(areaId, modules.length, modules.length);
        return { ok: true, areaId, version: cached.version, source: 'cache', modules: cached.modules || [], degraded: true, error: String(e?.message || e) };
      }
      this._progress(areaId, modules.length, modules.length);
      return {
        ok: false, reason: 'FETCH_FAILED', areaId, fallback: true,
        notice: '基本モデルで動作中（エリア取得に失敗したため基本形状で表示します）',
        error: String(e?.message || e),
      };
    }
    const record = {
      version, published: entry?.published ?? true, source,
      modules: eagerLoaded, eager: eagerLoaded, lazy: [], loadedAt: Date.now(),
    };
    this._loaded.set(areaId, record);
    await this._store?.set('area_cache', `area:${areaId}`, record).catch(() => {});
    // 遅延分は表示を止めずに非同期で反映する
    const lazyPromise = (async () => {
      if (!lazy.length) return [];
      try {
        const lazyLoaded = await loadBatch(lazy);
        record.lazy = lazyLoaded;
        record.modules = [...eagerLoaded, ...lazyLoaded];
        await this._store?.set('area_cache', `area:${areaId}`, record).catch(() => {});
        return lazyLoaded;
      } catch (e) {
        record.lazyError = String(e?.message || e);
        return [];
      }
    })();
    if (!lazy.length) {
      await this._store?.set('area_cache', `area:${areaId}`, record).catch(() => {});
    }
    return {
      ok: true, areaId, version, source, modules: eagerLoaded,
      eager: eagerLoaded, lazyCount: lazy.length, lazyPromise, reused: false,
    };
  }

  /** 前エリア破棄（入場時の取得と対）。保持キャッシュは残す。 */
  unloadArea(areaId) {
    const had = this._loaded.delete(areaId);
    return { ok: had, areaId, cacheKept: true };
  }

  /**
   * モデル＋リグを1通信で取得する。5秒タイムアウト＋1回再試行、
   * 失敗時は基本形状fallbackと「基本モデルで動作中」表示を返す。
   */
  async fetchModelWithRig(url, { timeoutMs = 5000 } = {}) {
    const attempt = async () => {
      if (!this._fetch) throw new Error('NO_FETCH');
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
      try {
        const res = await this._fetch(url, { cache: 'no-cache', signal: ctrl?.signal });
        if (!res.ok) throw new Error(`HTTP_${res.status}`);
        return await res.json();
      } finally { if (timer) clearTimeout(timer); }
    };
    let lastError = null;
    for (let i = 0; i < 2; i++) { // 初回＋再試行1回
      try {
        const data = await attempt();
        return { ok: true, attempts: i + 1, model: data?.model ?? data, rig: data?.rig ?? data?.skeleton ?? null, fallback: false };
      } catch (e) { lastError = e; }
    }
    return {
      ok: false, attempts: 2, fallback: true,
      notice: '基本モデルで動作中（モデル取得に失敗したため基本形状で表示します）',
      basicShape: { kind: 'box', halfExtents: [0.3, 0.9, 0.2] },
      error: String(lastError?.message || lastError),
    };
  }
}
