// 舞台音楽キュー（2026-12-25 Bacon承認・本登録）
// 講談=harisen-rhythm（張り扇の合成打音）、落語=debayashi-shamisen（出囃子風・五音音階の合成旋律）。
// 音響ゾーン stage で鳴らす。所作楽譜（playAudio=false）とは別系統。
export const STAGE_MUSIC_CUES = Object.freeze({
  'harisen-rhythm': Object.freeze({
    kind: 'harisen-rhythm', acousticZone: 'stage',
    description: '張り扇を打つリズムのみ（合成打音）',
    // [開始秒, 打音の強さ] 講談の山場へ向けて間隔を詰める
    hits: Object.freeze([[0, 0.5], [0.8, 0.45], [1.6, 0.5], [2.2, 0.55], [2.7, 0.6], [3.1, 0.7], [3.4, 0.85]]),
  }),
  'debayashi-shamisen': Object.freeze({
    kind: 'debayashi-shamisen', acousticZone: 'stage',
    description: '出囃子風の三味線旋律（合成音、五音音階）',
    // [開始秒, MIDI] 都節五音音階の短い旋律
    notes: Object.freeze([[0, 62], [0.35, 65], [0.7, 67], [1.05, 70], [1.4, 67], [1.75, 65], [2.1, 62], [2.8, 74]]),
  }),
});

export function stageMusicCue(kind) {
  return STAGE_MUSIC_CUES[kind] || null;
}

// WebAudioで合成発音する。audioCtx/destination が無い環境（テスト等）では
// スケジュール内容だけを返し、発音しない（呼び出し側で接続確認できる）。
export function playStageMusicCue(kind, audioCtx = null, destination = null) {
  const cue = stageMusicCue(kind);
  if (!cue) return { success: false, reason: 'unknown_cue', kind };
  const schedule = cue.hits
    ? cue.hits.map(([at, gain]) => ({ at, type: 'hit', gain }))
    : cue.notes.map(([at, midi]) => ({ at, type: 'note', midi }));
  if (!audioCtx || !destination) {
    return { success: true, kind, acousticZone: cue.acousticZone, scheduled: schedule, sounded: false };
  }
  const t0 = audioCtx.currentTime;
  for (const ev of schedule) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const start = t0 + ev.at;
    if (ev.type === 'hit') {
      osc.type = 'square';
      osc.frequency.value = 180;
      gain.gain.setValueAtTime(ev.gain, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.09);
      osc.start(start); osc.stop(start + 0.1);
    } else {
      osc.type = 'triangle';
      osc.frequency.value = 440 * Math.pow(2, (ev.midi - 69) / 12);
      gain.gain.setValueAtTime(0.32, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.45);
      osc.start(start); osc.stop(start + 0.5);
    }
    osc.connect(gain); gain.connect(destination);
  }
  return { success: true, kind, acousticZone: cue.acousticZone, scheduled: schedule, sounded: true };
}
