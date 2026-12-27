import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { INITIALIZABLE_CONTRACT } from '../remote/initializable-contract.js';
import { attachContracts } from '../remote/operable-base.js';

// MIDIノート番号を周波数に変換するヘルパー関数
export function midiToFrequency(midiNote) {
  return 440 * Math.pow(2, (Number(midiNote) - 69) / 12);
}

// 確認用チャイム（C5→E5→G5）。リンク中央の音源位置から鳴らし、
// sourceBus 経由でゾーンパラメータ（dry/wet/フィルタ）と定位を効かせる。
export const CHIME_FREQUENCIES_HZ = Object.freeze([523.25, 659.25, 783.99]);
export const CHIME_INTERVAL_MS = 1600;
export const CHIME_PEAK_GAIN = 0.35;
export const CHIME_ATTACK_SECONDS = 0.02;
export const CHIME_DECAY_SECONDS = 1.4;

// PannerNode の距離減衰。聴取位置は注視点からカメラ方向へ20%の位置
// （skate-stage の getAudioListenerPose）で、音源から横画面約5.6m・
// 縦画面約8.4m。俯瞰カメラ位置をそのまま聴取位置にすると移動2mで
// 音量差0.4dB・方位角4.4°しか変わらず知覚できなかったため、聴取位置を
// 注視点寄りに置き、減衰も refDistance=2 / rolloffFactor=1 と急にした。
// 初期ピークは横画面約0.126・縦画面約0.084（現行と同程度）、移動1回で
// 音量差2dB以上または方位角15°以上になる。triggerNote 側も同じ定数を使う。
export const PANNER_REF_DISTANCE = 2;
export const PANNER_ROLLOFF_FACTOR = 1;
export const PANNER_MAX_DISTANCE = 10000;

// inverse 距離減衰の倍率（PannerNode と同じ式）。テストと実測用。
export function pannerAttenuation(distance) {
  const d = Math.max(0, Number(distance) || 0);
  if (d <= PANNER_REF_DISTANCE) return 1;
  return PANNER_REF_DISTANCE
    / (PANNER_REF_DISTANCE + PANNER_ROLLOFF_FACTOR * (d - PANNER_REF_DISTANCE));
}

export class SpatialAudioEngine {
  constructor(cameraController = null, eventBus = null) {
    this._cameraController = cameraController;
    this._eventBus = eventBus;
    this._audioCtx = null;
    this._initialized = false;
    this._running = false;
    
    // リスナー位置と向き
    this._listener = {
      position: { x: 0, y: 1.6, z: 0 },
      orientation: { x: 0, y: 0, z: -1, upX: 0, upY: 1, upZ: 0 }
    };
    
    // 音源の初期位置
    this._sourcePosition = { x: 0, y: 0, z: -2 };

    // ゾーンパラメータ（7値: lpHz, hpHz, wet, dry, rt60, delayMs, delayFb）
    // 省略時既定値（エンジン詳細第10章）: dry=1.0/wet=0.0/lpHz=18000/
    // hpHz=20/rt60=0.8/delayMs=0/delayFb=0.0
    this._zoneParams = {
      lpHz: 18000,
      hpHz: 20,
      wet: 0.0,
      dry: 1.0,
      rt60: 0.8,
      delayMs: 0,
      delayFb: 0.0
    };

    // オーディオノード群
    this._sourceBus = null;
    this._hpNode = null;
    this._lpNode = null;
    this._pannerNode = null;
    this._dryGainNode = null;
    this._wetGainNode = null;
    this._delayNode = null;
    this._delayFbNode = null;
    this._convolverNode = null;

    // 確認用チャイムのタイマーと鳴動中のボイス
    this._chimeTimer = null;
    this._chimeIndex = 0;
    this._chimeVoices = new Set();

    this._activeVoices = new Set();
    this._midiVoices = new Map();

    // コントラクトの適用
    attachContracts(this, {
      stableId: 'engine.SpatialAudioEngine',
      className: 'SpatialAudioEngine',
      systemId: 'engine',
      contracts: [EVENT_SOURCE_CONTRACT, INITIALIZABLE_CONTRACT],
      operations: {
        stopAllNotes: { params: [], handler: () => this.stopAllNotes() },
      },
      snapshot: () => ({
        initialized: this._initialized,
        running: this._running,
        activeVoices: this._activeVoices.size,
        listenerPosition: { ...this._listener.position },
        sourcePosition: { ...this._sourcePosition },
        zoneParams: { ...this._zoneParams },
      }),
      onDispose: () => {
        this.stop();
      },
    });
  }

