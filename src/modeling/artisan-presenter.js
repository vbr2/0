import { attachContracts } from '../remote/operable-base.js';
import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { START_STOP_CONTRACT } from '../remote/start-stop-contract.js';

export const ARTISAN_PAUSE_MESSAGE = '演奏中のためモデリングを一時停止しています';

export class ArtisanPresenter {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._state = 'ready';
    this._stateBeforePause = null;
    attachContracts(this, {
      stableId: 'modeling.ArtisanPresenter',
      className: 'ArtisanPresenter',
      systemId: 'modeling',
      contracts: [EVENT_SOURCE_CONTRACT, START_STOP_CONTRACT],
      operations: {},
      snapshot: () => ({ state: this._state, pauseMessage: this._state === 'paused' ? ARTISAN_PAUSE_MESSAGE : null }),
    });
  }

  start() { this._state = 'idle'; }
  stop() { this._state = 'stopped'; }
  startCrafting(request) {
    this._state = 'crafting';
    this._eventBus?.publish({ type: 'modeling.crafting-started', sourceId: 'modeling.ArtisanPresenter', request });
  }
  update(_dt) {}
  onPerformanceStateChanged(isActive, reason) {
    if (isActive) {
      if (this._state !== 'paused') this._stateBeforePause = this._state;
      this._state = 'paused';
      this._eventBus?.publish({
        type: 'modeling.crafting-paused', sourceId: 'modeling.ArtisanPresenter',
        reason, message: ARTISAN_PAUSE_MESSAGE,
      });
    } else if (this._state === 'paused') {
      // 無音2.5秒・CC123後の無音判定・切断即終了のいずれでも再開する
      // （従来は paused のまま再開しなかった）。
      this._state = this._stateBeforePause || 'crafting';
      this._stateBeforePause = null;
      this._eventBus?.publish({
        type: 'modeling.crafting-resumed', sourceId: 'modeling.ArtisanPresenter', reason,
      });
    }
  }
  getState() {
    return {
      state: this._state,
      pauseMessage: this._state === 'paused' ? ARTISAN_PAUSE_MESSAGE : null,
    };
  }
  completeCrafting(result) {
    this._state = 'idle';
    this._eventBus?.publish({ type: 'modeling.crafting-completed', sourceId: 'modeling.ArtisanPresenter', result });
  }
}
