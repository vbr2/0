import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { EngineLoader, ARTISAN_ENGINE_SELECTION } from '../src/modeling/app/EngineLoader.js';
import { SpecValidator } from '../src/modeling/app/SpecValidator.js';
import { VerificationEngine } from '../src/modeling/app/VerificationEngine.js';
import { CacheStore } from '../src/modeling/app/CacheStore.js';
import { ModelingDb, MODELING_STORES } from '../src/modeling/app/ModelingDb.js';
import { ModelingManager } from '../src/modeling/app/ModelingManager.js';
import { ModelManifestBridge } from '../src/modeling/app/ModelManifestBridge.js';
import { LODManager } from '../src/modeling/app/LODManager.js';
import { CraftFramework } from '../src/modeling/craft/CraftFramework.js';
import { CommandExecutor } from '../src/modeling/craft/CommandExecutor.js';
import { CarpenterAgent } from '../src/modeling/craft/CarpenterAgent.js';
import { TailorAgent } from '../src/modeling/craft/TailorAgent.js';
import { SculptorAgent } from '../src/modeling/craft/SculptorAgent.js';
import { PhysicsEngine } from '../src/modeling/engines/PhysicsEngine.js';
import { MaterialEngine } from '../src/modeling/engines/MaterialEngine.js';
import { PropsEngine } from '../src/modeling/engines/PropsEngine.js';
import { renderMask } from '../src/modeling/core/engine-base.js';
import { createApplication } from '../src/main.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const ENGINE_NAMES = [
  'Environment', 'Building', 'Furniture', 'Props', 'Nature', 'Character',
  'Vehicle', 'Food', 'Animal', 'Physics', 'Material',
];

