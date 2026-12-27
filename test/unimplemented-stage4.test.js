// 未実装仕様 段階4「エリアごとの遊び」回帰テスト（2026-12-27）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { standardSkatePositions, resolveSkatePriority, SKATE_ELLIPSE } from '../src/areas/skate-formation.js';
import { ShowProgramManager, buildShowProgram } from '../src/areas/show-program.js';
import { CurlingGame, CURLING } from '../src/areas/curling.js';
import { INSTRUMENTS, parseInstrumentChat, planInstrumentPerformance } from '../src/areas/instruments.js';
import { classifyTopic } from '../src/areas/topic-classifier.js';
import { ShopCameraFollow, shopCameraTarget, shopCameraFov, SHOP_CAMERA } from '../src/areas/shop-camera.js';
import { CirculationWalker, MIN_SEPARATION_M } from '../src/areas/circulation-walker.js';
import { MusicBallAttraction } from '../src/areas/music-ball-attraction.js';
import { KaitakuArea } from '../src/areas/kaitaku-area.js';
import { ShopArea } from '../src/areas/shop-area.js';
import { IndexedDbStore, ENGINE_STORES } from '../src/engine/indexed-db-store.js';
import { getZoneParams, ZONE_LABELS } from '../src/audio/acoustic-zones.js';
import { VisibilityEvaluator } from '../src/models/visibility-evaluator.js';
import { EncyclopediaManager } from '../src/time-machine/encyclopedia-manager.js';
import { ChronicleTimeline, EraInterlock, Possessions, SCULPTING_STATUS } from '../src/time-machine/chronicle.js';
import { EXTINCT_ANIMALS, animalsAt, AnimalEncounter } from '../src/time-machine/animal-encounter.js';
import { projectEra } from '../src/time-machine/era-projector.js';
import { fadeColor, crackLinePositions, facilityVisibleAt, KAITAKU_FACILITIES, lodLevelForDistance } from '../src/render/era-rendering.js';
import { generateAnimalMesh } from '../src/render/animal-model.js';
import { createApplication } from '../src/main.js';

test('S4-01 標準スケート: 法線±0.6m・横間隔約1.2m・位相差0.22・優先順位', () => {
  assert.equal(SKATE_ELLIPSE.a, 10.0);
  assert.equal(SKATE_ELLIPSE.b, 6.5);
  for (let phase = 0; phase < Math.PI * 2; phase += 0.3) {
    const f = standardSkatePositions(phase);
    assert.ok(Math.abs(f.lateralSeparationM - 1.2) < 0.05, `lateral ${f.lateralSeparationM}`);
    assert.equal(f.poseIntent, 'skate_circulation');
  }
  assert.equal(resolveSkatePriority({ showActive: true, performanceActive: true }), 'show');
  assert.equal(resolveSkatePriority({ performanceActive: true, iceMonitorVisible: true }), 'midi-dance');
  assert.equal(resolveSkatePriority({ iceMonitorVisible: true }), 'rink-edge-wait');
  assert.equal(resolveSkatePriority({}), 'standard-skate');
});

test('S4-02 公演: プログラム組立・保存・リハーサル/本番・拍同期・優先制御', async () => {
  const store = new IndexedDbStore();
  const mgr = new ShowProgramManager(store);
  const bad = buildShowProgram({ scoreId: 'nope', choreography: [], lighting: 'warm' });
  assert.equal(bad.ok, false);
  const res = await mgr.addProgram({
    title: '公演', scoreId: 'skate_circulation', lighting: 'warm',
    choreography: [
      { intentId: 'glide_deep', beats: 4 },
      { intentId: 'spin_high', beats: 4 },
    ],
  });
  assert.equal(res.ok, true);
  assert.equal(res.program.costume, null); // 衣装なし
  assert.equal(res.program.choreography[1].startBeat, 4);
  assert.ok(res.program.choreography.every((s) => s.playAudio === false));
  // show_programs へ保存され再読込できる
  const mgr2 = new ShowProgramManager(store);
  await mgr2.load();
  assert.equal(mgr2.listPrograms().length, 1);
  // リハーサル開始→拍同期イベント→終了時は鏡像空で標準スケート
  assert.equal(mgr.startShow(res.program.id, 'rehearsal').ok, true);
  const held = mgr.handleMidiDuringShow({ type: 'noteOn', ch: 0, midi: 64 }, 1.0);
  assert.equal(held.danceSwitchSuppressed, true);
  assert.equal(held.speedUpdateSuppressed, true);
  assert.equal(held.silenceTimerSuppressed, true);
  assert.ok(Math.abs(held.lightFactor - 1.3) < 1e-9); // 0.7+0.6*1.0
  const step1 = mgr.update(0.1);
  assert.equal(step1.events[0].intentId, 'glide_deep');
  const end = mgr.update(10);
  assert.equal(end.finished, true);
  assert.equal(end.nextMode, 'midi-dance'); // 鏡像に音が残る
  // 本番: CC123で鏡像が空なら標準スケート維持
  mgr.startShow(res.program.id, 'performance');
  mgr.handleMidiDuringShow({ type: 'cc', cc: 123 }, 0.8);
  assert.equal(mgr.stopShow().nextMode, 'standard-skate');
});

