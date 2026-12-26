// 腱解法高速化（本登録。2026-12-27 Bacon指示「3Dモデリング規約をコマ送りに
// 変更せずに腱解法高速化してください」、要件定義書第35章 AC-TS5〜TS6）
// 3Dモデリング設計規約の再生定義「フレーム間の補間は行列の値のまま行う」は
// 変更しない（コマ送り改訂は不採用）。補間した腱行列値から毎フレーム解く。
// 従来解法と同一の数学的定義（非対称残差0.03倍、可動域クランプ、
// DIP=PIP×0.66連動、正則化lambda=0.1、Gauss-Newton最大14反復、
// 直線探索ステップ半減最大6回、収束条件）を保ち、計算方法だけを置換する:
//   - 親骨・腱経路・指連動・疎パターンの索引事前計算
//   - 型付き配列と作業領域の再利用（反復中の割り当てなし）
//   - 数値微分ヤコビアン -> 解析ヤコビアン（疎）
//   - Gauss-Jordan法 -> Cholesky分解（正規行列は対称正定値）
// 近似（反復削減・ヤコビアン再利用・部位別更新・事前計算キャッシュ）は
// 採用していない。入力は腱ごとの収縮量0〜1のみ。関節角度は腱の長さから
// 逆算する。座標 X=モデル左+, Y=上, Z=正面+。回転 [pitch(X),yaw(Y),roll(Z)]、
// R=Ry*Rx*Rz。
// 自由度定義 buildDofs と他機能（MediaPipeランドマーク変換、音階伸縮率、
// 部位編集、腱較正、FK、poseRows、interpolatePose、solvePose）は
// tendon-avatar-solver.js に残す（本モジュールへは移さない。循環参照回避と
// 定義の二重管理回避のため buildDofs はここに複製しない）。
// 前提: qInit は可動域内かつDIP連動射影済み（ゼロ姿勢または前回解。補間再生の
// 使い方と同じ）。この範囲では従来解法と同一の残差関数を解く。
// 既知欠陥（閾値を緩めない）: 最悪ポーズ tea_lift_f 女性で従来解との
// 指先位置差19.116mm（残差はほぼ等しい）、2体合計1フレーム分の最大時間が
// 8msを超える回がある、実機（iPhone SE 3・Fire HD 10）未確認。
// 詳細は設計書02〜05の本登録章と報告_腱解法高速化試作_20261227.md。
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const clamp01 = v => clamp(Number.isFinite(v) ? v : 0, 0, 1);

