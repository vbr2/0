// 回り舞台反転 講談・落語／着物の所作・衣装・髪型 承認・本登録
// 2026-12-25 23:32 JST Bacon承認（評点3.5）。全エリア未公開維持。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STAGE_PRESETS, ShopArea } from '../src/areas/shop-area.js';
import { StagePerformance, STAGE_PHASES } from '../src/areas/stage-performance.js';
import { playStageMusicCue, STAGE_MUSIC_CUES } from '../src/audio/stage-music-cue.js';
import { TendonMatrix } from '../src/avatar/tendon-matrix.js';
import { MotionPlayer } from '../src/avatar/motion-player.js';
import { parseMusicXmlMeta, parseMusicXmlTimeline } from '../src/audio/music-xml-driver.js';

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const defs = readJson('../src/assets/motions/intent-pose-map.json');
const man = readJson('../src/assets/manifests/models-manifest.json');

test('AC-REG1 登録定義：intent-pose-map v7・14意図・70ポーズ・歌舞伎ポーズなし', () => {
  assert.equal(defs.version, 7); // 2026-12-26 規約改訂腱駆動作り直しで6→7（全108行化）
  assert.equal(defs.published, true);
  assert.equal(Object.keys(defs.intents).length, 21); // 2026-12-26 全動作MusicXML対応で7件追加
  assert.equal(Object.keys(defs.poses).length, 70);
  for (const name of Object.keys(defs.poses)) {
    assert.ok(!/mie|roppo|suriashi|onnagata/i.test(name), `歌舞伎ポーズなし ${name}`);
  }
  assert.equal(JSON.stringify(defs.staging).includes('connection-corridor'), false);
  assert.equal(man.version, '14'); // 2026-12-27 男性顎の微小辺重み是正登録で13→14
  assert.equal(man.motions.length, 21); // 全動作MusicXML対応で7件追加
  const areas = readJson('../src/config/area-registry.json');
  assert.ok(areas.areas.every((a) => a.published === false));
});

test('AC-REG2 プリセット6舞台・kabukiなし・担当と座敷待機属性', () => {
  assert.deepEqual(STAGE_PRESETS.map((p) => p.id),
    ['kodan', 'rakugo', 'classical', 'jazz', 'okinawa', 'rock']);
  const kodan = STAGE_PRESETS[0], rakugo = STAGE_PRESETS[1];
  assert.equal(kodan.performer, 'male');
  assert.equal(rakugo.performer, 'female');
  for (const p of [kodan, rakugo]) {
    assert.equal(p.solo, true); assert.equal(p.performerCount, 1);
    assert.equal(p.nonPerformerRole, 'waiting-in-zashiki');
    assert.equal(p.waitingArea, 'zashiki-1f');
    assert.equal(p.accessRoute, 'turntable-back-from-zashiki');
  }
  const shop = new ShopArea();
  assert.equal(shop.getState().stagePresetId, 'kodan');
  assert.equal(shop.switchStagePreset('kabuki').success, false);
});

test('AC-REG2 舞台楽譜2件・担当のみ再生・座りidle復帰・音楽キュー', () => {
  for (const [id, variant, suffix, bpm, cue] of [
    ['stage_kodan', 'male', 'm', 72, 'harisen-rhythm'],
    ['stage_rakugo', 'female', 'f', 78, 'debayashi-shamisen'],
  ]) {
    const xml = readFileSync(new URL(`../src/assets/scores/${id}_${suffix}.musicxml`, import.meta.url), 'utf8');
    const meta = parseMusicXmlMeta(xml);
    assert.equal(meta.measures, 4, id); assert.equal(meta.bpm, bpm, id);
    for (const e of parseMusicXmlTimeline(xml)) assert.ok(defs.poses[e.poseName], e.poseName);
    assert.equal(defs.intents[id].musicCue.kind, cue);
    assert.equal(defs.intents[id].musicCue.acousticZone, 'stage');
    assert.equal(STAGE_MUSIC_CUES[cue].acousticZone, 'stage');
    assert.equal(playStageMusicCue(cue).success, true);
    const tm = new TendonMatrix(92); const mp = new MotionPlayer(tm);
    mp.loadMotionDefinitions(defs);
    mp.loadScoreXml(id, xml, variant);
    assert.equal(mp.playByIntent(id, 1.0, variant), true, id);
    mp.update(100);
    assert.equal(mp._currentClip, `idle_seated_${suffix}`, id);
    const other = variant === 'male' ? 'female' : 'male';
    assert.equal(mp.playByIntent(id, 1.0, other), false, `担当外 ${id}`);
  }
  assert.equal(playStageMusicCue('unknown').success, false);
});

test('AC-REG2 局面遷移：座敷待機→裏へ移動→反転→演目→反転→座敷復帰', () => {
  const cues = [];
  const perf = new StagePerformance({ musicCuePlayer: (k) => { cues.push(k); return playStageMusicCue(k); } });
  assert.equal(perf.start('classical').success, false);
  assert.equal(perf.start('kodan').success, true);
  assert.equal(perf.start('rakugo').success, false); // 交代は座敷復帰後
  let st = perf.getState();
  assert.equal(st.phase, 'move-to-turntable-back');
  assert.equal(st.positions.female.position, 'zashiki-1f');
  assert.deepEqual([st.positions.female.x, st.positions.female.z], [-0.55, -8.0]);
  st = perf.update(7.169 / 0.8); // 裏側座位へ到着
  assert.equal(st.phase, 'turntable-flip-in');
  assert.ok(Math.abs(st.positions.male.x - 4.2) < 1e-6);
  st = perf.update(3); // 反転途中：中心まわりに追従
  assert.ok(Math.abs(st.turntableAngleRad - Math.PI / 2) < 1e-6);
  assert.ok(Math.abs(st.positions.male.x - 3.3) < 1e-6);
  assert.equal(st.positions.female.position, 'zashiki-1f');
  st = perf.update(3);
  assert.equal(st.phase, 'stage-performance');
  assert.deepEqual([st.positions.male.x, st.positions.male.z], [2.4, -2.9]);
  assert.deepEqual(cues, ['harisen-rhythm']);
  st = perf.update(13.33 + 6 + 7.169 / 0.8 + 1);
  assert.equal(st.active, false);
  assert.equal(st.phase, 'zashiki-waiting');
  assert.deepEqual([st.positions.male.x, st.positions.male.z], [0.55, -8.0]);
  assert.equal(STAGE_PHASES.length, 7);
  // 落語は女性のみ
  assert.equal(perf.start('rakugo').performer, 'female');
});

test('AC-REG3 着物衣装・髪型・型紙登録', () => {
  for (const [sex, parts, tris] of [['male', 25, 34352], ['female', 27, 37700]]) { // 2026-12-26 標準ベース差し替え
    const spec = readJson(`../src/assets/models/avatar-body-${sex}.json`);
    assert.equal(spec.published, true); assert.equal(spec.version, '6'); // 2026-12-27 男性顎の微小辺重み是正登録で5→6（衣装資産・objectCount・triangleCountは保持）
    assert.equal(spec.objectCount, parts); assert.equal(spec.triangleCount, tris);
    assert.equal(spec.bones.length, 61);
    for (const part of spec.costume) {
      assert.ok(!/kumadori|shironuri|wig|kanzashi|prop/i.test(part.id), part.id);
    }
    const pat = readJson(`../src/assets/models/pattern-kimono-${sex}.json`);
    assert.equal(pat.published, true); assert.equal(pat.pieces.length, 5);
    const m = man.models.find((x) => x.modelId === `pattern-kimono-${sex}`);
    assert.ok(m && m.published === true, sex);
  }
});
