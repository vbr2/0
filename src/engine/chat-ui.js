/**
 * チャットUI共通部（共通基盤5カテゴリの1つ、TI-E22-01）。
 * 定義元: ゲームエンジン詳細設計書 第6章6.1節・6.3節。
 * チャット表示切替・履歴・スクロール・吹き出し表示をエンジン側で一元定義し、
 * 各エリア／画面はこの公開操作を呼び出す（index.htmlに重複定義を持たない）。
 * DOM要素は呼び出し側が注入する（Nodeテストでは偽要素で検証できる）。
 * 登録クラス49件の構成は変えないため、ClassRegistryへは登録しない共通部とする。
 */
export class ChatUi {
  constructor(elements = {}, eventBus = null) {
    this._el = elements;
    this._eventBus = eventBus;
    this._open = true;
    this._savedScrollTop = 0;
    this._savedInput = '';
  }

  isOpen() { return this._open; }

  // 開閉。非表示時はチャット領域を完全に畳み（背景色だけの帯を残さない）、
  // 再表示時はスクロール位置と入力途中文字列を保持する（6.3節）。
  setOpen(open) {
    const next = Boolean(open);
    const { body, toggleButton, history, input } = this._el;
    if (!next && this._open) {
      this._savedScrollTop = history?.scrollTop ?? 0;
      this._savedInput = input?.value ?? '';
    }
    this._open = next;
    if (body) body.style.display = next ? 'block' : 'none';
    if (toggleButton) toggleButton.textContent = next ? 'チャットを閉じる' : 'チャットを開く';
    if (next) {
      if (input && this._savedInput && !input.value) input.value = this._savedInput;
      if (history) history.scrollTop = this._savedScrollTop;
    }
    this._eventBus?.publish({
      type: 'engine.chat-visibility-changed', sourceId: 'engine.ChatUi', open: next,
    });
    return next;
  }

  toggle() { return this.setOpen(!this._open); }

  // 履歴へ1行追加して末尾へスクロールする。吹き出し表示時も履歴に同文面を残す。
  appendLine(text) {
    const { history } = this._el;
    if (!history) return false;
    history.textContent += `\n${text}`;
    history.scrollTop = history.scrollHeight;
    return true;
  }

  setGenerating(active) {
    const { generatingBanner } = this._el;
    if (generatingBanner) generatingBanner.style.display = active ? 'inline' : 'none';
  }

  setModeLabel(text) { if (this._el.modeLabel) this._el.modeLabel.textContent = text; }
  setIntentLabel(text) { if (this._el.intentLabel) this._el.intentLabel.textContent = text; }

  // 吹き出し（職人表示面のうち吹き出し担当）。チャット入力欄・操作要素に
  // 重ねない配置は画面側CSSが担い、表示切替はここで一元化する。
  showBubble(text) {
    const { bubble } = this._el;
    if (!bubble || !text) return false;
    bubble.textContent = text;
    bubble.style.display = 'block';
    return true;
  }

  hideBubble() {
    if (this._el.bubble) this._el.bubble.style.display = 'none';
  }

  getState() {
    return {
      open: this._open,
      bubbleVisible: this._el.bubble?.style?.display === 'block',
      generating: this._el.generatingBanner?.style?.display === 'inline',
    };
  }
}
