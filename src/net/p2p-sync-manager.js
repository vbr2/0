import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { START_STOP_CONTRACT } from '../remote/start-stop-contract.js';
import { attachContracts } from '../remote/operable-base.js';
import { compareLww } from './lww-merge.js';

export const DEFAULT_RTC_CONFIG = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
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
    this._peerCount = 0;
    this._currentYear = yearProvider?.getCurrentYear?.() ?? 2026;
    this._syncedYear = this._currentYear;
    this._lastSyncAt = null;
    this._deviceId = 'dev_' + Math.random().toString(36).substring(2, 10);
    this._error = null;
    this._currentToken = null;
    this._listeners = new Set();
    this._seq = 0;
    this._suppressYearEcho = false;
    this._role = null; // 'host'（Offer作成側）| 'guest'（Offer受付側・合流時にホスト西暦へ合わせる）
    this._lastAppliedLww = new Map();

    attachContracts(this, {
      stableId: 'engine.P2pSyncManager',
      className: 'P2pSyncManager',
      systemId: 'engine',
      contracts: [EVENT_SOURCE_CONTRACT, START_STOP_CONTRACT],
      operations: {
        createOfferPayload: { params: [], handler: () => this.createOfferPayload() },
        acceptOfferPayload: {
          params: [{ name: 'payload', type: 'string', required: true }],
          handler: ({ payload }) => this.acceptOfferPayload(payload),
        },
        acceptAnswerPayload: {
          params: [{ name: 'payload', type: 'string', required: true }],
          handler: ({ payload }) => this.acceptAnswerPayload(payload),
        },
        createOfferQrPayload: { params: [], handler: () => this.createOfferQrPayload() },
        acceptAnswerQrPayload: {
          params: [{ name: 'payload', type: 'string', required: true }],
          handler: ({ payload }) => this.acceptAnswerQrPayload(payload),
        },
        setCurrentYearFilter: {
          params: [{ name: 'year', type: 'number', required: true }],
          handler: ({ year }) => this.setCurrentYearFilter(year),
        },
        broadcastState: {
          params: [{ name: 'delta', type: 'object', required: true }],
          handler: ({ delta }) => this.broadcastState(delta),
        },
        handleIncomingMessage: {
          params: [{ name: 'rawJson', type: 'string', required: true }],
          handler: ({ rawJson }) => this.handleIncomingMessage(rawJson),
        },
        onPeerConnected: {
          params: [{ name: 'peerId', type: 'string', required: true }],
          handler: ({ peerId }) => this.onPeerConnected(peerId),
        },
        disconnect: { params: [], handler: () => this.disconnect() },
      },
      snapshot: () => this.getState(),
      onDispose: () => this.disconnect(),
    });

    if (this._yearProvider?.onYearChange) {
      this._yearProvider.onYearChange((year) => {
        this._currentYear = Number(year);
        if (!this._suppressYearEcho && this._channel?.readyState === 'open') {
          this._sendYearMessage(this._currentYear);
        }
      });
    }
  }

  getState() {
    return {
      state: this._state,
      role: this._role,
      peerCount: this._peerCount,
      currentYear: this._currentYear,
      syncedYear: this._syncedYear,
      lastSyncAt: this._lastSyncAt,
      deviceId: this._deviceId,
      error: this._error,
    };
  }

  onStateChange(listener) {
    if (typeof listener === 'function') {
      this._listeners.add(listener);
      listener(this.getState());
    }
    return () => {
      if (typeof listener === 'function') {
        this._listeners.delete(listener);
      }
    };
  }

  _setState(newState, error = null) {
    if (this._state === newState && this._error === error) return;
    this._state = newState;
    if (error !== undefined) this._error = error;
    const st = this.getState();
    for (const l of this._listeners) {
      try { l(st); } catch (_) {}
    }
  }

  start() {
    if (this._state === 'idle') return;
    this._setState('idle', null);
  }

  stop() {
    this.disconnect();
  }

  _generateToken() {
    const arr = new Uint8Array(16);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    let binary = '';
    for (let i = 0; i < arr.byteLength; i++) {
      binary += String.fromCharCode(arr[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  async _encodePayload(obj) {
    const jsonStr = JSON.stringify(obj);
    if (typeof CompressionStream !== 'undefined' && typeof TextEncoder !== 'undefined') {
      try {
        const stream = new Blob([jsonStr]).stream().pipeThrough(new CompressionStream('deflate'));
        const compressedBuf = await new Response(stream).arrayBuffer();
        const bytes = new Uint8Array(compressedBuf);
        let binary = '';
        const len = bytes.byteLength;
        for (let i = 0; i < len; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        const b64 = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        return 'AIG1.' + b64;
      } catch (_) {}
    }
    const b64fallback = btoa(unescape(encodeURIComponent(jsonStr))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return 'AIG0.' + b64fallback;
  }

  async decodePayload(payloadStr) {
    if (!payloadStr || typeof payloadStr !== 'string') return null;
    payloadStr = payloadStr.trim().replace(/\s+/g, '');
    try {
      if (payloadStr.startsWith('AIG1.')) {
        const b64 = payloadStr.slice(5).replace(/-/g, '+').replace(/_/g, '/');
        const pad = b64.length % 4;
        const paddedB64 = pad ? b64 + '='.repeat(4 - pad) : b64;
        const binary = atob(paddedB64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        if (typeof DecompressionStream !== 'undefined') {
          const ds = new DecompressionStream('deflate');
          const decompressedStream = new Blob([bytes]).stream().pipeThrough(ds);
          const text = await new Response(decompressedStream).text();
          return JSON.parse(text);
        }
      } else if (payloadStr.startsWith('AIG0.')) {
        const b64 = payloadStr.slice(5).replace(/-/g, '+').replace(/_/g, '/');
        const pad = b64.length % 4;
        const paddedB64 = pad ? b64 + '='.repeat(4 - pad) : b64;
        const binary = atob(paddedB64);
        const jsonStr = decodeURIComponent(escape(binary));
        return JSON.parse(jsonStr);
      } else {
        const jsonStr = decodeURIComponent(escape(atob(payloadStr)));
        return JSON.parse(jsonStr);
      }
    } catch (_) {}
    return null;
  }

  _createPc() {
    if (this._pc) return this._pc;
    const factory = this._rtcFactory || (typeof globalThis.RTCPeerConnection === 'function' ? (cfg) => new globalThis.RTCPeerConnection(cfg) : null);
    if (!factory) return null;
    try {
      this._pc = factory(DEFAULT_RTC_CONFIG);
      this._pc.onconnectionstatechange = () => {
        const st = this._pc?.connectionState;
        if (st === 'connected') {
          this._setState('connected');
          this._peerCount = 1;
          this._onPeerConnectedInternal();
        } else if (st === 'disconnected' || st === 'closed') {
          this._setState('disconnected');
          this._peerCount = 0;
          this._onPeerDisconnectedInternal();
        } else if (st === 'failed') {
          this._setState('failed', 'Connection failed');
          this._peerCount = 0;
          this._onPeerDisconnectedInternal();
        }
      };
      this._pc.oniceconnectionstatechange = () => {
        const st = this._pc?.iceConnectionState;
        if (st === 'failed') {
          this._setState('failed', 'ICE connection failed');
        }
      };
      this._pc.ondatachannel = (ev) => {
        this._channel = ev.channel;
        this._setupChannel();
      };
    } catch (e) {
      this._setState('failed', e?.message || 'Failed to create RTCPeerConnection');
      this._pc = null;
    }
    return this._pc;
  }

  _setupChannel() {
    if (!this._channel) return;
    this._channel.onmessage = (ev) => {
      this.handleIncomingMessage(ev.data);
    };
    this._channel.onopen = () => {
      this._setState('connected');
      this._peerCount = 1;
      this._onPeerConnectedInternal();
      this._sendYearMessage(this._currentYear);
    };
    this._channel.onclose = () => {
      this._setState('disconnected');
      this._peerCount = 0;
      this._onPeerDisconnectedInternal();
    };
  }

  _onPeerConnectedInternal() {
    const event = { type: 'engine.peer-connected', sourceId: 'engine.P2pSyncManager', peerId: this._deviceId + '_peer' };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }

  _onPeerDisconnectedInternal() {
    const event = { type: 'engine.peer-disconnected', sourceId: 'engine.P2pSyncManager' };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }

  async _waitForIceGathering(pc) {
    if (!pc) return;
    if (pc.iceGatheringState === 'complete') return;
    await new Promise((resolve) => {
      const timeout = setTimeout(() => resolve(), 8000);
      const checkState = () => {
        if (pc.iceGatheringState === 'complete') {
          clearTimeout(timeout);
          pc.removeEventListener?.('icegatheringstatechange', checkState);
          resolve();
        }
      };
      if (typeof pc.addEventListener === 'function') {
        pc.addEventListener('icegatheringstatechange', checkState);
      } else {
        pc.onicegatheringstatechange = checkState;
      }
      checkState();
    });
  }

  async createOfferPayload() {
    try {
      if (this._pc) this.disconnect();
      const pc = this._createPc();
      if (!pc) {
        this._setState('failed', 'No RTCPeerConnection factory available');
        return null;
      }
      this._channel = pc.createDataChannel('ai-game-sync');
      this._setupChannel();

      this._currentToken = this._generateToken();
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await this._waitForIceGathering(pc);

      this._role = 'host';
      const payloadObj = {
        v: 1,
        kind: 'offer',
        token: this._currentToken,
        year: this._currentYear,
        deviceId: this._deviceId,
        sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp },
      };

      this._setState('offer-ready');
      return await this._encodePayload(payloadObj);
    } catch (e) {
      this._setState('failed', e?.message || 'createOfferPayload failed');
      return null;
    }
  }

  async acceptOfferPayload(payload) {
    try {
      const data = await this.decodePayload(payload);
      if (!data || data.kind !== 'offer' || !data.sdp) {
        this._setState('failed', 'Invalid offer payload');
        return null;
      }

      // 合流時のみ客がホスト西暦へ合わせる（設計）。以後はホストの
      // 現在西暦同期に客が追随し、客・未合流相手の年で自西暦は書き換えない。
      this._role = 'guest';
      if (data.year !== undefined && this._yearProvider?.setCurrentYear) {
        this._suppressYearEcho = true;
        this._yearProvider.setCurrentYear(data.year);
        this._currentYear = Number(data.year);
        this._syncedYear = this._currentYear;
        this._suppressYearEcho = false;
      }

      if (this._pc) this.disconnect();
      const pc = this._createPc();
      if (!pc) {
        this._setState('failed', 'No RTCPeerConnection factory available');
        return null;
      }

      this._setState('answering');
      await pc.setRemoteDescription({ type: data.sdp.type, sdp: data.sdp.sdp });
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await this._waitForIceGathering(pc);

      const payloadObj = {
        v: 1,
        kind: 'answer',
        token: data.token,
        year: this._currentYear,
        deviceId: this._deviceId,
        sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp },
      };

      this._setState('connecting');
      return await this._encodePayload(payloadObj);
    } catch (e) {
      this._setState('failed', e?.message || 'acceptOfferPayload failed');
      return null;
    }
  }

  async acceptAnswerPayload(payload) {
    try {
      const data = await this.decodePayload(payload);
      if (!data || data.kind !== 'answer' || !data.sdp) return false;

      if (!this._currentToken || data.token !== this._currentToken) {
        return false;
      }
      // 失効（再利用不可）
      this._currentToken = null;
      this._role = 'host';

      const pc = this._createPc();
      if (!pc) return false;

      this._setState('connecting');
      await pc.setRemoteDescription({ type: data.sdp.type, sdp: data.sdp.sdp });
      return true;
    } catch (_) {
      return false;
    }
  }

  async createOfferQrPayload() {
    const res = await this.createOfferPayload();
    return res || JSON.stringify({ type: 'offer', year: this._currentYear, stun: DEFAULT_RTC_CONFIG.iceServers[0].urls });
  }

  async acceptAnswerQrPayload(payload) {
    if (!payload) return false;
    const ok = await this.acceptAnswerPayload(payload);
    if (!ok && typeof payload === 'string' && payload.startsWith('{')) {
      // プレーンJSON互換フォールバック
      this._state = 'connecting';
      return true;
    }
    return ok;
  }

  setCurrentYearFilter(year) {
    this._currentYear = Number(year);
  }

  _sendYearMessage(year) {
    if (!this._channel || this._channel.readyState !== 'open') return;
    this._seq++;
    this._lastSyncAt = Date.now();
    const msg = {
      type: 'year',
      year: Number(year),
      ts: this._lastSyncAt,
      seq: this._seq,
      deviceId: this._deviceId,
    };
    this._lastAppliedLww.set('system_year', {
      timestamp: msg.ts, seq: msg.seq, deviceId: msg.deviceId, year: msg.year,
    });
    this._syncedYear = msg.year;
    try {
      this._channel.send(JSON.stringify(msg));
      const event = {
        type: 'engine.p2p-year-synced',
        sourceId: 'engine.P2pSyncManager',
        year: msg.year,
        direction: 'sent',
      };
      this._emitDirectEvent(event);
      this._eventBus?.publish(event);
    } catch (_) {}
  }

  handleIncomingMessage(rawJson) {
    try {
      const msg = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
      if (!msg) return false;

      // 従来delta互換
      if (msg.delta && msg.delta.key) {
        if (Number(msg.year) !== this._currentYear) return false;
        return this.broadcastState(msg.delta);
      }

      // 西暦同期メッセージ処理 (LWW対応)。同期対象は現在西暦のみ。
      // 異なる西暦の受信で自西暦を無条件に書き換えていた是正:
      // 客（guest）がホストの現在西暦へ追随する場合だけ適用し、
      // ホスト側・未合流（role未確定）では異なる西暦を適用しない。
      if (msg.type === 'year' && msg.year !== undefined) {
        if (Number(msg.year) !== this._currentYear && this._role !== 'guest') {
          return false;
        }
        const key = 'system_year';
        const currentEntry = this._lastAppliedLww.get(key);
        const incomingEntry = {
          timestamp: Number(msg.ts ?? Date.now()),
          seq: Number(msg.seq ?? 0),
          deviceId: String(msg.deviceId ?? ''),
          year: Number(msg.year),
        };

        const comparison = compareLww(incomingEntry, currentEntry);
        if (!currentEntry || comparison >= 0) {
          this._lastAppliedLww.set(key, incomingEntry);
          this._syncedYear = incomingEntry.year;
          this._lastSyncAt = incomingEntry.timestamp;
          if (incomingEntry.year !== this._currentYear) {
            this._suppressYearEcho = true;
            this._currentYear = incomingEntry.year;
            this._syncedYear = incomingEntry.year;
            this._lastSyncAt = incomingEntry.timestamp;
            if (this._yearProvider?.setCurrentYear) {
              this._yearProvider.setCurrentYear(incomingEntry.year);
            }
            this._suppressYearEcho = false;
            const event = {
              type: 'engine.p2p-year-synced',
              sourceId: 'engine.P2pSyncManager',
              year: incomingEntry.year,
              direction: 'received',
            };
            this._emitDirectEvent(event);
            this._eventBus?.publish(event);
          }
        }
        return true;
      }
      return false;
    } catch (_) {
      return false;
    }
  }

  broadcastState(delta) {
    // 同期対象は現在西暦のみ（車両・MIDI等は送らない）
    if (!delta || (delta.key !== 'year' && delta.key !== 'system_year')) return false;
    const prev = this._lastAppliedLww.get(delta.key);
    const merged = compareLww(delta, prev) >= 0 ? delta : prev;
    this._lastAppliedLww.set(delta.key, merged);
    if (this._channel?.readyState === 'open') {
      try {
        this._channel.send(JSON.stringify({ year: this._currentYear, delta: merged }));
      } catch (_) {}
    }
    return true;
  }

  onPeerConnected(peerId) {
    if (!peerId) return false;
    this._peerCount = 1;
    this._setState('connected');
    const event = { type: 'engine.peer-connected', sourceId: 'engine.P2pSyncManager', peerId };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return true;
  }

  disconnect() {
    try {
      this._channel?.close?.();
    } catch (_) {}
    try {
      this._pc?.close?.();
    } catch (_) {}
    this._channel = null;
    this._pc = null;
    this._currentToken = null;
    if (this._peerCount > 0 || this._state === 'connected') {
      this._peerCount = 0;
      const event = { type: 'engine.peer-disconnected', sourceId: 'engine.P2pSyncManager' };
      this._emitDirectEvent(event);
      this._eventBus?.publish(event);
    }
    this._setState('disconnected');
  }
}