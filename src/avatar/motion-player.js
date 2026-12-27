import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { START_STOP_CONTRACT } from '../remote/start-stop-contract.js';
import { attachContracts } from '../remote/operable-base.js';
import { applyScaleToTendonRow } from './tendon-math.js';
import { parseMusicXmlTimeline } from '../audio/music-xml-driver.js';
import { poseRows } from './tendon-avatar-solver.js';

// 定型動作再生の配線（段階2）:
// - 定義（intent-pose-map）と楽譜（MusicXML）を読み込んでから再生する。
//   読込完了前の意図は保留し、完了後に再生する。未登録は再生しない
//   （全体版フォールバックなし）。
// - MusicXMLタイムラインの同一イベントで腱行列補間と発音を駆動する。
//   発音は playAudio === true かつ非休符かつ音高ありの場合のみ。
//   登録済み意図は全て playAudio=false のためモーションのみ駆動される。
// - ライブMIDIの腱倍率は setLiveScale でMusicXML側倍率へ置換（非乗算）し、
//   解除（null）でMusicXML側倍率（非再生時1.0）へ復帰する。
export class MotionPlayer {
  constructor(tendonMatrix, eventBus = null, options = {}) {
    this._tendonMatrix = tendonMatrix;
    this._eventBus = eventBus;
    this._defs = { intents: {}, poses: {} };
    this._definitionsLoaded = false;
    this._pendingIntents = [];
    this._currentClip = null;
    this._scaleFactor = 1.0;
    this._liveScale = null;
    this._scoreTimelines = {};
    this._timeline = null;
    this._audioSink = options.audioSink || null;
    this._audioChannel = options.audioChannel ?? 15;
    this._onRows = options.onRows || null;
    this._variant = options.variant || null;

    attachContracts(this, {
      stableId: 'engine.MotionPlayer',
      className: 'MotionPlayer',
      systemId: 'engine',
      contracts: [EVENT_SOURCE_CONTRACT, START_STOP_CONTRACT],
      operations: {
        playByIntent: {
          params: [
            { name: 'intentId', type: 'string', required: true },
            { name: 'scaleFactor', type: 'number', required: false },
          ],
          handler: ({ intentId, scaleFactor }) => this.playByIntent(intentId, scaleFactor),
        },
        playByPoseName: {
          params: [
            { name: 'poseName', type: 'string', required: true },
            { name: 'scaleFactor', type: 'number', required: false },
          ],
          handler: ({ poseName, scaleFactor }) => this.playByPoseName(poseName, scaleFactor),
        },
        stop: { params: [], handler: () => this.stop() },
      },
      snapshot: () => ({
        currentClip: this._currentClip,
        scaleFactor: this._scaleFactor,
        liveScale: this._liveScale,
        definitionsLoaded: this._definitionsLoaded,
        intentCount: Object.keys(this._defs.intents).length,
        poseCount: Object.keys(this._defs.poses).length,
        scoreCount: Object.keys(this._scoreTimelines).length,
        pendingCount: this._pendingIntents.length,
      }),
    });
  }

  start() {}

  setAudioSink(sink) { this._audioSink = sink || null; }
  setRowsListener(listener) { this._onRows = typeof listener === 'function' ? listener : null; }

  loadMotionDefinitions(json = {}) {
    this._defs = {
      intents: { ...(json.intents || {}) },
      poses: { ...(json.poses || {}) },
    };
    this._definitionsLoaded = true;
    const pending = this._pendingIntents.splice(0);
    for (const item of pending) {
      if (item.kind === 'intent') this.playByIntent(item.id, item.scaleFactor, item.variant);
      else this.playByPoseName(item.id, item.scaleFactor, item.variant);
    }
    return this.getLoadState();
  }

  getLoadState() {
    return {
      definitionsLoaded: this._definitionsLoaded,
      intentCount: Object.keys(this._defs.intents).length,
      poseCount: Object.keys(this._defs.poses).length,
      scoreCount: Object.keys(this._scoreTimelines).length,
      scoreIds: Object.keys(this._scoreTimelines),
      pendingCount: this._pendingIntents.length,
    };
  }

  getState() {
    return {
      currentClip: this._currentClip,
      playing: !!this._timeline,
      position: this._timeline ? this._timeline.position : null,
      scaleFactor: this._scaleFactor,
      liveScale: this._liveScale,
      effectiveScale: this._liveScale ?? this._scaleFactor,
      ...this.getLoadState(),
    };
  }

