// 全テスト項目再テスト（2026-12-27）で見つかった具体的不具合13件の回帰テスト。
// 未実装の大規模機能は範囲外。既存機能の不具合修正のみを固定する。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { InputMidiManager } from '../src/engine/input-midi-manager.js';
import { IndexedDbStore, ENGINE_STORES, DB_VERSION } from '../src/engine/indexed-db-store.js';
import { ArtisanPresenter, ARTISAN_PAUSE_MESSAGE } from '../src/modeling/artisan-presenter.js';
import { KaitakuArea } from '../src/areas/kaitaku-area.js';
import { ShopArea } from '../src/areas/shop-area.js';
import { buildKaitakuScenery, grassCellKeys, grassMeshKeyForCell } from '../src/render/area-scenery.js';
import * as THREE from '../src/vendor/three/three.module.min.js';
import { ModelManifestLoader } from '../src/models/model-manifest-loader.js';
import { ModelPlacementManager } from '../src/models/model-placement-manager.js';
import { VisibilityEvaluator } from '../src/models/visibility-evaluator.js';
import { ModelValidationGate, ANIMAL_TRIANGLE_LIMIT } from '../src/modeling/model-validation-gate.js';
import { SpecValidator } from '../src/modeling/app/SpecValidator.js';
import { VerificationEngine } from '../src/modeling/app/VerificationEngine.js';
import { P2pSyncManager } from '../src/net/p2p-sync-manager.js';
import { TimeMachineService } from '../src/time-machine/time-machine-service.js';
import { sanitizeIssueRecord, neutralizeFormulaPrefix } from '../src/net/issue-sanitizer.js';
import { LlmChatService } from '../src/net/llm-chat-service.js';

const indexHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('修正1 MIDI接続通知: onConnectionStateChangeリスナへ接続・切断が届く', () => {
  const mgr = new InputMidiManager(null);
  const events = [];
  mgr.onConnectionStateChange((e) => events.push(`${e.state}:${e.connected}`));
  mgr.setMidiConnected(true);
  assert.deepEqual(events, ['connected:true']);
  mgr.setMidiConnected(false);
  assert.deepEqual(events, ['connected:true', 'disconnected:false']);
  mgr.dispose();
});

test('修正2 無音判定: 時刻系統一・2.5秒/CC123/切断即終了・職人再開', () => {
  const mgr = new InputMidiManager(null);
  const perf = [];
  mgr.onPerformanceStateChange((active, reason, state) => perf.push([active, reason, state?.performanceActive]));
  mgr.handleMidiBytes([0x90, 60, 100], 1000);
  mgr.handleMidiBytes([0x80, 60, 0], 2000);
  mgr.pollInputs(2000 + 2499);
  assert.equal(mgr.isPerformancePriorityActive(), true);
  mgr.pollInputs(2000 + 2500);
  assert.equal(mgr.isPerformancePriorityActive(), false);
  // CC123も同じ無音判定（即時終了しない）
  mgr.handleMidiBytes([0x90, 62, 100], 10000);
  mgr.handleMidiBytes([0xb0, 123, 0], 10100);
  mgr.pollInputs(10100 + 2499);
  assert.equal(mgr.isPerformancePriorityActive(), true);
  mgr.pollInputs(10100 + 2500);
  assert.equal(mgr.isPerformancePriorityActive(), false);
  // 切断は即時終了
  mgr.handleMidiBytes([0x90, 64, 100], 20000);
  mgr.disconnect();
  assert.equal(mgr.isPerformancePriorityActive(), false);
  assert.ok(perf.every(([, , s]) => typeof s === 'boolean')); // 状態変化通知は3引数
  mgr.dispose();

  // 既定時刻はperformance.now系（内部タイマーも含めDate.now混在なし）
  const src = readFileSync(new URL('../src/engine/input-midi-manager.js', import.meta.url), 'utf8');
  assert.ok(!src.includes('pollInputs(Date.now())'));
  assert.ok(!src.includes('nowMs = Date.now()'));

  // 職人一時停止は演奏終了で再開する
  const artisan = new ArtisanPresenter(null);
  artisan.start();
  artisan.startCrafting({});
  artisan.onPerformanceStateChanged(true, 'NOTE_ON');
  assert.equal(artisan.getState().state, 'paused');
  assert.equal(artisan.getState().pauseMessage, ARTISAN_PAUSE_MESSAGE);
  artisan.onPerformanceStateChanged(false, 'SILENCE_TIMEOUT');
  assert.equal(artisan.getState().state, 'crafting');
  assert.equal(artisan.getState().pauseMessage, null);
});

