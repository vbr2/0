import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { START_STOP_CONTRACT } from '../remote/start-stop-contract.js';
import { attachContracts } from '../remote/operable-base.js';

export class MusicBallAttraction {
  constructor(modelGenerator = null, encyclopediaRegistrar = null, eventBus = null) {
    this._modelGenerator = modelGenerator;
    this._encyclopediaRegistrar = encyclopediaRegistrar;
    this._eventBus = eventBus;
    this._running = false;
    this._builtCount = 0;

    attachContracts(this, {
      stableId: 'kaitaku.MusicBallAttraction',
      className: 'MusicBallAttraction',
      systemId: 'kaitaku',
      contracts: [EVENT_SOURCE_CONTRACT, START_STOP_CONTRACT],
      operations: {
        buildBall: {
          params: [{ name: 'spec', type: 'object', required: false }],
          handler: ({ spec } = {}) => this.buildBall(spec),
        },
        replaceScore: {
          params: [{ name: 'scoreId', type: 'string', required: true }],
          handler: ({ scoreId }) => this.replaceScore(scoreId),
        },
      },
      snapshot: () => ({ running: this._running, builtCount: this._builtCount }),
    });
  }

  start() { this._running = true; }
  stop() { this._running = false; }

  buildBall(spec = {}) {
    this._builtCount += 1;
    const jobId = this._modelGenerator?.requestGeneration?.(spec) || `ball-${this._builtCount}`;
    const event = {
      type: 'kaitaku.music-ball-built',
      sourceId: 'kaitaku.MusicBallAttraction',
      jobId,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return jobId;
  }

  replaceScore(scoreId) {
    const event = {
      type: 'kaitaku.score-replaced',
      sourceId: 'kaitaku.MusicBallAttraction',
      scoreId,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }
}
