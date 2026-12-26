// 規約準拠 腱駆動解法（本登録済み。2026-12-26 09:29 JST Bacon承認「規約改訂に基づく腱駆動作り直しはこの構成で承認します」評点3.5）
// 入力は腱ごとの収縮量0〜1のみ。関節角度は腱の長さから逆算する（3Dモデリング設計規約11.7）。
// 座標 X=モデル左+, Y=上, Z=正面+。回転 [pitch(X),yaw(Y),roll(Z)]、R=Ry*Rx*Rz。
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const clamp01=v=>clamp(Number.isFinite(v)?v:0,0,1);
function matMul(A,B){const C=[[0,0,0],[0,0,0],[0,0,0]];for(let i=0;i<3;i++)for(let j=0;j<3;j++)for(let k=0;k<3;k++)C[i][j]+=A[i][k]*B[k][j];return C;}
function rotMat([p,y,r]){
  const Rx=[[1,0,0],[0,Math.cos(p),-Math.sin(p)],[0,Math.sin(p),Math.cos(p)]];
  const Ry=[[Math.cos(y),0,Math.sin(y)],[0,1,0],[-Math.sin(y),0,Math.cos(y)]];
  const Rz=[[Math.cos(r),-Math.sin(r),0],[Math.sin(r),Math.cos(r),0],[0,0,1]];
  return matMul(Ry,matMul(Rx,Rz));}
const applyMat=(M,v)=>M.map(row=>row[0]*v[0]+row[1]*v[1]+row[2]*v[2]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]); const add=(a,b)=>a.map((v,i)=>v+b[i]);
const dist=(a,b)=>Math.hypot(...sub(a,b));

