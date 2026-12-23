import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { START_STOP_CONTRACT } from '../remote/start-stop-contract.js';
import { attachContracts } from '../remote/operable-base.js';
import { mergeLwwEntry } from './lww-merge.js';

export const DEFAULT_RTC_CONFIG = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }], // TURN不使用
};

export class P2pSyncManager {
  constructor(yearProvider = null, avatarController = null, eventBus = null, rtcFactory = null) {
    this._yearProvider = yearProvider;
    this._avatarController = avatarController;
    this._eventBus = eventBus;
    this._rtcFactory = rtcFactory;
    this._pc = null;
    this._channel = null;
    this._state = 'idle';
    this._peers = new Set();
    this._currentYear = yearProvider?.getCurrentYear?.() ?? 2026;
    this._lwwLedger = new Map();

    attachContracts(this, {
      stableId: 'engine.P2pSyncManager',
      className: 'P2pSyncManager',
      systemId: 'engine',
      contracts: [EVENT_SOURCE_CONTRACT, START_STOP_CONTRACT],
      operations: {
        createOfferQrPayload: { params: [], handler: () => this.createOfferQrPayload() },
        acceptAnswerQrPayload: {
          params: [{ name: 'payload', type: 'string', required: true }],
          handler: ({ payload }) => this.acceptAnswerQrPayload(payload),
        },
        setCurrentYearFilter: {
          params: [{ name: 'year', type: 'number', required: true }],
          handler: ({ year }) => this.setCurrentYearFilter(year),
        },
        disconnect: { params: [], handler: () => this.disconnect() },
      },
      snapshot: () => ({
        state: this._state,
        peerCount: this._peers.size,
        currentYear: this._currentYear,
        ledgerSize: this._lwwLedger.size,
      }),
      onDispose: () => this.disconnect(),
    });

    if (this._yearProvider?.onYearChange) {
      this._yearProvider.onYearChange((year) => this.setCurrentYearFilter(year));
    }
  }

  start() { this._state = 'idle'; }
  stop() { this.disconnect(); }

  _ensurePeerConnection() {
    if (this._pc) return this._pc;
    const factory = this._rtcFactory || (typeof globalThis.RTCPeerConnection === 'function' ? (cfg) => new globalThis.RTCPeerConnection(cfg) : null);
    if (!factory) return null;
    this._pc = factory(DEFAULT_RTC_CONFIG);
    this._channel = this._pc.createDataChannel?.('ai-game-sync') || null;
    if (this._channel) {
      this._channel.onmessage = (ev) => this.handleIncomingMessage(ev.data);
    }
    return this._pc;
  }

  handleIncomingMessage(rawJson) {
    try {
      const msg = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
      if (!msg || Number(msg.year) !== this._currentYear) return false; // 同じ西暦の端末同士に閉じる
      return this.broadcastState(msg.delta);
    } catch (_err) {
      return false;
    }
  }

  createOfferQrPayload() {
    this._ensurePeerConnection();
    return JSON.stringify({ type: 'offer', year: this._currentYear, stun: DEFAULT_RTC_CONFIG.iceServers[0].urls });
  }

  acceptAnswerQrPayload(payload) {
    if (!payload) return false;
    this._ensurePeerConnection();
    this._state = 'connecting';
    return true;
  }

  broadcastState(delta) {
    if (!delta || !delta.key) return false;
    const prev = this._lwwLedger.get(delta.key);
    const merged = mergeLwwEntry(prev, delta);
    this._lwwLedger.set(delta.key, merged);
    if (this._channel?.readyState === 'open') {
      this._channel.send(JSON.stringify({ year: this._currentYear, delta: merged }));
    }
    return true;
  }

  onPeerConnected(peerId) {
    if (!peerId) return false;
    this._peers.add(peerId);
    this._state = 'connected';
    const event = { type: 'engine.peer-connected', sourceId: 'engine.P2pSyncManager', peerId };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return true;
  }

  setCurrentYearFilter(year) {
    this._currentYear = Number(year);
  }

  disconnect() {
    this._channel?.close?.();
    this._pc?.close?.();
    this._channel = null;
    this._pc = null;
    if (this._peers.size > 0) {
      this._peers.clear();
      const event = { type: 'engine.peer-disconnected', sourceId: 'engine.P2pSyncManager' };
      this._emitDirectEvent(event);
      this._eventBus?.publish(event);
    }
    this._state = 'disconnected';
  }
}
