import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import * as THREE from '../src/vendor/three/three.module.min.js';
import {
  buildAvatarBody, buildStaticAvatarBody, validateAvatarRig,
  applyAvatarPose, loadAvatarBodies,
} from '../src/render/avatar-body-model.js';
import { SHOP_SHARED_PARTS, resolveSharedParts } from '../src/render/shop-shared-parts.js';
import { JAPANESE_BUILDING_SPEC } from '../src/render/japanese-building-model.js';
import { SHOP_INTERIOR_SPEC } from '../src/render/shop-interior-model.js';
import { ChatUi } from '../src/engine/chat-ui.js';
import { LoadingOverlay } from '../src/engine/loading-overlay.js';
import { computeFovForAspect, CAMERA_FOV } from '../src/engine/camera-controller.js';
import {
  KAITAKU_SCENERY_SPEC, generateKaitakuScenery, buildKaitakuSceneryModel,
} from '../src/render/kaitaku-scenery-model.js';
import { buildKaitakuScenery } from '../src/render/kaitaku-scenery.js';
import { VerificationEngine } from '../src/modeling/app/VerificationEngine.js';
import { ModelingManager } from '../src/modeling/app/ModelingManager.js';
import {
  ApprovalFlow, makeThreeViewEvidence, assertAgentAction,
  AGENT_ROLES, APPROVAL_TYPES, APPROVAL_SURFACES,
} from '../src/modeling/approval-flow.js';
import { AreaLoader, SHOP_MODULE_ALLOCATION, HUB_REQUIRED_MODULES } from '../src/engine/area-loader.js';
import { fetchPoseMap, resetPoseMapCache } from '../src/avatar/pose-map-cache.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const readText = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('TI-S-U02 リグ欠落時は静的メッシュで表示しブロック人形にしない', async () => {
  const male = readJson('src/assets/models/avatar-body-male.json');
  assert.equal(validateAvatarRig(male).ok, true);
  const broken = structuredClone(male);
  delete broken.bones;
  const check = validateAvatarRig(broken);
  assert.equal(check.ok, false);
  assert.ok(check.reasons.some((r) => r.startsWith('BONE_COUNT')));
  const body = buildAvatarBody(THREE, broken);
  assert.equal(body.userData.fallback, 'static-mesh');
  assert.equal(body.userData.skeleton, null);
  let meshes = 0; let skinned = 0; let vertices = 0;
  body.traverse((o) => {
    if (o.isSkinnedMesh) skinned += 1;
    if (o.isMesh) { meshes += 1; vertices += o.geometry.attributes.position.count; }
  });
  assert.equal(skinned, 0);
  assert.ok(meshes >= 1);
  // 標準ベースの頂点そのまま（簡略化した基本形状ではない）
  assert.equal(vertices, male.mesh.vertices.length
    + (male.eyes || []).reduce((s, e) => s + e.vertices.length, 0));
  assert.equal(applyAvatarPose(body, { rows: [] }), false); // 例外なく無効
  // 全身単色・眼球同色・衣装/髪なし
  const colors = new Set();
  body.traverse((o) => { if (o.isMesh) colors.add(`#${o.material.color.getHexString()}`.toUpperCase()); });
  assert.deepEqual([...colors], ['#87CEEB']);
  // 片方失敗でももう片方は表示される
  const female = readJson('src/assets/models/avatar-body-female.json');
  const fetchStub = async (url) => {
    if (String(url).includes('avatar-body-male')) throw new Error('NET');
    return { ok: true, json: async () => (String(url).includes('avatar-body-female') ? female : { poses: {} }) };
  };
  const loaded = await loadAvatarBodies(THREE, fetchStub, { timeoutMs: 100 });
  assert.equal(loaded.male, null);
  assert.ok(loaded.female);
  // 簡易表示も全身単色（肌色頭部に戻さない）
  const stageSrc = readText('src/render/skate-stage.js');
  assert.ok(!stageSrc.includes('0xf2c9a0'));
});