test('修正3 永続化: kaitaku_state/timemachine_stateがストアにあり保存・復元できる', async () => {
  assert.ok(ENGINE_STORES.includes('kaitaku_state'));
  assert.ok(ENGINE_STORES.includes('timemachine_state'));
  assert.ok(DB_VERSION >= 2); // 既存DBでもupgradeで新ストアを作る
  const store = new IndexedDbStore();
  await store.open();
  const k = new KaitakuArea();
  k.fellTree('tree-0', 'chainsaw');
  k.millLog();
  k.mowCell(-11, 0);
  await store.set('kaitaku_state', 'progress', { ...k.getState(), musicBallBuilt: 1 });
  await store.set('timemachine_state', 'encyclopedia', [{ id: 'symbol-tree' }]);
  const saved = await store.get('kaitaku_state', 'progress');
  const restored = new KaitakuArea();
  restored.restoreState(saved);
  assert.equal(restored.getWood(), 4);
  assert.equal(restored.getState().mowedCells.length, 1);
  assert.deepEqual(await store.get('timemachine_state', 'encyclopedia'), [{ id: 'symbol-tree' }]);
  // 保存失敗を握り潰さない
  assert.ok(!indexHtml.includes("set('kaitaku_state', 'progress', { ...k, musicBallBuilt }).catch(() => {})"));
});

test('修正4 草刈り視覚反映と作業小屋の段階表示・座標', () => {
  const scenery = buildKaitakuScenery(THREE);
  const visibleGrass = () => [...scenery.grassMap.values()].filter((m) => m.visible).length;
  scenery.update({ stage: 1, mowedCells: [], felledTrees: [], logs: 0 }, 0, 0);
  const before = visibleGrass();
  assert.equal(before, grassCellKeys().length);
  // UI座標列（草キー一致）で20回刈ると草メッシュが20減る
  const uiCells = [];
  for (const gz of [0, 4, -4, 8, -8, 12, 16, 20]) {
    for (const gx of [-11, -7, -3, 1, 5, 9, -15, 13, -19, 17, -23, 21, -27, 25, -31, 29, -35, 33]) {
      uiCells.push(`${gx},${gz}`);
    }
  }
  for (const cell of uiCells.slice(0, 20)) {
    assert.ok(grassCellKeys().includes(cell), cell);
  }
  scenery.update({ stage: 1, mowedCells: uiCells.slice(0, 20), felledTrees: [], logs: 0 }, 0, 0);
  assert.equal(visibleGrass(), before - 20);
  // 旧UI座標（1m格子）で刈っても属する草メッシュが隠れる
  assert.equal(grassMeshKeyForCell(-10, 2), '-11,0');
  scenery.update({ stage: 1, mowedCells: ['-10,2'], felledTrees: [], logs: 0 }, 0, 0);
  assert.equal(visibleGrass(), before - 1);
  // 作業小屋: 段階1で非表示・段階3で(-10,+6)に表示、壁屋根は子要素
  scenery.update({ stage: 1, mowedCells: [], felledTrees: [], logs: 0 }, 0, 0);
  assert.equal(scenery.workCabinGroup.visible, false);
  scenery.update({ stage: 3, mowedCells: [], felledTrees: [], logs: 0 }, 0, 0);
  assert.equal(scenery.workCabinGroup.visible, true);
  assert.deepEqual(
    [scenery.workCabinGroup.position.x, scenery.workCabinGroup.position.z], [-10, 6]);
  assert.equal(scenery.workCabinGroup.children.length, 2);
  scenery.dispose();
});

