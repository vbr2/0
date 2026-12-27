// スケート公演（段階4）: プログラム組立・リハーサル/本番・公演優先制御。
// [定義元: フィギュアスケートエリア要件定義書・同データベース設計書（show_programs）・
//  同詳細設計書（優先順位・鏡像集合・発光係数）]
// 曲は src/assets/scores/ のMusicXML、振り付けは意図ID定型動作、照明は色・明るさ・
// タイミング。アバターは衣装なし・髪なし・全身単色で衣装選択は行わない。
// 保存は端末側 show_programs（新規の永続保存先は作らず既存ストアのキーとして保持）。
// 定型動作再生は playAudio=false（発音は曲側）。公演中はMIDIダンス切替・速度倍率
// 更新・無音タイマー発火を抑制し、noteOnは鏡像集合へ保持する。ツリー点灯・発光
// 係数 0.7+0.6e はMIDI状態・CC11へ追随する。

export const SHOW_SCORES = Object.freeze([
  'glide_deep', 'ice_dance_step', 'spin_high', 'jump_arc', 'skate_circulation', 'sample-demo',
]);
export const SHOW_CHOREOGRAPHY = Object.freeze([
  'glide_deep', 'ice_dance_step', 'spin_high', 'jump_arc', 'skate_circulation',
]);
export const SHOW_LIGHTING_PRESETS = Object.freeze({
  warm: { color: '#ffd27d', brightness: 1.0 },
  ice: { color: '#7dd3fc', brightness: 0.9 },
  rose: { color: '#f9a8d4', brightness: 0.85 },
  emerald: { color: '#6ee7b7', brightness: 0.85 },
});

let programSeq = 0;

export function buildShowProgram({ title, scoreId, choreography, lighting } = {}) {
  const errors = [];
  if (!SHOW_SCORES.includes(scoreId)) errors.push(`unknown_score:${scoreId}`);
  const steps = Array.isArray(choreography) ? choreography : [];
  if (!steps.length) errors.push('choreography_empty');
  for (const step of steps) {
    if (!SHOW_CHOREOGRAPHY.includes(step.intentId)) errors.push(`unknown_intent:${step.intentId}`);
    if (!(Number(step.beats) > 0)) errors.push(`invalid_beats:${step.intentId}`);
  }
  const light = SHOW_LIGHTING_PRESETS[lighting] || null;
  if (!light) errors.push(`unknown_lighting:${lighting}`);
  if (errors.length) return { ok: false, errors };
  programSeq += 1;
  // 拍位置を累積し、曲のリズム（拍）と定型動作開始を同期させる
  let beat = 0;
  const timeline = steps.map((step) => {
    const entry = {
      intentId: step.intentId,
      startBeat: beat,
      beats: Number(step.beats),
      strengthScale: step.strengthScale ?? 1.0, // 音階による強さ調整
      playAudio: false,
    };
    beat += entry.beats;
    return entry;
  });
  return {
    ok: true,
    program: {
      id: `show-${programSeq}`,
      title: title || '無題の公演',
      scoreId,
      scoreFile: `src/assets/scores/${scoreId}.musicxml`,
      choreography: timeline,
      lighting: { preset: lighting, ...light },
      costume: null, // 衣装なし（全身単色・眼球同色）
      totalBeats: beat,
      createdAt: new Date().toISOString(),
    },
  };
}

export class ShowProgramManager {
  // store: IndexedDbStore互換（get/set）。show_programs は端末側保存キー。
  constructor(store = null, { bpm = 120 } = {}) {
    this._store = store;
    this._bpm = bpm;
    this._programs = [];
    this._active = null; // { program, mode:'rehearsal'|'performance', elapsedSec, firedSteps:Set }
    this._mirrorNotes = new Set(); // 公演中のnoteOn鏡像集合 `${ch}:${midi}`
    this._silenceTimerSuppressed = false;
  }

