import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { INITIALIZABLE_CONTRACT } from '../remote/initializable-contract.js';
import { attachContracts } from '../remote/operable-base.js';

export class InputMidiManager {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._heldNotes = new Set();
    this._lastEventTime = 0;
    this._performanceActive = false;
    this._midiConnected = false;
    this._cc11Value = 1.0;
    this._midiListeners = new Set();
    this._perfListeners = new Set();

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
        performanceActive: this._performanceActive,
        heldNoteCount: this._heldNotes.size,
        midiConnected: this._midiConnected,
        cc11: this._cc11Value,
      }),
      onDispose: () => {
        this._heldNotes.clear();
        this._midiListeners.clear();
        this._perfListeners.clear();
      },
    });
  }

  initialize() {
    this._midiConnected = false;
    if (typeof globalThis.navigator?.requestMIDIAccess === 'function') {
      globalThis.navigator.requestMIDIAccess().then((access) => {
        this.setMidiConnected(access.inputs.size > 0);
        for (const input of access.inputs.values()) {
          input.onmidimessage = (ev) => this.handleMidiBytes(ev.data, Date.now());
        }
      }).catch(() => {});
    }
  }

  /**
   * MIDI 3バイトメッセージ解析（NoteOn / NoteOff / CC11 / CC123）
   */
  handleMidiBytes(data, nowMs = Date.now()) {
    if (!data || data.length < 2) return null;
    const status = data[0] & 0xf0;
    const d1 = data[1];
    const d2 = data[2] ?? 0;
    let normalized = null;

    if (status === 0x90 && d2 > 0) {
      this._heldNotes.add(d1);
      this._lastEventTime = nowMs;
      this._setPerformanceActive(true, 'NOTE_ON');
      normalized = { type: 'note_on', note: d1, velocity: d2 };
    } else if (status === 0x80 || (status === 0x90 && d2 === 0)) {
      this._heldNotes.delete(d1);
      this._lastEventTime = nowMs;
      normalized = { type: 'note_off', note: d1, velocity: d2 };
    } else if (status === 0xb0 && d1 === 11) {
      this._cc11Value = d2 / 127;
      this._lastEventTime = nowMs;
      normalized = { type: 'cc11', value: this._cc11Value };
    } else if (status === 0xb0 && d1 === 123) {
      // CC123 All Notes Off は無音判定と同扱い（即終了させない）
      this._heldNotes.clear();
      this._lastEventTime = nowMs;
      normalized = { type: 'cc123' };
    }

    if (normalized) {
      for (const l of this._midiListeners) l(normalized);
    }
    return normalized;
  }

  setMidiConnected(connected) {
    const next = Boolean(connected);
    if (this._midiConnected === next) return;
    this._midiConnected = next;
    if (!next && this._performanceActive) {
      this._heldNotes.clear();
      this._setPerformanceActive(false, 'MIDI_DISCONNECTED');
    }
    const event = {
      type: 'engine.midi-connection-changed',
      sourceId: 'engine.InputMidiManager',
      connected: this._midiConnected,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }

  pollInputs(nowMs = Date.now()) {
    if (this._performanceActive && this._heldNotes.size === 0 && nowMs - this._lastEventTime >= 2500) {
      this._setPerformanceActive(false, 'SILENCE_TIMEOUT');
    }
  }

  isPerformancePriorityActive() { return this._performanceActive; }
  onMidiMessage(listener) { this._midiListeners.add(listener); return () => this._midiListeners.delete(listener); }
  onPerformanceStateChange(listener) { this._perfListeners.add(listener); return () => this._perfListeners.delete(listener); }

  _setPerformanceActive(active, reason) {
    if (this._performanceActive === active) return;
    this._performanceActive = active;
    for (const l of this._perfListeners) l(active, reason);
    const event = {
      type: active ? 'engine.performance-started' : 'engine.performance-ended',
      sourceId: 'engine.InputMidiManager',
      reason,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }
}