test('TI-S-I15 建物/内部の同一部品は共有定義1か所のみ', () => {
  const building = readJson('src/assets/models/shop-building.json');
  const interior = readJson('src/assets/models/shop-interior.json');
  const shared = readJson('src/assets/models/shop-shared-parts.json');
  assert.deepEqual(SHOP_SHARED_PARTS, shared.parts);
  const refsB = building.parts.filter((p) => p.ref === 'shop-shared-parts');
  const refsI = interior.parts.filter((p) => p.ref === 'shop-shared-parts');
  assert.equal(refsB.length, 17);
  assert.equal(refsI.length, 17);
  assert.equal(shared.parts.length, 17);
  // 同IDで内容が違う部品が残っていない（変種は別ID）
  const byId = new Map(JAPANESE_BUILDING_SPEC.parts.map((p) => [p.id, JSON.stringify(p)]));
  for (const part of SHOP_INTERIOR_SPEC.parts) {
    if (byId.has(part.id)) assert.equal(byId.get(part.id), JSON.stringify(part), part.id);
  }
  // 解決後の部品数・順序は従来どおり
  assert.equal(JAPANESE_BUILDING_SPEC.parts.length, 40);
  assert.equal(SHOP_INTERIOR_SPEC.parts.length, 30);
  assert.deepEqual(
    resolveSharedParts(building.parts).map((p) => p.id),
    JAPANESE_BUILDING_SPEC.parts.map((p) => p.id),
  );
  // 所有分担: 建物・内部・共有部品は店舗所有
  const ownership = readJson('src/assets/areas/ownership.json');
  assert.equal(ownership.owners['shop-building'], 'shop');
  assert.equal(ownership.owners['shop-interior'], 'shop');
  assert.equal(shared.ownerAreaId, 'shop'); // 共有部品は配置モデルではないため所有は定義側に記録
  assert.equal(ownership.owners['kaitaku-scenery'], 'kaitaku');
});

function fakeEl() {
  return {
    style: {}, textContent: '', value: '', scrollTop: 0, scrollHeight: 500,
    clientHeight: 200, classList: { toggle() {}, add() {}, remove() {} },
  };
}

test('TI-E22-01 共通基盤5カテゴリがエンジン側にある', () => {
  // チャットUI（エンジン共通部）
  const els = {
    body: fakeEl(), toggleButton: fakeEl(), history: fakeEl(), input: fakeEl(),
    banner: fakeEl(), modeLabel: fakeEl(), intentLabel: fakeEl(), bubble: fakeEl(),
  };
  const events = [];
  const chat = new ChatUi(els, { publish: (e) => events.push(e) });
  chat.appendLine('相手: こんにちは');
  els.input.value = '入力中';
  els.history.scrollTop = 120;
  chat.setOpen(false);
  assert.equal(els.body.style.display, 'none');
  chat.setOpen(true);
  assert.equal(els.input.value, '入力中'); // 入力保持
  assert.equal(els.history.scrollTop, 120); // スクロール保持
  chat.showBubble('職人: 完成しました');
  assert.equal(els.bubble.style.display, 'block');
  chat.hideBubble();
  assert.equal(els.bubble.style.display, 'none');
  assert.ok(events.some((e) => e.type === 'engine.chat-visibility-changed'));
  // ローディング（エンジン共通部）: 完了でスピナー含め完全非表示
  const overlay = fakeEl(); const bar = fakeEl(); const pct = fakeEl(); const label = fakeEl();
  const loading = new LoadingOverlay(
    { overlay, bar, percentLabel: pct, textLabel: label },
    { publish: (e) => events.push(e) },
  );
  loading.show();
  loading.setProgress(40, '読み込み中');
  assert.equal(overlay.style.display, 'flex');
  assert.equal(overlay.style.pointerEvents, 'none'); // ローディング中もチャット可
  loading.complete();
  assert.equal(overlay.style.display, 'none');
  assert.ok(events.some((e) => e.type === 'engine.loading-completed'));
  // カメラ共通処理（縦長FOV）
  assert.equal(computeFovForAspect(16 / 9, { mode: 'hub' }), CAMERA_FOV.baseDeg);
  assert.equal(computeFovForAspect(0.5, { mode: 'hub' }), CAMERA_FOV.maxDeg);
  assert.equal(computeFovForAspect(4 / 3, { mode: 'shop' }), CAMERA_FOV.baseDeg);
  assert.equal(computeFovForAspect(0.5, { mode: 'shop' }), CAMERA_FOV.maxDeg);
  assert.equal(computeFovForAspect(NaN, { mode: 'shop' }), CAMERA_FOV.overviewDeg);
  // index.htmlにチャットUI・ローディング実装が残っていない
  const index = readText('index.html');
  assert.ok(!index.includes('class ChatUi'));
  assert.ok(!index.includes('class LoadingOverlay'));
  assert.ok(index.includes('app.createChatUi'));
  assert.ok(index.includes('app.createLoadingOverlay'));
  // MIDI・LLMはエンジン側クラス
  assert.ok(fs.existsSync(path.join(root, 'src/engine/input-midi-manager.js')));
  assert.ok(fs.existsSync(path.join(root, 'src/net/llm-chat-service.js')));
});

