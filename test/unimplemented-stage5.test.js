import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { AreaLoader, SHOP_MODULE_ALLOCATION, HUB_REQUIRED_MODULES } from '../src/engine/area-loader.js';
import { P2pGroup, GROUP_MAX_MEMBERS } from '../src/net/p2p-group.js';
import { LocalRuntimeManager, judgeGameLlmMode, landmarksToTendonRows } from '../src/net/local-runtime.js';
import { RemotePipeline } from '../src/net/remote-pipeline.js';
import { EntryExitSequencer, EXIT_ORDER, judgeEntryBranch, proximityGuidance } from '../src/areas/entry-exit.js';
import { splitThreeLayers, makeEnvelope, makeProvenance, validateReceived, judgeAreaLimit } from '../src/modeling/three-layer.js';
import { CameraController } from '../src/engine/camera-controller.js';
import { computeHubFov } from '../src/render/skate-stage.js';
import { LlmChatService } from '../src/net/llm-chat-service.js';
import { PhysicsCore } from '../src/engine/physics-core.js';
import { IndexedDbStore } from '../src/engine/indexed-db-store.js';
import { createApplication } from '../src/main.js';

const registry = { areas: [
  { id: 'skate', version: '1', published: true },
  { id: 'shop', version: '2', published: true },
  { id: 'kaitaku', version: '1', published: false },
]};

test('S5-01 取得分離: 店舗先行7遅延13・ハブ必須・入場時動的取得と版キャッシュ', async () => {
  assert.equal(SHOP_MODULE_ALLOCATION.eager.length, 7);
  assert.equal(SHOP_MODULE_ALLOCATION.lazy.length, 13);
  for (const p of [...SHOP_MODULE_ALLOCATION.eager, ...SHOP_MODULE_ALLOCATION.lazy, ...HUB_REQUIRED_MODULES]) {
    assert.ok(existsSync(new URL(`../${p}`, import.meta.url)), p);
  }
  const store = new IndexedDbStore();
  const imported = [];
  const loader = new AreaLoader({ store, importImpl: async (p) => { imported.push(p); return {}; } });
  const first = await loader.loadArea('shop', { registry });
  assert.equal(first.ok, true); assert.equal(first.reused, false);
  assert.equal(first.eager.length, 7); // 先行7件で入場可能（TI-S-I14）
  await first.lazyPromise; // 遅延13件は表示後に非同期反映
  assert.ok(imported.length >= 20);
  const second = await loader.loadArea('shop', { registry });
  assert.equal(second.source, 'cache'); assert.equal(second.reused, true);
  // 版不一致は再取得
  const v3 = { areas: registry.areas.map((a) => a.id === 'shop' ? { ...a, version: '3' } : a) };
  const third = await loader.loadArea('shop', { registry: v3 });
  assert.equal(third.reused, false); assert.equal(third.version, '3');
  await third.lazyPromise;
  // 未公開は取得せず停止（通信失敗と区別）
  const unpublished = await loader.loadArea('kaitaku', { registry });
  assert.equal(unpublished.ok, false); assert.equal(unpublished.reason, 'not_published');
  assert.equal(loader.getLoadingState().percent, 100);
});

test('S5-02 取得失敗: キャッシュ継続・全公開フォールバックなし・モデル1通信再試行', async () => {
  const store = new IndexedDbStore();
  let fail = false;
  const loader = new AreaLoader({
    store,
    fetchImpl: async () => { if (fail) throw new Error('offline'); return { ok: true, json: async () => registry }; },
    importImpl: async () => ({}),
  });
  assert.equal((await loader.fetchRegistry()).source, 'pages');
  fail = true;
  const cached = await loader.fetchRegistry();
  assert.equal(cached.ok, true); assert.equal(cached.source, 'cache');
  const empty = new AreaLoader({ store: new IndexedDbStore(), fetchImpl: async () => { throw new Error('offline'); } });
  const none = await empty.fetchRegistry();
  assert.equal(none.ok, false); assert.equal(none.registry, null); // 全公開にしない
  let calls = 0;
  const retry = new AreaLoader({ fetchImpl: async () => { calls++; if (calls === 1) throw new Error('x'); return { ok: true, json: async () => ({ model: { id: 'm' }, rig: { bones: 61 } }) }; } });
  const got = await retry.fetchModelWithRig('./m.json');
  assert.equal(got.ok, true); assert.equal(got.attempts, 2); assert.equal(got.rig.bones, 61);
  const fb = await new AreaLoader({ fetchImpl: async () => { throw new Error('x'); } }).fetchModelWithRig('./m.json');
  assert.equal(fb.fallback, true); assert.match(fb.notice, /基本モデルで動作中/);
});