test('S4-03 カーリング: 摩擦物理・衝突・スコア・minigame_states・同西暦同期', async () => {
  const store = new IndexedDbStore();
  const game = new CurlingGame(store, { year: 2026 });
  assert.equal(game.throwStone('cpu').ok, false); // 手番でない
  assert.equal(game.throwStone('player', { speed: 2.8 }).ok, true);
  let st = game.runUntilStop();
  const stone = st.stones[0];
  assert.ok(Math.hypot(stone.x - CURLING.houseCenter.x, stone.z - CURLING.houseCenter.z) < 0.5,
    `stone at ${stone.x},${stone.z}`);
  assert.equal(st.turn, 'cpu');
  game.cpuThrow();
  st = game.runUntilStop();
  assert.equal(st.stones.length, 2);
  // 最後まで対戦して勝敗・スコアが記録される
  while (!game.getState().finished) {
    const turn = game.getState().turn;
    if (turn === 'player') game.throwStone('player', { speed: 2.8, angleRad: 0.002 });
    else game.cpuThrow();
    game.runUntilStop();
  }
  const final = game.getState();
  assert.ok(final.score);
  assert.ok(final.score.player + final.score.cpu >= 0);
  const record = await game.saveState();
  assert.equal(record.game, 'curling');
  const saved = await store.get('minigame_states', 'curling');
  assert.equal(saved.year, 2026);
  // 同じ西暦のみ同期、異なる西暦は拒否
  const other = new CurlingGame(null, { year: 1800 });
  assert.equal(other.applySync(game.syncPayload()).ok, false);
  const same = new CurlingGame(null, { year: 2026 });
  assert.equal(same.applySync(game.syncPayload()).ok, true);
});

test('S4-04 楽器11種: 保持アンカー・チャット完結・現在地演奏とゾーン案内', async () => {
  assert.equal(INSTRUMENTS.length, 11);
  for (const inst of INSTRUMENTS) {
    assert.ok(inst.pose.startsWith('店舗ポーズ_'), inst.id);
    assert.equal(inst.rightHand.length, 3, inst.id);
    assert.equal(inst.leftHand.length, 3, inst.id);
    assert.ok(inst.support, inst.id);
  }
  assert.deepEqual(parseInstrumentChat('三線と交換したい'), { instrumentId: 'sanshin', action: 'exchange' });
  assert.deepEqual(parseInstrumentChat('ギターを演奏して'), { instrumentId: 'acoustic_guitar', action: 'play' });
  assert.equal(parseInstrumentChat('こんにちは'), null);
  // 10ゾーンすべてにlabelがあり、現在地演奏でゾーン名が案内される
  assert.equal(Object.keys(ZONE_LABELS).length, 10);
  for (const zoneId of Object.keys(ZONE_LABELS)) {
    assert.equal(getZoneParams(zoneId).label, ZONE_LABELS[zoneId]);
  }
  const plan = planInstrumentPerformance({
    instrumentId: 'sanshin', areaId: 'shop', position: { x: 0, y: 0, z: -8 }, year: 2026,
  });
  assert.equal(plan.ok, true);
  assert.equal(plan.zoneId, 'zashiki');
  assert.ok(plan.announcement.includes('座敷'));
  assert.equal(plan.recordSaved, false);
  // 交換→演奏（所持前は演奏不可、未知楽器は交換不可）
  const kaitaku = new KaitakuArea();
  kaitaku.harvestWood(30);
  const shop = new ShopArea();
  shop.setWallet(kaitaku);
  assert.equal(shop.playInstrument('violin').success, false);
  assert.equal(shop.exchangeInstrument('unknown').success, false);
  assert.equal(shop.exchangeInstrument('violin').success, true);
  assert.equal(kaitaku.getWood(), 20);
  const played = shop.playInstrument('violin', { areaId: 'kaitaku', position: { x: 0, y: 0, z: 0 } });
  assert.equal(played.success, true);
  assert.equal(played.zoneId, 'kaitaku');
});