test('修正5 未公開・未登録モデルは配置を拒否する', () => {
  const loader = new ModelManifestLoader(null);
  loader.loadManifest({ models: [
    { modelId: 'pub', published: true, triangles: 10 },
    { modelId: 'unpub', published: false, triangles: 10 },
  ] });
  const placement = new ModelPlacementManager(
    loader, new ModelValidationGate(null, 'low'), new VisibilityEvaluator(null), null);
  assert.equal(placement.placeModel('pub').ok, true);
  assert.equal(placement.placeModel('unpub').ok, false); // loaderが読まない=未登録扱いでも拒否
  assert.equal(placement.placeModel('never-registered').ok, false);
  assert.equal(placement.placeModel('never-registered').reason, 'NOT_REGISTERED');
  // loaderが未公開定義を返しても拒否する
  const stubLoader = { getModelDefinition: (id) => ({ modelId: id, published: false, triangles: 1 }) };
  const placement2 = new ModelPlacementManager(
    stubLoader, new ModelValidationGate(null, 'low'), new VisibilityEvaluator(null), null);
  assert.deepEqual(placement2.placeModel('x'), { ok: false, reason: 'NOT_PUBLISHED' });
});

test('修正6 動物10,000三角形上限と検証の厳密化', () => {
  const gate = new ModelValidationGate(null, 'low');
  const animal = (tris) => ({
    modelId: 'animal-1', type: 'animal', width: 3, height: 3, depth: 5,
    parts: [{ id: 'body', color: '#888888', triangles: tris }],
  });
  assert.equal(ANIMAL_TRIANGLE_LIMIT, 10000);
  assert.equal(gate.validateModelData(animal(10000)).ok, true);
  const over = gate.validateModelData(animal(10001));
  assert.equal(over.ok, false);
  assert.ok(over.failedGates.includes('G6'));
  assert.equal(gate.canPlaceInArea(animal(10001), { objects: 0, triangles: 0 }), false);
  // 部品合計も配置判定する
  assert.equal(gate.canPlaceInArea(
    { modelId: 'x', parts: [{ id: 'p', triangles: 600000 }] }, { objects: 0, triangles: 0 }), false);
  // texture/map外部URL・NaN頂点・不正faceは不合格
  assert.equal(gate.validateModelData({
    modelId: 'x', width: 1, height: 1, depth: 1,
    parts: [{ id: 'p', color: '#aabbcc', triangles: 12, map: 'https://example.com/a.png' }],
  }).ok, false);
  assert.equal(gate.validateModelData({
    modelId: 'x', width: 1, height: 1, depth: 1,
    parts: [{ id: 'p', color: '#aabbcc', triangles: 12, texture: 'a.png' }],
  }).ok, false);
  assert.equal(gate.validateModelData({
    modelId: 'x', width: 1, height: 1, depth: 1,
    parts: [{ id: 'p', color: '#aabbcc', triangles: 12, mesh: { vertices: [[NaN, 0, 0]], faces: [[0, 9, 9]] } }],
  }).ok, false);

  const sv = new SpecValidator(null);
  assert.equal(sv.validate({ modelId: 'x', width: 1, height: 1, depth: 1, parts: [{ id: 'p', triangles: 12 }] }).ok, true);
  assert.equal(sv.validate({ modelId: 'x', unknownKey123: 1 }).ok, false);
  assert.equal(sv.validate({ modelId: 'x', texture: 'https://example.com/a.png' }).ok, false);
  assert.equal(sv.validate({ modelId: 'x', parts: [{ id: 'p', map: 'https://example.com/a.png' }] }).ok, false);
  assert.equal(sv.validate({ modelId: 123, triangles: 'many' }).ok, false);
  assert.equal(sv.validate({ modelId: 'x', width: NaN }).ok, false);

  const ve = new VerificationEngine(null);
  // 段階3: 9ゲート実測では参照（元画像実測）と接触検証が無いモデルは
  // 5点にしない（部品があるだけで合格にしない）。
  assert.equal(ve.verify({ modelId: 'x', width: 1, height: 1, depth: 1, parts: [{ id: 'p', triangles: 12 }] }).passed, false);
  assert.equal(ve.verify({ modelId: 'x', parts: [{ id: 'p', map: 'https://example.com/a.png' }] }).passed, false);
  assert.equal(ve.verify(animal(10001)).passed, false);
});

