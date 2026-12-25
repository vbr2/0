/**
 * アバター本体（Human Base Meshes男女・61骨リグ・腱駆動）の描画。
 * 仕様は src/assets/models/avatar-body-male.json / avatar-body-female.json。
 * 承認記録: 2026-12-25 22:38 JST Bacon承認
 * 「歌舞伎の所作による男女別動作はこの構成で承認します」（評点3.5）に合わせて本登録。
 * テクスチャなし・色分けマネキン。小道具なし（動作のみで表現）。
 * 部品単位の剛体変換（スキニング・衣装型紙・髪・頭部モーフは残工程）。
 * モデルpublished=true、エリアpublishedは未公開維持。
 */
import { forwardKinematics } from '../avatar/tendon-avatar-solver.js';

export const AVATAR_BODY_SPEC_PATHS = {
  male: './src/assets/models/avatar-body-male.json',
  female: './src/assets/models/avatar-body-female.json',
};
export const AVATAR_POSE_MAP_PATH = './src/assets/motions/intent-pose-map.json';

// 仕様JSONから部品メッシュ群（THREE.Group）を構築する。
// 頂点はバインドポーズの身体座標（X=モデル左+、Y=上、Z=正面+）。
export function buildAvatarBody(THREE, spec) {
  const group = new THREE.Group();
  group.name = spec.id;
  const meshes = [];
  for (const part of spec.parts) {
    const positions = new Float32Array(part.vertices.flat());
    const index = [];
    for (const tri of part.triangles) index.push(tri[0], tri[1], tri[2]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(part.color), roughness: 0.55 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = part.id;
    mesh.userData.bone = part.bone;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    meshes.push(mesh);
  }
  group.userData.spec = spec;
  group.userData.meshes = meshes;
  return group;
}

// 腱行列ポーズ（骨格16行＋表情12行＋眼球4行）を部品へ剛体変換で適用する。
// 変換は transformPoint と同じく joint + R・(point - bind)。
export function applyAvatarPose(group, pose) {
  const spec = group?.userData?.spec;
  if (!spec || !pose) return false;
  const { world } = forwardKinematics(spec, pose);
  for (const mesh of group.userData.meshes) {
    const w = world[mesh.userData.bone];
    if (!w) continue;
    const R = w.R;
    const t = [0, 1, 2].map((i) => w.joint[i] - (R[i][0] * w.bind[0] + R[i][1] * w.bind[1] + R[i][2] * w.bind[2]));
    mesh.matrix.set(
      R[0][0], R[0][1], R[0][2], t[0],
      R[1][0], R[1][1], R[1][2], t[1],
      R[2][0], R[2][1], R[2][2], t[2],
      0, 0, 0, 1,
    );
    mesh.matrixWorldNeedsUpdate = true;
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