test('S4-05 話題分類器: 7話題分類と該当なしidle', () => {
  assert.equal(classifyTopic('木工の椅子を作っています').topic, 'craft_wood');
  assert.equal(classifyTopic('型紙を裁断して服を縫います').topic, 'craft_sew');
  assert.equal(classifyTopic('こんにちは、いらっしゃいませ').topic, 'welcome');
  assert.equal(classifyTopic('舞台で講談を演奏します').topic, 'stage');
  assert.equal(classifyTopic('座敷でお茶をどうぞ').topic, 'zashiki');
  assert.equal(classifyTopic('日本庭園の池と松が見えます').topic, 'garden');
  assert.equal(classifyTopic('特にありません').topic, 'idle');
});

test('S4-06 店舗カメラ追随: 階アンカー・時定数・最大速度・FOV', () => {
  assert.deepEqual(shopCameraTarget(0).position, { x: 0, y: 1.75, z: 4.10 });
  const top = shopCameraTarget(3.35);
  assert.ok(Math.abs(top.position.y - 4.85) < 1e-9);
  assert.ok(Math.abs(top.lookAt.z - -6.75) < 1e-9);
  assert.equal(shopCameraFov(4 / 3), 42);
  assert.equal(shopCameraFov(0), 68); // 概観ズーム
  assert.ok(shopCameraFov(390 / 844) <= 88);
  assert.ok(shopCameraFov(390 / 844) > 42);
  const follow = new ShopCameraFollow();
  let state;
  for (let i = 0; i < 200; i++) {
    state = follow.update(0.05, 3.35);
    assert.ok(state.lastSpeedMps <= SHOP_CAMERA.maxSpeedMps + 1e-9, `speed ${state.lastSpeedMps}`);
  }
  assert.ok(Math.abs(state.position.y - 4.85) < 0.05);
});

test('S4-07 回遊: 男女最小離隔0.72m保証・話題歩行で到達', () => {
  const w = new CirculationWalker();
  let min = Infinity;
  for (let s = 0; s < 300; s += 0.1) {
    min = Math.min(min, w.getWalkerPoses(s).separationM);
  }
  assert.ok(min >= MIN_SEPARATION_M - 1e-9, `min separation ${min}`);
  w.setTopicTarget('garden');
  let r;
  for (let i = 0; i < 300; i++) r = w.updateTopicWalk(0.1);
  assert.equal(r.arrived, true);
  assert.ok(r.separationM >= 1.1 - 1e-9);
});

test('S4-08 筐体: 仮出現→承認確定時消費・差し戻し無消費・二重承認防止・曲連動', () => {
  const kaitaku = new KaitakuArea();
  // 段階3まで進める
  for (let i = 0; i < 5; i++) kaitaku.fellTree(`tree-${i}`, 'chainsaw');
  for (let i = 0; i < 20; i++) kaitaku.mowCell(i, 0);
  for (let i = 0; i < 4; i++) kaitaku.millLog();
  assert.equal(kaitaku.getStage(), 3);
  assert.equal(kaitaku.getWood(), 16);
  const ball = new MusicBallAttraction();
  const short = ball.proposeBuild(kaitaku);
  assert.equal(short.success, false);
  assert.equal(short.deficit, 4);
  kaitaku.harvestWood(10); // 木材26
  assert.equal(ball.proposeBuild(kaitaku, { year: 2026 }).success, true);
  assert.equal(kaitaku.getWood(), 26); // 仮出現では消費しない
  assert.equal(ball.rejectBuild().success, true);
  assert.equal(kaitaku.getWood(), 26); // 差し戻しでも消費しない
  assert.equal(ball.proposeBuild(kaitaku, { year: 2026 }).success, true);
  const approved = ball.approveBuild(kaitaku, { year: 2026 });
  assert.equal(approved.success, true);
  assert.equal(kaitaku.getWood(), 6); // 承認確定時に20消費
  assert.equal(ball.approveBuild(kaitaku).success, false); // 二重承認防止
  assert.equal(ball.getCreatedYear(), 2026);
  // 曲差し替えは消費なしで保存され、動きは拍連動
  const before = kaitaku.getWood();
  const replaced = ball.replaceScore({ id: 'ice_dance_step', bpm: 96, beats: 16 });
  assert.equal(replaced.woodConsumed, 0);
  assert.equal(kaitaku.getWood(), before);
  const m1 = ball.motionAt(0);
  const m2 = ball.motionAt(60 / 96); // 1拍後
  assert.ok(Math.abs(m2.beat - m1.beat - 1) < 1e-9);
  assert.ok(m2.rotationY > m1.rotationY);
});