  // 楽譜XMLを意図IDへ登録する（本登録時に定義と合わせて読み込む。未登録は再生しない）
  // 男女別バリアントがある意図IDは variant（male／female）ごとに登録する
  loadScoreXml(intentId, xmlString, variant = null) {
    const events = parseMusicXmlTimeline(xmlString);
    if (!events.length) return false;
    this._scoreTimelines[variant ? `${intentId}:${variant}` : intentId] = events;
    return true;
  }

  // ライブMIDI腱倍率の置換適用（腱ターゲット）。nullでMusicXML側へ復帰。
  applyTendonScale(scale, active = true) {
    // ライブ演奏中のみ置換し、停止時はMusicXML側倍率へ復帰する
    this.setLiveScale(active ? scale : null);
  }
  setLiveScale(scale) {
    this._liveScale = scale == null ? null
      : Math.max(0.1, Math.min(2.0, Number(scale) || 1.0));
    if (this._timeline) this._applyTimelineAt(this._timeline.position);
  }

  playByIntent(intentId, scaleFactor = 1.0, variant = null, options = {}) {
    if (!this._definitionsLoaded) {
      this._pendingIntents.push({ kind: 'intent', id: intentId, scaleFactor, variant });
      return true; // 読込完了まで保留（配置・読込完了前の動作保留）
    }
    const clip = this._defs.intents[intentId];
    if (!clip) return false;
    if (clip.published === false) return false;
    // 男女別バリアント: 意図IDは同一、楽譜と待機ポーズだけ男女で選ぶ。未登録バリアントは再生しない
    const variantDef = clip.variants ? (variant ? clip.variants[variant] : null) : null;
    if (clip.variants && !variantDef) return false;
    const events = this._scoreTimelines[variantDef ? `${intentId}:${variant}` : intentId];
    if (events) {
      const ok = this.playTimeline(intentId, events, {
        loop: !!clip.loop,
        variant,
        playAudio: clip.playAudio === true,
        idlePose: (variantDef && variantDef.idlePose) || clip.idlePose || 'idle_skate',
        onEnded: options.onEnded || null,
      });
      if (ok) {
        const event = { type: 'engine.motion-started', sourceId: 'engine.MotionPlayer', clipId: intentId };
        this._emitDirectEvent(event);
        this._eventBus?.publish(event);
      }
      return ok;
    }
    if (clip.score || variantDef) return false; // 楽譜未読み込みは再生しない（全体版フォールバックなし）
    return this._applyClip(intentId, clip, scaleFactor, variant);
  }

  playByPoseName(poseName, scaleFactor = 1.0, variant = null) {
    if (!this._definitionsLoaded) {
      this._pendingIntents.push({ kind: 'pose', id: poseName, scaleFactor, variant });
      return true;
    }
    const clip = this._defs.poses[poseName];
    if (!clip) return false;
    return this._applyClip(poseName, clip, scaleFactor, variant);
  }

  _applyClip(id, clip, scaleFactor, variant = null) {
    this._stopSounding();
    this._timeline = null;
    this._currentClip = id;
    this._scaleFactor = scaleFactor;
    this._applyPoseValues(this._clipValues(clip, this._liveScale ?? scaleFactor, variant), variant, id);
    const event = { type: 'engine.motion-started', sourceId: 'engine.MotionPlayer', clipId: id };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return true;
  }

  // 全108行（腱92＋表情12＋眼球4）。音階伸縮率は眼球行のみ0.5基準、他は0基準。
  _clipValues(clip, scaleFactor = 1.0, variant = null) {
    if (!clip || (!clip.bySex && !clip.rows && !clip.skeletal)) return null;
    const rows = poseRows(clip, variant || 'male')
      .map((v, i) => applyScaleToTendonRow(v, scaleFactor, i >= 104));
    return { rows, skeletal: rows.slice(0, 92), expressions: rows.slice(92, 104), eyeLook: rows.slice(104) };
  }
  _applyPoseValues(values, variant = null, clipId = null) {
    if (!values) return;
    if (values.rows && typeof this._tendonMatrix.setRows === 'function') this._tendonMatrix.setRows(values.rows);
    else {
      this._tendonMatrix.setMatrix(values.skeletal);
      if (values.expressions) this._tendonMatrix.setExpression(values.expressions);
      if (values.eyeLook) this._tendonMatrix.setEyeLook(values.eyeLook);
    }
    this._onRows?.(values.rows, variant || this._variant, clipId || this._currentClip);
  }

