/**
 * アバター本体（標準ベース男女・61骨・腱駆動）の描画。
 * 仕様は src/assets/models/avatar-body-male.json / avatar-body-female.json。
 * 承認記録: 2026-12-26 23:30 JST Bacon承認
 * 「人物モデルRealistic復帰試作はこの構成で承認します」（評点4.0）により本登録。
 * Human Base Meshes Realistic全身無加工・衣装なし・全身単色（男性空色 #87CEEB／女性桃色 #F09199、眼球も同色）。
 * 腱目録92本＋表情モーフ12種＋眼球4行＋スキニング。テクスチャ/UV/模様なし。
 * 衣装資産（着物・帯・袴/お太鼓・髪）は仕様JSONに保持し、display仕様により表示しない。
 * モデルpublished=true、エリアは2026-12-27に全エリア公開。
 */
import { buildDofs, solvePose, poseRows } from '../avatar/tendon-avatar-solver.js';

export const AVATAR_BODY_SPEC_PATHS = {
  male: './src/assets/models/avatar-body-male.json',
  female: './src/assets/models/avatar-body-female.json',
};
export const AVATAR_POSE_MAP_PATH = './src/assets/motions/intent-pose-map.json';

function skinnedGeometry(THREE, vertices, triangles, skinIndex, skinWeight) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vertices.flat()), 3));
  const idx = new Uint16Array(vertices.length * 4);
  const wgt = new Float32Array(vertices.length * 4);
  for (let i = 0; i < vertices.length; i++) {
    const si = skinIndex[i] || [0], sw = skinWeight[i] || [1];
    for (let k = 0; k < 4; k++) { idx[i * 4 + k] = si[k] ?? si[0] ?? 0; wgt[i * 4 + k] = sw[k] ?? 0; }
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(wgt, 4));
  const index = [];
  for (const tri of triangles) index.push(tri[0], tri[1], tri[2]);
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

// 仕様JSONからSkinnedMesh群（THREE.Group）を構築する。
// 頂点はバインドポーズの身体座標（X=モデル左+、Y=上、Z=正面+）。
// 骨行列は解法のFK変換 [R | joint - R・bind] をそのまま与えるため、
// Skeletonは単位行列でバインドし、applyAvatarPoseでbone.matrixWorldへ直接設定する。
// bindModeは必ず'detached'にする。既定の'attached'では描画時に
// bindMatrixInverseがメッシュのワールド行列の逆行列へ更新され、親グループ
// （アバター配置：楕円軌道・店舗回遊・開拓待機の位置/回転/尺度）の変換が
// 相殺されて男女とも原点に重なって描かれる（2026-12-27判別測定で確定）。
// 'detached'では単位行列bindが維持され、親変換がそのまま効く。
export function buildAvatarBody(THREE, spec) {
  const group = new THREE.Group();
  group.name = spec.id;
  const bones = spec.bones.map((b) => {
    const bone = new THREE.Bone();
    bone.name = b.name;
    bone.matrixAutoUpdate = false;
    return bone;
  });
  const skeleton = new THREE.Skeleton(bones);
  const meshes = [];
  const addMesh = (geo, color, name) => {
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.55 });
    const mesh = new THREE.SkinnedMesh(geo, mat);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.bindMode = 'detached'; // 親変換の相殺防止（上記コメント参照）
    mesh.bind(skeleton, new THREE.Matrix4());
    group.add(mesh);
    meshes.push(mesh);
    return mesh;
  };
  // 本体（表情モーフ12種付き）
  const bodyGeo = skinnedGeometry(THREE, spec.mesh.vertices, spec.mesh.triangles,
    spec.mesh.skinIndex, spec.mesh.skinWeight);
  if (Array.isArray(spec.morphs) && spec.morphs.length) {
    bodyGeo.morphAttributes.position = spec.morphs.map((morph) => {
      const arr = new Float32Array(spec.mesh.vertices.length * 3);
      morph.indices.forEach((vi, k) => {
        const d = morph.deltas[k] || [0, 0, 0];
        arr[vi * 3] = d[0]; arr[vi * 3 + 1] = d[1]; arr[vi * 3 + 2] = d[2];
      });
      return new THREE.BufferAttribute(arr, 3);
    });
    bodyGeo.morphTargetsRelative = true;
  }
  const bodyMesh = addMesh(bodyGeo, spec.mesh.color, spec.id + '-body');
  // 眼球（eyeL/eyeR骨へ剛体追従）
  const boneIndex = Object.fromEntries(spec.bones.map((b, i) => [b.name, i]));
  for (const eye of spec.eyes || []) {
    const si = eye.vertices.map(() => [boneIndex[eye.bone] ?? 0]);
    const sw = eye.vertices.map(() => [1]);
    addMesh(skinnedGeometry(THREE, eye.vertices, eye.triangles, si, sw), eye.color, eye.id);
  }
  // 衣装・髪型：display仕様で表示対象に含まれる場合のみ表示する
  // （Realistic復帰登録では衣装なし。資産は削除せず保持する）
  const showCostume = !spec.display || (spec.display.display || []).includes('costume');
  for (const part of showCostume ? (spec.costume || []) : []) {
    addMesh(skinnedGeometry(THREE, part.vertices, part.triangles, part.skinIndex, part.skinWeight),
      part.color, part.id);
  }
  group.userData.spec = spec;
  group.userData.meshes = meshes;
  group.userData.bodyMesh = bodyMesh;
  group.userData.bones = bones;
  group.userData.skeleton = skeleton;
  group.userData.dofs = buildDofs();
  group.userData.q = null;
  group.userData.poseCache = new Map();
  return group;
}