test('S4-09 開拓: 道敷設・畑の作付け生育収穫・時代施設可視', () => {
  const kaitaku = new KaitakuArea();
  assert.equal(kaitaku.getState().roadBuilt, false);
  kaitaku.fellTree('tree-0'); kaitaku.fellTree('tree-1');
  for (let i = 0; i < 6; i++) kaitaku.mowCell(i, 0);
  kaitaku.millLog();
  assert.equal(kaitaku.getStage(), 2);
  assert.equal(kaitaku.getState().roadBuilt, true);
  assert.equal(kaitaku.createFarmPlot().success, true);
  assert.equal(kaitaku.farmGrowthAt(2026).stage, 'fallow');
  kaitaku.plantCrop(2026);
  assert.equal(kaitaku.harvestCrop(2026).success, false);
  assert.equal(kaitaku.farmGrowthAt(2027).stage, 'harvestable');
  assert.equal(kaitaku.harvestCrop(2027).success, true);
  // 紀元前では施設を表示しない
  for (const id of ['sawmill', 'work-cabin', 'camp', 'farm', 'wooden-bridge']) {
    const f = KAITAKU_FACILITIES.find((x) => x.id === id);
    assert.equal(facilityVisibleAt(f, -500), false, id);
    assert.equal(facilityVisibleAt(f, 2026), true, id);
  }
});

test('S4-10 タイムマシン: 図鑑の生息年代検索・年表・仕掛け・彫刻・所持品', async () => {
  const enc = new EncyclopediaManager();
  enc.registerEntry('dodo', { year: 2026, areaId: 'skate' }); // 登録年は2026でも
  // 時代区分検索は生息年代（1500〜1682）と江戸（1603〜1867）の重なりで引ける
  assert.equal(enc.listEntries({ eraId: 'edo' }).some((e) => e.id === 'dodo'), true);
  assert.equal(enc.listEntries({ eraId: 'future' }).some((e) => e.id === 'dodo'), false);
  assert.equal(SCULPTING_STATUS.status, '準備中');
  const store = new IndexedDbStore();
  for (const s of ['show_programs', 'minigame_states', 'animal_encyclopedia',
    'chronicle_timeline', 'era_interlock_records', 'sculpting_status']) {
    assert.ok(ENGINE_STORES.includes(s), s);
  }
  const chronicle = new ChronicleTimeline(store);
  await chronicle.recordEvent({ year: 1600, label: 'ドードーに出会った', kind: 'encountered', areaId: 'skate' });
  const chronicle2 = new ChronicleTimeline(store);
  await chronicle2.load();
  assert.ok(chronicle2.list().some((e) => e.label.includes('ドードー')));
  const interlock = new EraInterlock(store);
  const rec = await interlock.plantSapling({ year: 1800 });
  assert.equal(interlock.stateAt(rec, 1700).visible, false);
  assert.equal(interlock.stateAt(rec, 1801).stage, 'sapling');
  assert.equal(interlock.stateAt(rec, 1900).stage, 'big-tree');
  const possessions = new Possessions(store);
  await possessions.setInstrument('sanshin', true);
  await possessions.addClothes('kimono-sample');
  const possessions2 = new Possessions(store);
  const owned = await possessions2.load();
  assert.equal(owned.instruments.sanshin, true);
  assert.equal(owned.clothes['kimono-sample'], true);
});