export function createFastSolver(spec, dofs) {
  const nb = spec.bones.length, nd = dofs.length, nt = spec.tendons.length;
  const boneIdx = new Map(spec.bones.map((b, i) => [b.name, i]));
  const parent = new Int32Array(nb).fill(-1);
  const head = new Float64Array(nb * 3), relHead = new Float64Array(nb * 3);
  spec.bones.forEach((b, i) => {
    head.set(b.head, i * 3);
    if (b.parent) {
      parent[i] = boneIdx.get(b.parent);
      const ph = spec.bones[parent[i]].head;
      relHead[i * 3] = b.head[0] - ph[0]; relHead[i * 3 + 1] = b.head[1] - ph[1]; relHead[i * 3 + 2] = b.head[2] - ph[2];
    }
  });
  // 親が子より前に来る順序（現行FKと同じ前提を検証してから使う）
  const order = [];
  { const done = new Uint8Array(nb); let progress = true;
    while (order.length < nb && progress) { progress = false;
      for (let i = 0; i < nb; i++) if (!done[i] && (parent[i] < 0 || done[parent[i]])) { done[i] = 1; order.push(i); progress = true; } }
    if (order.length !== nb) throw new Error('骨の親子関係が循環している'); }
  // 祖先判定 anc[a*nb+b]=1 <=> a は b の祖先または b 自身
  const anc = new Uint8Array(nb * nb);
  for (let b = 0; b < nb; b++) for (let a = b; a >= 0; a = parent[a]) anc[a * nb + b] = 1;

  const dofBone = new Int32Array(nd), dofAxis = new Int32Array(nd);
  const lo = new Float64Array(nd), hi = new Float64Array(nd);
  dofs.forEach((d, j) => { dofBone[j] = boneIdx.get(d.bone); dofAxis[j] = d.axis; lo[j] = d.lo; hi[j] = d.hi; });
  const dofOf = new Map(dofs.map((d, j) => [d.bone + ':' + d.axis, j]));
  // DIP連動: DIP自由度は従属（列は0）、PIP列へ0.66×DIP微分を加算する
  const isDip = new Uint8Array(nd), pipToDip = new Int32Array(nd).fill(-1);
  for (const s of 'LR') for (const f of ['index', 'middle', 'ring', 'pinky']) {
    const pip = dofOf.get(`finger_${f}_2${s}:2`), dip = dofOf.get(`finger_${f}_3${s}:2`);
    isDip[dip] = 1; pipToDip[pip] = dip;
  }

  // 腱経路点（起始・誘導点・停止点）を平坦化
  const tPointStart = new Int32Array(nt + 1);
  const pointBoneList = [], pointOffList = [];
  spec.tendons.forEach((t, ti) => {
    tPointStart[ti] = pointBoneList.length;
    for (const [bone, off] of [t.origin, ...t.guides, t.insertion]) {
      pointBoneList.push(boneIdx.get(bone)); pointOffList.push(off[0], off[1], off[2]);
    }
  });
  tPointStart[nt] = pointBoneList.length;
  const nPts = pointBoneList.length;
  const pointBone = Int32Array.from(pointBoneList), pointOff = Float64Array.from(pointOffList);

  // 疎パターン: 腱ごとに関係する自由度と、その自由度の骨の子孫にある経路点一覧
  const patStart = new Int32Array(nt + 1);
  const patDofList = [], entryPtStartList = [0], entryPtList = [];
  const entryDipPtStartList = [0], entryDipPtList = [];
  for (let ti = 0; ti < nt; ti++) {
    patStart[ti] = patDofList.length;
    const p0 = tPointStart[ti], p1 = tPointStart[ti + 1];
    for (let j = 0; j < nd; j++) {
      if (isDip[j]) continue;
      const pts = [];
      for (let k = p0; k < p1; k++) if (anc[dofBone[j] * nb + pointBone[k]]) pts.push(k);
      if (!pts.length) continue;
      patDofList.push(j);
      for (const k of pts) entryPtList.push(k);
      entryPtStartList.push(entryPtList.length);
      const dip = pipToDip[j];
      if (dip >= 0) for (let k = p0; k < p1; k++)
        if (anc[dofBone[dip] * nb + pointBone[k]]) entryDipPtList.push(k);
      entryDipPtStartList.push(entryDipPtList.length);
    }
  }
  patStart[nt] = patDofList.length;
  const nPat = patDofList.length;
  const patDof = Int32Array.from(patDofList);
  const entryPtStart = Int32Array.from(entryPtStartList), entryPt = Int32Array.from(entryPtList);
  const entryDipPtStart = Int32Array.from(entryDipPtStartList), entryDipPt = Int32Array.from(entryDipPtList);

  const natural = new Float64Array(nt), shortening = new Float64Array(nt), bindC = new Float64Array(nt);
  spec.tendons.forEach((t, i) => { natural[i] = t.naturalLength; shortening[i] = t.maxShortening; bindC[i] = t.bindContraction; });

  // 作業領域（再利用。反復中の割り当てなし）
  const angles = new Float64Array(nb * 3), R = new Float64Array(nb * 9), joint = new Float64Array(nb * 3);
  const omega = new Float64Array(nd * 3);
  const pts = new Float64Array(nPts * 3), grads = new Float64Array(nPts * 3);
  const lengths = new Float64Array(nt), factor = new Float64Array(nt);
  const jac = new Float64Array(nPat);
  const A = new Float64Array(nd * nd), g = new Float64Array(nd), dq = new Float64Array(nd);
  const q = new Float64Array(nd), qPrior = new Float64Array(nd), qn = new Float64Array(nd);
  const r = new Float64Array(nt), rn = new Float64Array(nt), target = new Float64Array(nt);
  const chol = new Float64Array(nd * nd), rhs = new Float64Array(nd);

  function fk(qq, rootYaw = 0, offsetY = 0) {
    angles.fill(0);
    for (let j = 0; j < nd; j++) angles[dofBone[j] * 3 + dofAxis[j]] = clamp(qq[j], lo[j], hi[j]);
    const cy0 = Math.cos(rootYaw), sy0 = Math.sin(rootYaw);
    for (const i of order) {
      const p = angles[i * 3], y = angles[i * 3 + 1], rr = angles[i * 3 + 2];
      // 局所回転 Ry*Rx*Rz（展開形）
      let l00, l01, l02, l10, l11, l12, l20, l21, l22;
      if (p === 0 && y === 0 && rr === 0) { l00 = 1; l01 = 0; l02 = 0; l10 = 0; l11 = 1; l12 = 0; l20 = 0; l21 = 0; l22 = 1; }
      else {
        const cp = Math.cos(p), sp = Math.sin(p), cy = Math.cos(y), sy = Math.sin(y), cr = Math.cos(rr), sr = Math.sin(rr);
        l00 = cy * cr + sy * sp * sr; l01 = -cy * sr + sy * sp * cr; l02 = sy * cp;
        l10 = cp * sr; l11 = cp * cr; l12 = -sp;
        l20 = -sy * cr + cy * sp * sr; l21 = sy * sr + cy * sp * cr; l22 = cy * cp;
      }
      const o = i * 9, jo = i * 3, par = parent[i];
      if (par < 0) {
        // R = Ry(rootYaw) * Rlocal
        R[o] = cy0 * l00 + sy0 * l20; R[o + 1] = cy0 * l01 + sy0 * l21; R[o + 2] = cy0 * l02 + sy0 * l22;
        R[o + 3] = l10; R[o + 4] = l11; R[o + 5] = l12;
        R[o + 6] = -sy0 * l00 + cy0 * l20; R[o + 7] = -sy0 * l01 + cy0 * l21; R[o + 8] = -sy0 * l02 + cy0 * l22;
        joint[jo] = head[jo]; joint[jo + 1] = head[jo + 1] + offsetY; joint[jo + 2] = head[jo + 2];
      } else {
        const po = par * 9, pjo = par * 3;
        const a00 = R[po], a01 = R[po + 1], a02 = R[po + 2], a10 = R[po + 3], a11 = R[po + 4], a12 = R[po + 5], a20 = R[po + 6], a21 = R[po + 7], a22 = R[po + 8];
        R[o] = a00 * l00 + a01 * l10 + a02 * l20; R[o + 1] = a00 * l01 + a01 * l11 + a02 * l21; R[o + 2] = a00 * l02 + a01 * l12 + a02 * l22;
        R[o + 3] = a10 * l00 + a11 * l10 + a12 * l20; R[o + 4] = a10 * l01 + a11 * l11 + a12 * l21; R[o + 5] = a10 * l02 + a11 * l12 + a12 * l22;
        R[o + 6] = a20 * l00 + a21 * l10 + a22 * l20; R[o + 7] = a20 * l01 + a21 * l11 + a22 * l21; R[o + 8] = a20 * l02 + a21 * l12 + a22 * l22;
        const dx = relHead[jo], dy = relHead[jo + 1], dz = relHead[jo + 2];
        joint[jo] = joint[pjo] + a00 * dx + a01 * dy + a02 * dz;
        joint[jo + 1] = joint[pjo + 1] + a10 * dx + a11 * dy + a12 * dz;
        joint[jo + 2] = joint[pjo + 2] + a20 * dx + a21 * dy + a22 * dz;
      }
    }
  }

  function computePointsAndLengths() {
    for (let k = 0; k < nPts; k++) {
      const b = pointBone[k], o = b * 9, jo = b * 3, ko = k * 3;
      const dx = pointOff[ko], dy = pointOff[ko + 1], dz = pointOff[ko + 2];
      pts[ko] = joint[jo] + R[o] * dx + R[o + 1] * dy + R[o + 2] * dz;
      pts[ko + 1] = joint[jo + 1] + R[o + 3] * dx + R[o + 4] * dy + R[o + 5] * dz;
      pts[ko + 2] = joint[jo + 2] + R[o + 6] * dx + R[o + 7] * dy + R[o + 8] * dz;
    }
    for (let ti = 0; ti < nt; ti++) {
      let L = 0;
      for (let k = tPointStart[ti] + 1; k < tPointStart[ti + 1]; k++) {
        const a = (k - 1) * 3, b = k * 3;
        const dx = pts[b] - pts[a], dy = pts[b + 1] - pts[a + 1], dz = pts[b + 2] - pts[a + 2];
        L += Math.sqrt(dx * dx + dy * dy + dz * dz);
      }
      lengths[ti] = L;
    }
  }

  function residualInto(qq, out) {
    fk(qq); computePointsAndLengths();
    for (let i = 0; i < nt; i++) {
      const d = (lengths[i] - target[i]) / shortening[i];
      out[i] = d > 0 ? d : 0.03 * d;
      factor[i] = (d > 0 ? 1 : 0.03) / shortening[i];
    }
  }

  // 解析ヤコビアン（疎）。現行の数値微分と同じ意味:
  //  - 上限到達自由度（摂動量0）は列0
  //  - DIP自由度は連動射影で打ち消され列0（パターンから除外済み）
  //  - PIP列には0.66×DIP微分を含む（DIPクランプ時は0）
  function computeJacobian(qq) {
    fk(qq); computePointsAndLengths();
    for (let i = 0; i < nt; i++) {
      const d = (lengths[i] - target[i]) / shortening[i];
      factor[i] = (d > 0 ? 1 : 0.03) / shortening[i];
    }
    // 経路点勾配 dL/dp_k
    grads.fill(0);
    for (let ti = 0; ti < nt; ti++) {
      for (let k = tPointStart[ti] + 1; k < tPointStart[ti + 1]; k++) {
        const a = (k - 1) * 3, b = k * 3;
        let dx = pts[b] - pts[a], dy = pts[b + 1] - pts[a + 1], dz = pts[b + 2] - pts[a + 2];
        const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (len < 1e-12) continue;
        dx /= len; dy /= len; dz /= len;
        grads[a] -= dx; grads[a + 1] -= dy; grads[a + 2] -= dz;
        grads[b] += dx; grads[b + 1] += dy; grads[b + 2] += dz;
      }
    }
    // 自由度ごとの世界座標角速度 omega（支点はその骨の関節位置）
    // R=Ry*Rx*Rz の微分: pitch軸=Ry*ex, yaw軸=ey, roll軸=Ry*Rx*ez（親骨座標系）
    // を親骨の世界回転で世界座標へ移す。
    for (let j = 0; j < nd; j++) {
      const b = dofBone[j], p = angles[b * 3], y = angles[b * 3 + 1];
      let ux, uy, uz;
      if (dofAxis[j] === 0) { ux = Math.cos(y); uy = 0; uz = -Math.sin(y); }
      else if (dofAxis[j] === 1) { ux = 0; uy = 1; uz = 0; }
      else { const cp = Math.cos(p), sp = Math.sin(p); ux = Math.sin(y) * cp; uy = -sp; uz = Math.cos(y) * cp; }
      const par = parent[b], oo = j * 3;
      if (par < 0) { omega[oo] = ux; omega[oo + 1] = uy; omega[oo + 2] = uz; }
      else {
        const po = par * 9;
        omega[oo] = R[po] * ux + R[po + 1] * uy + R[po + 2] * uz;
        omega[oo + 1] = R[po + 3] * ux + R[po + 4] * uy + R[po + 5] * uz;
        omega[oo + 2] = R[po + 6] * ux + R[po + 7] * uy + R[po + 8] * uz;
      }
    }
    for (let ti = 0; ti < nt; ti++) {
      const f = factor[ti];
      for (let e = patStart[ti]; e < patStart[ti + 1]; e++) {
        const j = patDof[e];
        // 上限到達（摂動量0）・可動域外（FKクランプで角度不変）は列0
        if (qq[j] < lo[j] || qq[j] > hi[j] - 1e-9) { jac[e] = 0; continue; }
        let v = entryDerivative(e, j, entryPtStart, entryPt);
        const dip = pipToDip[j];
        if (dip >= 0) {
          const linked = 0.66 * qq[j];
          if (linked < hi[dip] && linked >= lo[dip])
            v += 0.66 * entryDerivative(e, dip, entryDipPtStart, entryDipPt);
        }
        jac[e] = f * v;
      }
    }
  }
  function entryDerivative(e, j, starts, list) {
    const oo = j * 3, jo = dofBone[j] * 3;
    const ox = omega[oo], oy = omega[oo + 1], oz = omega[oo + 2];
    const jx = joint[jo], jy = joint[jo + 1], jz = joint[jo + 2];
    let v = 0;
    for (let s = starts[e]; s < starts[e + 1]; s++) {
      const ko = list[s] * 3;
      const px = pts[ko] - jx, py = pts[ko + 1] - jy, pz = pts[ko + 2] - jz;
      // grad · (omega × p)
      v += grads[ko] * (oy * pz - oz * py)
         + grads[ko + 1] * (oz * px - ox * pz)
         + grads[ko + 2] * (ox * py - oy * px);
    }
    return v;
  }

  function projectLinkage(qq) {
    for (let j = 0; j < nd; j++) {
      const dip = pipToDip[j];
      if (dip >= 0) qq[dip] = clamp(0.66 * qq[j], lo[dip], hi[dip]);
    }
  }

  // Cholesky分解で A dq = -g を解く（Aは対称正定値: J^T J + (lambda+1e-9)I）
  function choleskySolve() {
    for (let i = 0; i < nd; i++) {
      for (let j = 0; j <= i; j++) {
        let s = A[i * nd + j];
        for (let k = 0; k < j; k++) s -= chol[i * nd + k] * chol[j * nd + k];
        if (i === j) chol[i * nd + i] = Math.sqrt(s > 0 ? s : 1e-12);
        else chol[i * nd + j] = s / chol[j * nd + j];
      }
    }
    for (let i = 0; i < nd; i++) { // 前進代入 chol * y = -g
      let s = -g[i];
      for (let k = 0; k < i; k++) s -= chol[i * nd + k] * rhs[k];
      rhs[i] = s / chol[i * nd + i];
    }
    for (let i = nd - 1; i >= 0; i--) { // 後退代入 chol^T * dq = y
      let s = rhs[i];
      for (let k = i + 1; k < nd; k++) s -= chol[k * nd + i] * dq[k];
      dq[i] = s / chol[i * nd + i];
    }
  }

  function solve(t, qInit = null, opts = {}) {
    for (let i = 0; i < nt; i++) target[i] = natural[i] - clamp01(t[i] ?? bindC[i]) * shortening[i];
    if (qInit) q.set(qInit); else q.fill(0);
    qPrior.set(q);
    const lambda = opts.lambda ?? 0.1, iters = opts.iters ?? 14;
    residualInto(q, r);
    let iterations = 0, residualEvals = 1;
    const cost = (rr, qq) => {
      let s = 0;
      for (let i = 0; i < nt; i++) s += rr[i] * rr[i];
      for (let j = 0; j < nd; j++) { const d = qq[j] - qPrior[j]; s += lambda * d * d; }
      return s;
    };
    for (let iter = 0; iter < iters; iter++) {
      iterations++;
      computeJacobian(q);
      A.fill(0);
      for (let j = 0; j < nd; j++) g[j] = lambda * (q[j] - qPrior[j]);
      for (let ti = 0; ti < nt; ti++) {
        const ri = r[ti];
        for (let e = patStart[ti]; e < patStart[ti + 1]; e++) {
          const a = patDof[e], va = jac[e];
          if (va === 0) continue;
          g[a] += va * ri;
          const aRow = a * nd;
          for (let e2 = e; e2 < patStart[ti + 1]; e2++) {
            const b = patDof[e2], prod = va * jac[e2];
            A[aRow + b] += prod;
            if (b !== a) A[b * nd + a] += prod;
          }
        }
      }
      for (let j = 0; j < nd; j++) A[j * nd + j] += lambda + 1e-9;
      choleskySolve();
      let step = 1, improved = false;
      const curCost = cost(r, q);
      for (let ls = 0; ls < 6; ls++) {
        for (let j = 0; j < nd; j++) qn[j] = clamp(q[j] + step * dq[j], lo[j], hi[j]);
        projectLinkage(qn);
        residualInto(qn, rn); residualEvals++;
        if (cost(rn, qn) < curCost) { q.set(qn); r.set(rn); improved = true; break; }
        step *= 0.5;
      }
      if (!improved) break;
      if (Math.sqrt(cost(r, q) / nt) < 0.01) break;
    }
    let ss = 0, mx = 0;
    for (let i = 0; i < nt; i++) { ss += r[i] * r[i]; mx = Math.max(mx, Math.abs(r[i])); }
    return { q: Array.from(q), residualRms: Math.sqrt(ss / nt), maxResidual: mx, iterations, residualEvals };
  }

  return {
    solve,
    projectLinkage: qq => { const a = Float64Array.from(qq); projectLinkage(a); return Array.from(a); },
    tendonLengths(qq) { fk(qq); computePointsAndLengths(); return Array.from(lengths); },
    // 残差（非対称）と解析ヤコビアン（密行列化。照合・テスト用）
    residualAndJacobian(qq, t) {
      for (let i = 0; i < nt; i++) target[i] = natural[i] - clamp01(t[i] ?? bindC[i]) * shortening[i];
      const out = new Float64Array(nt);
      residualInto(qq, out);
      computeJacobian(qq);
      const dense = Array.from({ length: nt }, () => new Array(nd).fill(0));
      for (let ti = 0; ti < nt; ti++)
        for (let e = patStart[ti]; e < patStart[ti + 1]; e++) dense[ti][patDof[e]] = jac[e];
      return { residual: Array.from(out), jacobian: dense };
    },
    forwardKinematics(qq, root = {}) {
      fk(qq, root.yaw || 0, root.offsetY || 0);
      const world = {}, anglesOut = {};
      spec.bones.forEach((b, i) => {
        const o = i * 9, jo = i * 3;
        world[b.name] = {
          R: [[R[o], R[o + 1], R[o + 2]], [R[o + 3], R[o + 4], R[o + 5]], [R[o + 6], R[o + 7], R[o + 8]]],
          joint: [joint[jo], joint[jo + 1], joint[jo + 2]], bind: b.head,
        };
        anglesOut[b.name] = [angles[jo], angles[jo + 1], angles[jo + 2]];
      });
      return { world, angles: anglesOut };
    },
    stats: { bones: nb, dofs: nd, tendons: nt, tendonPoints: nPts, jacobianNonzeros: nPat,
             jacobianDense: nt * nd, entryPointRefs: entryPt.length + entryDipPt.length },
  };
}