test('S5-03 P2Pグループ20人・紹介メッシュ・客権限・切断復帰', () => {
  const g = new P2pGroup({ selfId: 'owner', year: 2026 });
  assert.equal(g.introduce('x', 'stranger').ok, false); // 紹介必須
  for (let i = 1; i < GROUP_MAX_MEMBERS; i++) assert.equal(g.introduce(`m${i}`, 'owner').ok, true);
  assert.equal(g.memberCount, 20);
  const full = g.introduce('m20', 'owner');
  assert.equal(full.ok, false); assert.equal(full.reason, 'GROUP_FULL');
  assert.match(g.getReceiveUiState().limitNotice, /20人/);
  assert.equal(g.canPerform('era-change', 'guest').ok, false);
  assert.equal(g.canPerform('artisan-dialogue', 'guest').ok, false);
  assert.equal(g.canPerform('era-change', 'owner').ok, true);
  assert.equal(g.guestEntryNeedsLlm(), false);
  const guest = new P2pGroup({ selfId: 'g', year: 2026 });
  guest.joinAsGuest(1800); assert.equal(guest.year, 1800);
  assert.equal(guest.disconnect().restoredYear, 2026);
});

test('S5-04 同西暦のみ共有同期・3層/出所受信検証・上限通知', () => {
  const g = new P2pGroup({ selfId: 'o', year: 2026 });
  assert.equal(g.syncShared('kaitaku-land', { wood: 3 }, { year: 2026 }).ok, true);
  assert.equal(g.syncShared('kaitaku-land', { wood: 9 }, { year: 1800 }).ok, false);
  assert.equal(g.syncShared('vehicle', {}, { year: 2026 }).ok, false);
  assert.equal(g.syncShared('midi', {}, { year: 2026 }).ok, false);
  const layers = splitThreeLayers({ id: 'm1', position: { x: 1 }, areaId: 'shop', triangles: 100 }, 'shop');
  assert.equal(layers.model.position, undefined);
  assert.equal(layers.area.placements.length, 1);
  const env = makeEnvelope({ ...layers, provenance: makeProvenance({ sourceAreaId: 'shop' }) });
  assert.equal(g.receiveEnvelope(env).ok, true);
  const bad = makeEnvelope({ model: { id: 'a', kind: 'animal', triangles: 10001 }, area: {}, world: {}, provenance: makeProvenance({}) });
  const rejected = g.receiveEnvelope(bad);
  assert.equal(rejected.ok, false); assert.equal(rejected.discarded, true);
  assert.match(g.getReceiveUiState().notice, /破棄/);
  const limit = g.checkLimitBeforeStart({ profile: 'low', objects: 400, triangles: 0 });
  assert.equal(limit.ok, false); assert.match(limit.bubble, /上限/); assert.equal(limit.bubble, limit.chat);
  assert.equal(judgeAreaLimit({ profile: 'high', objects: 0, triangles: 1200000, addTriangles: 1 }).ok, false);
  assert.equal(validateReceived(env).ok, true);
});

test('S5-05 wllama/MediaPipe同梱: 排他・解放・資産失敗フォールバック・変換・遅延検知', async () => {
  const rt = new LocalRuntimeManager();
  assert.equal(rt.isBundled('wllama'), true);
  assert.equal(rt.isBundled('mediapipe'), true);
  // 資産検証失敗時は有効化せずLLMなしへフォールバックする
  const rtFail = new LocalRuntimeManager({ loaders: { wllama: async () => {
    const e = new Error('x'); e.reason = 'ASSET_VERIFICATION_FAILED'; e.notice = '検証失敗のためLLMなしで継続します。'; throw e;
  } } });
  const act = await rtFail.activate('wllama');
  assert.equal(act.ok, false); assert.equal(act.fallback, 'none');
  assert.match(act.notice, /LLMなし/);
  const rt2 = new LocalRuntimeManager({ bundled: { wllama: true, mediapipe: true, tfjs: true } });
  assert.equal((await rt2.activate('wllama')).ok, true);
  assert.equal((await rt2.activate('mediapipe')).ok, true);
  assert.equal(rt2.getState().active, 'mediapipe'); // 同時ロードなし
  rt2.noteToken(0);
  assert.equal(rt2.checkLatency(46000).stalled, true);
  assert.equal((await rt2.softReinitialize()).ok, true);
  const rows = landmarksToTendonRows(
    Array.from({ length: 33 }, (_, i) => ({ x: i / 33, y: 0.5, z: 0 })),
    ['biceps_brachii_l', 'quadriceps_r']);
  assert.ok(rows.biceps_brachii_l >= 0 && rows.biceps_brachii_l <= 1);
  assert.equal(judgeGameLlmMode('simple', 'api').ok, false);
  assert.equal(judgeGameLlmMode('shop', 'api').ok, true);
});

