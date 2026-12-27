import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { INITIALIZABLE_CONTRACT } from '../remote/initializable-contract.js';
import { attachContracts } from '../remote/operable-base.js';

export function pitchBandForMidi(midi) {
  const m = Number(midi);
  if (!Number.isFinite(m)) return { band: 'mid', intentId: 'ice_dance_step', label: '中音域' };
  if (m <= 54) return { band: 'low', intentId: 'glide_deep', label: '低音域' };
  if (m <= 71) return { band: 'mid', intentId: 'ice_dance_step', label: '中音域' };
  return { band: 'high', intentId: 'spin_high', label: '高音域' };
}

export function cc11Stage(e) {
  const val = Number(e);
  const norm = Number.isNaN(val) ? 0.8 : Math.max(0, Math.min(1, val));
  let turnRate = 0.9;
  let slideRate = 1.0;
  if (norm < 0.34) {
    turnRate = 0.65;
    slideRate = 0.85;
  } else if (norm < 0.67) {
    turnRate = 0.9;
    slideRate = 1.0;
  } else {
    turnRate = 1.15;
    slideRate = 1.15;
  }
  const lightFactor = Number((0.7 + 0.6 * norm).toFixed(3));
  return { turnRate, slideRate, lightFactor };
}

export function midiGain(velocity, cc11) {
  const v = Math.max(1, Math.min(127, Number(velocity) || 127)) / 127;
  const c = Math.max(0, Math.min(127, Number(cc11) ?? 127)) / 127;
  return Number((v * c).toFixed(4));
}

export function effectiveScale(midi, cc11) {
  const m = Number(midi) ?? 60;
  const c = Math.max(0, Math.min(127, Number(cc11) ?? 127)) / 127;
  const baseScale = Math.max(0.1, Math.min(2.0, 1.0 + (m - 60) * 0.05));
  return Number(Math.max(0.1, Math.min(2.0, baseScale * c)).toFixed(4));
}

export class InputMidiManager {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._state = 'idle';
    this._prevState = null;
    this._transport = null;
    this._deviceId = null;
    this._deviceName = null;

    this._heldNotesMap = new Map();
    this._channelCc11 = new Array(16).fill(127);
    this._channelLastNote = new Array(16).fill(null);
    this._lastCc11Channel = null;

    this._performanceActive = false;
    this._lastEventTime = 0;
    this._silenceStartTime = null;
    this._bleRunningStatus = null;
    this._silentTimer = null;

    // 腱ターゲット（段階2配線）: 登録時は登録全キャラクターへ、
    // 未登録時は現在操作対象1体（既定ターゲット）へ腱倍率を適用する。
    // scaleはメモリ内のみで保持し、永続化しない。
    this._tendonTargets = new Set();
    this._defaultTendonTarget = null;
    this._tendonScale = 1.0;
    this._midiListeners = new Set();
    this._perfListeners = new Set();
    this._connectionListeners = new Set();
    this._activeAccess = null;
    // _bleDevice は再接続用に保持する（永続保存しない）
    this._bleCharacteristic = null;
    this._bleRunningStatus = null;
    this._silenceStartTime = null;

    attachContracts(this, {
      stableId: 'engine.InputMidiManager',
      className: 'InputMidiManager',
      systemId: 'engine',
      contracts: [EVENT_SOURCE_CONTRACT, INITIALIZABLE_CONTRACT],
      operations: {
        isPerformancePriorityActive: {
          params: [],
          handler: () => this.isPerformancePriorityActive(),
        },
      },
      snapshot: () => ({
        state: this._state,
        prevState: this._prevState,
        transport: this._transport,
        deviceId: this._deviceId,
        deviceName: this._deviceName,
        heldNoteCount: this._heldNotesMap.size,
        heldNoteKeys: Array.from(this._heldNotesMap.keys()),
        activeNoteCount: this._heldNotesMap.size,
        activeNoteKeys: Array.from(this._heldNotesMap.keys()),
        cc11: this._lastCc11Channel !== null ? this._channelCc11[this._lastCc11Channel] : 127,
        lastCc11Channel: this._lastCc11Channel,
        performanceActive: this._performanceActive,
        tendonScale: this._tendonScale,
        tendonTargetCount: this._tendonTargets.size,
        supported: {
          webMidi: typeof globalThis.navigator?.requestMIDIAccess === 'function',
          bluetooth: typeof globalThis.navigator?.bluetooth?.requestDevice === 'function',
        },
      }),
      onDispose: () => {
        this.disconnect();
        this._midiListeners.clear();
        this._perfListeners.clear();
        this._connectionListeners.clear();
        if (this._silentTimer) {
          clearInterval(this._silentTimer);
          this._silentTimer = null;
        }
      },
    });

