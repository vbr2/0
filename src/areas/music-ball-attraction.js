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
    this._pending = null; // 仮出現中（承認確定まで木材を消費しない）
    this._score = null; // 差し替え済みMusicXML（曲差し替えは消費なし）
    this._createdYear = null; // 承認確定年の作成年月日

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

  /**
   * からくり師との対話作成: 仕様確定→仮出現。木材20の消費は承認確定時のみで、
   * 差し戻し・取消しでは消費しない。二重承認は防止する。
   * 不足時は開始せず不足分を通知する（吹き出し＋チャットは呼び出し側）。
   */
  proposeBuild(kaitakuArea, { year = 2026 } = {}) {
    const stage = kaitakuArea?.getStage?.() ?? 1;
    const wood = kaitakuArea?.getWood?.() ?? 0;
    if (stage < 3) {
      return { success: false, reason: 'stage_too_low',
        message: `段階3未満のため筐体を建設できません（現在段階: ${stage}）。` };
    }
    if (wood < 20) {
      return { success: false, reason: 'insufficient_wood', required: 20, current: wood,
        deficit: 20 - wood,
        message: `木材が不足しています（必要: 20、所持: ${wood}、不足: ${20 - wood}）。` };
    }
    if (this._pending) return { success: false, reason: 'already_pending' };
    this._pending = { state: 'provisional', proposedYear: year, cost: 20 };
    return { success: true, state: 'provisional', message: 'ミュージックボール筐体が仮出現しました。承認または差し戻しをしてください（承認確定時に木材20を消費します）。' };
  }

  approveBuild(kaitakuArea, { year = 2026 } = {}) {
    if (!this._pending) return { success: false, reason: 'no_pending' };
    if (this._pending.state !== 'provisional') {
      return { success: false, reason: 'already_decided' }; // 二重承認防止
    }
    const wood = kaitakuArea?.getWood?.() ?? 0;
    if (wood < 20) {
      return { success: false, reason: 'insufficient_wood', required: 20, current: wood, deficit: 20 - wood,
        message: `木材が不足しています（必要: 20、所持: ${wood}、不足: ${20 - wood}）。` };
    }
    if (!kaitakuArea.spendWood(20)) return { success: false, reason: 'spend_failed' };
    this._pending.state = 'approved';
    this._createdYear = year; // 作成年月日は承認確定年
    const jobId = this.buildBall({ source: 'wood_attraction', cost: 20, createdYear: year });
    const result = { success: true, jobId, remainingWood: kaitakuArea.getWood(), createdYear: year };
    this._pending = null;
    return result;
  }

  rejectBuild() {
    if (!this._pending) return { success: false, reason: 'no_pending' };
    if (this._pending.state !== 'provisional') return { success: false, reason: 'already_decided' };
    this._pending = null; // 差し戻しでは木材を消費しない
    return { success: true, state: 'rejected', message: '差し戻しました。仮出現を取り消し、木材は消費していません。' };
  }

  getCreatedYear() { return this._createdYear; }
  getPending() { return this._pending ? { ...this._pending } : null; }

  // 曲差し替え: MusicXMLを保存し、筐体の動き（回転・発光）を曲の拍へ連動させる。
  // 消費はなし。score は {id, bpm, beats} または scoreId 文字列。
  replaceScore(scoreId, score = null) {
    this._score = typeof scoreId === 'object' && scoreId !== null
      ? { bpm: 120, beats: 16, ...scoreId }
      : { id: scoreId, bpm: score?.bpm ?? 120, beats: score?.beats ?? 16,
          musicXml: score?.musicXml ?? null };
    const event = {
      type: 'kaitaku.score-replaced',
      sourceId: 'kaitaku.MusicBallAttraction',
      scoreId: this._score.id,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return { success: true, score: { ...this._score }, woodConsumed: 0 };
  }

  // 曲連動の動き: 拍位置から回転角と発光強度を求める（時刻だけの回転にしない）。
  motionAt(elapsedSec) {
    const bpm = this._score?.bpm ?? 120;
    const beat = Math.max(0, elapsedSec) * bpm / 60;
    const phase = beat % 1;
    return {
      beat,
      rotationY: beat * (Math.PI / 2),
      emissiveIntensity: 0.5 + Math.sin(phase * Math.PI * 2) * 0.3,
      scoreId: this._score?.id ?? null,
    };
  }

  replaceScoreLegacy(scoreId) {
    const event = {
      type: 'kaitaku.score-replaced',
      sourceId: 'kaitaku.MusicBallAttraction',
      scoreId,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }
}
