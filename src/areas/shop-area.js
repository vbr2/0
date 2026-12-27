import { BaseArea } from './base-area.js';
import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { START_STOP_CONTRACT } from '../remote/start-stop-contract.js';
import { attachContracts } from '../remote/operable-base.js';
import { StagePerformance } from './stage-performance.js';
import { INSTRUMENTS, instrumentById, planInstrumentPerformance } from './instruments.js';

// 回り舞台6舞台（2026-12-25 Bacon承認・本登録: kabuki廃止、講談=男性1人・落語=女性1人、
// もう一方は一階中部座敷待機、接続廊下を通らず回り舞台反転で出入り）
export const STAGE_PRESETS = [
  { id: 'kodan', name: '講談', rotationY: 0, performer: 'male', solo: true, performerCount: 1, nonPerformerRole: 'waiting-in-zashiki', waitingArea: 'zashiki-1f', accessRoute: 'turntable-back-from-zashiki' },
  { id: 'rakugo', name: '落語', rotationY: Math.PI, performer: 'female', solo: true, performerCount: 1, nonPerformerRole: 'waiting-in-zashiki', waitingArea: 'zashiki-1f', accessRoute: 'turntable-back-from-zashiki' },
  { id: 'classical', name: 'クラシック', rotationY: 0 },
  { id: 'jazz', name: 'ジャズ', rotationY: Math.PI },
  { id: 'okinawa', name: '沖縄', rotationY: 0 },
  { id: 'rock', name: 'ロック', rotationY: Math.PI },
];

export class ShopArea extends BaseArea {
  constructor(eventBus = null) {
    super('shop', 'area', {}, {});
    this._eventBus = eventBus;
    this._floor = 1;
    this._walletKaitaku = null; // KaitakuArea 連携用
    this._instruments = {}; // 楽器は木材交換で入手するまで未所持
    this._currentStagePresetId = 'kodan';
    this._stagePerformance = new StagePerformance();
    this._turntable = { angleRad: 0, targetRad: 0, rotating: false }; // 回転演出（180度・6.0秒）
    this._performance = null; // 現在地演奏中

    attachContracts(this, {
      stableId: 'shop.ShopArea',
      className: 'ShopArea',
      systemId: 'shop',
      contracts: [EVENT_SOURCE_CONTRACT, START_STOP_CONTRACT],
      operations: {
        switchStage: {
          params: [{ name: 'floor', type: 'number', required: true }],
          handler: ({ floor }) => this.switchStage(floor),
        },
        switchStagePreset: {
          params: [{ name: 'presetId', type: 'string', required: true }],
          handler: ({ presetId }) => this.switchStagePreset(presetId),
        },
        startStagePerformance: {
          params: [{ name: 'presetId', type: 'string', required: true }],
          handler: ({ presetId }) => this.startStagePerformance(presetId),
        },
        updateStagePerformance: {
          params: [{ name: 'dt', type: 'number', required: true }],
          handler: ({ dt }) => this.updateStagePerformance(dt),
        },
        exchangeInstrument: {
          params: [{ name: 'instrumentId', type: 'string', required: true }],
          handler: ({ instrumentId }) => this.exchangeInstrument(instrumentId),
        },
      },
      snapshot: () => ({
        areaId: this._areaId,
        floor: this._floor,
        currentStagePreset: this._currentStagePresetId,
        stagePerformance: this._stagePerformance.getState(),
        instruments: { ...this._instruments },
      }),
      onDispose: () => super.dispose(),
    });
  }

  start() { this.enter(); }
  stop() { this.exit(); }

  enter(context = {}) {
    super.enter(context);
    const event = { type: 'shop.area-entered', sourceId: 'shop.ShopArea' };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }

  setWallet(kaitakuArea) {
    this._walletKaitaku = kaitakuArea;
  }

