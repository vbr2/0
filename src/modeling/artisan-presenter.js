import { attachContracts } from '../remote/operable-base.js';
import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { START_STOP_CONTRACT } from '../remote/start-stop-contract.js';

export const ARTISAN_PAUSE_MESSAGE = '演奏中のためモデリングを一時停止しています';
export const ARTISAN_RESUME_MESSAGE = '演奏が終了したためモデリングを再開します';

export class ArtisanPresenter {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._state = 'ready';
    this._stateBeforePause = null;
    this._areaId = 'skate';
    this._lastMessage = null;
    attachContracts(this, {
      stableId: 'modeling.ArtisanPresenter',
      className: 'ArtisanPresenter',
      systemId: 'modeling',
      contracts: [EVENT_SOURCE_CONTRACT, START_STOP_CONTRACT],
      operations: {},
      snapshot: () => this.getState(),
    });
  }

  start() { this._state = 'idle'; }
  stop() { this._state = 'stopped'; }
  startCrafting(request) {
    this._state = 'crafting';
    this._eventBus?.publish({ type: 'modeling.crafting-started', sourceId: 'modeling.ArtisanPresenter', request });
  }
  update(_dt) {}
  // 表示面: スケートでは氷面のみ、他エリアでは吹き出しとチャットのみ
  setArea(areaId) { this._areaId = areaId || 'skate'; return this.getDisplaySurface(); }
  getDisplaySurface() { return this._areaId === 'skate' ? 'ice' : 'speech'; }
  onPerformanceStateChanged(isActive, reason) {
    if (isActive) {
      if (this._state !== 'paused') this._stateBeforePause = this._state;
      this._state = 'paused';
      this._lastMessage = ARTISAN_PAUSE_MESSAGE;
      this._eventBus?.publish({
        type: 'modeling.crafting-paused', sourceId: 'modeling.ArtisanPresenter',
        reason, message: ARTISAN_PAUSE_MESSAGE, displaySurface: this.getDisplaySurface(),
      });
    } else if (this._state === 'paused') {
      // 無音2.5秒・CC123後の無音判定・切断即終了のいずれでも再開する
      // （従来は paused のまま再開しなかった）。
      this._state = this._stateBeforePause || 'crafting';
      this._stateBeforePause = null;
      this._lastMessage = ARTISAN_RESUME_MESSAGE;
      this._eventBus?.publish({
        type: 'modeling.crafting-resumed', sourceId: 'modeling.ArtisanPresenter',
        reason, message: ARTISAN_RESUME_MESSAGE, displaySurface: this.getDisplaySurface(),
      });
    }
  }
  getState() {
    return {
      state: this._state,
      areaId: this._areaId,
      displaySurface: this.getDisplaySurface(),
      pauseMessage: this._state === 'paused' ? ARTISAN_PAUSE_MESSAGE : null,
      message: this._state === 'paused' ? ARTISAN_PAUSE_MESSAGE : this._lastMessage,
    };
  }
  completeCrafting(result) {
    this._state = 'idle';
    this._eventBus?.publish({ type: 'modeling.crafting-completed', sourceId: 'modeling.ArtisanPresenter', result });
  }
}