test('修正7 エリア切替ボタンはjudgeEntranceを通す（迂回なし）', () => {
  assert.ok(indexHtml.includes("document.getElementById('btn-kaitaku').onclick = () => enterArea('kaitaku');"));
  assert.ok(indexHtml.includes("document.getElementById('btn-shop').onclick = () => enterArea('shop');"));
  assert.ok(indexHtml.includes("document.getElementById('btn-skate').onclick = returnToHub;"));
  // switchArea直接呼び出しは入場判定後と帰還のみ
  const direct = [...indexHtml.matchAll(/switchArea\(([^)]*)\)/g)].map((m) => m[1]);
  assert.deepEqual(direct.sort(), ["'skate'", 'areaId']);
});

test('修正8 楽器の所持済み再交換で木材を再消費しない', () => {
  const k = new KaitakuArea();
  const shop = new ShopArea();
  shop.setWallet(k);
  k.harvestWood(20);
  assert.equal(shop.exchangeInstrument('acoustic_guitar').success, true);
  assert.equal(k.getWood(), 10);
  const again = shop.exchangeInstrument('acoustic_guitar');
  assert.equal(again.success, false);
  assert.equal(again.reason, 'already_owned');
  assert.equal(k.getWood(), 10);
});

test('修正9 IME変換確定Enterで誤送信しない', () => {
  assert.ok(indexHtml.includes('ev.isComposing'));
  assert.ok(indexHtml.includes('ev.keyCode === 229'));
});

test('修正10 異なる西暦のyear受信で自西暦を書き換えない（客のみホストへ追随）', () => {
  const tm = new TimeMachineService(null, 2026);
  const p = new P2pSyncManager(tm, null, null, null);
  // 未合流: 異なる西暦は適用しない
  assert.equal(p.handleIncomingMessage(JSON.stringify(
    { type: 'year', year: 1800, ts: Date.now(), seq: 99, deviceId: 'peer' })), false);
  assert.equal(tm.getCurrentYear(), 2026);
  assert.equal(p.getState().currentYear, 2026);
  // 同じ西暦は同期として受ける
  assert.equal(p.handleIncomingMessage(JSON.stringify(
    { type: 'year', year: 2026, ts: Date.now(), seq: 100, deviceId: 'peer' })), true);
  assert.equal(tm.getCurrentYear(), 2026);
  p.disconnect();
});

test('修正11 MIDI program非整数を破棄し、数式先頭文字を記録値で無害化する', () => {
  const mgr = new InputMidiManager(null);
  assert.equal(mgr.handleMidiBytes([0xc0, 5.5], 1000), null);
  assert.equal(mgr.handleMidiBytes([0xc0, 128], 1000), null);
  assert.deepEqual(mgr.handleMidiBytes([0xc0, 5], 1000),
    { type: 'programChange', ch: 0, ts: 1000, program: 5 });
  mgr.dispose();

  assert.equal(neutralizeFormulaPrefix('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(neutralizeFormulaPrefix('通常の文'), '通常の文');
  const san = sanitizeIssueRecord({
    occurred_at: '2026-01-01', session_token: 't', area_id: 'skate',
    message: '=SUM(A1:A2)', stack_summary: '+cmd', context_summary: '@cmd',
  });
  assert.equal(san.ok, true);
  assert.ok(san.record.message.startsWith("'="));
  assert.ok(san.record.stack_summary.startsWith("'+"));
  assert.ok(san.record.context_summary.startsWith("'@"));
});

test('修正12 西暦表示の二重表記がない', () => {
  assert.ok(!indexHtml.includes('西暦: <span id="year-display">'));
  assert.ok(indexHtml.includes('<span id="year-display">西暦2026年</span>'));
});

test('修正13 API通信例外時にモード・保存モードをLLMなしへ書き戻す', async () => {
  const store = new IndexedDbStore();
  const relay = { configured: true, async hasLogin() { return true; },
    async send() { throw new Error('offline'); } };
  const svc = new LlmChatService(null, null,
    async () => { throw new Error('direct connection must not be used'); },
    { store, relayClient: relay });
  await svc.initialize();
  await svc.setMode('api');
  assert.equal(await store.get('startup_meta', 'llmMode'), 'api');
  const res = await svc.sendPrompt('こんにちは');
  assert.equal(res.mode, 'none');
  assert.ok(res.reply);
  assert.equal(svc.getCurrentMode(), 'none');
  assert.equal(await store.get('startup_meta', 'llmMode'), 'none');
  assert.equal(svc.getState().hasApiKey, false); // キーはブラウザに保持しない
});
