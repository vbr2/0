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
test('AC-M2 腱値0〜1・全108行', () => {
  // 2026-12-26 規約改訂腱駆動作り直し: 骨格16行→腱92＋表情12＋眼球4＝全108行（男女別rows）
  assert.equal(defs.rowCount, 108); assert.equal(defs.rowOrder.length, 108);
  for (const [name, p] of Object.entries(defs.poses)) {
    for (const sex of ['male', 'female']) {
      assert.equal(p.bySex[sex].rows.length, 108, name + sex);
      for (const v of p.bySex[sex].rows) assert.ok(v >= 0 && v <= 1, name);
    }
  }
});
test('AC-M3 ループとjump_arc 1回再生後復帰', () => {
  const tm = new TendonMatrix(92); const mp = new MotionPlayer(tm);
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
  const tm = new TendonMatrix(92); const mp = new MotionPlayer(tm);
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
  const tm = new TendonMatrix(92); const mp = new MotionPlayer(tm);
  mp.loadMotionDefinitions(defs);
  assert.equal(mp.playTimeline('unknown', [], {}), false);
  assert.equal(defs.published, true); // 2026-12-25承認・本登録（エリア未公開は維持）
  const d = new MusicXmlDriver(); assert.equal(d.loadMusicXml('<score-partwise></score-partwise>'), 0);
});

test('AC-M6 本登録：マニフェストmotions公開・全エリア未公開維持', () => {
  const man = JSON.parse(readFileSync(new URL('../src/assets/manifests/models-manifest.json', import.meta.url), 'utf8'));
  assert.equal(man.motions.length, 21); // 2026-12-26 全動作MusicXML対応で7件追加し計21件
  for (const m of man.motions.filter((x) => x.areaId === 'skate')) {
    assert.equal(m.published, true, m.intentId);
    assert.equal(defs.intents[m.intentId].published, true, m.intentId);
    assert.equal(defs.intents[m.intentId].score, m.score, m.intentId);
  }
  const areas = JSON.parse(readFileSync(new URL('../src/config/area-registry.json', import.meta.url), 'utf8'));
  assert.ok(areas.areas.every((a) => a.published === false));
});