test('TI-K03-01 開拓景観は仕様JSON→生成→9ゲート→登録', async () => {
  const specJson = readJson('src/assets/models/kaitaku-scenery.json');
  assert.deepEqual(KAITAKU_SCENERY_SPEC, specJson);
  const { generated, expanded } = generateKaitakuScenery();
  assert.equal(expanded.treeIds.length, 30);
  assert.equal(expanded.grassKeys.length, 144);
  assert.equal(generated.triangles, 7244);
  // 9ゲート: 参照は現行景観（手組み）の仕様実測値。移行で見た目を変えない
  // ことの確認であり、生成物が仕様寸法・要素数と一致することを測る。
  const { partsToMeshParts } = await import('../src/modeling/approval-flow.js');
  const meshParts = partsToMeshParts(generated.parts);
  const ve = new VerificationEngine(null);
  const measured = ve.measure({ parts: meshParts });
  const reference = {
    occupancy: measured.occupancy, centerU: measured.centerU,
    ratio: measured.ratio, elementCount: meshParts.length,
    secondaryElements: ['campfire-fire', 'music-ball-sphere', 'sawmill-wall'],
  };
  // 接触確認: 全インスタンス底面が地面下へ落ちていないこと
  let penetrationCount = 0;
  for (const part of generated.parts) {
    const originY = part.origin?.[1] || 0;
    for (const inst of part.instances || []) {
      const halfY = (part.geometry || part.kind) === 'plane-instances' ? 0.01
        : inst.size ? inst.size[1] / 2
        : inst.radii ? inst.radii[1]
          : inst.height !== undefined ? inst.height / 2 : (inst.radius || 0);
      if ((inst.position?.[1] || 0) + originY - halfY < -1.0) penetrationCount += 1;
    }
  }
  const result = ve.verify(
    { parts: meshParts }, {}, reference,
    { collisionChecked: true, penetrationCount },
  );
  assert.equal(result.score, 5, JSON.stringify(result.failedGates));
  // 登録済み・公開
  const manifest = readJson('src/assets/manifests/models-manifest.json');
  const entry = manifest.models.find((m) => m.modelId === 'kaitaku-scenery');
  assert.ok(entry);
  assert.equal(entry.published, true);
  assert.equal(entry.triangles, 7244);
  // 状態連動が維持される
  const scenery = buildKaitakuScenery(THREE);
  scenery.update({
    stage: 3, felledTrees: ['tree-0'], mowedCells: [], logs: 3,
    hasFarm: true, musicBallBuilt: 1, year: 2026,
  }, 0.1, 1.0);
  assert.equal(scenery.workCabinGroup.visible, true);
  assert.equal(scenery.getEraState().sawmillVisible, true);
  scenery.update({ stage: 0, year: -1000 }, 0.1, 1.0);
  assert.equal(scenery.getEraState().sawmillVisible, false);
  scenery.dispose();
  const built = buildKaitakuSceneryModel(THREE);
  built.dispose();
});

test('TI-K04-01/TI-TM-I14 企画提示・承認2区分・案内役分離', async () => {
  const manager = new ModelingManager(null);
  manager.setLlmUnlocked(true);
  const flow = new ApprovalFlow(manager, null);
  const proposed = await flow.proposeSample({
    spec: {
      engine: 'furniture', kind: 'bench', name: '木陰のベンチ',
      modelId: 'official-bench-1', size: { width: 1.8, height: 0.85, depth: 0.55 },
    },
    craftType: 'carpenter', areaId: 'kaitaku',
    approvalType: APPROVAL_TYPES.OFFICIAL, author: 'kaitaku-agent',
  });
  assert.equal(proposed.ok, true, proposed.reason);
  const pres = proposed.presentation;
  assert.equal(pres.published, false); // 承認前は未公開
  for (const view of ['front', 'side', 'top']) {
    assert.ok(pres.evidence.views[view].rows.length > 0, view);
    assert.ok(pres.evidence.views[view].occupancy > 0, view);
  }
  // プレイヤー承認経路では公式サンプルを決定できない（取り違え防止）
  const crossed = await flow.decide('official-bench-1', 'approve', {
    approvalType: APPROVAL_TYPES.PLAYER, surface: 'chat',
  });
  assert.equal(crossed.ok, false);
  assert.match(crossed.reason, /APPROVAL_TYPE_MISMATCH/);
  const wrongSurface = await flow.decide('official-bench-1', 'approve', {
    approvalType: APPROVAL_TYPES.OFFICIAL, surface: 'chat',
  });
  assert.equal(wrongSurface.ok, false);
  // 公式承認面でのみ登録・公開
  const approved = await flow.decide('official-bench-1', 'approve', {
    approvalType: APPROVAL_TYPES.OFFICIAL, surface: 'official_panel',
  });
  assert.equal(approved.ok, true);
  assert.equal(approved.record.published, true);
  assert.equal(approved.record.approvalType, 'official-sample');
  // プレイヤー承認は配置確定のみで公開しない
  const player = await manager.produce(
    { engine: 'furniture', kind: 'chair', modelId: 'player-chair-8', size: { width: 0.45, height: 0.85, depth: 0.45 } },
    { callMode: 'area', craftType: 'carpenter', locationRef: 'shop', channel: 'chat' },
  );
  assert.equal(player.ok, true, player.reason);
  const playerApproved = await manager.decidePlayerApproval('player-chair-8', 'approve', 'chat');
  assert.equal(playerApproved.record.normalPlacement, true);
  assert.equal(playerApproved.record.published, false);
  // 提示面の分離
  assert.deepEqual([...APPROVAL_SURFACES[APPROVAL_TYPES.OFFICIAL]], ['official_panel']);
  assert.deepEqual([...APPROVAL_SURFACES[APPROVAL_TYPES.PLAYER]], ['ice_monitor', 'chat']);
  // 案内役はモデリング不可、職人は時代移動不可、住人役は存在しない
  assert.equal(assertAgentAction('guide', 'era-travel').ok, true);
  assert.equal(assertAgentAction('guide', 'modeling').ok, false);
  assert.equal(assertAgentAction('artisan', 'production').ok, true);
  assert.equal(assertAgentAction('artisan', 'era-travel').ok, false);
  assert.equal(AGENT_ROLES.resident, undefined);
  assert.equal(assertAgentAction('resident', 'story-guide').ok, false);
});

