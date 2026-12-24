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
        buildWithWood: {
          params: [{ name: 'kaitakuArea', type: 'object', required: true }],
          handler: ({ kaitakuArea }) => this.buildWithWood(kaitakuArea),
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

  // 既存互換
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

  /**
   * 木材連携によるミュージックボール建築
   * 要点指示書: 「段階3解錠、木材20、不足時は開始せず不足分通知、消費は確定時のみ」
   * @param {KaitakuArea} kaitakuArea
   */
  buildWithWood(kaitakuArea) {
    const currentStage = kaitakuArea?.getStage?.() ?? 1;
    const currentWood = kaitakuArea?.getWood?.() ?? 0;
    const REQUIRED_STAGE = 3;
    const REQUIRED_WOOD = 20;

    if (currentStage < REQUIRED_STAGE) {
      return {
        success: false,
        reason: 'stage_too_low',
        message: `段階3未満のため筐体を建設できません（現在段階: ${currentStage}）。`,
      };
    }

    if (currentWood < REQUIRED_WOOD) {
      const deficit = REQUIRED_WOOD - currentWood;
      return {
        success: false,
        reason: 'insufficient_wood',
        required: REQUIRED_WOOD,
        current: currentWood,
        deficit,
        message: `木材が不足しています（必要: ${REQUIRED_WOOD}、所持: ${currentWood}、不足: ${deficit}）。`,
      };
    }

    // 消費確定
    const spentSuccess = kaitakuArea?.spendWood?.(REQUIRED_WOOD);
    if (!spentSuccess) {
      return {
        success: false,
        reason: 'spend_failed',
        message: '木材の消費処理に失敗しました。',
      };
    }

    // 建設実行
    const jobId = this.buildBall({ source: 'wood_attraction', cost: REQUIRED_WOOD });
    return {
      success: true,
      jobId,
      remainingWood: kaitakuArea.getWood(),
    };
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