// 茶道七則 承認・本登録（2026-12-25 22:07 JST Bacon承認、評点4.0）→
// 歌舞伎の所作 承認・本登録（2026-12-25 22:38 JST Bacon承認、評点3.5）で様式差し替え
import { INTENTS, classifyIntentByRules } from '../src/net/intent-classifier.js';
import { AvatarController } from '../src/avatar/avatar-controller.js';
const SHICHI = { tea_serve: [2, 72, 66], charcoal_place: [2, 60, 66], season_comfort: [2, 96, 60], flower_arrange: [2, 72, 66], early_ready: [2, 72, 120], umbrella_ready: [2, 72, 72], guest_care: [2, 66, 60], wave: [1, 96, 96] }; // 着物の所作版テンポ（2026-12-25承認で歌舞伎版から差し替え）
test('AC-REG1 着物所作本登録：楽譜16件・ポーズ41件・分類器不変・マニフェスト・全エリア未公開', () => {
  assert.deepEqual(INTENTS, ['tea_serve', 'charcoal_place', 'season_comfort', 'flower_arrange', 'early_ready', 'umbrella_ready', 'guest_care']);
  assert.equal(classifyIntentByRules('茶は服のよきように点てます。'), 'tea_serve');
  assert.equal(classifyIntentByRules('炭は湯の沸くようにいたします。'), 'charcoal_place');
  assert.equal(classifyIntentByRules('夏は涼しく、冬は暖かにいたします。'), 'season_comfort');
  assert.equal(classifyIntentByRules('花は野にあるように活けます。'), 'flower_arrange');
  assert.equal(classifyIntentByRules('刻限は早めに、時計を見て急ぎます。'), 'early_ready');
  assert.equal(classifyIntentByRules('降らずとも雨の用意をいたします。'), 'umbrella_ready');
  assert.equal(classifyIntentByRules('相客の皆様、ありがとうございます。'), 'guest_care');
  assert.equal(classifyIntentByRules('何でもない文章'), 'guest_care'); // 既定
  assert.deepEqual(defs.rules.map((r) => r.wording), ['茶は服のよきように点て', '炭は湯の沸くように', '夏は涼しく、冬は暖かに', '花は野にあるように', '刻限は早めに', '降らずとも雨の用意', '相客に心せよ']);
  for (const [id, [measures, bpmM, bpmF]] of Object.entries(SHICHI)) {
    assert.equal(defs.intents[id].published, true, id);
    assert.equal(defs.intents[id].playAudio, false, id);
    for (const [variant, suffix, bpm] of [['male', 'm', bpmM], ['female', 'f', bpmF]]) {
      assert.equal(defs.intents[id].variants[variant].score, `src/assets/scores/${id}_${suffix}.musicxml`);
      const xml = readFileSync(new URL(`../src/assets/scores/${id}_${suffix}.musicxml`, import.meta.url), 'utf8');
      const meta = parseMusicXmlMeta(xml);
      assert.equal(meta.measures, measures, id); assert.equal(meta.bpm, bpm, id + variant); assert.equal(meta.repeat, false, id);
      for (const e of parseMusicXmlTimeline(xml)) assert.ok(defs.poses[e.poseName], e.poseName);
    }
  }
  const shichiPoses = Object.entries(defs.poses).filter(([n]) => n.endsWith('_m') || n.endsWith('_f'));
  assert.equal(shichiPoses.length, 55); // 着物41件＋舞台14件（2026-12-25承認、歌舞伎44件を置換）
  for (const [name, p] of shichiPoses) {
    for (const sex of ['male', 'female']) { // 2026-12-26 全108行化
      assert.equal(p.bySex[sex].rows.length, 108, name + sex);
      for (const v of p.bySex[sex].rows) assert.ok(v >= 0 && v <= 1, name);
    }
  }
  for (const old of ['bow', 'apologize', 'happy', 'think', 'work', 'cheer', 'bye']) assert.equal(defs.intents[old], undefined, old);
  const man = JSON.parse(readFileSync(new URL('../src/assets/manifests/models-manifest.json', import.meta.url), 'utf8'));
  assert.equal(man.version, '14'); // 2026-12-27 男性顎の微小辺重み是正登録で13→14
  assert.equal(man.motions.length, 21); // スケート4件＋七則・wave 8件＋舞台2件＋全動作7件
  for (const id of Object.keys(SHICHI)) {
    const m = man.motions.find((x) => x.intentId === id);
    assert.ok(m && m.published === true && m.approval.score === 3.5, id);
  }
  const areas = JSON.parse(readFileSync(new URL('../src/config/area-registry.json', import.meta.url), 'utf8'));
  assert.ok(areas.areas.every((a) => a.published === false));
});
test('AC-REG1 分類→男女別再生→男女別idle復帰、旧意図IDは再生しない', () => {
  for (const [variant, suffix] of [['male', 'm'], ['female', 'f']]) {
    for (const id of Object.keys(SHICHI)) {
      const tm = new TendonMatrix(92); const mp = new MotionPlayer(tm);
      const ac = new AvatarController(tm, mp, null, 'player', variant);
      mp.loadMotionDefinitions(defs);
      assert.equal(mp.playByIntent(id, 1.0, variant), false, '楽譜未読み込みは再生しない');
      mp.loadScoreXml(id, readFileSync(new URL(`../src/assets/scores/${id}_${suffix}.musicxml`, import.meta.url), 'utf8'), variant);
      assert.equal(ac.triggerMotion(id), true, `${variant} ${id}`);
      ac.update(100); assert.equal(mp._currentClip, `idle_${suffix}`, `${variant} ${id}`);
    }
    const tm = new TendonMatrix(92); const mp = new MotionPlayer(tm); mp.loadMotionDefinitions(defs);
    for (const old of ['bow', 'apologize', 'happy', 'think', 'work', 'cheer', 'bye']) assert.equal(mp.playByIntent(old, 1.0, variant), false, old);
  }
});