test('S5-06 取得コード: 次回適用・無効化・未署名/鍵未登録では実行しない・送信配線', async () => {
  const store = new IndexedDbStore();
  let executed = 0;
  const pipe = new RemotePipeline({ store, endpoint: 'https://example.invalid/exec', publicKeyCount: 0,
    executor: async () => { executed++; return { ok: true }; },
    fetchImpl: async () => ({ ok: true, status: 200 }) });
  await pipe.stageForNextAccess({ version: 2, body: 'x' });
  assert.equal((await pipe.applyPendingOnStartup({ verified: false })).reason, 'SIGNATURE_NOT_VERIFIED');
  assert.equal((await pipe.applyPendingOnStartup({ verified: true })).reason, 'PUBLIC_KEY_NOT_REGISTERED');
  assert.equal(executed, 0); // 未署名実行経路なし
  const pipe2 = new RemotePipeline({ store, publicKeyCount: 1, executor: async () => { executed++; return { ok: true }; } });
  assert.equal((await pipe2.applyPendingOnStartup({ verified: true })).applied, true);
  assert.equal(executed, 1);
  await pipe.stageForNextAccess({ version: 3, disabled: true });
  assert.equal((await pipe.applyPendingOnStartup({ verified: true })).reason, 'REMOTE_CODE_DISABLED');
  assert.equal((await pipe.sendToGas('issue', [{ a: 1 }])).ok, true);
  assert.equal((await pipe.sendToGas('bogus', [])).ok, false);
});

test('S5-07 入退場順序①〜⑤・入場3分岐・近接案内', async () => {
  const calls = [];
  const seq = new EntryExitSequencer({
    releaseTendon: () => calls.push('tendon-release'),
    unsubscribe: () => calls.push('unsubscribe'),
    restoreAudio: () => calls.push('audio-restore'),
    resetTimers: () => calls.push('timer-reset'),
    dispose: () => calls.push('dispose'),
  });
  const out = await seq.exit('shop');
  assert.deepEqual(out.steps, EXIT_ORDER);
  assert.deepEqual(calls, EXIT_ORDER);
  assert.equal(out.midiDisconnected, false);
  assert.equal(judgeEntryBranch({ performing: true }).branch, 'performing');
  assert.equal(judgeEntryBranch({ connected: true }).branch, 'connected');
  assert.equal(judgeEntryBranch({}).branch, 'normal');
  assert.equal(proximityGuidance({ x: -27, z: -9 }, { name: '店舗', position: { x: -27, z: -10 } }).near, true);
});

test('S5-08 カメラ画角自動拡大42→88・概観68', () => {
  const cam = new CameraController();
  assert.equal(cam.computeFov({ aspect: 16 / 9 }), 42);
  assert.equal(cam.computeFov({ aspect: 390 / 844 }), 88);
  assert.equal(cam.computeFov({ overview: true }), 68);
  assert.equal(computeHubFov(16 / 9), 42);
  assert.equal(computeHubFov(0.46), 88);
});

test('S5-09 LLM: 不正モード正規化・未知モデル拒否・ゲーム別制限', async () => {
  const svc = new LlmChatService(null, null, async () => ({ ok: false, status: 500 }), { store: new IndexedDbStore() });
  const bad = await svc.setMode('bogus');
  assert.equal(bad.ok, true); assert.equal(svc.getCurrentMode(), 'none');
  assert.equal((await svc.setModelOverride('nonexistent-model-xyz')).ok, false);
  assert.equal((await svc.setModelOverride('gemini-3.5-flash-lite')).ok, true);
  assert.equal((await svc.setMode('api', 'simple')).ok, false);
  // 同意なし・未取得では外部取得せずLLMなしで継続し、同意を案内する
  const local = await svc.setMode('local');
  assert.equal(local.mode, 'none'); assert.match(local.notice, /同意|取得/);
});

test('S5-10 物理: capsule/convexHull/Kinematic・未知項目拒否', async () => {
  const core = new PhysicsCore(null);
  assert.throws(() => core.addRigidBody({ type: 'capsule', bogusField: 1 }), /UNKNOWN_PHYSICS_FIELD/);
  assert.throws(() => core.addRigidBody({ type: 'torus' }), /UNKNOWN_PHYSICS_SHAPE/);
  assert.ok(core.addRigidBody({ id: 'cap', type: 'capsule', radius: 0.3, halfHeight: 0.5, position: [0, 3, 0] }));
  assert.ok(core.addRigidBody({ id: 'hull', type: 'convexHull', kinematic: true,
    points: [[0,0,0],[1,0,0],[0,1,0],[0,0,1]], position: [2, 3, 0] }));
  await core.initialize();
  assert.equal(core.getStatus(), 'ready');
  core.stepFixed(30);
  const states = core.getBodyStates();
  assert.ok(states.find((s) => s.id === 'cap').position.y < 3);
});

test('S5-11 desc残存なし・合成ルート49クラス不変で段階5へ到達', () => {
  const manifest = readFileSync(new URL('../src/config/module-manifest.json', import.meta.url), 'utf8');
  assert.ok(!manifest.includes('"desc"'));
  const app = createApplication({});
  assert.equal(app.classRegistry.list().length, 49);
  assert.ok(app.areaLoader && app.p2pGroup && app.localRuntime && app.remotePipeline && app.entryExit);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const id of ['loading-overlay', 'btn-chat-toggle', 'btn-menu', 'participant-count', 'moving-label', 'generating-banner', 'kaitaku-tool', 'btn-business']) {
    assert.ok(html.includes(id), id);
  }
  assert.ok(html.includes("get('mode') === 'modeling'"));
});