// 自由度定義: [骨名, 軸0pitch/1yaw/2roll, 下限, 上限]（解剖学可動域、ラジアン）
export function buildDofs(){
  const D=[]; const add=(bone,axis,lo,hi)=>D.push({bone,axis,lo,hi});
  add('hips',0,-0.35,0.35); add('hips',1,-0.5,0.5); add('hips',2,-0.3,0.3);
  add('spine',0,-0.45,0.95); add('spine',1,-0.6,0.6); add('spine',2,-0.45,0.45);
  add('neck',0,-0.6,0.7); add('neck',1,-0.8,0.8); add('neck',2,-0.6,0.6);
  add('head',0,-0.5,0.6); add('head',1,-0.7,0.7); add('head',2,-0.5,0.5);
  add('jaw',0,0,0.55);
  for(const s of 'LR'){ const sg=s==='L'?1:-1;
    add('upperArm'+s,0,-2.9,1.0);            // 屈曲- / 伸展+
    add('upperArm'+s,2,sg>0?-0.5:-2.9,sg>0?2.9:0.5); // 外転
    add('upperArm'+s,1,-1.4,1.4);            // 内外旋
    add('forearm'+s,0,-2.5,0.05);            // 肘屈曲-
    add('forearm'+s,1,-1.4,1.4);             // 回内・回外
    add('hand'+s,2,sg>0?-1.4:-1.5,sg>0?1.5:1.4); // 手首屈曲（掌側=内側）
    add('hand'+s,0,-0.6,0.6); // 橈屈・尺屈
    for(const f of ['index','middle','ring','pinky']){
      add(`finger_${f}_1${s}`,0,-0.35,0.35); // MCP外転・内転（開き、掌面内）
      add(`finger_${f}_1${s}`,2,sg>0?-1.6:-0.35,sg>0?0.35:1.6); // MCP屈曲（掌側=内側）
      add(`finger_${f}_2${s}`,2,sg>0?-1.9:-0.05,sg>0?0.05:1.9); // PIP屈曲
      add(`finger_${f}_3${s}`,2,sg>0?-1.4:-0.05,sg>0?0.05:1.4); // DIP（PIP連動で拘束）
    }
    add(`finger_thumb_1${s}`,2,sg>0?-1.0:-0.6,sg>0?0.6:1.0);
    add(`finger_thumb_1${s}`,0,-0.8,0.8);
    add(`finger_thumb_1${s}`,1,-1.0,1.0);    // 対立
    add(`finger_thumb_2${s}`,2,sg>0?-1.2:-0.1,sg>0?0.1:1.2);
    add(`finger_thumb_3${s}`,2,sg>0?-1.3:-0.1,sg>0?0.1:1.3);
    add('thigh'+s,0,-2.1,0.5); add('thigh'+s,2,sg>0?-0.5:-0.9,sg>0?0.9:0.5); add('thigh'+s,1,-0.8,0.8);
    add('shin'+s,0,-0.05,2.4);               // 膝屈曲+
    add('foot'+s,0,-0.6,0.85); add('foot'+s,2,-0.55,0.55);
    add('toe'+s,0,-1.2,0.7);
  }
  return D;
}
// 連動: DIP屈曲はPIPに連動（規約ルール7）。qを拘束範囲へ射影する。
export function projectLinkage(dofs,q){
  const idx={}; dofs.forEach((d,i)=>idx[d.bone+':'+d.axis]=i);
  for(const s of 'LR') for(const f of ['index','middle','ring','pinky']){
    const pip=q[idx[`finger_${f}_2${s}:2`]], di=idx[`finger_${f}_3${s}:2`];
    q[di]=clamp(0.66*pip,dofs[di].lo,dofs[di].hi);
  }
  return q;
}
export function forwardKinematics(spec,dofs,q,root={yaw:0,offsetY:0}){
  const angles={};
  dofs.forEach((d,i)=>{ (angles[d.bone]??=[0,0,0])[d.axis]=clamp(q[i],d.lo,d.hi); });
  const world={};
  for(const bone of spec.bones){
    const local=rotMat(angles[bone.name]||[0,0,0]);
    if(!bone.parent){
      const R=matMul(rotMat([0,root.yaw||0,0]),local);
      world[bone.name]={R,joint:[bone.head[0],bone.head[1]+(root.offsetY||0),bone.head[2]],bind:bone.head};
      continue;
    }
    const parent=world[bone.parent];
    const parentBone=spec.bones.find(b=>b.name===bone.parent);
    const off=applyMat(parent.R,sub(bone.head,parentBone.head));
    world[bone.name]={R:matMul(parent.R,local),joint:add(parent.joint,off),bind:bone.head};
  }
  return {world,angles};
}
export function transformPoint(world,boneName,point){
  const w=world[boneName];
  return add(w.joint,applyMat(w.R,sub(point,w.bind)));
}
function tendonPoints(spec,world,t){
  const by={}; for(const b of spec.bones) by[b.name]=b;
  const pt=([bone,off])=>transformPoint(world,bone,add(by[bone].head,off));
  return [pt(t.origin),...t.guides.map(pt),pt(t.insertion)];
}
export function tendonLengths(spec,dofs,q){
  const {world}=forwardKinematics(spec,dofs,q);
  return spec.tendons.map(t=>{
    const pts=tendonPoints(spec,world,t); let L=0;
    for(let i=1;i<pts.length;i++) L+=dist(pts[i],pts[i-1]);
    return L;
  });
}
// 腱ごとの自然長（t=0: その筋が最も伸びた状態）と最大短縮量を、主働方向の可動域走査で較正する。
// ここでは全自由度をランダムではなく、各腱が跨ぐ関節の自由度を単独・組み合わせで走査した長さの最大/最小を用いる。
export function calibrateTendons(spec,dofs){
  const q0=new Array(dofs.length).fill(0);
  const base=tendonLengths(spec,dofs,q0);
  const maxL=[...base],minL=[...base];
  const boneAncestors={};
  for(const b of spec.bones){ const chain=[]; let cur=b; while(cur){chain.push(cur.name);cur=spec.bones.find(x=>x.name===cur.parent);} boneAncestors[b.name]=chain; }
  spec.tendons.forEach((t,ti)=>{
    const bones=new Set([t.origin[0],t.insertion[0],...t.guides.map(g=>g[0])]);
    const rel=dofs.map((d,i)=>i).filter(i=>bones.has(dofs[i].bone));
    // 単独走査
    for(const i of rel) for(const v of [dofs[i].lo,dofs[i].hi]){
      const q=[...q0]; q[i]=v; projectLinkage(dofs,q);
      const L=tendonLengths(spec,dofs,q)[ti];
      maxL[ti]=Math.max(maxL[ti],L); minL[ti]=Math.min(minL[ti],L);
    }
    // 勾配方向の組み合わせ走査（主働方向へ全関係自由度を寄せる）
    for(const sgn of [1,-1]){
      const q=[...q0];
      for(const i of rel){
        const qp=[...q0]; qp[i]=Math.min(dofs[i].hi,0.2);
        const qm=[...q0]; qm[i]=Math.max(dofs[i].lo,-0.2);
        const g=tendonLengths(spec,dofs,qp)[ti]-tendonLengths(spec,dofs,qm)[ti];
        q[i]= (sgn*g>0)? dofs[i].hi : dofs[i].lo;
        if(Math.abs(g)<1e-6) q[i]=0;
      }
      projectLinkage(dofs,q);
      const L=tendonLengths(spec,dofs,q)[ti];
      maxL[ti]=Math.max(maxL[ti],L); minL[ti]=Math.min(minL[ti],L);
    }
  });
  spec.tendons.forEach((t,ti)=>{
    t.naturalLength=+maxL[ti].toFixed(5);
    t.maxShortening=+Math.max(0.004,maxL[ti]-minL[ti]).toFixed(5);
    t.bindContraction=+clamp01((maxL[ti]-base[ti])/t.maxShortening).toFixed(4);
  });
  return spec.tendons;
}
export function contractionFromLengths(spec,lengths){
  return spec.tendons.map((t,i)=>clamp01((t.naturalLength-lengths[i])/t.maxShortening));
}
// 収縮量 -> 関節角度: 目標腱長に対する Gauss-Newton（可動域クランプ＋連動射影＋前姿勢への正則化）
export function solveFromContraction(spec,dofs,t,qInit=null,opts={}){
  const target=spec.tendons.map((td,i)=>td.naturalLength-clamp01(t[i]??td.bindContraction)*td.maxShortening);
  const scale=spec.tendons.map(td=>td.maxShortening);
  let q=qInit?[...qInit]:new Array(dofs.length).fill(0);
  const qPrior=[...q];
  const lambda=opts.lambda??0.1, iters=opts.iters??14;
  // 非対称残差: 収縮目標より長い（引き伸ばされている）場合は強く、短い（弛んでいる）場合は弱く罰する。
  // 拮抗筋が伸ばされてt=0に張り付いた腱が姿勢を引っ張らないため。
  const residual=qq=>{ const L=tendonLengths(spec,dofs,qq); return L.map((v,i)=>{const d=(v-target[i])/scale[i]; return d>0?d:0.03*d;}); };
  let r=residual(q);
  for(let iter=0;iter<iters;iter++){
    const m=r.length,n=q.length,eps=1e-4;
    const J=[];
    for(let j=0;j<n;j++){
      const qq=[...q]; qq[j]=clamp(qq[j]+eps,dofs[j].lo,dofs[j].hi);
      const d=qq[j]-q[j]; if(Math.abs(d)<1e-9){J.push(new Array(m).fill(0));continue;}
      projectLinkage(dofs,qq);
      const rj=residual(qq); J.push(rj.map((v,i)=>(v-r[i])/d));
    }
    // (J^T J + lambda I) dq = -(J^T r + lambda (q-qPrior))
    const A=Array.from({length:n},()=>new Array(n).fill(0)), g=new Array(n).fill(0);
    for(let a=0;a<n;a++){
      for(let i=0;i<m;i++) g[a]+=J[a][i]*r[i];
      g[a]+=lambda*(q[a]-qPrior[a]);
      for(let b=a;b<n;b++){ let s=0; for(let i=0;i<m;i++) s+=J[a][i]*J[b][i]; A[a][b]=s; A[b][a]=s; }
      A[a][a]+=lambda+1e-9;
    }
    const dq=solveLinear(A,g.map(v=>-v));
    let step=1, improved=false;
    const cost=(rr,qq)=>rr.reduce((s,v)=>s+v*v,0)+lambda*qq.reduce((s,v,i)=>s+(v-qPrior[i])**2,0);
    for(let ls=0;ls<6;ls++){
      const qn=q.map((v,i)=>clamp(v+step*dq[i],dofs[i].lo,dofs[i].hi));
      projectLinkage(dofs,qn);
      const rn=residual(qn);
      if(cost(rn,qn)<cost(r,q)){ q=qn; r=rn; improved=true; break; }
      step*=0.5;
    }
    if(!improved) break;
    if(Math.sqrt(cost(r,q)/r.length)<0.01) break;
  }
  const rms=Math.sqrt(r.reduce((s,v)=>s+v*v,0)/r.length);
  return {q,residualRms:rms,maxResidual:Math.max(...r.map(Math.abs))};
}
function solveLinear(A,b){
  const n=b.length,M=A.map((row,i)=>[...row,b[i]]);
  for(let c=0;c<n;c++){
    let piv=c; for(let r=c+1;r<n;r++) if(Math.abs(M[r][c])>Math.abs(M[piv][c])) piv=r;
    [M[c],M[piv]]=[M[piv],M[c]];
    const d=M[c][c]||1e-12;
    for(let r=0;r<n;r++){ if(r===c) continue; const f=M[r][c]/d;
      for(let k=c;k<=n;k++) M[r][k]-=f*M[c][k]; }
  }
  return M.map((row,i)=>row[n]/(row[i]||1e-12));
}
// MediaPipeランドマーク（Pose33 + Hands21x2、アプリ座標・hips原点）-> 関節角度 -> 腱収縮量
export function landmarksFromPose(spec,dofs,q){
  const {world}=forwardKinematics(spec,dofs,q);
  const J=n=>world[n].joint;
  const pose=new Array(33).fill(null).map(()=>[0,0,0]);
  pose[0]=add(J('head'),applyMat(world.head.R,[0,0.03,0.10]));
  pose[11]=J('upperArmL'); pose[12]=J('upperArmR');
  pose[13]=J('forearmL'); pose[14]=J('forearmR');
  pose[15]=J('handL'); pose[16]=J('handR');
  pose[23]=J('thighL'); pose[24]=J('thighR');
  pose[25]=J('shinL'); pose[26]=J('shinR');
  pose[27]=J('footL'); pose[28]=J('footR');
  pose[31]=J('toeL'); pose[32]=J('toeR');
  const hands={};
  for(const s of 'LR'){
    const h=new Array(21).fill(null).map(()=>[0,0,0]); h[0]=J('hand'+s);
    const order=[['thumb',1],['index',5],['middle',9],['ring',13],['pinky',17]];
    for(const [f,base] of order) for(let i=1;i<=4;i++) h[base+i-1]=J(`finger_${f}_${i}${s}`);
    hands[s]=h;
  }
  return {pose,hands};
}
export function contractionFromLandmarks(spec,dofs,lm,qInit=null){
  // 区間方向の一致を Gauss-Newton で解き、得た姿勢の腱長から収縮量へ変換する（規約11.7の手順）
  const pairs=[]; // [親骨, 子骨, ランドマーク親, ランドマーク子]
  const P=lm.pose;
  const seg=(a,b,pa,pb)=>pairs.push([a,b,pa,pb]);
  seg('hips','spine',[(P[23][0]+P[24][0])/2,(P[23][1]+P[24][1])/2,(P[23][2]+P[24][2])/2],
      [(P[11][0]+P[12][0])/2,(P[11][1]+P[12][1])/2,(P[11][2]+P[12][2])/2]);
  seg('neck','head',[(P[11][0]+P[12][0])/2,(P[11][1]+P[12][1])/2,(P[11][2]+P[12][2])/2],P[0]);
  seg('spine','neck',[(P[23][0]+P[24][0])/2,(P[23][1]+P[24][1])/2,(P[23][2]+P[24][2])/2],
      [(P[11][0]+P[12][0])/2,(P[11][1]+P[12][1])/2,(P[11][2]+P[12][2])/2]);
  seg('hips','thighL',[(P[23][0]+P[24][0])/2,(P[23][1]+P[24][1])/2,(P[23][2]+P[24][2])/2],P[23]);
  seg('hips','thighR',[(P[23][0]+P[24][0])/2,(P[23][1]+P[24][1])/2,(P[23][2]+P[24][2])/2],P[24]);
  seg('neck','upperArmL',[(P[11][0]+P[12][0])/2,(P[11][1]+P[12][1])/2,(P[11][2]+P[12][2])/2],P[11]);
  seg('neck','upperArmR',[(P[11][0]+P[12][0])/2,(P[11][1]+P[12][1])/2,(P[11][2]+P[12][2])/2],P[12]);
  for(const [s,sh,el,wr,hip,knee,ank,toe] of [['L',11,13,15,23,25,27,31],['R',12,14,16,24,26,28,32]]){
    seg('upperArm'+s,'forearm'+s,P[sh],P[el]);
    seg('forearm'+s,'hand'+s,P[el],P[wr]);
    seg('thigh'+s,'shin'+s,P[hip],P[knee]);
    seg('shin'+s,'foot'+s,P[knee],P[ank]);
    seg('foot'+s,'toe'+s,P[ank],P[toe]);
    const h=lm.hands[s];
    seg('hand'+s,'finger_middle_1'+s,h[0],h[9]);
    seg('hand'+s,'finger_thumb_1'+s,h[0],h[1]);
    seg('hand'+s,'finger_index_1'+s,h[0],h[5]);
    seg('hand'+s,'finger_pinky_1'+s,h[0],h[17]);
    for(const [f,base] of [['thumb',1],['index',5],['middle',9],['ring',13],['pinky',17]]){
      seg(`finger_${f}_1${s}`,`finger_${f}_2${s}`,h[base],h[base+1]);
      seg(`finger_${f}_2${s}`,`finger_${f}_3${s}`,h[base+1],h[base+2]);
      seg(`finger_${f}_3${s}`,`finger_${f}_4${s}`,h[base+2],h[base+3]);
    }
  }
  const dirResidual=qq=>{
    const {world}=forwardKinematics(spec,dofs,qq); const out=[];
    for(const [a,b,pa,pb] of pairs){
      const d1=sub(world[b].joint,world[a].joint), d2=sub(pb,pa);
      const l1=Math.hypot(...d1)||1e-9, l2=Math.hypot(...d2)||1e-9;
      for(let i=0;i<3;i++) out.push(d1[i]/l1-d2[i]/l2);
    }
    return out;
  };
  let q=qInit?[...qInit]:new Array(dofs.length).fill(0);
  let r=dirResidual(q);
  for(let iter=0;iter<16;iter++){
    const m=r.length,n=q.length,eps=1e-4,J=[];
    for(let j=0;j<n;j++){
      const qq=[...q]; qq[j]=clamp(qq[j]+eps,dofs[j].lo,dofs[j].hi);
      const d=qq[j]-q[j]; if(Math.abs(d)<1e-9){J.push(new Array(m).fill(0));continue;}
      projectLinkage(dofs,qq);
      const rj=dirResidual(qq); J.push(rj.map((v,i)=>(v-r[i])/d));
    }
    const lambda=0.01;
    const A=Array.from({length:n},()=>new Array(n).fill(0)),g=new Array(n).fill(0);
    for(let a=0;a<n;a++){
      for(let i=0;i<m;i++) g[a]+=J[a][i]*r[i];
      for(let b=a;b<n;b++){let s=0;for(let i=0;i<m;i++)s+=J[a][i]*J[b][i];A[a][b]=s;A[b][a]=s;}
      A[a][a]+=lambda+1e-9;
    }
    const dq=solveLinear(A,g.map(v=>-v));
    let step=1,improved=false; const cost=rr=>rr.reduce((s,v)=>s+v*v,0);
    for(let ls=0;ls<6;ls++){
      const qn=q.map((v,i)=>clamp(v+step*dq[i],dofs[i].lo,dofs[i].hi));
      projectLinkage(dofs,qn); const rn=dirResidual(qn);
      if(cost(rn)<cost(r)){q=qn;r=rn;improved=true;break;} step*=0.5;
    }
    if(!improved) break;
  }
  const lengths=tendonLengths(spec,dofs,q);
  return {q,contraction:contractionFromLengths(spec,lengths),
          directionRms:Math.sqrt(r.reduce((s,v)=>s+v*v,0)/r.length)};
}
// 音階伸縮率（規約11.7）
export function pitchFactor(midi){ return midi==null?1:clamp(1.0+(midi-60)*0.05,0.1,2.0); }
export function applyPitchFactor(t,neutral,factor){
  return t.map((v,i)=>clamp01(neutral[i]===0.5?0.5+(v-0.5)*factor:v*factor));
}
// 部位単位の限定編集
export const PART_GROUPS={
  trunk:['rectus_abdominis','erector_spinae','external_oblique'],
  neckHead:['sternocleidomastoid','semispinalis','masseter','digastric'],
  armL:['deltoid','pectoralis','latissimus','biceps','triceps','brachialis','pronator','supinator','flexor_carpi','extensor_carpi'],
  legL:['iliopsoas','gluteus','adductor','rectus_femoris','hamstrings','vastus','gastrocnemius','soleus','tibialis','extensor_digitorum_longus','flexor_digitorum_longus'],
};
export function editPart(spec,t,group,newValues){
  const out=[...t];
  spec.tendons.forEach((td,i)=>{
    const inGroup=group==='fingersL'?/digitorum_(index|middle|ring|pinky)L|interossei_.*L|pollicisL/.test(td.name)
      :group==='fingersR'?/digitorum_(index|middle|ring|pinky)R|interossei_.*R|pollicisR/.test(td.name)
      :group==='armR'?PART_GROUPS.armL.some(p=>td.name.startsWith(p))&&td.name.endsWith('R')
      :group==='legR'?PART_GROUPS.legL.some(p=>td.name.startsWith(p))&&td.name.endsWith('R')
      :PART_GROUPS[group]?.some(p=>td.name.startsWith(p))&&(group==='trunk'||group==='neckHead'||td.name.endsWith('L'));
    if(inGroup&&newValues[td.name]!=null) out[i]=clamp01(newValues[td.name]);
  });
  return out;
}