// 全108行ポーズ（腱92＋表情12＋眼球4）をSkinnedMeshへ適用する。
// 関節角度は腱長逆算で解き、同一ポーズはキャッシュする（解法は1ポーズ数百ms級のため）。
export function applyAvatarPose(group, pose) {
  const spec = group?.userData?.spec;
  if (!spec || !pose) return false;
  const sex = spec.sex || 'male';
  const rows = poseRows(pose, sex);
  const key = rows.map((v) => v.toFixed(3)).join(',') + '|' + (pose.rootOffsetY || 0) + '|' + (pose.rootYaw || 0);
  let solved = group.userData.poseCache.get(key);
  if (!solved) {
    solved = solvePose(spec, pose, sex, group.userData.q, group.userData.dofs);
    if (group.userData.poseCache.size > 256) group.userData.poseCache.clear();
    group.userData.poseCache.set(key, solved);
  }
  group.userData.q = solved.q;
  spec.bones.forEach((boneDef, i) => {
    const w = solved.world[boneDef.name];
    const bone = group.userData.bones[i];
    if (!w || !bone) return;
    const R = w.R;
    const t = [0, 1, 2].map((r) => w.joint[r] - (R[r][0] * w.bind[0] + R[r][1] * w.bind[1] + R[r][2] * w.bind[2]));
    bone.matrixWorld.set(
      R[0][0], R[0][1], R[0][2], t[0],
      R[1][0], R[1][1], R[1][2], t[1],
      R[2][0], R[2][1], R[2][2], t[2],
      0, 0, 0, 1,
    );
  });
  group.userData.skeleton.update();
  const bodyMesh = group.userData.bodyMesh;
  if (bodyMesh?.morphTargetInfluences) {
    solved.expressions.forEach((v, i) => { bodyMesh.morphTargetInfluences[i] = v; });
  }
  return true;
}

// 仕様JSONとポーズ定義を取得して男女アバターを構築し、男女別idleを適用する。
// 取得失敗時は null を返し、呼び出し側は簡易アバター表示を維持する。
export async function loadAvatarBodies(THREE, fetchFn = globalThis.fetch) {
  if (typeof fetchFn !== 'function') return null;
  const fetchJson = async (path) => {
    const res = await fetchFn(path, { cache: 'no-cache' });
    if (!res.ok) throw new Error(path);
    return res.json();
  };
  const [maleSpec, femaleSpec, poseMap] = await Promise.all([
    fetchJson(AVATAR_BODY_SPEC_PATHS.male),
    fetchJson(AVATAR_BODY_SPEC_PATHS.female),
    fetchJson(AVATAR_POSE_MAP_PATH).catch(() => null),
  ]);
  const male = buildAvatarBody(THREE, maleSpec);
  const female = buildAvatarBody(THREE, femaleSpec);
  const poses = poseMap?.poses || {};
  if (poses.idle_m) applyAvatarPose(male, poses.idle_m);
  if (poses.idle_f) applyAvatarPose(female, poses.idle_f);
  return { male, female, poses };
}