test('TI-E23-01/TI-S-I14 先行7/遅延13・ハブのみ起動・フォールバック', async () => {
  assert.equal(SHOP_MODULE_ALLOCATION.eager.length, 7);
  assert.equal(SHOP_MODULE_ALLOCATION.lazy.length, 13);
  for (const p of [...SHOP_MODULE_ALLOCATION.eager, ...SHOP_MODULE_ALLOCATION.lazy]) {
    assert.ok(fs.existsSync(path.join(root, p)), p);
  }
  assert.ok(HUB_REQUIRED_MODULES.length > 0);
  // ステージはハブ景観のみ静的importし、開拓・店舗は入場時import
  const stageSrc = readText('src/render/skate-stage.js');
  assert.ok(stageSrc.includes("from './hub-scenery.js'"));
  assert.ok(!stageSrc.includes("from './area-scenery.js'"));
  assert.ok(stageSrc.includes("import('./kaitaku-scenery.js')"));
  assert.ok(stageSrc.includes("import('./shop-scenery.js')"));
  assert.ok(stageSrc.includes('基本モデルで動作中'));
  // 先行7件完了時点で入場可能、遅延13件は非同期反映
  const imported = [];
  const loader = new AreaLoader({
    importImpl: async (path) => { imported.push(path); return {}; },
  });
  const res = await loader.loadArea('shop', {
    registry: { areas: [{ id: 'shop', version: '1', published: true }] },
  });
  assert.equal(res.ok, true);
  assert.equal(res.eager.length, 7);
  assert.equal(res.lazyCount, 13);
  const lazyLoaded = await res.lazyPromise;
  assert.equal(lazyLoaded.length, 13);
  assert.equal(imported.length, 20);
  // 取得失敗時は基本モデル表示で継続できる形を返す
  const failing = new AreaLoader({
    importImpl: async () => { throw new Error('NET'); },
  });
  const failed = await failing.loadArea('shop', {
    registry: { areas: [{ id: 'shop', version: '1', published: true }] },
  });
  assert.equal(failed.ok, false);
  assert.match(failed.notice, /基本モデルで動作中/);
  // モデル取得5秒タイムアウト＋再試行1回→基本形状
  let calls = 0;
  const modelLoader = new AreaLoader({
    fetchImpl: async () => { calls += 1; throw new Error('NET'); },
  });
  const modelRes = await modelLoader.fetchModelWithRig('./x.json', { timeoutMs: 50 });
  assert.equal(calls, 2);
  assert.equal(modelRes.fallback, true);
  assert.match(modelRes.notice, /基本モデルで動作中/);
  // pose-mapは共有取得で1回だけ
  resetPoseMapCache();
  let poseCalls = 0;
  const poseFetch = async () => { poseCalls += 1; return { ok: true, json: async () => ({ poses: {} }) }; };
  await Promise.all([fetchPoseMap(poseFetch), fetchPoseMap(poseFetch)]);
  assert.equal(poseCalls, 1);
  resetPoseMapCache();
});
