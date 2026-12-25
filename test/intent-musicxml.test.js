import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseMusicXmlTimeline, parseMusicXmlMeta, MusicXmlDriver } from '../src/audio/music-xml-driver.js';
import { MotionPlayer } from '../src/avatar/motion-player.js';
import { TendonMatrix } from '../src/avatar/tendon-matrix.js';

const SPEC = {
  glide_deep: { beats: 4, measures: 4, bpm: 60, lo: 48, hi: 60, loop: true },
  ice_dance_step: { beats: 3, measures: 8, bpm: 120, lo: 55, hi: 67, loop: true },
  spin_high: { beats: 2, measures: 4, bpm: 144, lo: 65, hi: 77, loop: true },
  jump_arc: { beats: 4, measures: 2, bpm: 96, lo: 60, hi: 72, loop: false },
};
const defs = JSON.parse(readFileSync(new URL('../src/assets/motions/intent-pose-map.json', import.meta.url), 'utf8'));

for (const [id, sp] of Object.entries(SPEC)) {
  test(`AC-M1/M2 ${id} 仕様表一致・ポーズ存在`, () => {
    const xml = readFileSync(new URL(`../src/assets/scores/${id}.musicxml`, import.meta.url), 'utf8');
    const meta = parseMusicXmlMeta(xml);
    assert.equal(meta.beats, sp.beats); assert.equal(meta.measures, sp.measures);
    assert.equal(meta.bpm, sp.bpm); assert.equal(meta.repeat, sp.loop);
    const evs = parseMusicXmlTimeline(xml);
    assert.ok(evs.length > 0);
    for (const e of evs) {
      if (e.isRest) continue;
      assert.ok(e.midi >= sp.lo && e.midi <= sp.hi, `${id} midi ${e.midi}`);
      assert.ok(defs.poses[e.poseName], `${id} pose ${e.poseName}`);
    }
  });
}
test('AC-M2 腱値0〜1・16行', () => {
  for (const [name, p] of Object.entries(defs.poses)) {
    if (name === 'bow' || name === 'idle') continue; // 既存4行ポーズは対象外（店舗7種整備は残工程）
    assert.equal(p.skeletal.length, 16, name);
    for (const v of p.skeletal) assert.ok(v >= 0 && v <= 1, name);
  }
});
test('AC-M3 ループとjump_arc 1回再生後復帰', () => {
  const tm = new TendonMatrix(16); const mp = new MotionPlayer(tm);
  mp.loadMotionDefinitions(defs);
  const xml = readFileSync(new URL('../src/assets/scores/glide_deep.musicxml', import.meta.url), 'utf8');
  assert.equal(mp.playTimeline('glide_deep', parseMusicXmlTimeline(xml), { loop: true }), true);
  mp.update(100); assert.equal(mp._currentClip, 'glide_deep');
  const jxml = readFileSync(new URL('../src/assets/scores/jump_arc.musicxml', import.meta.url), 'utf8');
  let ended = false;
  mp.playTimeline('jump_arc', parseMusicXmlTimeline(jxml), { loop: false, onEnded: () => { ended = true; } });
  mp.update(100); assert.equal(ended, true); assert.equal(mp._currentClip, 'idle_skate');
});
test('AC-M4 補間と休符待機', () => {
  const tm = new TendonMatrix(16); const mp = new MotionPlayer(tm);
  mp.loadMotionDefinitions(defs);
  const xml = readFileSync(new URL('../src/assets/scores/ice_dance_step.musicxml', import.meta.url), 'utf8');
  const evs = parseMusicXmlTimeline(xml);
  assert.ok(evs.some((e) => e.isRest));
  mp.playTimeline('ice_dance_step', evs, { loop: true });
  const before = tm.getMatrix().skeletal.slice();
  mp.update(0.25);
  const after = tm.getMatrix().skeletal;
  assert.notDeepEqual(after, before);
});
test('AC-M5 未登録の意図IDは再生しない', () => {
  const tm = new TendonMatrix(16); const mp = new MotionPlayer(tm);
  mp.loadMotionDefinitions(defs);
  assert.equal(mp.playTimeline('unknown', [], {}), false);
  assert.equal(defs.published, true); // 2026-12-25承認・本登録（エリア未公開は維持）
  const d = new MusicXmlDriver(); assert.equal(d.loadMusicXml('<score-partwise></score-partwise>'), 0);
});

test('AC-M6 本登録：マニフェストmotions公開・全エリア未公開維持', () => {
  const man = JSON.parse(readFileSync(new URL('../src/assets/manifests/models-manifest.json', import.meta.url), 'utf8'));
  assert.equal(man.motions.length, 4);
  for (const m of man.motions) {
    assert.equal(m.published, true, m.intentId);
    assert.equal(defs.intents[m.intentId].published, true, m.intentId);
    assert.equal(defs.intents[m.intentId].score, m.score, m.intentId);
  }
  const areas = JSON.parse(readFileSync(new URL('../src/config/area-registry.json', import.meta.url), 'utf8'));
  assert.ok(areas.areas.every((a) => a.published === false));
});
