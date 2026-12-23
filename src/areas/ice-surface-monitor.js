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
      snapshot: () => ({ state: this._state }),
    });
  }

  showSetupGuide() {
    this._setDisplay('setup_guide', { message: 'チャットからLLMセットアップを起動できます。' });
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
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }
}
