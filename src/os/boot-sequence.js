// 起動順序（定義元: ゲームエンジン要件定義書「スマホ風OS層（要件）」章）。
// ①アクセス直後、他の処理に先立って標準サイズの2D画面をスケートリンク中央に
//   表示し、リンク中央真上カメラで示す。
// ②その後に初期化とモデリングを並行実行し、進捗をリンク中央の2D画面に表示する。
// ③モデリング完了後、指定サイズ・縦横比へ拡大縮小してリンク中央表示面へ配置し、
//   タップ割り戻しも追随させる。
// ④配置の後、カメラをメニューエリア真上へ切り替え、メニューエリアを
//   最初の操作画面とする。

export const BOOT_PHASES = Object.freeze([
  'standard-screen', // ①標準サイズ表示
  'parallel-init',   // ②初期化・モデリング並行＋進捗表示
  'configured-placement', // ③指定サイズ配置
  'menu-camera',     // ④メニューエリア真上カメラ（最初の操作画面）
]);

export class BootSequence {
  constructor({ screen, onPhase = null } = {}) {
    this._screen = screen;
    this._onPhase = onPhase;
    this._phase = null;
    this._progress = { init: 0, modeling: 0 };
    this._history = [];
  }

  get phase() { return this._phase; }
  get history() { return [...this._history]; }
  get progress() {
    const { init, modeling } = this._progress;
    return { init, modeling, overall: Math.round((init + modeling) / 2) };
  }

  _enter(phase, detail = {}) {
    this._phase = phase;
    const entry = { phase, at: Date.now(), ...detail };
    this._history.push(entry);
    this._onPhase?.(entry, this.getState());
    return entry;
  }

  // ①標準サイズの2D画面をリンク中央に表示する（他の処理より先）。
  showStandardScreen() {
    const size = this._screen.standardSize();
    this._screen.show('boot', { title: '起動中', progress: 0 }, 'rink-center');
    this._screen.setCamera('center-top');
    return this._enter('standard-screen', { size, cameraId: 'center-top' });
  }

  // ②初期化とモデリングを並行実行し、進捗を2D画面に表示する。
  // initTask / modelingTask は進捗コールバック (0..100) を受け取る非同期関数。
  async runParallel({ initTask, modelingTask }) {
    if (this._phase !== 'standard-screen') {
      throw new Error(`BOOT_ORDER:parallel-init requires standard-screen, got ${this._phase}`);
    }
    this._enter('parallel-init');
    const report = (key) => (percent) => {
      this._progress[key] = Math.min(100, Math.max(0, Number(percent) || 0));
      this._screen.show('boot',
        { title: '起動中', progress: this.progress.overall, detail: this.progress },
        'rink-center');
      this._onPhase?.({ phase: 'progress', progress: this.progress }, this.getState());
    };
    const run = async (task, key) => {
      if (typeof task !== 'function') { report(key)(100); return null; }
      const result = await task(report(key));
      report(key)(100);
      return result;
    };
    // 並行実行（直列にしない）。
    const [initResult, modelingResult] = await Promise.all([
      run(initTask, 'init'), run(modelingTask, 'modeling'),
    ]);
    return { initResult, modelingResult };
  }

  // ③指定サイズ・縦横比へ拡大縮小してリンク中央表示面へ配置する。
  placeConfigured() {
    if (this._phase !== 'parallel-init') {
      throw new Error(`BOOT_ORDER:configured-placement requires parallel-init, got ${this._phase}`);
    }
    const size = this._screen.configuredSize();
    this._screen.show('boot', { title: '起動完了', progress: 100 }, 'rink-center');
    return this._enter('configured-placement', { size, cameraId: 'center-top' });
  }

  // ④カメラをメニューエリア真上へ切り替える。メニューエリアが最初の操作画面。
  switchToMenuCamera() {
    if (this._phase !== 'configured-placement') {
      throw new Error(`BOOT_ORDER:menu-camera requires configured-placement, got ${this._phase}`);
    }
    this._screen.setCamera('menu-top');
    return this._enter('menu-camera', { cameraId: 'menu-top', firstScreen: 'menu-area' });
  }

  async run({ initTask, modelingTask } = {}) {
    this.showStandardScreen();
    const results = await this.runParallel({ initTask, modelingTask });
    this.placeConfigured();
    this.switchToMenuCamera();
    return { ...results, state: this.getState() };
  }

  getState() {
    return { phase: this._phase, progress: this.progress,
      cameraId: this._screen.getState().cameraId, history: this.history };
  }
}
