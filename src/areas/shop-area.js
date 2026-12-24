import { BaseArea } from './base-area.js';
import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { START_STOP_CONTRACT } from '../remote/start-stop-contract.js';
import { attachContracts } from '../remote/operable-base.js';

// 回り舞台6舞台（店舗詳細第5章: kabuki/kodan_rakugo/classical/jazz/okinawa/rock、180度回転で切替）
export const STAGE_PRESETS = [
  { id: 'kabuki', name: '歌舞伎', rotationY: 0 },
  { id: 'kodan_rakugo', name: '講談と落語', rotationY: Math.PI },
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
    this._currentStagePresetId = 'kabuki';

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
        exchangeInstrument: {
          params: [{ name: 'instrumentId', type: 'string', required: true }],
          handler: ({ instrumentId }) => this.exchangeInstrument(instrumentId),
        },
      },
      snapshot: () => ({
        areaId: this._areaId,
        floor: this._floor,
        currentStagePreset: this._currentStagePresetId,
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

  // 回り舞台6舞台切替
  switchStagePreset(presetId) {
    const preset = STAGE_PRESETS.find(p => p.id === presetId);
    if (!preset) {
      return { success: false, reason: 'invalid_preset' };
    }
    this._currentStagePresetId = presetId;
    const event = {
      type: 'shop.stage-preset-switched',
      sourceId: 'shop.ShopArea',
      presetId,
      rotationY: preset.rotationY,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return { success: true, presetId, rotationY: preset.rotationY };
  }

  /**
   * 楽器交換
   * 要点指示書: 「楽器交換（木材10、店舗詳細第8章が定義元、チャット完結の形）」
   * 木材10未満なら交換せず不足分を返し、成功時のみ消費して所持状態を設定。
   */
  exchangeInstrument(instrumentId) {
    const REQUIRED_WOOD = 10; // 店舗詳細第8章定義
    
    if (!this._walletKaitaku) {
      return { success: false, reason: 'no_wallet', message: '木材の所持状態が未接続のため交換できません。' };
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

  getState() {
    return {
      areaId: this._areaId,
      floor: this._floor,
      stagePresetId: this._currentStagePresetId || 'kabuki',
      instrument: Boolean(this._instruments?.acoustic_guitar),
      instruments: { ...(this._instruments || {}) },
    };
  }

  dispose() {
    super.dispose();
  }
}
