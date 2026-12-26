// 男性顎の微小辺重み是正 承認・本登録（AC-JW5〜JW6相当）
// 2026-12-27 00:16 JST Bacon承認「男性顎の微小辺重み是正試作はこの構成で承認します」
// （口・顎・頬限定の所属再配分＋局所平滑化、男女適用、評点4.5/5）
// 試作検査（辺長比 p95/最大・全142件・膝是正成果の維持）は avatar-body 側
// work/jaw-skinfix/test_jaw_skinfix.mjs（13件）で実施済み。
// 男性顎の微小辺の既知欠陥は本登録で解消し knownDefects から除去。
// 残る既知欠陥（合格扱いにしない・閾値不緩和）：
//  腱解法速度（遷移約989ms・1フレーム分92.597ms、実機未確認）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildAvatarBody, applyAvatarPose } from '../src/render/avatar-body-model.js';
import * as THREE from '../src/vendor/three/three.module.min.js';

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const male = readJson('../src/assets/models/avatar-body-male.json');
const female = readJson('../src/assets/models/avatar-body-female.json');
const specs = [male, female];

test('AC-JW5 version 6・評点4.5・published・承認記録・既知欠陥は腱解法速度のみ', () => {
  for (const spec of specs) {
    assert.equal(spec.version, '6', spec.id);
    assert.equal(spec.published, true, spec.id);
    assert.equal(spec.approval.date, '2026-12-27', spec.id);
    assert.equal(spec.approval.approver, 'Bacon', spec.id);
    assert.equal(spec.approval.score, 4.5, spec.id);
    assert.equal(spec.approval.note, '男性顎の微小辺重み是正試作はこの構成で承認', spec.id);
    assert.ok(Array.isArray(spec.knownDefects) && spec.knownDefects.length === 1, spec.id);
    assert.match(spec.knownDefects[0], /腱解法速度.*989ms.*92\.597ms/, spec.id);
    assert.ok(!spec.knownDefects.some((d) => /顎の微小辺/.test(d)), `${spec.id} 顎微小辺は解消済み`);
  }
});

test('AC-JW6 是正後重み：件数10,582・影響骨4本以内・行和≈1・不変件数・色', () => {
  for (const spec of specs) {
    assert.equal(spec.mesh.vertices.length, 10582, spec.id);
    assert.equal(spec.mesh.skinIndex.length, 10582, spec.id);
    assert.equal(spec.mesh.skinWeight.length, 10582, spec.id);
    for (let i = 0; i < 10582; i++) {
      const idx = spec.mesh.skinIndex[i], w = spec.mesh.skinWeight[i];
      assert.equal(idx.length, w.length, `${spec.id} vert ${i}`);
      assert.ok(idx.length >= 1 && idx.length <= 4, `${spec.id} vert ${i} 影響骨${idx.length}`);
      assert.ok(idx.every((b) => Number.isInteger(b) && b >= 0 && b < 61), `${spec.id} vert ${i} 骨index`);
      assert.ok(w.every((x) => Number.isFinite(x) && x >= 0), `${spec.id} vert ${i} 重み`);
      const sum = w.reduce((a, b) => a + b, 0);
      assert.ok(Math.abs(sum - 1) <= 1e-3, `${spec.id} vert ${i} 行和${sum}`);
    }
    // 頂点・骨・腱・モーフ・行列は不変
    assert.equal(spec.bones.length, 61, spec.id);
    assert.equal(spec.tendons.length, 92, spec.id);
    assert.equal(spec.morphs.length, 12, spec.id);
    assert.equal(spec.expressionRows.length, 12, spec.id);
    assert.equal(spec.eyeLookRows.length, 4, spec.id);
    assert.equal(spec.rowOrder.length, 108, spec.id);
  }
  assert.equal(male.mesh.color, '#87CEEB');
  assert.equal(female.mesh.color, '#F09199');
});

test('AC-JW6 skinBase64 top3整合・boneInfluenceVerts全骨>0', () => {
  for (const spec of specs) {
    const buf = Buffer.from(spec.mesh.skinBase64, 'base64');
    assert.equal(buf.length, 10582 * 5, `${spec.id} skinBase64長=頂点数×5`);
    for (let i = 0; i < 10582; i++) {
      const idx = spec.mesh.skinIndex[i], w = spec.mesh.skinWeight[i];
      const pairs = idx.map((b, j) => [b, w[j]]).sort((a, b) => b[1] - a[1]).slice(0, 3);
      while (pairs.length < 3) pairs.push([pairs[0][0], 0]);
      const tot = pairs.reduce((s, p) => s + p[1], 0);
      assert.equal(buf[i * 5], pairs[0][0], `${spec.id} vert ${i} 骨0`);
      assert.equal(buf[i * 5 + 1], pairs[1][0], `${spec.id} vert ${i} 骨1`);
      assert.equal(buf[i * 5 + 2], pairs[2][0], `${spec.id} vert ${i} 骨2`);
      assert.equal(buf[i * 5 + 3], Math.round((pairs[1][1] / tot) * 255), `${spec.id} vert ${i} w1`);
      assert.equal(buf[i * 5 + 4], Math.round((pairs[2][1] / tot) * 255), `${spec.id} vert ${i} w2`);
    }
    const names = spec.bones.map((b) => b.name);
    assert.equal(Object.keys(spec.boneInfluenceVerts).length, 61, spec.id);
    const cnt = {}; names.forEach((n) => { cnt[n] = 0; });
    spec.mesh.skinIndex.forEach((idx, i) => idx.forEach((b, j) => { if (spec.mesh.skinWeight[i][j] > 0.01) cnt[names[b]]++; }));
    for (const n of names) {
      assert.ok(spec.boneInfluenceVerts[n] > 0, `${spec.id} boneInfluenceVerts ${n}=${spec.boneInfluenceVerts[n]}`);
      assert.equal(spec.boneInfluenceVerts[n], cnt[n], `${spec.id} boneInfluenceVerts ${n} 再計算一致`);
    }
  }
});

test('AC-JW5/JW6 マニフェストversion 14・アバターversion 6・全エリア未公開・講談/落語/座位ポーズ適用', () => {
  const man = readJson('../src/assets/manifests/models-manifest.json');
  assert.equal(man.version, '14');
  for (const sex of ['male', 'female']) {
    const m = man.models.find((x) => x.modelId === `avatar-body-${sex}`);
    assert.ok(m && m.published === true && m.version === '6' && m.approval.score === 4.5, sex);
    assert.equal(m.approval.date, '2026-12-27', sex);
    assert.equal(m.approval.note, '男性顎の微小辺重み是正試作はこの構成で承認', sex);
    assert.equal(m.triangles, 23336, sex);
  }
  const areas = readJson('../src/config/area-registry.json');
  assert.ok(areas.areas.every((a) => a.published === false), '全エリア未公開維持');
  const defs = readJson('../src/assets/motions/intent-pose-map.json');
  assert.equal(Object.keys(defs.poses).length >= 70, true);
  for (const [spec, pose] of [[male, 'kodan_climax_m'], [female, 'rakugo_charA_f'], [male, 'idle_seated_m'], [female, 'idle_seated_f']]) {
    const group = buildAvatarBody(THREE, spec);
    assert.equal(applyAvatarPose(group, defs.poses[pose]), true, `${spec.id} ${pose}`);
    assert.ok(Array.from(group.userData.skeleton.boneMatrices).every(Number.isFinite), `${spec.id} ${pose}`);
  }
});