// 事前計算済み解法のキャッシュ。鍵は spec（WeakMap）と dofs の組とする。
// dofs は同一内容の別配列（buildDofs() の再生成）でも引けるよう内容指紋で
// 引き、可動域などが異なる dofs では別解法を作る。腱較正値
// （naturalLength/maxShortening/bindContraction）の変更も指紋に含めるため、
// calibrateTendons 後の再解法は新しい較正値で事前計算し直す。
// 骨格・腱経路などの spec 構造は不変を前提とする（構造を変えた場合は
// 別 spec オブジェクトを使うこと）。
const solverCache = new WeakMap(); // spec -> Map<指紋, solver>
function solverCacheKey(spec, dofs) {
  const dofKey = dofs.map((d) => `${d.bone}:${d.axis}:${d.lo}:${d.hi}`).join('|');
  const tendonKey = spec.tendons
    .map((td) => `${td.naturalLength},${td.maxShortening},${td.bindContraction}`).join('|');
  return dofKey + '#' + tendonKey;
}
export function solveFromContractionFast(spec, dofs, t, qInit = null, opts = {}) {
  let byKey = solverCache.get(spec);
  if (!byKey) { byKey = new Map(); solverCache.set(spec, byKey); }
  const key = solverCacheKey(spec, dofs);
  let s = byKey.get(key);
  if (!s) {
    if (byKey.size >= 8) byKey.clear(); // 異なる dofs/較正の蓄積を抑える
    s = createFastSolver(spec, dofs);
    byKey.set(key, s);
  }
  return s.solve(t, qInit, opts);
}