  // 直接イベントを発行する内部ヘルパー
  _emitDirectEvent(event) {
    if (typeof this._onDirectEvent === 'function') {
      this._onDirectEvent(event);
    }
  }

  // 外部からの直接イベント登録用
  set onDirectEvent(callback) {
    this._onDirectEvent = callback;
  }

  // 初期化：AudioContextは作らず、フラグとイベントのみ発行
  initialize(/* audioContext = null */) {
    if (this._initialized) return;
    this._initialized = true;

    const event = { type: 'engine.audio-initialized', sourceId: 'engine.SpatialAudioEngine' };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }

  // ユーザー操作後に呼ぶ：AudioContext生成/resumeとグラフ構築
  async start() {
    if (!this._initialized) {
      this.initialize();
    }
    try {
      if (!this._audioCtx) {
        const AudioCtxClass = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AudioCtxClass) return false;
        this._audioCtx = new AudioCtxClass();
      }

      // iOS では suspended のほか interrupted でも止まるため、running 以外は
      // すべて resume する。開始済みでも割り込み後に再開できるよう、
      // _running の早期リターンより前に行う。
      if (this._audioCtx.state !== 'running') {
        await this._audioCtx.resume?.();
      }
      if (this._running && this._sourceBus) return true;

      this._buildAudioGraph();
      this._startChime();

      this._running = true;
      const event = { type: 'engine.audio-started', sourceId: 'engine.SpatialAudioEngine' };
      this._emitDirectEvent(event);
      this._eventBus?.publish(event);

      return true;
    } catch (e) {
      console.error('Failed to start SpatialAudioEngine:', e);
      return false;
    }
  }

  // 停止：音源停止・グラフ切断・ctx.suspend()
  async stop() {
    // チャイムのタイマーは suspend を待たず即座に止める
    this._stopChime();
    if (!this._running) return;

    this.stopAllNotes();
    this._teardownAudioGraph();

    if (this._audioCtx && this._audioCtx.state === 'running') {
      try {
        await this._audioCtx.suspend();
      } catch (e) {
        console.error('Failed to suspend AudioContext:', e);
      }
    }

    this._running = false;
    const event = { type: 'engine.audio-stopped', sourceId: 'engine.SpatialAudioEngine' };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }

  isRunning() {
    return this._running && this._audioCtx?.state === 'running';
  }

  // オーディオグラフの構築
  _buildAudioGraph() {
    const ctx = this._audioCtx;

    // ソース合流バス
    this._sourceBus = ctx.createGain();
    this._sourceBus.gain.value = 1.0;

    // ハイパス・ローパスフィルタ
    this._hpNode = ctx.createBiquadFilter();
    this._hpNode.type = 'highpass';
    this._hpNode.frequency.value = this._zoneParams.hpHz;

    this._lpNode = ctx.createBiquadFilter();
    this._lpNode.type = 'lowpass';
    this._lpNode.frequency.value = this._zoneParams.lpHz;

    // 3D Panner (HRTF, inverse)
    this._pannerNode = ctx.createPanner();
    this._pannerNode.panningModel = 'HRTF';
    this._pannerNode.distanceModel = 'inverse';
    this._pannerNode.refDistance = PANNER_REF_DISTANCE;
    this._pannerNode.maxDistance = PANNER_MAX_DISTANCE;
    this._pannerNode.rolloffFactor = PANNER_ROLLOFF_FACTOR;
    this._updatePannerPosition();

    // Dry / Wet ゲイン
    this._dryGainNode = ctx.createGain();
    this._dryGainNode.gain.value = this._zoneParams.dry;

    this._wetGainNode = ctx.createGain();
    this._wetGainNode.gain.value = this._zoneParams.wet;

    // ディレイ系
    this._delayNode = ctx.createDelay(5.0);
    this._delayNode.delayTime.value = this._zoneParams.delayMs / 1000;

    this._delayFbNode = ctx.createGain();
    this._delayFbNode.gain.value = this._zoneParams.delayFb;

    // コンボルバー（リバーブ）
    this._convolverNode = ctx.createConvolver();
    this._updateConvolverIR();

    // ルーティング接続
    // sourceBus -> hp -> lp -> panner
    this._sourceBus.connect(this._hpNode);
    this._hpNode.connect(this._lpNode);
    this._lpNode.connect(this._pannerNode);

    // panner -> dryGain -> destination
    this._pannerNode.connect(this._dryGainNode);
    this._dryGainNode.connect(ctx.destination);

    // panner -> wetGain (リバーブ用) -> destination
    this._pannerNode.connect(this._convolverNode);
    this._convolverNode.connect(this._wetGainNode);
    this._wetGainNode.connect(ctx.destination);

    // panner -> delay -> wetGain (ディレイライン + フィードバック)
    this._pannerNode.connect(this._delayNode);
    this._delayNode.connect(this._wetGainNode);
    this._delayNode.connect(this._delayFbNode);
    this._delayFbNode.connect(this._delayNode);

    // 初期リスナー位置反映
    this.updateListener(this._listener.position, this._listener.orientation);
  }

  // オーディオグラフの破棄・切断
  _teardownAudioGraph() {
    try {
      this._sourceBus?.disconnect();
      this._hpNode?.disconnect();
      this._lpNode?.disconnect();
      this._pannerNode?.disconnect();
      this._dryGainNode?.disconnect();
      this._wetGainNode?.disconnect();
      this._delayNode?.disconnect();
      this._delayFbNode?.disconnect();
      this._convolverNode?.disconnect();
    } catch (e) {
      // ignore
    }
    this._sourceBus = null;
    this._hpNode = null;
    this._lpNode = null;
    this._pannerNode = null;
    this._dryGainNode = null;
    this._wetGainNode = null;
    this._delayNode = null;
    this._delayFbNode = null;
    this._convolverNode = null;
  }

  // 確認用チャイムの開始：最初の音をすぐ鳴らし、以後は一定間隔で繰り返す。
  // 音源位置は _pannerNode（setSourcePosition）側で決まるため、ここでは
  // sourceBus へ流すだけで定位とゾーンパラメータが効く。
  _startChime() {
    if (!this._audioCtx || !this._sourceBus || this._chimeTimer != null) return;
    this._chimeIndex = 0;
    this._scheduleChimeNote();
    this._chimeTimer = globalThis.setInterval(
      () => this._scheduleChimeNote(),
      CHIME_INTERVAL_MS,
    );
  }

  // チャイム1音（柔らかいサイン波＋減衰エンベロープ）のスケジュール
  _scheduleChimeNote() {
    if (!this._audioCtx || !this._sourceBus) return;
    const ctx = this._audioCtx;
    const frequency = CHIME_FREQUENCIES_HZ[this._chimeIndex % CHIME_FREQUENCIES_HZ.length];
    this._chimeIndex += 1;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = frequency;

      const now = ctx.currentTime;
      const param = gain.gain;
      if (typeof param.setValueAtTime === 'function'
        && typeof param.linearRampToValueAtTime === 'function'
        && typeof param.exponentialRampToValueAtTime === 'function') {
        param.setValueAtTime(0, now);
        param.linearRampToValueAtTime(CHIME_PEAK_GAIN, now + CHIME_ATTACK_SECONDS);
        param.exponentialRampToValueAtTime(0.0001, now + CHIME_DECAY_SECONDS);
      } else {
        param.value = CHIME_PEAK_GAIN;
      }

      osc.connect(gain);
      gain.connect(this._sourceBus);

      const voice = { osc, gain };
      this._chimeVoices.add(voice);
      osc.onended = () => {
        this._chimeVoices.delete(voice);
        try {
          osc.disconnect();
          gain.disconnect();
        } catch (e) {
          // ignore
        }
      };

      osc.start(now);
      osc.stop(now + CHIME_DECAY_SECONDS + 0.05);
    } catch (e) {
      console.error('Failed to schedule chime note:', e);
    }
  }

  // チャイムの停止：タイマーと鳴動中のボイスを止める
  _stopChime() {
    if (this._chimeTimer != null) {
      globalThis.clearInterval(this._chimeTimer);
      this._chimeTimer = null;
    }
    this._chimeIndex = 0;
    for (const voice of this._chimeVoices) {
      try {
        voice.osc.stop();
      } catch (e) {
        // ignore（既に停止済みなど）
      }
      try {
        voice.osc.disconnect();
        voice.gain.disconnect();
      } catch (e) {
        // ignore
      }
    }
    this._chimeVoices.clear();
  }

  // ゾーンパラメータの設定 (lpHz, hpHz, wet, dry, rt60, delayMs, delayFb)
  setZoneParams(params) {
    if (!params) return;
    this._zoneParams = { ...this._zoneParams, ...params };

    if (!this._running || !this._audioCtx) return;

    const { lpHz, hpHz, wet, dry, rt60, delayMs, delayFb } = this._zoneParams;

    if (this._lpNode) this._lpNode.frequency.setTargetAtTime(lpHz, this._audioCtx.currentTime, 0.05);
    if (this._hpNode) this._hpNode.frequency.setTargetAtTime(hpHz, this._audioCtx.currentTime, 0.05);
    if (this._dryGainNode) this._dryGainNode.gain.setTargetAtTime(dry, this._audioCtx.currentTime, 0.05);
    if (this._wetGainNode) this._wetGainNode.gain.setTargetAtTime(wet, this._audioCtx.currentTime, 0.05);
    if (this._delayNode) this._delayNode.delayTime.setTargetAtTime(Math.max(0, delayMs / 1000), this._audioCtx.currentTime, 0.05);
    if (this._delayFbNode) this._delayFbNode.gain.setTargetAtTime(Math.min(0.95, Math.max(0, delayFb)), this._audioCtx.currentTime, 0.05);

    // rt60変更時はIR再生成
    if (params.rt60 !== undefined) {
      this._updateConvolverIR();
    }
  }

  // rt60秒の減衰ノイズバッファ（最大3秒にクランプ）によるIR生成
  _updateConvolverIR() {
    if (!this._audioCtx || !this._convolverNode) return;

    const rt60 = Math.min(3.0, Math.max(0.1, Number(this._zoneParams.rt60) || 1.5));
    const sampleRate = this._audioCtx.sampleRate;
    const length = Math.floor(sampleRate * rt60);
    const impulse = this._audioCtx.createBuffer(2, length, sampleRate);
    const leftChannel = impulse.getChannelData(0);
    const rightChannel = impulse.getChannelData(1);

    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      // 指数関数的に減衰するホワイトノイズ
      const decay = Math.exp(-6.91 * (t / rt60)); // -60dB = ln(0.001) ≈ -6.91
      leftChannel[i] = (Math.random() * 2 - 1) * decay;
      rightChannel[i] = (Math.random() * 2 - 1) * decay;
    }

    this._convolverNode.buffer = impulse;
  }

  // 音源位置の設定
  setSourcePosition(position) {
    if (position) {
      this._sourcePosition = { ...this._sourcePosition, ...position };
      this._updatePannerPosition();
    }
  }

  _updatePannerPosition() {
    if (!this._pannerNode) return;
    const pos = this._sourcePosition;
    const panner = this._pannerNode;

    if (panner.positionX) {
      panner.positionX.value = Number(pos.x || 0);
      panner.positionY.value = Number(pos.y || 0);
      panner.positionZ.value = Number(pos.z || 0);
    } else if (typeof panner.setPosition === 'function') {
      panner.setPosition(Number(pos.x || 0), Number(pos.y || 0), Number(pos.z || 0));
    }
  }

  // リスナー位置・向きの更新
  updateListener(position, orientation) {
    if (position) this._listener.position = { ...this._listener.position, ...position };
    if (orientation) this._listener.orientation = { ...this._listener.orientation, ...orientation };

    const listener = this._audioCtx?.listener;
    if (!listener) return;

    const pos = this._listener.position;
    const ori = this._listener.orientation;

    if (listener.positionX) {
      listener.positionX.value = Number(pos.x || 0);
      listener.positionY.value = Number(pos.y || 0);
      listener.positionZ.value = Number(pos.z || 0);
    } else if (typeof listener.setPosition === 'function') {
      listener.setPosition(Number(pos.x || 0), Number(pos.y || 0), Number(pos.z || 0));
    }

    const forwardX = Number(ori.x || 0);
    const forwardY = Number(ori.y || 0);
    const forwardZ = Number(ori.z || -1);
    const upX = Number(ori.upX || 0);
    const upY = Number(ori.upY || 1);
    const upZ = Number(ori.upZ || 0);

    if (listener.forwardX) {
      listener.forwardX.value = forwardX;
      listener.forwardY.value = forwardY;
      listener.forwardZ.value = forwardZ;
      listener.upX.value = upX;
      listener.upY.value = upY;
      listener.upZ.value = upZ;
    } else if (typeof listener.setOrientation === 'function') {
      listener.setOrientation(forwardX, forwardY, forwardZ, upX, upY, upZ);
    }
  }

  // ノートトリガー：出力先を sourceBus へ（未開始時はfalse）
  triggerNote(pitch, velocity = 100, worldPosition = { x: 0, y: 0, z: 0 }) {
    if (!this._initialized || !this._running || !this._audioCtx || !this._sourceBus) return false;

    const ctx = this._audioCtx;
    const voice = { pitch, stopped: false };

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const panner = ctx.createPanner();

      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = PANNER_REF_DISTANCE;
      panner.maxDistance = PANNER_MAX_DISTANCE;
      panner.rolloffFactor = PANNER_ROLLOFF_FACTOR;

      if (panner.positionX) {
        panner.positionX.value = Number(worldPosition.x || 0);
        panner.positionY.value = Number(worldPosition.y || 0);
        panner.positionZ.value = Number(worldPosition.z || 0);
      } else if (typeof panner.setPosition === 'function') {
        panner.setPosition(Number(worldPosition.x || 0), Number(worldPosition.y || 0), Number(worldPosition.z || 0));
      }

      osc.frequency.value = midiToFrequency(pitch);
      
      const velNormalized = Math.min(1, Math.max(0, Number(velocity) / 127));
      gain.gain.value = velNormalized * 0.25;

      // 接続: osc -> gain -> panner -> sourceBus
      osc.connect(gain);
      gain.connect(panner);
      panner.connect(this._sourceBus);

      osc.start();

      voice.stop = () => {
        if (voice.stopped) return;
        voice.stopped = true;
        try {
          osc.stop();
          osc.disconnect();
          gain.disconnect();
          panner.disconnect();
        } catch (e) {
          // ignore
        }
      };

      this._activeVoices.add(voice);
      return true;
    } catch (e) {
      console.error('Failed to trigger note:', e);
      return false;
    }
  }

  noteOn(ch, midi, velocity, cc11 = 127) {
      if (!this._running || !this._audioCtx) return false;
      if (!this._midiVoices) this._midiVoices = new Map();
      const key = `${ch}:${midi}`;
      const now = this._audioCtx.currentTime;

      if (this._midiVoices.has(key)) {
          const oldVoice = this._midiVoices.get(key);
          this._midiVoices.delete(key);
          try {
              if (oldVoice.gain && typeof oldVoice.gain.gain.cancelScheduledValues === 'function') {
                  oldVoice.gain.gain.cancelScheduledValues(now);
                  oldVoice.gain.gain.setValueAtTime(oldVoice.gain.gain.value, now);
                  oldVoice.gain.gain.linearRampToValueAtTime(0.0001, now + 0.01);
              }
              if (oldVoice.osc && typeof oldVoice.osc.stop === 'function') {
                  oldVoice.osc.stop(now + 0.01);
              }
          } catch (e) {}
      }

      if (this._midiVoices.size >= 16) {
          const oldestKey = this._midiVoices.keys().next().value;
          const oldVoice = this._midiVoices.get(oldestKey);
          this._midiVoices.delete(oldestKey);
          try {
              if (oldVoice.gain && typeof oldVoice.gain.gain.cancelScheduledValues === 'function') {
                  oldVoice.gain.gain.cancelScheduledValues(now);
                  oldVoice.gain.gain.setValueAtTime(oldVoice.gain.gain.value, now);
                  oldVoice.gain.gain.linearRampToValueAtTime(0.0001, now + 0.01);
              }
              if (oldVoice.osc && typeof oldVoice.osc.stop === 'function') {
                  oldVoice.osc.stop(now + 0.01);
              }
          } catch (e) {}
      }

      const freq = midiToFrequency(midi);
      const vClamped = Math.max(1, Math.min(127, velocity));
      const cClamped = Math.max(0, Math.min(127, cc11));
      const totalGain = (vClamped / 127) * (cClamped / 127);

      let osc, gainNode;
      try {
          osc = this._audioCtx.createOscillator ? this._audioCtx.createOscillator() : {};
          osc.type = 'triangle';
          if (osc.frequency) osc.frequency.value = freq;

          gainNode = this._audioCtx.createGain ? this._audioCtx.createGain() : { gain: { value: 0 } };
          if (gainNode.gain) {
              if (typeof gainNode.gain.setValueAtTime === 'function') {
                  gainNode.gain.setValueAtTime(0.0001, now);
              } else {
                  gainNode.gain.value = 0.0001;
              }
              if (typeof gainNode.gain.linearRampToValueAtTime === 'function') {
                  gainNode.gain.linearRampToValueAtTime(Math.max(totalGain, 0.0001), now + 0.02);
              } else {
                  gainNode.gain.value = totalGain;
              }
          }

          if (typeof osc.connect === 'function' && gainNode) {
              osc.connect(gainNode);
          }
          if (gainNode && typeof gainNode.connect === 'function' && this._sourceBus) {
              gainNode.connect(this._sourceBus);
          }
          if (typeof osc.start === 'function') {
              osc.start(now);
          }
      } catch (e) {
          return false;
      }

      const voice = { ch, midi, velocity: vClamped, osc, gain: gainNode, cc11: cClamped };
      this._midiVoices.set(key, voice);
      if (this._activeVoices && typeof this._activeVoices.add === 'function') {
          this._activeVoices.add(voice);
      }
      return true;
  }

  noteOff(ch, midi) {
      if (!this._audioCtx || !this._midiVoices) return false;
      const key = `${ch}:${midi}`;
      if (!this._midiVoices.has(key)) return false;

      const voice = this._midiVoices.get(key);
      this._midiVoices.delete(key);
      if (this._activeVoices && typeof this._activeVoices.delete === 'function') {
          this._activeVoices.delete(voice);
      }

      const now = this._audioCtx.currentTime;
      try {
          if (voice.gain && voice.gain.gain) {
              if (typeof voice.gain.gain.cancelScheduledValues === 'function') {
                  voice.gain.gain.cancelScheduledValues(now);
              }
              if (typeof voice.gain.gain.setValueAtTime === 'function') {
                  voice.gain.gain.setValueAtTime(voice.gain.gain.value, now);
              }
              if (typeof voice.gain.gain.linearRampToValueAtTime === 'function') {
                  voice.gain.gain.linearRampToValueAtTime(0.0001, now + 0.05);
              } else {
                  voice.gain.gain.value = 0;
              }
          }
          if (voice.osc && typeof voice.osc.stop === 'function') {
              voice.osc.stop(now + 0.05);
          }
      } catch (e) {}

      return true;
  }

  setCc11(ch, cc11) {
      if (!this._audioCtx || !this._midiVoices) return;
      const cClamped = Math.max(0, Math.min(127, cc11));
      const now = this._audioCtx.currentTime;

      for (const [key, voice] of this._midiVoices.entries()) {
          if (voice.ch === ch) {
              voice.cc11 = cClamped;
              const targetGain = (Math.max(1, Math.min(127, voice.velocity || 127)) / 127) * (cClamped / 127);
              try {
                  if (voice.gain && voice.gain.gain) {
                      if (typeof voice.gain.gain.cancelScheduledValues === 'function') {
                          voice.gain.gain.cancelScheduledValues(now);
                      }
                      if (typeof voice.gain.gain.setValueAtTime === 'function') {
                          voice.gain.gain.setValueAtTime(voice.gain.gain.value, now);
                      }
                      if (typeof voice.gain.gain.linearRampToValueAtTime === 'function') {
                          voice.gain.gain.linearRampToValueAtTime(Math.max(targetGain, 0.0001), now + 0.02);
                      } else {
                          voice.gain.gain.value = targetGain;
                      }
                  }
              } catch (e) {}
          }
      }
  }

  stopAllMidiNotes() {
      if (!this._audioCtx || !this._midiVoices) {
          if (this._midiVoices) this._midiVoices.clear();
          return;
      }
      const now = this._audioCtx.currentTime;
      for (const voice of this._midiVoices.values()) {
          try {
              if (voice.gain && voice.gain.gain) {
                  if (typeof voice.gain.gain.cancelScheduledValues === 'function') {
                      voice.gain.gain.cancelScheduledValues(now);
                  }
                  if (typeof voice.gain.gain.setValueAtTime === 'function') {
                      voice.gain.gain.setValueAtTime(voice.gain.gain.value, now);
                  }
                  if (typeof voice.gain.gain.linearRampToValueAtTime === 'function') {
                      voice.gain.gain.linearRampToValueAtTime(0.0001, now + 0.01);
                  } else {
                      voice.gain.gain.value = 0;
                  }
              }
              if (voice.osc && typeof voice.osc.stop === 'function') {
                  voice.osc.stop(now + 0.01);
              }
          } catch (e) {}
          if (this._activeVoices && typeof this._activeVoices.delete === 'function') {
              this._activeVoices.delete(voice);
          }
      }
      this._midiVoices.clear();
  }

  getZoneParams() { return { ...this._zoneParams }; }

  getMidiVoiceCount() {
      return this._midiVoices && typeof this._midiVoices.size === 'number' ? this._midiVoices.size : 0;
  }

  // MIDI接続中は確認用チャイムを止める（演奏音と重ならないように）
  setChimeEnabled(enabled) {
    if (enabled) { if (this._running) this._startChime(); }
    else this._stopChime();
  }

  stopAllNotes() {
    this.stopAllMidiNotes();
    for (const v of this._activeVoices) {
      try {
        v.stop?.();
      } catch (e) {
        // ignore
      }
    }
    this._activeVoices.clear();
  }
}
