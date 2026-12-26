// アバター本体（標準ベース男女・腱駆動）承認・本登録
// 2026-12-26 09:29 JST Bacon承認「規約改訂に基づく腱駆動作り直しはこの構成で承認します」
// （評点3.5）により本登録。エリア公開は別判断で全エリア未公開維持。
// 旧期待値（部品76/79・骨格16行・manifest v10）は本登録に合わせて更新。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildDofs, solvePose, poseRows, interpolatePose, transformPoint } from '../src/avatar/tendon-avatar-solver.js';
import { buildAvatarBody, applyAvatarPose, AVATAR_BODY_SPEC_PATHS } from '../src/render/avatar-body-model.js';
import * as THREE from '../src/vendor/three/three.module.min.js';

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const male = readJson('../src/assets/models/avatar-body-male.json');
const female = readJson('../src/assets/models/avatar-body-female.json');
const defs = readJson('../src/assets/motions/intent-pose-map.json');

test('AC-REG4 標準ベース本登録：男女仕様・61骨・腱92・モーフ12・published=true・マニフェスト・全エリア未公開', () => {
  for (const [spec, objects, tris] of [[male, 25, 34352], [female, 27, 37700]]) {
    assert.equal(spec.published, true, spec.id);
    assert.equal(spec.version, '6', spec.id); // 2026-12-27 男性顎の微小辺重み是正承認登録で5→6
    assert.equal(spec.approval.score, 4.5, spec.id); // 男性顎の微小辺重み是正評点4.5
    assert.equal(spec.bones.length, 61, spec.id);
    assert.equal(spec.tendons.length, 92, spec.id);
    assert.equal(spec.morphs.length, 12, spec.id);
    assert.equal(spec.expressionRows.length, 12);
    assert.equal(spec.eyeLookRows.length, 4);
    assert.equal(spec.rowOrder.length, 108);
    assert.equal(spec.objectCount, objects, spec.id);
    assert.equal(spec.triangleCount, tris, spec.id);
    for (const part of spec.costume) {
      assert.ok(!/chasen|chawan|uchiwa|umbrella|clock|prop|kumadori|wig/i.test(part.id), `小道具・隈取・鬘なし ${part.id}`);
    }
    // ウェイト和=1
    for (let i = 0; i < spec.mesh.skinWeight.length; i += 997) {
      const sum = spec.mesh.skinWeight[i].reduce((a, b) => a + b, 0);
      assert.ok(Math.abs(sum - 1) < 0.01, `${spec.id} weight ${i}`);
    }
  }
  assert.ok(male.objectCount + female.objectCount <= 400);
  assert.ok(male.triangleCount + female.triangleCount <= 500000);
  const man = readJson('../src/assets/manifests/models-manifest.json');
  assert.equal(man.version, '14'); // 男性顎の微小辺重み是正登録で13→14
  for (const sex of ['male', 'female']) {
    const m = man.models.find((x) => x.modelId === `avatar-body-${sex}`);
    assert.ok(m && m.published === true && m.approval.score === 4.5 && m.version === '6', sex); // 2026-12-27 男性顎の微小辺重み是正承認登録（評点4.5）で更新
    assert.equal(m.definition, `src/assets/models/avatar-body-${sex}.json`);
  }
  const areas = readJson('../src/config/area-registry.json');
  assert.ok(areas.areas.every((a) => a.published === false));
});

test('AC-REG4 腱長逆算解法：代表ポーズ適用・FK・補間', () => {
  const dofs = buildDofs();
  for (const [spec, sex, names] of [
    [male, 'male', ['idle_m', 'tea_whisk_m', 'kodan_climax_m']],
    [female, 'female', ['idle_f', 'tea_sip_f', 'rakugo_ochi_f']],
  ]) {
    let q = null;
    for (const name of names) {
      const solved = solvePose(spec, defs.poses[name], sex, q, dofs);
      q = solved.q;
      assert.equal(Object.keys(solved.world).length, 61, name);
      assert.equal(solved.rows.length, 108, name);
      assert.ok(Number.isFinite(solved.residualRms), name);
      const headBone = spec.bones.find((b) => b.name === 'head');
      const head = transformPoint(solved.world, 'head', headBone.head);
      assert.ok(head.every(Number.isFinite), name);
    }
  }
  const mid = interpolatePose(defs.poses.idle_m, defs.poses.tea_whisk_m, 0.5, 'male');
  assert.equal(mid.rows.length, 108);
  assert.equal(poseRows(defs.poses.idle_f, 'female').length, 108);
});

test('AC-REG4 描画接続：SkinnedMesh構築とポーズ適用（実THREE）', () => {
  for (const [spec, idle] of [[male, 'idle_m'], [female, 'idle_f']]) {
    const group = buildAvatarBody(THREE, spec);
    assert.equal(group.userData.meshes.length, 3, spec.id); // 衣装なし表示：全身＋眼球2件（衣装資産は保持）
    assert.ok(group.userData.meshes.every((m) => m.isSkinnedMesh), spec.id);
    assert.equal(group.userData.bones.length, 61, spec.id);
    assert.equal(group.userData.bodyMesh.morphTargetInfluences.length, 12, spec.id);
    assert.equal(applyAvatarPose(group, defs.poses[idle]), true, spec.id);
    assert.ok(Array.from(group.userData.skeleton.boneMatrices).every(Number.isFinite), spec.id);
  }
  assert.equal(AVATAR_BODY_SPEC_PATHS.male, './src/assets/models/avatar-body-male.json');
  assert.equal(AVATAR_BODY_SPEC_PATHS.female, './src/assets/models/avatar-body-female.json');
});

test('AC-REG5 ポーズ70件全108行・MusicXML全35楽譜対応', () => {
  assert.equal(defs.version, 7);
  assert.equal(Object.keys(defs.poses).length, 70);
  assert.equal(defs.rowCount, 108);
  const mm = readJson('../src/assets/motions/motion-musicxml-manifest.json');
  assert.equal(mm.published, true);
  const scores = Object.values(mm.categories).flatMap((c) => c.scores);
  assert.equal(scores.length, 35);
  assert.equal(new Set(scores).size, 35);
  for (const name of scores) {
    const xml = readFileSync(new URL(`../src/assets/scores/${name}.musicxml`, import.meta.url), 'utf8');
    assert.ok(xml.includes('<score-partwise'), name);
    for (const m of xml.matchAll(/<text>([^<]+)<\/text>/g)) {
      assert.ok(defs.poses[m[1]], `${name} pose ${m[1]}`);
    }
  }
});