    if (typeof setInterval === 'function') {
      this._silentTimer = setInterval(() => {
        // 無音判定の時刻系は performance.now() 系へ統一する（Date.now() 混在で
        // 離鍵直後に無音2.5秒を待たず終了していた不具合の是正）。
        this.pollInputs(performance.now());
      }, 500);
      if (typeof this._silentTimer.unref === 'function') {
        this._silentTimer.unref();
      }
    }
  }

  initialize() {
    const hasWebMidi = typeof globalThis.navigator?.requestMIDIAccess === 'function';
    const hasBle = typeof globalThis.navigator?.bluetooth?.requestDevice === 'function';
    if (!hasWebMidi && !hasBle) {
      this._updateState('unsupported');
    } else {
      this._updateState('idle');
    }
  }

  _updateState(nextState) {
    if (this._state === nextState) return;
    this._prevState = this._state;
    this._state = nextState;
  }

  isPerformancePriorityActive() {
    return this._performanceActive;
  }

  async connect(preferredTransport) {
    const hasWebMidi = typeof globalThis.navigator?.requestMIDIAccess === 'function';
    const hasBle = typeof globalThis.navigator?.bluetooth?.requestDevice === 'function';

    if (!hasWebMidi && !hasBle) {
      this._updateState('unsupported');
      return { ok: false, error: 'MIDI非対応環境です' };
    }

    if (preferredTransport !== undefined && preferredTransport !== 'webmidi' && preferredTransport !== 'ble') {
      return { ok: false, error: '指定されたMIDI経路は非対応です' };
    }

    if (preferredTransport === 'webmidi' && !hasWebMidi) {
      return { ok: false, error: '指定されたMIDI経路は非対応です' };
    }
    if (preferredTransport === 'ble' && !hasBle) {
      return { ok: false, error: '指定されたMIDI経路は非対応です' };
    }

    const stateBeforeConnect = this._state === 'disconnected' ? 'disconnected' : 'idle';
    this._updateState('connecting');
    this._emitConnectionChanged();

    const tryWebMidi = async () => {
      if (!hasWebMidi) return { ok: false, error: 'Web MIDI is not supported' };
      try {
        const access = await globalThis.navigator.requestMIDIAccess();
        this._activeAccess = access;
        const inputs = Array.from(access.inputs.values());
        if (inputs.length === 0) {
          return { ok: false, error: 'MIDI機器が見つかりません' };
        }
        this._availableDevices = inputs.map((i) => ({ id: i.id || '', name: i.name || 'Web MIDI Device' }));
        // 複数台選択: 選択済みID→再接続時は同一ID→先頭、の順で選ぶ
        let chosen = inputs.find((i) => i.id && i.id === this._selectedDeviceId)
          || inputs.find((i) => i.id && i.id === this._lastDeviceId)
          || inputs[0];
        let name = chosen.name || 'Web MIDI Device';
        if (inputs.length > 1) {
          name = `${chosen.name} (${inputs.length} devices)`;
        }
        this._lastDeviceId = chosen.id || null;
        this._transport = 'webmidi';
        this._deviceId = chosen.id || 'webmidi-default';
        this._deviceName = name;

        access.onstatechange = (e) => {
          if (e.port && e.port.type === 'input' && e.port.state === 'disconnected') {
            if (e.port.id === this._deviceId || e.port === chosen) {
              this.disconnect();
            }
          }
        };

        for (const input of inputs) {
          input.onmidimessage = (ev) => this.handleWebMidiMessage(ev);
        }

        this._updateState('connected');
        this._emitConnectionChanged();
        return { ok: true, transport: 'webmidi', deviceName: this._deviceName };
      } catch (err) {
        return { ok: false, error: err?.message || 'Web MIDI connection failed' };
      }
    };

    const tryBle = async () => {
      if (!hasBle) return { ok: false, error: 'Web Bluetooth is not supported' };
      try {
        let device = this._bleDevice;
        if (device) {
          // 再接続: 保持デバイスの gatt.connect() を1回試行し、失敗時はピッカー再表示
          try { await device.gatt.connect(); } catch { device = null; }
        }
        if (!device) {
          device = await globalThis.navigator.bluetooth.requestDevice({
            filters: [{ services: ['03b80e5a-ede8-4b33-a751-6ce34ec4c700'] }],
            optionalServices: ['03b80e5a-ede8-4b33-a751-6ce34ec4c700']
          });
        }
        if (!device) {
          return { ok: false, error: 'BLE device request cancelled' };
        }
        this._bleDevice = device;
        device.addEventListener('gattserverdisconnected', () => {
          this.disconnect();
        });

        const server = await device.gatt.connect();
        const service = await server.getPrimaryService('03b80e5a-ede8-4b33-a751-6ce34ec4c700');
        const characteristic = await service.getCharacteristic('7772e5db-3868-4112-a1a9-f2669d106bf3');
        this._bleCharacteristic = characteristic;

        characteristic.addEventListener('characteristicvaluechanged', (event) => {
          const val = event.target.value;
          const bytes = new Uint8Array(val.buffer, val.byteOffset, val.byteLength);
          this.handleBlePacket(bytes, performance.now());
        });

        await characteristic.startNotifications();

        this._transport = 'ble';
        this._deviceId = device.id || 'ble-device';
        this._deviceName = device.name || 'BLE MIDI Device';

        this._updateState('connected');
        this._emitConnectionChanged();
        return { ok: true, transport: 'ble', deviceName: this._deviceName };
      } catch (err) {
        return { ok: false, error: err?.message || 'BLE connection failed' };
      }
    };

    const failBack = (res) => {
      this._setTendonScale(1.0, false); // キャンセル・接続失敗でもscale=1.0へ復帰
      this._updateState(stateBeforeConnect);
      this._emitConnectionChanged();
      return res;
    };
    if (preferredTransport === 'webmidi') {
      const res = await tryWebMidi();
      return res.ok ? res : failBack(res);
    }
    if (preferredTransport === 'ble') {
      const res = await tryBle();
      return res.ok ? res : failBack(res);
    }
    // 未指定: Web MIDI → Web Bluetooth。ただし権限拒否・キャンセル時は
    // 次経路のピッカーを開かず即打ち切る（設計書10.1手順1）。
    // 機器0台の場合のみ次経路を試す。
    if (hasWebMidi) {
      const res = await tryWebMidi();
      if (res.ok) return res;
      if (res.error !== 'MIDI機器が見つかりません') return failBack(res);
    }
    if (hasBle) {
      const res = await tryBle();
      return res.ok ? res : failBack(res);
    }
    return failBack({ ok: false, error: '利用可能なMIDI接続経路が見つかりませんでした' });
  }

  /** 接続可能なMIDI機器一覧（複数台選択UI用）。 */
  listDevices() { return [...(this._availableDevices || [])]; }
  selectDevice(deviceId) {
    this._selectedDeviceId = deviceId || null;
    return { ok: true, selectedDeviceId: this._selectedDeviceId };
  }

  async reconnect() {
    if (this._state !== 'disconnected' || !this._transport) {
      return { ok: false, error: '再接続可能な直前状態ではありません' };
    }
    const t = this._transport;
    this._transport = null;
    return this.connect(t);
  }

  disconnect() {
    const stateBeforeDisconnect = this._state;
    this._clearAllNotesAndPerformance('DISCONNECTED');

    if (this._activeAccess) {
      try {
        for (const input of this._activeAccess.inputs.values()) {
          input.onmidimessage = null;
        }
      } catch {}
      this._activeAccess = null;
    }

    if (this._bleDevice && this._bleDevice.gatt?.connected) {
      try {
        this._bleDevice.gatt.disconnect();
      } catch {}
    }
    // _bleDevice は再接続用に保持する（永続保存しない）
    this._bleCharacteristic = null;
    this._bleRunningStatus = null;
    this._silenceStartTime = null;

    this._channelCc11.fill(127);
    this._channelLastNote.fill(null);
    this._lastCc11Channel = null;

    this._updateState('disconnected');
    if (stateBeforeDisconnect !== 'disconnected') {
      this._emitConnectionChanged();
    }
  }

  setMidiConnected(connected) {
    if (connected) {
      if (this._state !== 'connected') {
        this._updateState('connected');
        this._emitConnectionChanged();
      }
    } else {
      this.disconnect();
    }
  }

  handleWebMidiMessage(event) {
    const nowMs = Math.round(event.timeStamp || performance.now());
    this.handleMidiBytes(event.data, nowMs);
  }

  handleMidiBytes(data, nowMs = performance.now()) {
    if (!data || data.length < 2) return null;
    const statusByte = data[0];
    // データバイトは0〜127の整数のみ（program 5.5 等の非整数は破棄する）
    if (!Number.isInteger(statusByte) || !Number.isInteger(data[1])
        || (data.length > 2 && !Number.isInteger(data[2]))) return null;
    if (!(statusByte & 0x80) || statusByte >= 0xf0) return null;
    if ((data[1] & 0x80) || (data.length > 2 && (data[2] & 0x80))) return null;
    const status = statusByte & 0xf0;
    const ch = statusByte & 0x0f;
    const d1 = data[1];
    const d2 = data.length > 2 ? data[2] : 0;

    let normalized = null;

    if (status === 0x90 && d2 > 0) {
      const midi = Number(d1);
      const velocity = Number(d2);
      if (midi >= 0 && midi <= 127 && velocity >= 1 && velocity <= 127) {
        this._channelLastNote[ch] = midi;
        const key = `${ch}:${midi}`;
        this._heldNotesMap.set(key, { ch, midi, velocity, startedAt: nowMs });
        this._lastEventTime = nowMs;
        this._silenceStartTime = null;
        this._recalcTendonScale(ch);
        this._setPerformanceActive(true, 'NOTE_ON');
        normalized = { type: 'noteOn', ch, ts: Math.round(nowMs), midi, velocity };
      }
    } else if (status === 0x80 || (status === 0x90 && d2 === 0)) {
      const midi = Number(d1);
      const velocity = d2 !== undefined ? Number(d2) : 0;
      if (midi >= 0 && midi <= 127) {
        const key = `${ch}:${midi}`;
        this._heldNotesMap.delete(key);
        this._lastEventTime = nowMs;
        this._recalcTendonScale(ch);
        if (this._performanceActive && this._heldNotesMap.size === 0) this._silenceStartTime = nowMs;
        normalized = { type: 'noteOff', ch, ts: Math.round(nowMs), midi, velocity };
      }
    } else if (status === 0xb0) {
      const cc = Number(d1);
      const value = Number(d2);
      if (cc === 11 && value >= 0 && value <= 127) {
        this._channelCc11[ch] = value;
        this._lastCc11Channel = ch;
        this._lastEventTime = nowMs;
        this._recalcTendonScale(ch, true);
        normalized = { type: 'cc', ch, ts: Math.round(nowMs), cc: 11, value };
      } else if (cc === 123) {
        this._heldNotesMap.clear();
        this._setTendonScale(1.0, false); // scale復帰は即時（職人再開は無音2.5秒判定）
        this._lastEventTime = nowMs;
        if (this._performanceActive) this._silenceStartTime = nowMs;
        normalized = { type: 'cc', ch, ts: Math.round(nowMs), cc: 123, value };
      } else if (cc >= 0 && cc <= 127 && value >= 0 && value <= 127) {
        normalized = { type: 'cc', ch, ts: Math.round(nowMs), cc, value };
      }
    } else if (status === 0xe0) {
      const lsb = d1;
      const msb = d2;
      const value = ((msb << 7) | lsb) - 8192;
      normalized = { type: 'pitchBend', ch, ts: Math.round(nowMs), value };
    } else if (status === 0xc0) {
      const program = Number(d1);
      if (Number.isInteger(program) && program >= 0 && program <= 127) {
        normalized = { type: 'programChange', ch, ts: Math.round(nowMs), program };
      }
    }

    if (normalized) {
      for (const l of this._midiListeners) {
        try { l(normalized); } catch {}
      }
    }
    return normalized;
  }

  handleBlePacket(data, nowMs = performance.now()) {
    // 設計書10.1手順3 + PoC知見: timestampLowを先に読み飛ばしてから
    // status有無を判定する（ランニングステータスのtimestampLowを
    // statusと誤認しないため）。ランニングステータスはパケットをまたいで保持。
    if (!data || data.length < 2) return [];
    if ((data[0] & 0x80) === 0 || (data[1] & 0x80) === 0) return [];
    const events = [];
    let i = 1; // headerを飛ばし、次はtimestampLow
    let expectTimestamp = true;
    while (i < data.length) {
      const b = data[i];
      if (expectTimestamp) {
        if (!(b & 0x80)) { i++; continue; } // SysEx継続等のデータバイトは読み飛ばす
        i++; // timestampLow
        expectTimestamp = false;
        continue;
      }
      if (b >= 0xf8) { i++; expectTimestamp = true; continue; } // リアルタイム: 無視しランニング維持
      if (b === 0xf0) { // SysEx: 終了(0xF7)まで読み飛ばし解除
        this._bleRunningStatus = null;
        i++;
        while (i < data.length && data[i] !== 0xf7) i++;
        if (i < data.length) i++;
        expectTimestamp = true;
        continue;
      }
      if (b >= 0xf1) { // システムコモン: 読み飛ばし解除
        const len = b === 0xf2 ? 2 : (b === 0xf1 || b === 0xf3) ? 1 : 0;
        i += 1 + len;
        this._bleRunningStatus = null;
        expectTimestamp = true;
        continue;
      }
      let status;
      if (b & 0x80) { status = b; this._bleRunningStatus = b; i++; }
      else if (this._bleRunningStatus) { status = this._bleRunningStatus; }
      else { i++; expectTimestamp = true; continue; }
      const hi = status & 0xf0;
      const need = (hi === 0xc0 || hi === 0xd0) ? 1 : 2;
      if (i + need > data.length) break; // 不完全メッセージは破棄
      const d1 = data[i];
      const d2 = need === 2 ? data[i + 1] : 0;
      if ((d1 & 0x80) || (need === 2 && (d2 & 0x80))) break; // 壊れたパケット
      i += need;
      expectTimestamp = true;
      if (hi === 0xa0 || hi === 0xd0) continue; // Poly/Channel Pressureは無視
      const ev = this.handleMidiBytes(need === 2 ? [status, d1, d2] : [status, d1], nowMs);
      if (ev) events.push(ev);
    }
    return events;
  }

  // ---- 腱ターゲット登録・解除と音階伸縮の適用（段階2） ----
  registerTendonTarget(target) {
    if (!target) return false;
    this._tendonTargets.add(target);
    this._applyTendonScale();
    return true;
  }
  unregisterTendonTarget(target) {
    const removed = this._tendonTargets.delete(target);
    if (removed) this._notifyTarget(target, 1.0, false);
    if (this._tendonTargets.size === 0) {
      // 解除後は操作対象1体既定へ戻り、scale=1.0へ復帰する
      this._setTendonScale(1.0, false);
    } else {
      this._applyTendonScale();
    }
    return removed;
  }
  clearTendonTargets() {
    for (const target of this._tendonTargets) this._notifyTarget(target, 1.0, false);
    this._tendonTargets.clear();
    this._setTendonScale(1.0, false);
  }
  _notifyTarget(target, scale, active) {
    try {
      if (typeof target === 'function') target(scale, active);
      else if (typeof target.applyTendonScale === 'function') target.applyTendonScale(scale, active);
      else if (typeof target.setLiveScale === 'function') target.setLiveScale(active ? scale : null);
      else if (typeof target.setTendonScale === 'function') target.setTendonScale(scale, active);
    } catch {}
  }
  setDefaultTendonTarget(target) {
    this._defaultTendonTarget = target || null;
    this._applyTendonScale();
  }
  getTendonScale() { return this._tendonScale; }
  getTendonTargetCount() { return this._tendonTargets.size; }
  // 音高省略時の参照順: 保持中ノートの当該チャンネル最新値 →
  // チャンネル別直近ノート → 未発音時は60（C4）
  referenceMidiForChannel(ch) {
    let latest = null;
    for (const note of this._heldNotesMap.values()) {
      if (note.ch === ch && (!latest || note.startedAt >= latest.startedAt)) latest = note;
    }
    if (latest) return latest.midi;
    return this._channelLastNote[ch] ?? 60;
  }
  effectiveScaleForChannel(ch, midi) {
    const ref = midi ?? this.referenceMidiForChannel(ch);
    return effectiveScale(ref, this._channelCc11[ch]);
  }
  _recalcTendonScale(ch, fromCc11 = false) {
    if (this._heldNotesMap.size === 0 && !fromCc11) {
      // 全離鍵時のみ基準姿勢 scale=1.0 へ戻す。CC11受信時は
      // 参照順（直近ノート→60）で反映する。
      this._setTendonScale(1.0, false);
      return;
    }
    const refCh = ch ?? this._lastCc11Channel ?? 0;
    this._setTendonScale(this.effectiveScaleForChannel(refCh), this._heldNotesMap.size > 0);
  }
  _setTendonScale(scale, active = this._heldNotesMap.size > 0) {
    this._tendonScale = Math.max(0.1, Math.min(2.0, Number(scale) || 1.0));
    this._applyTendonScale(active);
  }
  _applyTendonScale(active = this._heldNotesMap.size > 0) {
    const targets = this._tendonTargets.size
      ? [...this._tendonTargets]
      : (this._defaultTendonTarget ? [this._defaultTendonTarget] : []);
    for (const target of targets) this._notifyTarget(target, this._tendonScale, active);
  }

  pollInputs(nowMs = performance.now()) {
    if (this._performanceActive && this._heldNotesMap.size === 0 && this._silenceStartTime != null && nowMs - this._silenceStartTime >= 2500) {
      this._setPerformanceActive(false, 'SILENCE_TIMEOUT');
    }
  }

  onMidiMessage(listener) {
    if (typeof listener === 'function') {
      this._midiListeners.add(listener);
    }
    return () => this._midiListeners.delete(listener);
  }

  onConnectionStateChange(listener) {
    if (typeof listener === 'function') this._connectionListeners.add(listener);
    return () => this._connectionListeners.delete(listener);
  }

  onPerformanceStateChange(listener) {
    if (typeof listener === 'function') {
      this._perfListeners.add(listener);
    }
    return () => this._perfListeners.delete(listener);
  }

  getState() {
    return {
      state: this._state,
      prevState: this._prevState,
      transport: this._transport,
      deviceId: this._deviceId,
      deviceName: this._deviceName,
      heldNoteCount: this._heldNotesMap.size,
      heldNoteKeys: Array.from(this._heldNotesMap.keys()),
      activeNoteCount: this._heldNotesMap.size,
      activeNoteKeys: Array.from(this._heldNotesMap.keys()),
      cc11: this._lastCc11Channel !== null ? this._channelCc11[this._lastCc11Channel] : 127,
      lastCc11Channel: this._lastCc11Channel,
      performanceActive: this._performanceActive,
      tendonScale: this._tendonScale,
      tendonTargetCount: this._tendonTargets.size,
      supported: {
        webMidi: typeof globalThis.navigator?.requestMIDIAccess === 'function',
        bluetooth: typeof globalThis.navigator?.bluetooth?.requestDevice === 'function',
      },
    };
  }

  _clearAllNotesAndPerformance(reason) {
    this._heldNotesMap.clear();
    this._setTendonScale(1.0, false);
    if (this._performanceActive) {
      this._setPerformanceActive(false, reason);
    }
  }

  _setPerformanceActive(active, reason) {
    if (this._performanceActive === active) return;
    this._performanceActive = active;
    for (const l of this._perfListeners) {
      try { l(active, reason, this.getState()); } catch {}
    }
    const eventType = active ? 'engine.performance-started' : 'engine.performance-ended';
    const event = {
      type: eventType,
      sourceId: 'engine.InputMidiManager',
      reason,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }

  _emitConnectionChanged() {
    const event = {
      type: 'engine.midi-connection-changed',
      sourceId: 'engine.InputMidiManager',
      state: this._state,
      prevState: this._prevState,
      transport: this._transport,
      deviceName: this._deviceName,
      connected: this._state === 'connected',
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    // 直接購読（onConnectionStateChange）へも必ず通知する。
    // これが無くツリー点灯・MIDI状態表示が接続に連動しなかった。
    for (const l of this._connectionListeners) {
      try { l(event); } catch {}
    }
  }

}