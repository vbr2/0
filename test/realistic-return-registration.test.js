// 人物モデルRealistic復帰・衣装なし・全身カラー・腱駆動 承認・本登録
// 2026-12-26 23:30 JST Bacon承認「人物モデルRealistic復帰試作はこの構成で承認します」（評点4.0）
// 既知欠陥（合格扱いにしない・閾値不緩和）：
//  女性座位の膝スキニング辺長比最大6.4044（基準3.0以下、3.0超え93件）、男性care_offer 3.0073
//  → 2026-12-26 膝スキニング重み是正承認登録（version 5・評点4.5）で解消。残る既知欠陥は男性顎の微小辺（静止長0.13mm、該当分15件、最大11.3662）と腱解法速度（下記）
//  腱解法速度（遷移約989ms、1フレーム分92.597ms、スキニングのみ4.490ms、実機未確認）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildAvatarBody, applyAvatarPose } from '../src/render/avatar-body-model.js';
import * as THREE from '../src/vendor/three/three.module.min.js';

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const male = readJson('../src/assets/models/avatar-body-male.json');
const female = readJson('../src/assets/models/avatar-body-female.json');
const defs = readJson('../src/assets/motions/intent-pose-map.json');

test('AC-HR1 Realistic全身・衣装なし・全身単色（眼球も同色）・衣装資産保持', () => {
  for (const [spec, color, costumeCount] of [[male, '#87CEEB', 22], [female, '#F09199', 24]]) {
    assert.equal(spec.version, '6', spec.id); // 2026-12-27 男性顎の微小辺重み是正承認登録（評点4.5）で更新
    assert.equal(spec.published, true, spec.id);
    assert.equal(spec.approval.score, 4.5, spec.id); // 2026-12-27 男性顎の微小辺重み是正承認登録（評点4.5）で更新
    assert.match(spec.baseMesh, /_realistic$/, spec.id);
    assert.equal(spec.baseVertexCount, 10582, spec.id);
    assert.equal(spec.basePolygonCount, 10590, spec.id);
    assert.equal(spec.mesh.color, color, spec.id);
    assert.ok(spec.eyes.every((e) => e.color === color), `${spec.id} 眼球も同色`);
    assert.deepEqual(spec.display.display, ['body', 'eyeL', 'eyeR'], spec.id);
    assert.ok(spec.display.excluded.includes('costume'), spec.id);
    assert.equal(spec.display.texture, null); assert.equal(spec.display.uv, null); assert.equal(spec.display.pattern, null);
    assert.equal(spec.costume.length, costumeCount, `${spec.id} 衣装資産は削除せず保持`);
    assert.equal(spec.display.displayTriangleCount, 23336, spec.id);
    const group = buildAvatarBody(THREE, spec);
    assert.equal(group.userData.meshes.length, 3, `${spec.id} 表示は全身＋眼球2件のみ`);
    const colors = new Set(group.userData.meshes.map((m) => `#${m.material.color.getHexString().toUpperCase()}`));
    assert.deepEqual([...colors], [color], `${spec.id} 表示色は1色のみ`);
    assert.ok(group.userData.meshes.every((m) => !/kimono|hair|obi|hakama|otaiko/i.test(m.name)), spec.id);
  }
});

test('AC-HR2 腱駆動不変：61骨・腱92・全108行・ポーズ70件・楽譜35件', () => {
  for (const spec of [male, female]) {
    assert.equal(spec.bones.length, 61, spec.id);
    assert.equal(spec.tendons.length, 92, spec.id);
    assert.equal(spec.expressionRows.length, 12, spec.id);
    assert.equal(spec.eyeLookRows.length, 4, spec.id);
    assert.equal(spec.rowOrder.length, 108, spec.id);
    assert.equal(spec.morphs.length, 12, spec.id);
  }
  assert.match(female.jointMeasurement, /女性直接実測|直接実測/);
  assert.equal(Object.keys(defs.poses).length, 70);
  assert.equal(defs.rowCount, 108);
  const mm = readJson('../src/assets/motions/motion-musicxml-manifest.json');
  const scores = Object.values(mm.categories).flatMap((c) => c.scores);
  assert.equal(scores.length, 35);
  for (const [spec, idle] of [[male, 'idle_m'], [female, 'idle_f']]) {
    const group = buildAvatarBody(THREE, spec);
    assert.equal(applyAvatarPose(group, defs.poses[idle]), true, spec.id);
    assert.ok(Array.from(group.userData.skeleton.boneMatrices).every(Number.isFinite), spec.id);
  }
});

test('AC-HR4 マニフェストversion 14・モデルpublished=true・全エリア未公開', () => {
  const man = readJson('../src/assets/manifests/models-manifest.json');
  assert.equal(man.version, '14'); // 2026-12-27 男性顎の微小辺重み是正承認登録（評点4.5）で更新
  for (const sex of ['male', 'female']) {
    const m = man.models.find((x) => x.modelId === `avatar-body-${sex}`);
    assert.ok(m && m.published === true && m.version === '6' && m.approval.score === 4.5, sex); // 2026-12-27 男性顎の微小辺重み是正承認登録（評点4.5）で更新
    assert.equal(m.triangles, 23336, sex);
  }
  const areas = readJson('../src/config/area-registry.json');
  assert.ok(areas.areas.every((a) => a.published === false), '全エリア未公開維持');
});