  // タイムライン再生: events=[{timeSec,durationSec,midi,poseName,isRest}]
  playTimeline(intentId, events, options = {}) {
    if (!Array.isArray(events) || !events.length) return false;
    this._stopSounding();
    this._timeline = {
      intentId, events, loop: !!options.loop, position: 0,
      onEnded: options.onEnded || null, idlePose: options.idlePose || 'idle_skate',
      variant: options.variant || null, playAudio: options.playAudio === true,
      eventIndex: -1, soundingMidi: null,
    };
    this._currentClip = intentId;
    this._applyTimelineAt(0);
    return true;
  }
  _poseValues(poseName, midi, variant = null) {
    const clip = this._defs.poses[poseName] || this._defs.poses.idle_skate || this._defs.poses.idle;
    if (!clip) return null;
    // ライブMIDI倍率が有効な間はMusicXML側倍率へ置換する（乗算しない）
    const scale = this._liveScale ?? (midi == null ? 1.0
      : Math.max(0.1, Math.min(2.0, 1.0 + (midi - 60) * 0.05)));
    this._scaleFactor = scale;
    return this._clipValues(clip, scale, variant);
  }
  _stopSounding() {
    const tl = this._timeline;
    if (tl && tl.soundingMidi != null) {
      this._audioSink?.noteOff?.(this._audioChannel, tl.soundingMidi);
      tl.soundingMidi = null;
    }
  }
  _driveAudioAt(index) {
    const tl = this._timeline; if (!tl) return;
    if (index === tl.eventIndex) return;
    this._stopSounding();
    tl.eventIndex = index;
    const ev = tl.events[index];
    if (tl.playAudio && ev && !ev.isRest && ev.midi != null && this._audioSink?.noteOn) {
      this._audioSink.noteOn(this._audioChannel, ev.midi, 100, 127);
      tl.soundingMidi = ev.midi;
    }
  }
  _applyTimelineAt(pos) {
    const tl = this._timeline; if (!tl) return;
    const evs = tl.events;
    let cur = evs[0], next = null, index = 0;
    for (let i = 0; i < evs.length; i++) {
      if (pos >= evs[i].timeSec) { cur = evs[i]; next = evs[i + 1] || null; index = i; }
    }
    this._driveAudioAt(index);
    const from = this._poseValues(cur.isRest ? tl.idlePose : cur.poseName, cur.midi, tl.variant);
    if (!from) return;
    let values = from;
    if (next && cur.durationSec > 0) {
      const t = Math.max(0, Math.min(1, (pos - cur.timeSec) / cur.durationSec));
      const to = this._poseValues(next.isRest ? tl.idlePose : next.poseName, next.midi, tl.variant);
      if (to) {
        const mix = (a, b) => (a && b) ? a.map((v, i) => v + ((b[i] ?? v) - v) * t) : a;
        const rows = mix(from.rows, to.rows); values = { rows, skeletal: rows.slice(0, 92), expressions: rows.slice(92, 104), eyeLook: rows.slice(104) };
      }
    }
    this._applyPoseValues(values, tl.variant, tl.intentId);
  }
  update(deltaTime) {
    const tl = this._timeline; if (!tl) return;
    tl.position += Number(deltaTime || 0);
    const last = tl.events[tl.events.length - 1];
    const total = last.timeSec + last.durationSec;
    if (tl.position >= total) {
      if (tl.loop) {
        tl.position -= total;
        tl.eventIndex = -1; // ループ境界で発音を切り替える
      } else {
        const cb = tl.onEnded; const idle = tl.idlePose; const variant = tl.variant;
        this._stopSounding();
        this._timeline = null; this._currentClip = null;
        this.playByPoseName(idle, 1.0, variant);
        cb?.();
        return;
      }
    }
    this._applyTimelineAt(tl.position);
  }
  syncToMusicTick(tickInfo) {
    if (tickInfo?.poseName) this.playByPoseName(tickInfo.poseName);
    else if (tickInfo?.isRest) this.playByPoseName('idle_skate');
  }

  stop() {
    this._stopSounding();
    this._timeline = null;
    if (!this._currentClip) return;
    const prev = this._currentClip;
    this._currentClip = null;
    const event = { type: 'engine.motion-stopped', sourceId: 'engine.MotionPlayer', clipId: prev };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }
}