  async load() {
    if (this._store) {
      const saved = await this._store.get('show_programs', 'programs').catch(() => null);
      if (Array.isArray(saved)) this._programs = saved;
    }
    return this.listPrograms();
  }

  async _save() {
    if (this._store) {
      await this._store.set('show_programs', 'programs', this._programs).catch(() => {});
    }
  }

  async addProgram(input) {
    const built = buildShowProgram(input);
    if (!built.ok) return built;
    this._programs.push(built.program);
    await this._save();
    return { ok: true, program: built.program };
  }

  listPrograms() { return [...this._programs]; }

  startShow(programId, mode = 'performance') {
    const program = this._programs.find((p) => p.id === programId) || this._programs[0];
    if (!program) return { ok: false, reason: 'no_program' };
    if (this._active) return { ok: false, reason: 'already_running' };
    this._active = {
      program, mode: mode === 'rehearsal' ? 'rehearsal' : 'performance',
      elapsedSec: 0, firedSteps: new Set(),
    };
    this._silenceTimerSuppressed = true; // 公演開始で無音タイマーを停止
    return { ok: true, programId: program.id, mode: this._active.mode };
  }

  // 時刻を進め、拍に同期した定型動作開始イベントを返す。
  update(dtSec) {
    if (!this._active) return { active: false, events: [] };
    this._active.elapsedSec += Math.max(0, Number(dtSec) || 0);
    const beat = this._active.elapsedSec * (this._bpm / 60);
    const events = [];
    for (const step of this._active.program.choreography) {
      const key = `${step.intentId}@${step.startBeat}`;
      if (beat >= step.startBeat && !this._active.firedSteps.has(key)) {
        this._active.firedSteps.add(key);
        events.push({
          type: 'show-step', intentId: step.intentId, startBeat: step.startBeat,
          beat, playAudio: false, strengthScale: step.strengthScale,
          lighting: this._active.program.lighting,
        });
      }
    }
    const finished = beat >= this._active.program.totalBeats;
    if (finished) {
      const end = this._finish();
      return { active: false, events, finished: true, ...end };
    }
    return { active: true, mode: this._active.mode, beat, events };
  }

  stopShow() {
    if (!this._active) return { ok: false, reason: 'not_running' };
    return { ok: true, ...this._finish() };
  }

  _finish() {
    this._active = null;
    this._silenceTimerSuppressed = false;
    // 終了時に鏡像集合が空でなければ演奏連動へ、空なら標準スケート維持
    const nextMode = this._mirrorNotes.size > 0 ? 'midi-dance' : 'standard-skate';
    return { nextMode, mirrorNoteCount: this._mirrorNotes.size };
  }

  // 公演中のMIDI入力: ダンス切替・速度倍率更新は抑制し、鏡像集合へ保持する。
  // ツリー点灯・発光係数は追随する（呼び出し側が lightFactor を使う）。
  handleMidiDuringShow(ev, midiE = 0.8) {
    if (ev?.type === 'noteOn') this._mirrorNotes.add(`${ev.ch ?? 0}:${ev.midi}`);
    if (ev?.type === 'noteOff') this._mirrorNotes.delete(`${ev.ch ?? 0}:${ev.midi}`);
    if (ev?.type === 'cc' && ev.cc === 123) this._mirrorNotes.clear();
    return {
      showActive: Boolean(this._active),
      danceSwitchSuppressed: Boolean(this._active),
      speedUpdateSuppressed: Boolean(this._active),
      silenceTimerSuppressed: this._silenceTimerSuppressed,
      mirrorNoteCount: this._mirrorNotes.size,
      lightFactor: 0.7 + 0.6 * midiE,
    };
  }

  getState() {
    return {
      programCount: this._programs.length,
      active: Boolean(this._active),
      mode: this._active?.mode ?? null,
      programId: this._active?.program.id ?? null,
      mirrorNoteCount: this._mirrorNotes.size,
      silenceTimerSuppressed: this._silenceTimerSuppressed,
    };
  }
}
