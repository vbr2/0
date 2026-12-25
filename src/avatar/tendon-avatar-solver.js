// 腱駆動アバター解法（本登録済み。2026-12-25 22:38 JST Bacon承認「歌舞伎の所作による男女別動作はこの構成で承認します」評点3.5に合わせて登録）
// 入力: 骨格16行＋表情12行＋眼球4行（全値0〜1）。出力: 61骨の関節角とFK変換。
// 座標: X=モデル左+, Y=上, Z=正面+。回転は [pitch(X), yaw(Y), roll(Z)] ラジアン、R=Ry*Rx*Rz。
export const SKELETAL_ROWS = ['trunkFlex','trunkTwist','headTurn','armLraise','armLbend','armRraise','armRbend','hipLflex','kneeL','ankleL','hipRflex','kneeR','ankleR','pelvisLower','freeLegLift','rotation'];
const clamp01 = (v) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));

export function solveJointAngles(pose = {}) {
  const s = (pose.skeletal || []).map(clamp01);
  while (s.length < 16) s.push(0);
  const [trunkFlex, trunkTwist, headTurn, armLraise, armLbend, armRraise, armRbend,
    hipLflex, kneeL, ankleL, hipRflex, kneeR, ankleR, pelvisLower, freeLegLift, rotation] = s;
  const ex = (pose.expressions || []).map(clamp01); while (ex.length < 12) ex.push(0);
  const eye = (pose.eyeLook || [0.5,0.5,0.5,0.5]).map(clamp01); while (eye.length < 4) eye.push(0.5);
  const a = {}; const set = (n, p=0, y=0, r=0) => { a[n] = [p, y, r]; };
  set('root', 0, rotation * Math.PI * 2, 0); set('pelvis');
  const flexDist = { spine: 0.3, abdomen: 0.3, chest: 0.25, upperChest: 0.15 };
  for (const [n, w] of Object.entries(flexDist)) set(n, trunkFlex * 1.15 * w, (trunkTwist - 0.5) * 1.2 * 0.25, 0);
  set('neck', trunkFlex * 0.15, (headTurn - 0.5) * 0.5, 0);
  set('head', trunkFlex * 0.1, (headTurn - 0.5) * 1.4, 0);
  set('jaw', ex[11] * 0.45, 0, 0);
  set('eyeL', (0.5 - eye[1]) * 0.5, (eye[0] - 0.5) * 0.7, 0);
  set('eyeR', (0.5 - eye[3]) * 0.5, (eye[2] - 0.5) * 0.7, 0);
  for (const [side, raise, bend, sgn] of [['L', armLraise, armLbend, 1], ['R', armRraise, armRbend, -1]]) {
    set('clavicle' + side, -raise * 0.25, 0, 0);
    set('upperArm' + side, -raise * 1.35, 0, -sgn * raise * 0.6);
    set('forearm' + side, -bend * 1.55, 0, 0);
    set('hand' + side, -bend * 0.4, 0, 0);
    for (const f of ['thumb','index','middle','ring','pinky'])
      [0.5, 0.3, 0.2].forEach((w, i) => set(`finger_${f}_${i+1}${side}`, -bend * 0.6 * w, 0, 0));
  }
  for (const [side, hip, knee, ankle] of [['L', hipLflex, kneeL, ankleL], ['R', hipRflex, kneeR, ankleR]]) {
    const lift = side === 'R' ? freeLegLift : 0;
    set('thigh' + side, -hip * 1.6 - pelvisLower * 0.7 - lift * 1.2, 0, 0);
    set('shin' + side, knee * 2.2 + pelvisLower * 1.0 + lift * 0.6, 0, 0);
    set('foot' + side, (ankle - 0.1) * 1.0, 0, 0);
    set('toeBase' + side, ankle * 0.3, 0, 0);
    set('toeMid' + side, ankle * 0.2, 0, 0);
    set('toeTip' + side, ankle * 0.1, 0, 0);
  }
  return { angles: a, rootOffsetY: -pelvisLower * 0.34, expressions: ex, eyeLook: eye };
}

function matMul(A, B) { const C = Array.from({length:3}, () => [0,0,0]);
  for (let i=0;i<3;i++) for (let j=0;j<3;j++) for (let k=0;k<3;k++) C[i][j] += A[i][k]*B[k][j]; return C; }
function rotMat([p, y, r]) {
  const Rx = [[1,0,0],[0,Math.cos(p),-Math.sin(p)],[0,Math.sin(p),Math.cos(p)]];
  const Ry = [[Math.cos(y),0,Math.sin(y)],[0,1,0],[-Math.sin(y),0,Math.cos(y)]];
  const Rz = [[Math.cos(r),-Math.sin(r),0],[Math.sin(r),Math.cos(r),0],[0,0,1]];
  return matMul(Ry, matMul(Rx, Rz));
}
const applyMat = (M, v) => M.map(row => row[0]*v[0] + row[1]*v[1] + row[2]*v[2]);

// spec.bones（親子・関節座標）とポーズから各骨のワールド変換 {R, jointWorld, bindJoint} を返す
export function forwardKinematics(spec, pose) {
  const { angles, rootOffsetY, expressions, eyeLook } = solveJointAngles(pose);
  const world = {};
  for (const bone of spec.bones) {
    const local = rotMat(angles[bone.name] || [0,0,0]);
    if (!bone.parent) { world[bone.name] = { R: local, joint: [bone.joint[0], bone.joint[1] + rootOffsetY, bone.joint[2]], bind: bone.joint }; continue; }
    const parent = world[bone.parent];
    const parentBone = spec.bones.find(b => b.name === bone.parent);
    const rel = bone.joint.map((v, i) => v - parentBone.joint[i]);
    const off = applyMat(parent.R, rel);
    world[bone.name] = { R: matMul(parent.R, local),
      joint: parent.joint.map((v, i) => v + off[i]), bind: bone.joint };
  }
  return { world, angles, expressions, eyeLook };
}

export function transformPoint(world, boneName, point) {
  const w = world[boneName];
  const rel = point.map((v, i) => v - w.bind[i]);
  const rot = applyMat(w.R, rel);
  return w.joint.map((v, i) => v + rot[i]);
}

export function interpolatePose(a, b, t) {
  const mix = (x = [], y = [], def = 0) => Array.from({ length: Math.max(x.length, y.length) },
    (_, i) => (x[i] ?? def) + ((y[i] ?? def) - (x[i] ?? def)) * t);
  return { skeletal: mix(a.skeletal, b.skeletal), expressions: mix(a.expressions, b.expressions),
           eyeLook: mix(a.eyeLook, b.eyeLook, 0.5) };
}
