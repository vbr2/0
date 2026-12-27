/**
 * ローディング共通部（共通基盤5カテゴリの1つ、TI-E22-01／TI-S-I14）。
 * 定義元: ゲームエンジン詳細設計書 第6章6.1節・6.3節（担当はGameEngine）。
 * 初期ローディングと3Dステージ読み込み表示（スピナー・進捗）を
 * エンジン側で一元定義し、完了時に中央スピナーを含め完全非表示化する。
 * ローディング中でもチャット入力は操作可能とするため、オーバーレイは
 * ポインタイベントを通す（表示は従来どおり、操作だけ遮らない）。
 * DOM要素は呼び出し側が注入する。登録クラス49件は変えない共通部とする。
 */
export class LoadingOverlay {
  constructor(elements = {}, eventBus = null) {
    this._el = elements;
    this._eventBus = eventBus;
    this._percent = 0;
    this._visible = true;
    if (this._el.overlay) this._el.overlay.style.pointerEvents = 'none';
  }

  isVisible() { return this._visible; }

  show(text) {
    this._visible = true;
    if (this._el.overlay) {
      this._el.overlay.style.display = 'flex';
      this._el.overlay.style.pointerEvents = 'none';
    }
    if (text) this.setProgress(this._percent, text);
    return this.getState();
  }

  setProgress(percent, text) {
    const p = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));
    this._percent = p;
    if (this._el.bar) this._el.bar.style.width = `${p}%`;
    if (this._el.percentLabel) this._el.percentLabel.textContent = `${p}%`;
    if (text && this._el.textLabel) this._el.textLabel.textContent = text;
    this._eventBus?.publish({
      type: 'engine.loading-progress', sourceId: 'engine.LoadingOverlay', percent: p,
    });
    return this.getState();
  }

  // 完了時完全非表示（中央スピナー含む。残留要素を出さない）。
  complete(text = '読み込み完了') {
    this.setProgress(100, text);
    this._visible = false;
    if (this._el.overlay) this._el.overlay.style.display = 'none';
    this._eventBus?.publish({
      type: 'engine.loading-completed', sourceId: 'engine.LoadingOverlay',
    });
    return this.getState();
  }

  getState() {
    return { visible: this._visible, percent: this._percent };
  }
}
