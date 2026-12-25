// アバター本体（Human Base Meshes男女・腱駆動）承認・本登録
// 2026-12-25 22:38 JST Bacon承認「歌舞伎の所作による男女別動作はこの構成で承認します」
// （評点3.5）に合わせて登録。エリア公開は別判断で全エリア未公開維持。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { solveJointAngles, forwardKinematics, transformPoint, interpolatePose } from '../src/avatar/tendon-avatar-solver.js';
import { buildAvatarBody, applyAvatarPose, AVATAR_BODY_SPEC_PATHS } from '../src/render/avatar-body-model.js';

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const male = readJson('../src/assets/models/avatar-body-male.json');
const female = readJson('../src/assets/models/avatar-body-female.json');
const defs = readJson('../src/assets/motions/intent-pose-map.json');

test('AC-A7 アバター本体本登録：男女仕様JSON・61骨・published=true・マニフェスト・全エリア未公開', () => {
  for (const [spec, parts, tris] of [[male, 76, 10228], [female, 79, 10800]]) { // 2026-12-25承認: 着物衣装・髪型へ差し替え
    assert.equal(spec.published, true, spec.id);
    assert.equal(spec.version, '2', spec.id);
    assert.equal(spec.approval.score, 3.5, spec.id);
    assert.equal(spec.bones.length, 61, spec.id);
    assert.equal(spec.parts.length, parts, spec.id);
    assert.equal(spec.objectCount, parts, spec.id);
    assert.equal(spec.triangleCount, tris, spec.id);
    assert.equal(spec.skeletalRows.length, 16);
    assert.equal(spec.expressionRows.length, 12);
    assert.equal(spec.eyeLookRows.length, 4);
    const boneNames = new Set(spec.bones.map((b) => b.name));
    for (const part of spec.parts) {
      assert.ok(boneNames.has(part.bone), `${spec.id} ${part.id} bone`);
      assert.ok(!/chasen|chawan|uchiwa|umbrella|clock|prop/i.test(part.id), `小道具なし ${part.id}`);
    }
  }
  // low上限（400オブジェクト／500,000三角形）内
  assert.ok(male.objectCount + female.objectCount <= 400);
  assert.ok(male.triangleCount + female.triangleCount <= 500000);
  const man = readJson('../src/assets/manifests/models-manifest.json');
  assert.equal(man.version, '10');
  for (const sex of ['male', 'female']) {
    const m = man.models.find((x) => x.modelId === `avatar-body-${sex}`);
    assert.ok(m && m.published === true && m.approval.score === 3.5, sex);
    assert.equal(m.definition, `src/assets/models/avatar-body-${sex}.json`);
  }
  const areas = readJson('../src/config/area-registry.json');
  assert.ok(areas.areas.every((a) => a.published === false));
});

test('AC-REG3 腱駆動解法：着物・舞台ポーズ55件適用・FK・補間・idle復帰', () => {
  const kabukiPoses = Object.entries(defs.poses).filter(([n]) => n.endsWith('_m') || n.endsWith('_f'));
  assert.equal(kabukiPoses.length, 55); // 着物41件＋舞台14件
  for (const [name, pose] of kabukiPoses) {
    const spec = name.endsWith('_m') ? male : female;
    const { world, angles } = forwardKinematics(spec, pose);
    assert.equal(Object.keys(world).length, 61, name);
    for (const a of Object.values(angles)) for (const v of a) assert.ok(Number.isFinite(v), name);
    const head = transformPoint(world, 'head', spec.bones.find((b) => b.name === 'head').joint);
    assert.ok(head.every(Number.isFinite), name);
  }
  const mid = interpolatePose(defs.poses.idle_m, defs.poses.tea_whisk_m, 0.5); // 見得ポーズは廃止
  assert.equal(mid.skeletal.length, 16);
  const solved = solveJointAngles(defs.poses.idle_f);
  assert.equal(Object.keys(solved.angles).length, 61);
});

test('AC-A7 描画接続：部品メッシュ構築とポーズ適用（THREEスタブ）', () => {
  class FakeGroup { constructor() { this.children = []; this.userData = {}; } add(m) { this.children.push(m); } }
  class FakeMesh { constructor(geo, mat) { this.geometry = geo; this.material = mat; this.userData = {}; this.matrix = { set(...v) { this.values = v; } }; } }
  class FakeGeo { setAttribute() {} setIndex() {} computeVertexNormals() {} }
  const THREE = {
    Group: FakeGroup, Mesh: FakeMesh, BufferGeometry: FakeGeo,
    BufferAttribute: class { constructor(a, n) { this.array = a; this.itemSize = n; } },
    MeshStandardMaterial: class { constructor(o) { Object.assign(this, o); } },
    Color: class { constructor(c) { this.c = c; } },
  };
  for (const [spec, idle] of [[male, 'idle_m'], [female, 'idle_f']]) {
    const group = buildAvatarBody(THREE, spec);
    assert.equal(group.children.length, spec.parts.length, spec.id);
    assert.equal(applyAvatarPose(group, defs.poses[idle]), true, spec.id);
    for (const mesh of group.children) assert.equal(mesh.matrix.values.length, 16, mesh.name);
  }
  assert.equal(AVATAR_BODY_SPEC_PATHS.male, './src/assets/models/avatar-body-male.json');
  assert.equal(AVATAR_BODY_SPEC_PATHS.female, './src/assets/models/avatar-body-female.json');
});
