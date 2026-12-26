// スケートリンク中心で男女が重なる不具合の修正（AC-SO1〜SO4相当）
// 2026-12-27 Bacon報告「スケートリンクの中心に男女キャラクターが重なっています。」
// 判別測定で確定した原因：SkinnedMesh既定 bindMode='attached' では描画時に
// bindMatrixInverse がメッシュのワールド行列の逆行列へ更新され、親グループ
// （アバター配置）の変換が相殺されて男女とも原点に描かれていた。
// 修正：avatar-body-model.js の全SkinnedMeshを bindMode='detached' とし、
// 単位行列bindを維持して親変換（位置・回転・尺度）を効かせる。
// 位相差0.22rad等の設計値、眼球色・髪・衣装（戻さない）は変更しない。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../src/vendor/three/three.module.min.js';
import { buildAvatarBody, applyAvatarPose } from '../src/render/avatar-body-model.js';

const readText = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const readJson = (rel) => JSON.parse(readText(rel));
const maleSpec = readJson('../src/assets/models/avatar-body-male.json');
const femaleSpec = readJson('../src/assets/models/avatar-body-female.json');
const poses = readJson('../src/assets/motions/intent-pose-map.json').poses;

// 実効描画頂点（シェーダと同じ合成）の重心とY範囲
function effectiveBody(body) {
  const mesh = body.userData.bodyMesh;
  body.userData.skeleton.update();
  const pos = mesh.geometry.attributes.position;
  const si = mesh.geometry.attributes.skinIndex;
  const sw = mesh.geometry.attributes.skinWeight;
  const boneMatrices = body.userData.skeleton.boneMatrices;
  const m = new THREE.Matrix4();
  const acc = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const sum = new THREE.Vector3();
  let minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const e = acc.elements; e.fill(0);
    for (let k = 0; k < 4; k++) {
      const w = sw.getComponent(i, k);
      if (!w) continue;
      const off = si.getComponent(i, k) * 16;
      for (let j = 0; j < 16; j++) e[j] += w * boneMatrices[off + j];
    }
    m.copy(mesh.matrixWorld).multiply(mesh.bindMatrixInverse).multiply(acc).multiply(mesh.bindMatrix);
    v.fromBufferAttribute(pos, i).applyMatrix4(m);
    sum.add(v);
    if (v.y < minY) minY = v.y;
    if (v.y > maxY) maxY = v.y;
  }
  return { centroid: sum.multiplyScalar(1 / pos.count), minY, maxY };
}

function placedPair(malePlace, femalePlace) {
  const scene = new THREE.Scene();
  const bodies = {};
  for (const [key, spec, pose, place] of [
    ['male', maleSpec, poses.idle_m, malePlace],
    ['female', femaleSpec, poses.idle_f, femalePlace],
  ]) {
    const body = buildAvatarBody(THREE, spec);
    applyAvatarPose(body, pose);
    const parent = new THREE.Group(); // skate-stage の avatar.mesh 相当
    parent.position.set(place.x, place.y || 0, place.z);
    parent.rotation.set(place.lean || 0, place.yaw || 0, 0);
    parent.scale.set(1, place.scaleY || 1, 1);
    parent.add(body);
    scene.add(parent);
    bodies[key] = body;
  }
  scene.updateMatrixWorld(true); // renderer.render 相当
  return { male: effectiveBody(bodies.male), female: effectiveBody(bodies.female), bodies };
}

const distXZ = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('AC-SO1 全SkinnedMeshがdetachedで、親変換後もbindMatrixInverseは単位行列', () => {
  const { bodies } = placedPair({ x: 10, z: 0 }, { x: 9.76, z: -1.42 });
  for (const body of Object.values(bodies)) {
    assert.ok(body.userData.meshes.length >= 3, '本体＋眼球2');
    for (const mesh of body.userData.meshes) {
      assert.equal(mesh.bindMode, 'detached', mesh.name);
      const e = mesh.bindMatrixInverse.elements;
      assert.ok(Math.abs(e[12]) < 1e-9 && Math.abs(e[13]) < 1e-9 && Math.abs(e[14]) < 1e-9,
        `${mesh.name} bindMatrixInverse平行移動が0`);
    }
  }
});

