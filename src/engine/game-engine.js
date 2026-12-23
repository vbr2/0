import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { INITIALIZABLE_CONTRACT } from '../remote/initializable-contract.js';
import { START_STOP_CONTRACT } from '../remote/start-stop-contract.js';
import { attachContracts } from '../remote/operable-base.js';

export class GameEngine {
  constructor(deps = {}) {
    this._deps = deps;
    this._running = false;
    this._currentAreaId = null;
    this._debug = false;
    this._eventBus = deps.eventBus || null;

    attachContracts(this, {
      stableId: 'engine.GameEngine',
      className: 'GameEngine',
      systemId: 'engine',
      contracts: [EVENT_SOURCE_CONTRACT, INITIALIZABLE_CONTRACT, START_STOP_CONTRACT],
      operations: {
        switchArea: {
          params: [{ name: 'areaId', type: 'string', required: true }],
          handler: ({ areaId }) => this.switchArea(areaId),
        },
        getSystemStatus: {
          params: [],
          handler: () => this.getSystemStatus(),
        },
      },
      snapshot: () => this.getSystemStatus(),
      onDispose: () => this.stop(),
    });
  }

  initialize(config = {}) {
    this._debug = Boolean(config.debug);
    this._deps.inputMidiManager?.initialize?.();
    this._deps.physicsCore?.initialize?.();
    this._deps.llmChatService?.initialize?.();
    this._deps.spatialAudioEngine?.initialize?.();
  }

  start() {
    this._running = true;
  }

  stop() {
    this._running = false;
  }

  switchArea(areaId, options = {}) {
    const res = this._deps.areaManager?.loadArea(areaId, options);
    if (res?.ok) {
      this._currentAreaId = areaId;
      const event = {
        type: 'engine.area-switched',
        sourceId: 'engine.GameEngine',
        areaId,
      };
      this._emitDirectEvent(event);
      this._eventBus?.publish(event);
    }
    return res;
  }

  reportError(error, context = {}) {
    const event = {
      type: 'engine.error-occurred',
      sourceId: 'engine.GameEngine',
      message: error instanceof Error ? error.message : String(error),
      context,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return event;
  }

  getSystemStatus() {
    return {
      running: this._running,
      currentAreaId: this._currentAreaId,
      debug: this._debug,
    };
  }
}