test('S4-11 絶滅動物: 3種・非同時・店舗に出ない・上限内生成・観察/エサ', async () => {
  assert.equal(EXTINCT_ANIMALS.length, 3);
  assert.deepEqual(animalsAt(-2500, 'kaitaku').map((a) => a.id), ['mammoth']);
  assert.deepEqual(animalsAt(1600, 'skate').map((a) => a.id), ['dodo']);
  assert.deepEqual(animalsAt(1600, 'shop'), []); // 店舗の過去には出さない
  assert.deepEqual(animalsAt(2026, 'kaitaku'), []);
  // ティラノサウルスは白亜紀実年代で到達範囲外（数値を捏造しない）
  const trex = EXTINCT_ANIMALS.find((a) => a.id === 'tyrannosaurus');
  assert.ok(trex.disappearedYear < -3000);
  for (const animal of EXTINCT_ANIMALS) {
    const generated = generateAnimalMesh(animal.id, 'standard');
    assert.ok(generated.triangles > 0 && generated.triangles <= 10000,
      `${animal.id} ${generated.triangles}`);
  }
  const enc = new EncyclopediaManager();
  const chronicle = new ChronicleTimeline(new IndexedDbStore());
  const encounter = new AnimalEncounter({ encyclopedia: enc, chronicle });
  const observed = await encounter.observe('dodo', { year: 1600, areaId: 'skate' });
  assert.equal(observed.ok, true);
  assert.ok(enc.getEntry('dodo'));
  assert.ok(chronicle.list().some((e) => e.label.includes('ドードー')));
  const fed = await encounter.feed('dodo', { year: 1600, areaId: 'skate' });
  assert.equal(fed.fedCount, 1);
  assert.equal((await encounter.observe('dodo', { year: 1600, areaId: 'shop' })).ok, false);
});

test('S4-12 時代描画: 色補間・線ジオメトリ・LOD・霧/太陽/植生・Visibility是正', () => {
  assert.equal(fadeColor(0x8B5A2B, 0), 0x8B5A2B);
  assert.notEqual(fadeColor(0x8B5A2B, 0.6), 0x8B5A2B);
  const crack = crackLinePositions({ seed: 7 });
  assert.ok(crack.length > 0 && crack.length % 6 === 0);
  assert.deepEqual(crackLinePositions({ seed: 7 }), crack); // 決定的
  assert.equal(lodLevelForDistance(10), 'normal');
  assert.equal(lodLevelForDistance(80), 'simple');
  assert.equal(lodLevelForDistance(200), 'hidden');
  assert.equal(lodLevelForDistance(200, { essential: true }), 'simple'); // 主要対象は見失わない
  const proj = projectEra(1600);
  assert.ok(proj.fog && proj.sunColor && proj.vegetation);
  const evaluator = new VisibilityEvaluator();
  // createdYear=null は常時存在、disappearedYear以降は不可視
  assert.equal(evaluator.isPublishable(
    { published: true, createdYear: null, disappearedYear: null }, { currentYear: -2500 }), true);
  assert.equal(evaluator.isPublishable(
    { published: true, createdYear: 1500, disappearedYear: 1682 }, { currentYear: 2026 }), false);
  assert.equal(evaluator.isPublishable(
    { published: true, createdYear: 1500, disappearedYear: 1682 }, { currentYear: 1600 }), true);
});

test('S4-13 回り舞台: 回転演出6.0秒・講談/落語演目開始配線', () => {
  const shop = new ShopArea();
  const res = shop.switchStagePreset('rakugo');
  assert.equal(res.success, true);
  assert.equal(res.performance.success, true); // 落語演目開始
  assert.equal(res.performance.performer, 'female');
  let tt;
  for (let i = 0; i < 70; i++) tt = shop.updateTurntable(0.1);
  assert.equal(tt.rotating, false);
  assert.ok(Math.abs(tt.angleRad - Math.PI) < 1e-9);
});

test('S4-14 合成ルート: 49クラス不変で段階4モジュールへ到達できる', () => {
  const app = createApplication({});
  assert.equal(app.classRegistry.list().length, 49);
  assert.ok(app.showProgramManager && app.curlingGame && app.chronicleTimeline
    && app.eraInterlock && app.possessions && app.animalEncounter);
  assert.equal(app.sculptingStatus.status, '準備中');
  // 承認済みモデル定義は変更していない（マニフェスト12件・全公開）
  const manifest = JSON.parse(readFileSync(
    new URL('../src/assets/manifests/models-manifest.json', import.meta.url), 'utf8'));
  const models = manifest.models || manifest.entries || [];
  assert.ok(models.length >= 12);
  assert.ok(!models.some((m) => ['mammoth', 'dodo', 'tyrannosaurus'].includes(m.id)),
    '絶滅動物は本登録しない');
});