test('AC-SO1 スケート楕円（位相差0.22rad）で男女が別位置に分かれる', () => {
  const ellipse = (t) => ({ x: 10.0 * Math.cos(t), z: -6.5 * Math.sin(t) });
  const yaw = (t) => Math.atan2(-10.0 * Math.sin(t), -6.5 * Math.cos(t));
  for (const theta of [0, 1.0, 2.5, 4.0]) {
    const mp = { ...ellipse(theta), yaw: yaw(theta) };
    const fp = { ...ellipse(theta + 0.22), yaw: yaw(theta + 0.22) };
    const { male, female } = placedPair(mp, fp);
    const parentDist = distXZ(mp, fp);
    const centroidDist = distXZ(male.centroid, female.centroid);
    assert.ok(centroidDist > 1.0, `theta=${theta} 重心間距離 ${centroidDist.toFixed(3)}m`);
    assert.ok(Math.abs(centroidDist - parentDist) < 0.05,
      `theta=${theta} 親距離 ${parentDist.toFixed(3)} と重心距離 ${centroidDist.toFixed(3)} が一致`);
    assert.ok(distXZ(male.centroid, mp) < 0.15, `theta=${theta} 男性重心が親位置に追従`);
    assert.ok(distXZ(female.centroid, fp) < 0.15, `theta=${theta} 女性重心が親位置に追従`);
    // 原点（リンク中心）に寄っていない
    assert.ok(Math.hypot(male.centroid.x, male.centroid.z) > 5, `theta=${theta} 男性が中心にいない`);
    assert.ok(Math.hypot(female.centroid.x, female.centroid.z) > 5, `theta=${theta} 女性が中心にいない`);
  }
});

test('AC-SO2 店舗話題アンカー・開拓待機でも親変換が効く', () => {
  // 店舗 TOPIC_ANCHORS.welcome
  let r = placedPair({ x: 0.55, z: -0.20, yaw: 0 }, { x: -0.55, z: -0.20, yaw: 0 });
  assert.ok(Math.abs(distXZ(r.male.centroid, r.female.centroid) - 1.1) < 0.05, '店舗で1.1m離れる');
  assert.ok(distXZ(r.male.centroid, { x: 0.55, z: -0.20 }) < 0.15);
  assert.ok(distXZ(r.female.centroid, { x: -0.55, z: -0.20 }) < 0.15);
  // 開拓待機 spots（yaw=π）
  r = placedPair({ x: -1.2, z: 20, yaw: Math.PI }, { x: 1.2, z: 20, yaw: Math.PI });
  assert.ok(Math.abs(distXZ(r.male.centroid, r.female.centroid) - 2.4) < 0.05, '開拓で2.4m離れる');
  assert.ok(distXZ(r.male.centroid, { x: -1.2, z: 20 }) < 0.15);
  assert.ok(distXZ(r.female.centroid, { x: 1.2, z: 20 }) < 0.15);
});

test('AC-SO2 回転・尺度（低重心グライド scaleY=0.72）も親変換が効く', () => {
  const normal = placedPair({ x: 5.4, z: -5.47, yaw: 1.2 }, { x: 3.4, z: -6.06, yaw: 1.2 });
  const scaled = placedPair(
    { x: 5.4, z: -5.47, yaw: 1.2, scaleY: 0.72 },
    { x: 3.4, z: -6.06, yaw: 1.2, scaleY: 0.72 },
  );
  const hNormal = normal.male.maxY - normal.male.minY;
  const hScaled = scaled.male.maxY - scaled.male.minY;
  assert.ok(Math.abs(hScaled / hNormal - 0.72) < 0.02, `高さ比 ${hScaled / hNormal}`);
  assert.ok(distXZ(scaled.male.centroid, { x: 5.4, z: -5.47 }) < 0.15, '尺度変更後も位置追従');
});

test('AC-SO3 設計値・色・表示仕様は不変（位相差0.22rad、眼球色・髪・衣装を戻さない）', () => {
  const stage = readText('../src/render/skate-stage.js');
  assert.ok(stage.includes('phaseOffset: 0.22'), '位相差0.22rad不変');
  assert.ok(stage.includes('ellipseA = 10.0') && stage.includes('ellipseB = 6.5'), '楕円寸法不変');
  assert.equal(maleSpec.mesh.color, '#87CEEB');
  assert.equal(femaleSpec.mesh.color, '#F09199');
  for (const spec of [maleSpec, femaleSpec]) {
    assert.deepEqual(spec.display.display, ['body', 'eyeL', 'eyeR'], spec.id);
    for (const eye of spec.eyes) assert.equal(eye.color, spec.mesh.color, `${spec.id} 眼球同色`);
    assert.equal(spec.version, '6', spec.id);
  }
  const pkg = readJson('../package.json');
  assert.ok(pkg.scripts.test.includes('test/skate-center-overlap.test.js'));
});
