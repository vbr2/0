import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { attachContracts } from '../remote/operable-base.js';

export class IceSurfaceMonitor {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._state = 'idle'; // idle | setup_guide | progress | choices
    this._payload = null;

    attachContracts(this, {
      stableId: 'skate.IceSurfaceMonitor',
      className: 'IceSurfaceMonitor',
      systemId: 'skate',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {
        showSetupGuide: { params: [], handler: () => this.showSetupGuide() },
        clear: { params: [], handler: () => this.clear() },
      },
      snapshot: () => this.getState(),
    });
  }

  showSetupGuide() {
    this._setDisplay('setup_guide', { message: 'チャットからLLMセットアップを起動できます。' });
  }

  getState() {
    return { state: this._state, payload: this._payload,
      message: this._payload?.message ?? null };
  }

  // 氷面へ文字表示する（APIキーと現在西暦は表示しない）
  showMessage(message, kind = 'notice') {
    const text = String(message ?? '');
    if (!text) { this.clear(); return; }
    this._setDisplay(kind, { message: text });
  }

  showTemporary(message, durationMs = 5000) {
    this.showMessage(message, 'temporary');
    if (this._clearTimer) clearTimeout(this._clearTimer);
    if (typeof setTimeout === 'function' && durationMs > 0) {
      this._clearTimer = setTimeout(() => this.clear(), durationMs);
      this._clearTimer.unref?.();
    }
  }

  showCraftProgress(state) {
    this._setDisplay('progress', state);
  }

  showChoices(options) {
    this._setDisplay('choices', options);
  }

  clear() {
    this._setDisplay('idle', null);
  }

  _setDisplay(state, payload) {
    this._state = state;
    this._payload = payload;
    const event = {
      type: 'skate.ice-display-changed',
      sourceId: 'skate.IceSurfaceMonitor',
      state,
      message: payload?.message ?? null,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }
}