// ---- 本登録接続（全108行ポーズ） ----
export const TENDON_ROWS = 92;
export const EXPRESSION_ROW_COUNT = 12;
export const EYE_LOOK_ROW_COUNT = 4;
export const TOTAL_ROWS = 108;
// ポーズ定義（bySex男女別rows／rows／旧形式）から全108行を取り出す。欠けた行は中立値で埋める。
export function poseRows(pose, sex = 'male') {
  let rows = null;
  if (Array.isArray(pose)) rows = pose;
  else if (pose?.bySex) rows = (pose.bySex[sex] || pose.bySex.male || pose.bySex.female)?.rows;
  else if (Array.isArray(pose?.rows)) rows = pose.rows;
  else if (pose?.skeletal) rows = [...pose.skeletal, ...(pose.expressions || []), ...(pose.eyeLook || [])];
  const out = new Array(TOTAL_ROWS);
  for (let i = 0; i < TOTAL_ROWS; i++) {
    const neutral = i >= TENDON_ROWS + EXPRESSION_ROW_COUNT ? 0.5 : 0;
    out[i] = clamp01(rows?.[i] ?? neutral);
  }
  return out;
}
export function interpolatePose(a, b, t, sex = 'male') {
  const ra = poseRows(a, sex), rb = poseRows(b, sex);
  return { rows: ra.map((v, i) => v + (rb[i] - v) * t),
           rootOffsetY: (a?.rootOffsetY || 0) + ((b?.rootOffsetY || 0) - (a?.rootOffsetY || 0)) * t,
           rootYaw: (a?.rootYaw || 0) + ((b?.rootYaw || 0) - (a?.rootYaw || 0)) * t };
}
// 全108行ポーズを解き、FK変換・表情・眼球を返す。眼球行はeyeL/eyeR骨の回転へ、表情行はモーフ重みへ。
export function solvePose(spec, pose, sex = 'male', qInit = null, dofs = buildDofs()) {
  const rows = poseRows(pose, sex);
  const solved = solveFromContraction(spec, dofs, rows.slice(0, TENDON_ROWS), qInit);
  const root = { yaw: pose?.rootYaw || 0, offsetY: pose?.rootOffsetY || 0 };
  const { world, angles } = forwardKinematics(spec, dofs, solved.q, root);
  const eye = rows.slice(TENDON_ROWS + EXPRESSION_ROW_COUNT);
  // 眼球骨は頭部に追従した上で視線回転を加える
  for (const [bone, ex, ey] of [['eyeL', eye[0], eye[1]], ['eyeR', eye[2], eye[3]]]) {
    if (!world[bone]) continue;
    const local = rotMat([(0.5 - ey) * 0.5, (ex - 0.5) * 0.7, 0]);
    world[bone] = { ...world[bone], R: matMul(world[bone].R, local) };
  }
  return { world, angles, q: solved.q, rows,
           expressions: rows.slice(TENDON_ROWS, TENDON_ROWS + EXPRESSION_ROW_COUNT),
           eyeLook: eye, residualRms: solved.residualRms, maxResidual: solved.maxResidual };
}