test('S3-01 11エンジン共通インターフェースとLODで変わる決定的生成', async () => {
  const loader = new EngineLoader(null);
  for (const name of ENGINE_NAMES) {
    const engine = await loader.ensureEngine(name);
    assert.ok(engine, name);
    for (const method of ['getSpecSchema', 'estimate', 'generate', 'validate']) {
      assert.equal(typeof engine[method], 'function', `${name}.${method}`);
    }
    const schema = engine.getSpecSchema();
    assert.ok(schema.kinds.length > 0, name);
    const counts = ['simple', 'standard', 'high'].map((lod) => {
      const mesh = engine.generate({ kind: schema.kinds[0], seed: 42 }, lod, { allowOverLimit: true });
      const again = engine.generate({ kind: schema.kinds[0], seed: 42 }, lod, { allowOverLimit: true });
      assert.equal(mesh.hash, again.hash, `${name} ${lod} deterministic`);
      assert.ok(mesh.parts.every((p) => Array.isArray(p.vertices) && Array.isArray(p.faces)), name);
      return mesh.getTriangleCount();
    });
    if (name !== 'Material') {
      assert.ok(counts[0] < counts[1] && counts[1] < counts[2], `${name} LOD ${counts}`);
    }
    const estimate = engine.estimate({ kind: schema.kinds[0], seed: 42 }, 'standard');
    assert.equal(estimate.estimatedTriangles, counts[1], `${name} estimate`);
  }
  // three直接importなし
  for (const name of ENGINE_NAMES) {
    const src = fs.readFileSync(path.join(root, `src/modeling/engines/${name}Engine.js`), 'utf8');
    assert.ok(!/from\s+['"][^'"]*three/.test(src), name);
  }
});

test('S3-02 対象上限優先・予算警告・厳密スキーマ・テクスチャ拒否', () => {
  const props = new PropsEngine();
  const estimate = props.estimate({ kind: 'bowl', targetLimit: 240 }, 'standard');
  assert.equal(estimate.limit, 240); // min(予算1000, 対象上限240)
  assert.equal(estimate.estimatedTriangles, 224);
  assert.equal(estimate.withinLimit, true);
  const over = props.estimate({ kind: 'bowl', targetLimit: 100 }, 'standard');
  assert.equal(over.withinLimit, false);
  assert.ok(over.warning.includes('TRIANGLE_LIMIT_EXCEEDED'));
  assert.throws(() => props.generate({ kind: 'bowl', targetLimit: 100 }, 'standard'),
    /TRIANGLE_LIMIT_EXCEEDED/);
  const sv = new SpecValidator(null);
  const schema = props.getSpecSchema();
  assert.equal(sv.validate({ kind: 'bowl' }, schema).ok, true);
  assert.equal(sv.validate({ kind: 'bowl', unknownKey: 1 }, schema).ok, false);
  assert.equal(sv.validate({ kind: 'bowl', params: { notSupported: 1 } }, schema).ok, false);
  assert.equal(sv.validate({ kind: 'unknown-kind' }, schema).ok, false);
  assert.equal(sv.validate({ kind: 'bowl', texture: 'a.png' }, schema).ok, false);
  assert.equal(sv.validate({ kind: 'bowl', parts: [{ id: 'p', map: 'https://example.com/a.png' }] }, schema).ok, false);
  assert.equal(sv.validate({ kind: 'bowl', position: [0, 0, 0] }, schema).ok, false);
  assert.equal(sv.validate({ kind: 'bowl', name: 'BufferGeometry' }, schema).ok, false);
  assert.equal(sv.validate({ modelId: 123, triangles: 'many' }).ok, false);
});

test('S3-03 Physics simulateは共通物理コア委譲で接触ペアとcollisionCheckedを返す', async () => {
  const physics = new PhysicsEngine();
  const result = await physics.simulate(null, {
    bodies: [{ id: 'box', halfExtents: [0.5, 0.5, 0.5], position: [0, 1.5, 0] }],
    steps: 180,
  });
  assert.equal(result.ok, true);
  assert.equal(result.collisionChecked, true);
  assert.ok(result.contactPairs.some((p) => p.a === 'ground' || p.b === 'ground'));
  assert.equal(result.penetrationCount, 0);
  assert.ok(result.frames.length >= 2);
  assert.ok(Math.abs(result.finalBodies[0].position.y - 0.5) < 0.01);
  assert.equal(result.grounded, true);
  // 布3段階・液体
  for (const [lod, grid] of [['simple', 10], ['standard', 30], ['high', 80]]) {
    const est = physics.estimate({ kind: 'cloth' }, lod);
    assert.equal(est.clothGrid, grid);
  }
  const cloth = await physics.simulate(null, {
    mode: 'cloth', lod: 'simple', grid: 6, steps: 60, size: { width: 1, height: 1 },
  });
  assert.equal(cloth.ok, true);
  assert.equal(cloth.collisionChecked, true);
  const liquidSimple = await physics.simulate(null, { mode: 'liquid', lod: 'simple' });
  assert.equal(liquidSimple.staticRepresentation, true);
});

test('S3-04 Material applyMaterial 3段階（単色/PBR/Shader、画像なし）', () => {
  const material = new MaterialEngine();
  const props = new PropsEngine();
  const mesh = props.generate({ kind: 'bowl', targetLimit: 10000 }, 'standard');
  const simple = material.applyMaterial(mesh, { material: 'wood' }, 'simple');
  assert.equal(simple.parts[0].roughness, 1);
  assert.equal(simple.parts[0].shader, undefined);
  const standard = material.applyMaterial(mesh, { material: 'wood' }, 'standard');
  assert.equal(standard.parts[0].roughness, 0.85);
  const high = material.applyMaterial(mesh, { material: 'wood' }, 'high');
  assert.equal(high.parts[0].shader.type, 'procedural');
  assert.ok(!JSON.stringify(high.parts).includes('texture'));
  const set = material.generate({ material: 'ice' }, 'high');
  assert.equal(set.parts.length, 0);
  assert.equal(set.materials[0].shader.pattern, 'ice-reflect');
  assert.throws(() => material.applyMaterial(mesh, { material: 'wood', map: 'x.png' }, 'high'),
    /TEXTURE_FORBIDDEN/);
});

test('S3-05 選択読み込み・常時読み込み・追加読み込み・差し替え', async () => {
  const loader = new EngineLoader(null);
  assert.deepEqual(loader.standardSelection('carpenter'), ARTISAN_ENGINE_SELECTION.carpenter);
  const loaded = await loader.loadForArtisan('tailor');
  assert.ok(loaded.loaded.includes('Character'));
  assert.ok(loaded.loaded.includes('Physics'));
  assert.ok(loaded.loaded.includes('Material'));
  assert.ok(!loaded.loaded.includes('Vehicle'));
  // 追加読み込み
  const vehicle = await loader.ensureEngine('modeling-vehicle');
  assert.ok(vehicle);
  assert.ok(loader.listLoaded().includes('Vehicle'));
  // 未知エンジンはfalse＋failed
  assert.equal(loader.loadEngine('Nope'), false);
  assert.equal(loader.getStatus('Nope'), 'failed');
  // 差し替え: 登録情報の変更だけで生成継続
  class ReplacementProps extends PropsEngine {
    generate(spec, lod, options) {
      const mesh = super.generate(spec, lod, options);
      mesh.replaced = true;
      return mesh;
    }
  }
  assert.equal(loader.registerEngine('Props', ReplacementProps), true);
  const replaced = loader.getEngine('Props');
  assert.equal(replaced.generate({ kind: 'bowl', targetLimit: 10000 }, 'simple').replaced, true);
  // 橋の主担当
  assert.equal(loader.bridgeArtisan('wooden'), 'carpenter');
  assert.equal(loader.bridgeArtisan('stone'), 'sculptor');
  assert.equal(loader.bridgeArtisan('ice'), 'sculptor');
  assert.equal(loader.bridgeArtisan('ford'), 'gardener');
});

test('S3-06 modeling_db_v1 6ストアと版キャッシュ無効化・APIキー非保存', async () => {
  const db = new ModelingDb();
  assert.equal(db.dbName, 'modeling_db_v1');
  assert.deepEqual(db.stores, MODELING_STORES);
  const cache = new CacheStore(null, db);
  await cache.putRecord('specs', {
    modelId: 'm1', version: '1', ownerId: 'skate', specHash: 'hash-v1',
    specJson: { kind: 'bowl' }, callMode: 'area', craftType: 'sculptor',
    designDocRefs: [], approvalType: 'player', approvalState: 'provisional',
    createdDate: '2026-12-27', removedDate: null,
    provenance: { author: 'player', publishable: false, sourceModelRef: null, lineage: [] },
    updatedAt: new Date().toISOString(),
  });
  await cache.putMesh({
    specHash: 'hash-v1', lod: 'standard', engineVersion: 'stage3-1',
    triangles: 224, meshes: [{ id: 'p', faces: [], vertices: [] }],
    modelId: 'm1', version: '1',
  });
  assert.ok(await cache.getMesh({ specHash: 'hash-v1', lod: 'standard', engineVersion: 'stage3-1' }));
  // 版変更で旧キャッシュ無効化
  const removed = await cache.invalidateForVersion('m1', '2');
  assert.equal(removed, 1);
  assert.equal(await cache.getMesh({ specHash: 'hash-v1', lod: 'standard', engineVersion: 'stage3-1' }), null);
  for (const store of MODELING_STORES) {
    assert.ok(Array.isArray(await cache.listRecords(store)), store);
  }
  await assert.rejects(
    () => cache.putRecord('specs', { modelId: 'x', version: '1', llmApiKey: 'secret' }),
    /API_KEY_STORAGE_FORBIDDEN/,
  );
});

test('S3-07 9ゲート実測・参照なしでは5点にしない・訂正ループ', async () => {
  const props = new PropsEngine();
  const physics = new PhysicsEngine();
  const ve = new VerificationEngine(null);
  const spec = { kind: 'bowl', targetLimit: 240, size: { width: 0.24, height: 0.10, depth: 0.24 } };
  const mesh = props.generate(spec, 'standard');
  const sim = await physics.simulate(mesh, { steps: 90, dropHeight: 0.05 });
  // 参照なし: G1〜G5不合格で5点にならない
  const noRef = ve.verify(mesh, spec, null, sim);
  assert.equal(noRef.passed, false);
  assert.ok(noRef.score < 5);
  assert.ok(noRef.failedGates.includes('G1'));
  // 実測値を参照として与えれば全ゲート通過で5.0
  const measured = ve.measure(mesh);
  const reference = {
    occupancy: measured.occupancy, centerU: measured.centerU,
    ratio: measured.ratio, elementCount: measured.elementCount,
    secondaryElements: mesh.parts.map((p) => p.id),
  };
  const withRef = ve.verify(mesh, spec, reference, sim);
  assert.equal(withRef.passed, true, JSON.stringify(withRef.reasons));
  assert.equal(withRef.score, 5);
  assert.equal(withRef.collisionChecked, true);
  // 訂正ループ: 占有率がずれた仕様をモデル側スケールで合わせる（カメラ固定）
  const loop = await ve.verifyAndCorrect({
    spec: { ...spec, scale: 0.7 },
    reference,
    generate: async (s) => {
      const m = props.generate({ ...s, targetLimit: 10000 }, 'standard');
      return { mesh: m, physics: sim };
    },
  });
  assert.ok(['passed', 'cutoff'].includes(loop.status));
  assert.ok(loop.history.length >= 1);
  assert.ok(loop.bestSpecHash);
  // 中断
  const interrupted = await ve.verifyAndCorrect({
    spec, reference, signal: { cancelled: true },
    generate: async () => ({ mesh, physics: sim }),
  });
  assert.equal(interrupted.status, 'interrupted');
});

test('S3-08 職人工程（大工5・テイラー6・彫刻家6）と素材制約・履歴', async () => {
  const cache = new CacheStore(null, new ModelingDb());
  const framework = new CraftFramework(null, cache);
  assert.equal(framework.stagesFor('carpenter').length, 5);
  assert.equal(framework.stagesFor('tailor').length, 6);
  assert.equal(framework.stagesFor('sculptor').length, 6);
  assert.equal(framework.assertBridgeArtisan('wooden', 'carpenter').ok, true);
  assert.equal(framework.assertBridgeArtisan('stone', 'gardener').ok, false);
  // 工程保存・途中再開
  await framework.startPipeline({ projectId: 'house-1', craftType: 'carpenter', spec: {} });
  await framework.runStage('house-1', 0, async () => ({ plan: 'ok' }));
  const resumed = await framework.resumePipeline('house-1', 'carpenter');
  assert.equal(resumed.nextStage, 1);
  // 設計書5点自動保存
  const docs = await framework.saveDesignDocs('house-1', { craftType: 'carpenter', request: '小屋' });
  assert.equal(docs.length, 5);
  assert.ok(docs.every((d) => d.simpleValidated));
  assert.equal((await framework.listDesignDocs('house-1')).length, 5);

  const carpenter = await new CarpenterAgent(framework).craft({
    kind: 'house', size: { width: 7.28, height: 5.6, depth: 5.46 },
  });
  assert.equal(carpenter.stageCount, 5);
  assert.equal(carpenter.inspection.ok, true, JSON.stringify(carpenter.inspection));
  assert.ok(carpenter.joinery.length > 0);

  const tailor = await new TailorAgent(framework).craft({ kind: 'garment' });
  assert.equal(tailor.stageCount, 6);
  assert.equal(tailor.fitting.checks.length, 8);
  assert.equal(tailor.fitting.ok, true, JSON.stringify(tailor.fitting.checks));
  assert.ok(tailor.pattern.pieces.length === 8);

  const sculptorAgent = new SculptorAgent(framework);
  const sculptor = await sculptorAgent.craft({
    kind: 'box', material: 'marble', size: { width: 0.6, height: 1.2, depth: 0.6 },
  });
  assert.equal(sculptor.stageCount, 6);
  assert.ok(sculptor.methodsUsed.length >= 2); // 造形方式併用
  assert.throws(
    () => sculptorAgent.applyOperation({ volume: 1 }, { op: '盛る', material: 'marble' }),
    /MATERIAL_OPERATION_FORBIDDEN/,
  );
  // 履歴連番で以前の状態へ戻せる
  const rolled = sculptorAgent.rollbackTo(1);
  assert.equal(rolled.ok, true);
  assert.equal(sculptorAgent.executor.getOperationLog().length, 1);
});

test('S3-09 承認2区分・仮出現・二重防止・未承認公開抑止', async () => {
  const manager = new ModelingManager(null);
  manager.setLlmUnlocked(true);
  const result = await manager.produce(
    { engine: 'furniture', kind: 'chair', modelId: 'player-chair-1', size: { width: 0.45, height: 0.85, depth: 0.45 } },
    { callMode: 'area', craftType: 'carpenter', locationRef: 'kaitaku', targetObjectId: 'tree-1' },
  );
  assert.equal(result.ok, true, result.reason);
  assert.equal(result.provisional.approvalState, 'provisional');
  assert.equal(result.provisional.normalPlacement, false);
  assert.equal(result.provisional.highlightTarget, 'tree-1');
  assert.ok(result.provenance.author);
  assert.equal(result.encyclopedia.entryKind, 'created');
  const approved = await manager.decidePlayerApproval('player-chair-1', 'approve', 'chat');
  assert.equal(approved.ok, true);
  assert.equal(approved.record.normalPlacement, true);
  const duplicate = await manager.decidePlayerApproval('player-chair-1', 'reject', 'ice_monitor');
  assert.equal(duplicate.ok, false);
  assert.equal(duplicate.duplicate, true);
  // 公式サンプル承認は分離: 未承認は登録・公開できない
  const bridge = new ModelManifestBridge(null);
  assert.equal(bridge.publishModel('player-chair-1').ok, false);
  assert.equal(bridge.registerOfficial(result.model).ok, false);
  assert.equal(bridge.isNormallyVisible('player-chair-1'), false);
  assert.equal(bridge.approveSample('player-chair-1').ok, true);
  assert.equal(bridge.approveSample('player-chair-1').duplicate, true);
  const registered = bridge.registerOfficial(result.model, { publish: true });
  assert.equal(registered.ok, true);
  assert.equal(bridge.isNormallyVisible('player-chair-1'), true);
});

test('S3-10 LLM解錠・喪失停止・エリア上限・受信時検証・出所', async () => {
  const manager = new ModelingManager(null);
  const locked = await manager.produce(
    { engine: 'props', kind: 'bowl', modelId: 'locked-1' },
    { callMode: 'area' },
  );
  assert.equal(locked.ok, false);
  assert.equal(locked.reason, 'LLM_LOCKED');
  // 開発者モードは解錠対象外
  const dev = await manager.produce(
    { engine: 'props', kind: 'bowl', modelId: 'dev-1', targetLimit: 240 },
    { callMode: 'developer' },
  );
  assert.equal(dev.ok, true, dev.reason);
  // エリア上限: 開始前判定で超過なら開始しない
  manager.setLlmUnlocked(true);
  const overLimit = await manager.produce(
    { engine: 'props', kind: 'bowl', modelId: 'over-1', targetLimit: 240 },
    { callMode: 'area', currentUsage: { objects: 400, triangles: 499999 } },
  );
  assert.equal(overLimit.ok, false);
  assert.equal(overLimit.reason, 'AREA_LIMIT');
  assert.ok(overLimit.proposal.includes('整理'));
  const check = manager.checkAreaLimit(600000, { objects: 0, triangles: 0 }, 'low');
  assert.equal(check.ok, false);
  // 受信時検証: 動物上限・テクスチャ・破損は破棄して理由提示
  const rejected = await manager.receiveModel({
    modelId: 'mammoth-x', type: 'animal',
    parts: [{ id: 'body', color: '#888888', triangles: 10001 }],
  });
  assert.equal(rejected.passed, false);
  assert.equal(rejected.stored, false);
  assert.ok(rejected.rejectReasons.some((r) => r.includes('ANIMAL')));
  const accepted = await manager.receiveModel({
    modelId: 'received-chair', version: '1',
    parts: [{ id: 'seat', color: '#7c5338', triangles: 12, vertices: [[0, 0, 0], [1, 0, 0], [0, 1, 0]], faces: [[0, 1, 2]] }],
    author: 'friend', publishable: true, createdDate: '2026-12-20',
  });
  assert.equal(accepted.passed, true, JSON.stringify(accepted.rejectReasons));
  assert.equal(accepted.stored, true);
  assert.equal(accepted.provenance.author, 'friend');
  // 系譜追記で元の出所が消えない
  const lineage = manager.appendLineage(accepted.provenance, { author: 'player', summary: '色替え' });
  assert.equal(lineage.author, 'friend');
  assert.equal(lineage.createdDate, '2026-12-20');
  assert.equal(lineage.lineage.length, 1);
  assert.ok(manager.getReceiveLog().length >= 2);
});

test('S3-11 LOD一貫性（外接矩形±2%・色構成・詳細のみ増減）', () => {
  const props = new PropsEngine();
  const meshes = {};
  for (const lod of ['simple', 'standard', 'high']) {
    meshes[lod] = props.generate({ kind: 'bowl', targetLimit: 10000 }, lod);
  }
  const lodManager = new LODManager(null);
  const consistency = lodManager.checkConsistency(meshes);
  assert.equal(consistency.ok, true, JSON.stringify(consistency));
  const mask = renderMask(meshes.standard.parts);
  assert.ok(mask.occupancy > 0 && mask.occupancy < 1);
});

test('S3-12 合成ルート49クラス不変・職人表示面と承認面', async () => {
  const app = createApplication({});
  assert.equal(app.classRegistry.list().length, 49);
  assert.ok(app.modelingManager);
  app.artisanPresenter.setArea('skate');
  assert.equal(app.artisanPresenter.getDisplaySurface(), 'ice');
  assert.deepEqual(app.artisanPresenter.getApprovalSurfaces(), ['ice_monitor', 'chat']);
  app.artisanPresenter.setArea('kaitaku');
  assert.equal(app.artisanPresenter.getDisplaySurface(), 'speech');
  assert.deepEqual(app.artisanPresenter.getApprovalSurfaces(), ['chat']);
  // チャット配線がindex.htmlにある
  const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('handleArtisanChat'));
  assert.ok(indexHtml.includes('provisional-banner'));
  assert.ok(indexHtml.includes('仮出現'));
});