  switchStage(floor) {
    this._floor = Number(floor);
    const event = {
      type: 'shop.stage-switched',
      sourceId: 'shop.ShopArea',
      floor: this._floor,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }

  // 回り舞台6舞台切替: 待機面準備→180度回転（6.0秒）の過程を経る。
  // 講談・落語は演目（StagePerformance）も開始する。
  switchStagePreset(presetId) {
    const preset = STAGE_PRESETS.find(p => p.id === presetId);
    if (!preset) {
      return { success: false, reason: 'invalid_preset' };
    }
    this._currentStagePresetId = presetId;
    this._turntable = {
      angleRad: this._turntable.angleRad,
      fromRad: this._turntable.angleRad,
      targetRad: preset.rotationY,
      elapsedSec: 0,
      durationSec: 6.0,
      rotating: this._turntable.angleRad !== preset.rotationY,
    };
    let performance = null;
    if (presetId === 'kodan' || presetId === 'rakugo') {
      performance = this.startStagePerformance(presetId);
    }
    const event = {
      type: 'shop.stage-preset-switched',
      sourceId: 'shop.ShopArea',
      presetId,
      rotationY: preset.rotationY,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return { success: true, presetId, rotationY: preset.rotationY, performance };
  }

  // 回転演出の進行（easeInOutで180度・6.0秒）
  updateTurntable(dtSec) {
    const tt = this._turntable;
    if (!tt.rotating) return { ...tt };
    tt.elapsedSec += Math.max(0, Number(dtSec) || 0);
    const t = Math.min(1, tt.elapsedSec / tt.durationSec);
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    tt.angleRad = tt.fromRad + (tt.targetRad - tt.fromRad) * e;
    if (t >= 1) tt.rotating = false;
    return { ...tt };
  }

  getTurntableState() { return { ...this._turntable }; }

  // 講談（男性1人）／落語（女性1人）の舞台演目開始。担当外プリセットは開始しない
  startStagePerformance(presetId) {
    const res = this._stagePerformance.start(presetId);
    if (res.success) {
      this._currentStagePresetId = presetId;
      const event = { type: 'shop.stage-performance-started', sourceId: 'shop.ShopArea', presetId, performer: res.performer };
      this._emitDirectEvent(event);
      this._eventBus?.publish(event);
    }
    return res;
  }
  updateStagePerformance(dt) {
    return this._stagePerformance.update(dt);
  }

  /**
   * 楽器交換
   * 要点指示書: 「楽器交換（木材10、店舗詳細第8章が定義元、チャット完結の形）」
   * 木材10未満なら交換せず不足分を返し、成功時のみ消費して所持状態を設定。
   */
  exchangeInstrument(instrumentId) {
    const REQUIRED_WOOD = 10; // 店舗詳細第8章定義
    if (!instrumentById(instrumentId)) {
      return { success: false, reason: 'unknown_instrument',
        message: `その楽器はありません（全${INSTRUMENTS.length}種から選んでください）。` };
    }

    if (!this._walletKaitaku) {
      return { success: false, reason: 'no_wallet', message: '木材の所持状態が未接続のため交換できません。' };
    }
    if (this._instruments[instrumentId]) {
      // 所持済み再交換で木材10を再消費していた是正
      return {
        success: false, reason: 'already_owned', alreadyOwned: true, instrumentId,
        message: 'その楽器はすでに所持しています（木材は消費しません）。',
      };
    }
    {
      const wood = this._walletKaitaku.getWood?.() ?? 0;
      if (wood < REQUIRED_WOOD) {
        const deficit = REQUIRED_WOOD - wood;
        return {
          success: false,
          reason: 'insufficient_wood',
          required: REQUIRED_WOOD,
          current: wood,
          deficit,
          message: `楽器交換には木材が不足しています（必要: ${REQUIRED_WOOD}、所持: ${wood}、不足: ${deficit}）。`,
        };
      }
      const spent = this._walletKaitaku.spendWood?.(REQUIRED_WOOD);
      if (!spent) {
        return { success: false, reason: 'spend_failed', message: '木材の消費に失敗しました。' };
      }
    }

    this._instruments[instrumentId] = true;
    const event = {
      type: 'shop.instrument-exchanged',
      sourceId: 'shop.ShopArea',
      instrumentId,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return { success: true, instrumentId };
  }

  // 現在地演奏: 所持楽器を現在エリア・位置のゾーン音響で演奏する。
  playInstrument(instrumentId, { areaId = 'shop', position = { x: 0, y: 0, z: 0 }, year = 2026 } = {}) {
    if (!this._instruments[instrumentId]) {
      return { success: false, reason: 'not_owned',
        message: 'その楽器は所持していません。木材10と交換してください。' };
    }
    const plan = planInstrumentPerformance({ instrumentId, areaId, position, year });
    if (!plan.ok) return { success: false, reason: plan.reason };
    this._performance = plan;
    const event = {
      type: 'shop.instrument-played', sourceId: 'shop.ShopArea',
      instrumentId, zoneId: plan.zoneId,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return { success: true, ...plan };
  }

  getState() {
    return {
      areaId: this._areaId,
      floor: this._floor,
      stagePresetId: this._currentStagePresetId || 'kodan',
      stagePerformance: this._stagePerformance.getState(),
      instrument: Boolean(this._instruments?.acoustic_guitar),
      instruments: { ...(this._instruments || {}) },
      turntable: { ...this._turntable },
      performance: this._performance,
    };
  }

  dispose() {
    super.dispose();
  }
}
