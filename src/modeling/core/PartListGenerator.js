/**
 * 部品リスト生成器（モデリングエンジン拡張、2026-12-24）。
 * 仕様JSONの parts[] から、部品ごとの位置・寸法・色・emissive・三角形数と
 * 全体 bbox を持つモデル定義を生成する。テクスチャは扱わない。
 * 配置は種固定の決定的計算で、再生成しても同一結果になる。
 */

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

function coneRadiusAt(params, y) {
  // 層状円錐の実際の表面半径（各層円錐の最大値）。直線補間では層の段差で球が浮く。
  if (params.layers) {
    let r = 0;
    for (let i = 0; i < params.layers; i++) {
      const t = params.layers === 1 ? 0 : i / (params.layers - 1);
      const layerR = params.baseRadius + (params.topRadius - params.baseRadius) * t;
      const y0 = params.baseY + params.layerStep * i;
      const y1 = y0 + params.layerHeight;
      if (y >= y0 && y <= y1) r = Math.max(r, layerR * (1 - (y - y0) / params.layerHeight));
    }
    return r;
  }
  const { baseRadius, topRadius, baseY, topY } = params;
  const t = Math.min(1, Math.max(0, (y - baseY) / Math.max(0.0001, topY - baseY)));
  return baseRadius + (topRadius - baseRadius) * t;
}

function layeredCone(part) {
  const p = part.params;
  const layers = [];
  for (let i = 0; i < p.layers; i++) {
    const t = p.layers === 1 ? 0 : i / (p.layers - 1);
    layers.push({
      radius: p.baseRadius + (p.topRadius - p.baseRadius) * t,
      height: p.layerHeight,
      centerY: p.baseY + p.layerStep * i + p.layerHeight / 2,
      segments: p.segments || 24,
    });
  }
  const triangles = layers.reduce((s, l) => s + l.segments * 2, 0); // 側面+底面
  return { ...part, layers, triangles };
}

function cylinder(part) {
  const p = part.params;
  const seg = p.segments || 16;
  return { ...part, triangles: seg * 4 }; // 側面2seg + 上下各seg
}

function spiralSpheres(part, coneParams) {
  const p = part.params;
  const instances = [];
  for (let i = 0; i < p.count; i++) {
    const t = p.count === 1 ? 0 : i / (p.count - 1);
    const y = p.yMin + (p.yMax - p.yMin) * t;
    const angle = t * p.turns * Math.PI * 2 + (p.phase || 0);
    const r = coneRadiusAt(coneParams, y) + (p.surfaceOffset || 0);
    instances.push({
      position: [Math.cos(angle) * r, y, Math.sin(angle) * r],
      radius: p.ballRadius,
      color: part.color,
    });
  }
  return { ...part, instances, triangles: p.count * (p.ballTriangles || 36) };
}

function surfaceScatterSpheres(part, coneParams) {
  const p = part.params;
  const colors = Array.isArray(part.colors) && part.colors.length ? part.colors : [part.color];
  const instances = [];
  for (let i = 0; i < p.count; i++) {
    const t = (i + 0.5) / p.count;
    // 下部に寄せた分布（参照Cの大球は下半分に多い）
    const y = p.yMin + (p.yMax - p.yMin) * Math.pow(t, 0.82);
    const angle = i * GOLDEN_ANGLE + (p.phase || 0);
    const radius = p.ballRadiusMax + (p.ballRadiusMin - p.ballRadiusMax) * t;
    const r = coneRadiusAt(coneParams, y) + radius * 0.35;
    instances.push({
      position: [Math.cos(angle) * r, y, Math.sin(angle) * r],
      radius,
      color: colors[i % colors.length],
    });
  }
  return { ...part, instances, triangles: p.count * (p.ballTriangles || 80) };
}

function star(part) {
  const p = part.params;
  const points = p.points || 8;
  // 星形押し出し: 前後面 (2*points-2)*2 + 側面 2*points*2
  const triangles = (2 * points - 2) * 2 + 2 * points * 2;
  return { ...part, triangles };
}

// --- 橋／浅瀬向け拡張（2026-12-24）：箱・円柱・楕円体インスタンス ---
function partColors(part) {
  return Array.isArray(part.colors) && part.colors.length ? part.colors : [part.color];
}
function archY(p, x) {
  const u = (2 * x) / p.span;
  return p.yEnds + (p.yCenter - p.yEnds) * (1 - u * u);
}
function archSlope(p, x) {
  // dy/dx = -8 (yCenter-yEnds) x / span^2
  return (-8 * (p.yCenter - p.yEnds) * x) / (p.span * p.span);
}

function boxInstances(part) {
  const p = part.params;
  const colors = partColors(part);
  const instances = [];
  if (p.rule === 'explicit') {
    p.instances.forEach((inst, i) => instances.push({
      position: inst.position, size: inst.size,
      rotation: inst.rotation || [0, 0, 0],
      color: inst.color || colors[i % colors.length],
    }));
  } else if (p.rule === 'arch-planks') {
    for (let i = 0; i < p.count; i++) {
      const x = -p.span / 2 + (p.span * (i + 0.5)) / p.count;
      instances.push({
        position: [x, archY(p, x) - p.thickness / 2, 0],
        size: [(p.span / p.count) * 0.92, p.thickness, p.width],
        rotation: [0, 0, Math.atan(archSlope(p, x))],
        color: colors[i % colors.length],
      });
    }
  } else if (p.rule === 'arch-beam') {
    const [thickZ, heightY] = p.section;
    for (let i = 0; i < p.segments; i++) {
      const x = -p.span / 2 + (p.span * (i + 0.5)) / p.segments;
      const angle = Math.atan(archSlope(p, x));
      instances.push({
        position: [x, archY(p, x) - p.drop, p.z],
        size: [p.span / p.segments / Math.cos(angle), heightY, thickZ],
        rotation: [0, 0, angle],
        color: colors[i % colors.length],
      });
    }
  } else if (p.rule === 'truss-diagonals') {
    // 補剛トラス斜材: xMin..xMax を panel 間隔で区切り、上下弦間を交互に結ぶ
    const n = Math.round((p.xMax - p.xMin) / p.panel);
    for (let i = 0; i < n; i++) {
      const x0 = p.xMin + i * p.panel, x1 = x0 + p.panel;
      const y0 = i % 2 === 0 ? p.yBottom : p.yTop;
      const y1 = i % 2 === 0 ? p.yTop : p.yBottom;
      instances.push({
        position: [(x0 + x1) / 2, (y0 + y1) / 2, p.z],
        size: [Math.hypot(x1 - x0, y1 - y0), p.thickness, p.thickness],
        rotation: [0, 0, Math.atan2(y1 - y0, x1 - x0)],
        color: colors[0],
      });
    }
  } else if (p.rule === 'deck-markings') {
    // 車線標示: 破線を橋面上面に置く
    for (let x = p.xMin + p.dash / 2; x < p.xMax; x += p.dash + p.gap) {
      instances.push({ position: [x, p.y, p.z], size: [p.dash, 0.02, p.width], rotation: [0, 0, 0], color: colors[0] });
    }
  } else {
    throw new TypeError(`unsupported box-instances rule: ${p.rule}`);
  }
  return { ...part, instances, triangles: instances.length * 12 };
}

function cylinderInstances(part) {
  const p = part.params;
  const colors = partColors(part);
  const seg = p.segments || 10;
  const instances = [];
  if (p.rule === 'explicit') {
    p.instances.forEach((inst, i) => instances.push({
      position: inst.position, radius: inst.radius, height: inst.height,
      rotation: inst.rotation || [0, 0, 0],
      color: inst.color || colors[i % colors.length],
    }));
  } else if (p.rule === 'arch-railing') {
    const posts = [];
    for (let i = 0; i < p.posts; i++) {
      const x = p.posts === 1 ? 0 : -p.span / 2 + (p.span * i) / (p.posts - 1);
      const y = archY(p, x);
      posts.push({ x, y });
      instances.push({
        position: [x, y + p.height / 2, p.z], radius: p.postRadius, height: p.height,
        rotation: [0, 0, 0], color: colors[0],
      });
    }
    for (const rh of p.railHeights) {
      for (let i = 0; i < posts.length - 1; i++) {
        const dx = posts[i + 1].x - posts[i].x;
        const dy = posts[i + 1].y - posts[i].y;
        instances.push({
          position: [(posts[i].x + posts[i + 1].x) / 2, (posts[i].y + posts[i + 1].y) / 2 + rh, p.z],
          radius: p.railRadius, height: Math.hypot(dx, dy),
          rotation: [0, 0, Math.atan2(dy, dx) - Math.PI / 2],
          color: colors[0],
        });
      }
    }
  } else if (p.rule === 'cable-parabola' || p.rule === 'cable-line' || p.rule === 'hangers') {
    // 主ケーブル放物線 y = yCenter + (yTop-yCenter)*(x/halfSpan)^2（主径間）
    const cableY = (x) => p.yCenter + (p.yTop - p.yCenter) * Math.pow(x / p.halfSpan, 2);
    if (p.rule === 'cable-parabola') {
      const n = p.segmentsCount || 48;
      for (let i = 0; i < n; i++) {
        const x0 = -p.halfSpan + (2 * p.halfSpan * i) / n;
        const x1 = -p.halfSpan + (2 * p.halfSpan * (i + 1)) / n;
        const y0 = cableY(x0), y1 = cableY(x1);
        instances.push({
          position: [(x0 + x1) / 2, (y0 + y1) / 2, p.z], radius: p.radius,
          height: Math.hypot(x1 - x0, y1 - y0),
          rotation: [0, 0, Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2], color: colors[0],
        });
      }
    } else if (p.rule === 'cable-line') {
      const [x0, y0] = p.from, [x1, y1] = p.to;
      instances.push({
        position: [(x0 + x1) / 2, (y0 + y1) / 2, p.z], radius: p.radius,
        height: Math.hypot(x1 - x0, y1 - y0),
        rotation: [0, 0, Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2], color: colors[0],
      });
    } else {
      // ハンガー: 主径間は放物線、側径間は塔頂-定着部の直線から橋面へ垂らす
      for (let x = p.xMin; x <= p.xMax + 1e-9; x += p.spacing) {
        let top;
        if (Math.abs(x) <= p.halfSpan) top = cableY(x);
        else {
          const t = (Math.abs(x) - p.halfSpan) / (p.anchorX - p.halfSpan);
          top = p.yTop + (p.anchorY - p.yTop) * t;
        }
        if (top - p.deckY < 0.15) continue;
        instances.push({
          position: [x, (top + p.deckY) / 2, p.z], radius: p.radius,
          height: top - p.deckY, rotation: [0, 0, 0], color: colors[0],
        });
      }
    }
  } else if (p.rule === 'cable-parabola-span' || p.rule === 'hangers-span' || p.rule === 'hangers-line') {
    // 海峡・小島拡張（2026-12-24）: 塔間放物線（任意区間）と、その区間／直線ケーブルからのハンガー
    const spanY = (x) => p.yCenter + (p.yTop - p.yCenter) * Math.pow((2 * x - p.x0 - p.x1) / (p.x1 - p.x0), 2);
    if (p.rule === 'cable-parabola-span') {
      const n = p.segmentsCount || 36;
      for (let i = 0; i < n; i++) {
        const x0 = p.x0 + ((p.x1 - p.x0) * i) / n;
        const x1 = p.x0 + ((p.x1 - p.x0) * (i + 1)) / n;
        const y0 = spanY(x0), y1 = spanY(x1);
        instances.push({
          position: [(x0 + x1) / 2, (y0 + y1) / 2, p.z], radius: p.radius,
          height: Math.hypot(x1 - x0, y1 - y0),
          rotation: [0, 0, Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2], color: colors[0],
        });
      }
    } else {
      const topAt = p.rule === 'hangers-span'
        ? spanY
        : (x) => p.from[1] + ((p.to[1] - p.from[1]) * (x - p.from[0])) / (p.to[0] - p.from[0]);
      const xa = p.rule === 'hangers-span' ? p.x0 : Math.min(p.from[0], p.to[0]);
      const xb = p.rule === 'hangers-span' ? p.x1 : Math.max(p.from[0], p.to[0]);
      for (let x = xa + p.spacing; x < xb - 1e-9; x += p.spacing) {
        const top = topAt(x);
        if (top - p.deckY < 0.15) continue;
        instances.push({
          position: [x, (top + p.deckY) / 2, p.z], radius: p.radius,
          height: top - p.deckY, rotation: [0, 0, 0], color: colors[0],
        });
      }
    }
  } else if (p.rule === 'stay-cables' || p.rule === 'arch-rib') {
    // しまなみ海道モデル拡張（2026-12-24）: 斜張橋の扇型ステーとアーチ橋の拱肋・吊材
    const seg2 = (x0, y0, x1, y1, radius) => instances.push({
      position: [(x0 + x1) / 2, (y0 + y1) / 2, p.z], radius,
      height: Math.hypot(x1 - x0, y1 - y0),
      rotation: [0, 0, Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2], color: colors[0],
    });
    if (p.rule === 'stay-cables') {
      // 塔頂側定着高さ towerY0〜towerY1 と橋面定着 deckX0〜deckX1 を等分対応させる扇型
      const n = p.count;
      for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0 : i / (n - 1);
        seg2(p.towerX, p.towerY0 + (p.towerY1 - p.towerY0) * t,
          p.deckX0 + (p.deckX1 - p.deckX0) * t, p.deckY, p.radius);
      }
    } else {
      // 拱肋放物線 y = yTop - (yTop-yEnd)*((2x-x0-x1)/(x1-x0))^2 と吊材（拱肋から橋面へ）
      const archY2 = (x) => p.yTop - (p.yTop - p.yEnd) * Math.pow((2 * x - p.x0 - p.x1) / (p.x1 - p.x0), 2);
      const n = p.segmentsCount || 24;
      for (let i = 0; i < n; i++) {
        const x0 = p.x0 + ((p.x1 - p.x0) * i) / n;
        const x1 = p.x0 + ((p.x1 - p.x0) * (i + 1)) / n;
        seg2(x0, archY2(x0), x1, archY2(x1), p.radius);
      }
      for (let x = p.x0 + p.spacing; x < p.x1 - 1e-9; x += p.spacing) {
        const top = archY2(x);
        if (top - p.deckY < 0.15) continue;
        instances.push({
          position: [x, (top + p.deckY) / 2, p.z], radius: p.hangerRadius || 0.04,
          height: top - p.deckY, rotation: [0, 0, 0], color: colors[0],
        });
      }
    }
  } else if (p.rule === 'straight-railing') {
    const posts = [];
    const n = Math.round((p.xMax - p.xMin) / p.postSpacing);
    for (let i = 0; i <= n; i++) {
      const x = p.xMin + i * p.postSpacing;
      posts.push(x);
      instances.push({ position: [x, p.deckY + p.height / 2, p.z], radius: p.postRadius, height: p.height, rotation: [0, 0, 0], color: colors[0] });
    }
    for (const rh of p.railHeights) {
      instances.push({
        position: [(p.xMin + p.xMax) / 2, p.deckY + rh, p.z], radius: p.railRadius,
        height: p.xMax - p.xMin, rotation: [0, 0, -Math.PI / 2], color: colors[0],
      });
    }
  } else {
    throw new TypeError(`unsupported cylinder-instances rule: ${p.rule}`);
  }
  return { ...part, instances, triangles: instances.length * seg * 4 };
}

function ellipsoidInstances(part) {
  const p = part.params;
  const colors = partColors(part);
  const instances = [];
  if (p.rule === 'explicit') {
    p.instances.forEach((inst, i) => instances.push({
      position: inst.position, radii: inst.radii,
      rotation: inst.rotation || [0, 0, 0],
      color: inst.color || colors[i % colors.length],
    }));
  } else if (p.rule === 'stepping-stones') {
    for (let i = 0; i < p.count; i++) {
      const x = p.count === 1 ? 0 : p.xMin + ((p.xMax - p.xMin) * i) / (p.count - 1);
      const radii = p.radii[i % p.radii.length];
      instances.push({
        position: [x, p.topY - radii[1], (i % 2 === 0 ? 1 : -1) * p.zigzag],
        radii, rotation: [0, (i * 0.7) % Math.PI, 0],
        color: colors[i % colors.length],
      });
    }
  } else if (p.rule === 'stepping-stones-ranges') {
    // 海峡・小島拡張（2026-12-24）: 水隙間ごとの飛び石列（小島を挟む複数区間）
    let idx = 0;
    for (const [xMin, xMax] of p.ranges) {
      const count = Math.max(1, Math.round((xMax - xMin) / p.spacing) + 1);
      for (let i = 0; i < count; i++, idx++) {
        const x = count === 1 ? (xMin + xMax) / 2 : xMin + ((xMax - xMin) * i) / (count - 1);
        const radii = p.radii[idx % p.radii.length];
        instances.push({
          position: [x, p.topY - radii[1], (p.z || 0) + (idx % 2 === 0 ? 1 : -1) * p.zigzag],
          radii, rotation: [0, (idx * 0.7) % Math.PI, 0],
          color: colors[idx % colors.length],
        });
      }
    }
  } else {
    throw new TypeError(`unsupported ellipsoid-instances rule: ${p.rule}`);
  }
  return { ...part, instances, triangles: instances.length * (p.ballTriangles || 160) };
}

// --- 海峡・小島拡張（2026-12-24）：円錐台（島）・円錐（樹木）インスタンス ---
function frustumInstances(part) {
  const p = part.params;
  const colors = partColors(part);
  const seg = p.segments || 24;
  if (p.rule !== 'explicit') throw new TypeError(`unsupported frustum-instances rule: ${p.rule}`);
  const instances = p.instances.map((inst, i) => ({
    position: inst.position, size: inst.size, topRatio: inst.topRatio ?? 0.65,
    rotation: inst.rotation || [0, 0, 0],
    color: inst.color || colors[i % colors.length],
  }));
  return { ...part, instances, triangles: instances.length * seg * 4 };
}

function coneInstances(part) {
  const p = part.params;
  const colors = partColors(part);
  const seg = p.segments || 10;
  if (p.rule !== 'explicit') throw new TypeError(`unsupported cone-instances rule: ${p.rule}`);
  const instances = p.instances.map((inst, i) => ({
    position: inst.position, radius: inst.radius, height: inst.height,
    rotation: inst.rotation || [0, 0, 0],
    color: inst.color || colors[i % colors.length],
  }));
  return { ...part, instances, triangles: instances.length * seg * 2 };
}

// --- 開拓景観拡張（2026-12-27、TI-K03-01）：水平平面（地面・川・道・畑） ---
// size=[幅, 奥行]、既定で水平（rotation [-π/2,0,0]）に置く。三角形は1枚2。
function planeInstances(part) {
  const p = part.params;
  const colors = partColors(part);
  if (p.rule !== 'explicit') throw new TypeError(`unsupported plane-instances rule: ${p.rule}`);
  const instances = p.instances.map((inst, i) => ({
    position: inst.position,
    size: [inst.size[0], inst.size[1], 1],
    rotation: inst.rotation || [-Math.PI / 2, 0, 0],
    color: inst.color || colors[i % colors.length],
  }));
  return { ...part, instances, triangles: instances.length * 2 };
}

// --- 日本建築外観拡張（2026-12-24）：屋根プリズム（切妻・寄棟） ---
function prismInstances(part) {
  const p = part.params;
  const colors = partColors(part);
  if (p.rule !== 'explicit') throw new TypeError(`unsupported prism-instances rule: ${p.rule}`);
  const instances = p.instances.map((inst, i) => {
    const ridgeRatio = inst.ridgeRatio ?? 1;
    if (!(ridgeRatio >= 0 && ridgeRatio <= 1)) throw new TypeError(`ridgeRatio out of range: ${ridgeRatio}`);
    return {
      position: inst.position, size: inst.size, ridgeRatio,
      rotation: inst.rotation || [0, 0, 0],
      color: inst.color || colors[i % colors.length],
    };
  });
  // 底面2＋前後斜面各2＋両端各1＝8（四角錐 ridgeRatio=0 のみ6）
  const triangles = instances.reduce((s, inst) => s + (inst.ridgeRatio === 0 ? 6 : 8), 0);
  return { ...part, instances, triangles };
}


// --- スポーツカー拡張（2026-12-24登録）：断面ステーション列ロフト ---
// stations[]: {x, halfWidth, yBottom, yTop, topRatio?, shoulder?} をX方向に接続する閉ロフト。
// 流線型改訂（2026-12-24 Bacon指示）：断面は丸み断面（肩・下部の角を円弧化）、
// params.smooth=true のときステーション間をCatmull-Rom補間（params.subdivisions、既定4）して
// 前後方向も滑らかな曲線にする。bbox（halfWidth・yBottom・yTop）は制御ステーションの値を保つ。
// タイヤ重なり修正（2026-12-24 Bacon指摘）：側面を6分割して断面34点とし、
// params.arches=[{x,y,radius}] で車体側面にホイールアーチ切り欠きを開ける（mesh出力）。
// station.shoulder は肩円弧半径の上限比（既定0.9、小さいほど側面が上まで垂直に立つ）。
function loftSection(st, sideSeg = 6, bottomSeg = 1) {
  const hw = st.halfWidth, yb = st.yBottom, yt = st.yTop;
  const tw = hw * (st.topRatio ?? 0.85);
  const h = yt - yb;
  const rTop = Math.max(0.001, Math.min(hw - tw, h * (st.shoulder ?? 0.9), hw * 0.9));
  const rBot = Math.max(0.001, Math.min(hw * 0.18, h * 0.45));
  const topHalf = hw - rTop;
  const pts = [[st.x, yb, -(hw - rBot)]];
  const arc = (cy, cz, r, a0, a1, n) => { // 始点を除く n 点（終点含む）
    for (let i = 1; i <= n; i++) {
      const a = a0 + (a1 - a0) * i / n;
      pts.push([st.x, cy + r * Math.sin(a), cz + r * Math.cos(a)]);
    }
  };
  arc(yb + rBot, -(hw - rBot), rBot, -Math.PI / 2, -Math.PI, 4); // 左下円弧 → (-hw, yb+rBot)
  for (let i = 1; i < sideSeg; i++) pts.push([st.x, (yb + rBot) + ((yt - rTop) - (yb + rBot)) * i / sideSeg, -hw]); // 左側面分割
  pts.push([st.x, yt - rTop, -hw]);                               // 左側面上端
  arc(yt - rTop, -topHalf, rTop, Math.PI, Math.PI / 2, 6);        // 左肩円弧 → (yt, -topHalf)
  pts.push([st.x, yt, topHalf]);                                  // 上面
  arc(yt - rTop, topHalf, rTop, Math.PI / 2, 0, 6);               // 右肩円弧 → (hw, yt-rTop)
  for (let i = 1; i < sideSeg; i++) pts.push([st.x, (yt - rTop) - ((yt - rTop) - (yb + rBot)) * i / sideSeg, hw]); // 右側面分割
  pts.push([st.x, yb + rBot, hw]);                                // 右側面下端
  arc(yb + rBot, hw - rBot, rBot, 0, -Math.PI / 2, 4);            // 右下円弧 → (yb, hw-rBot)
  // 底面分割（全箇所重なり修正）：底面を幅方向に分割し、アーチ切り欠きが
  // 底面の車輪部分（|z|>0.40）にも効くようにする（底面がタイヤを横切らない）。
  for (let i = 1; i < bottomSeg; i++) {
    pts.push([st.x, yb, (hw - rBot) - 2 * (hw - rBot) * i / bottomSeg]);
  }
  return pts; // 既定34点（sideSegments指定で増える）
}
function smoothStations(stations, subdivisions) {
  if (!subdivisions || subdivisions < 2) return stations;
  const keys = ['halfWidth', 'yBottom', 'yTop', 'topRatio', 'shoulder'];
  const get = (st, k) => k === 'topRatio' ? (st.topRatio ?? 0.85)
    : k === 'shoulder' ? (st.shoulder ?? 0.9) : st[k];
  const cr = (p0, p1, p2, p3, t) => 0.5 * ((2 * p1) + (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
  const out = [];
  for (let i = 0; i < stations.length - 1; i++) {
    const s0 = stations[Math.max(0, i - 1)], s1 = stations[i],
          s2 = stations[i + 1], s3 = stations[Math.min(stations.length - 1, i + 2)];
    for (let j = 0; j < subdivisions; j++) {
      const t = j / subdivisions, st = { x: s1.x + (s2.x - s1.x) * t };
      for (const k of keys) st[k] = cr(get(s0, k), get(s1, k), get(s2, k), get(s3, k), t);
      // 制御値の範囲を超える膨らみを抑え、寸法前提（全幅・全高）を守る
      st.halfWidth = Math.min(st.halfWidth, Math.max(s1.halfWidth, s2.halfWidth));
      st.yTop = Math.min(st.yTop, Math.max(s1.yTop, s2.yTop));
      st.yBottom = Math.max(st.yBottom, Math.min(s1.yBottom, s2.yBottom));
      st.topRatio = Math.max(0.3, Math.min(1, st.topRatio));
      st.shoulder = Math.max(0.05, Math.min(0.9, st.shoulder));
      out.push(st);
    }
  }
  out.push({ ...stations[stations.length - 1] });
  return out;
}
function loftInstances(part) {
  const p = part.params;
  if (!Array.isArray(p.stations) || p.stations.length < 2) {
    throw new TypeError('loft-instances requires params.stations (>=2)');
  }
  for (const st of p.stations) {
    if (!(st.halfWidth > 0) || !(st.yTop > st.yBottom)) {
      throw new TypeError(`invalid loft station: ${JSON.stringify(st)}`);
    }
    const tr = st.topRatio ?? 0.85;
    if (!(tr > 0 && tr <= 1)) throw new TypeError(`topRatio out of range: ${tr}`);
  }
  const stations = p.smooth ? smoothStations(p.stations, p.subdivisions ?? 4) : p.stations;
  const sections = stations.map(st => loftSection(st, p.sideSegments ?? 6, p.bottomSegments ?? 1));
  const ring = sections[0].length;
  if (!sections.every(sec => sec.length === ring)) throw new TypeError('loft ring size mismatch');
  if (!Array.isArray(p.arches) || p.arches.length === 0) {
    const triangles = (sections.length - 1) * ring * 2 + (ring - 2) * 2;
    return { ...part, sections, triangles };
  }
  // ホイールアーチ切り欠き（2026-12-24 Bacon指摘「タイヤとボディが重なっている」）:
  // 側面側（|z|>0.40）の面のうち、重心がアーチ円（中心x,y・半径radius）の内側にある面を除去し、
  // 車輪が入る開口を開ける。上面・底面中央の面は残す。出力はmesh（sectionsは返さない）。
  for (const a of p.arches) {
    if (!(a.radius > 0)) throw new TypeError(`invalid loft arch: ${JSON.stringify(a)}`);
  }
  const vertices = [];
  sections.forEach(sec => sec.forEach(pt => vertices.push(pt)));
  const faces = [];
  const inArch = (idxs) => {
    const c = [0, 1, 2].map(k => idxs.reduce((s, i) => s + vertices[i][k], 0) / idxs.length);
    if (!(Math.abs(c[2]) > 0.40 &&
      p.arches.some(a => Math.hypot(c[0] - a.x, c[1] - a.y) < a.radius))) return false;
    // 全箇所重なり修正：上面・肩（ボンネット／フェンダー上面）の面は切り欠かず残す。
    // 切り欠きは側面と底面のみ（肩に穴が開いて内壁がボンネットへ見えるのを防ぐ）。
    const [v0, v1, v2] = idxs.map(i => vertices[i]);
    const u = [v1[0]-v0[0], v1[1]-v0[1], v1[2]-v0[2]];
    const w = [v2[0]-v0[0], v2[1]-v0[1], v2[2]-v0[2]];
    const ny = u[2]*w[0] - u[0]*w[2];
    const nl = Math.hypot(u[1]*w[2]-u[2]*w[1], ny, u[0]*w[1]-u[1]*w[0]) || 1;
    return ny / nl <= 0.35; // 上向き面のみ残す（底面は法線が下向き）
  };
  for (let i = 0; i < sections.length - 1; i++) {
    for (let j = 0; j < ring; j++) {
      const a = i * ring + j, b = i * ring + (j + 1) % ring;
      const c = (i + 1) * ring + (j + 1) % ring, d = (i + 1) * ring + j;
      if (!inArch([a, b, c])) faces.push([a, b, c]);
      if (!inArch([a, c, d])) faces.push([a, c, d]);
    }
  }
  for (const [base, flip] of [[0, true], [(sections.length - 1) * ring, false]]) {
    for (let j = 1; j < ring - 1; j++) {
      faces.push(flip ? [base, base + j, base + j + 1] : [base, base + j + 1, base + j]);
    }
  }
  return { ...part, mesh: { vertices, faces }, triangles: faces.length };
}

// --- スポーツカー拡張（2026-12-24登録）：ホイールアーチ（リップ＋ホイールハウス内壁） ---
// wheel-arch-instances: instance {x, y, side(-1左/+1右), radius, lipWidth, lipZ:[内,外],
//   tubRadius, tubZ:[内,外], segments?}。アーチ切り欠き縁を覆う環状リップと、
//   車輪を包む半円筒シェルの内壁を1つのmeshで生成する（色は部品色、黒部）。
//   角度範囲は下端が車体下部へ届く -30°〜210°。
function wheelArchInstances(part) {
  const p = part.params;
  if (p.rule !== 'explicit') throw new TypeError(`unsupported wheel-arch-instances rule: ${p.rule}`);
  const colors = partColors(part);
  const vertices = [], faces = [], instances = [];
  p.instances.forEach((inst, idx) => {
    instances.push({ ...inst, color: inst.color || colors[idx % colors.length] });
    const seg = inst.segments || 48;
    const a0 = -Math.PI / 6, a1 = Math.PI + Math.PI / 6;
    const pt = (r, a, z) => [inst.x + r * Math.cos(a), inst.y + r * Math.sin(a), inst.side * z];
    const quadStrip = (rows) => { // rows: 角度方向の点列の配列（帯方向に複数列）
      const base = vertices.length;
      rows.forEach(row => row.forEach(v => vertices.push(v)));
      const n = rows[0].length;
      for (let r = 0; r < rows.length - 1; r++) {
        for (let i = 0; i < n - 1; i++) {
          const a = base + r * n + i, b = a + 1, c = a + n + 1, d = a + n;
          faces.push([a, b, c], [a, c, d]);
        }
      }
    };
    const angles = Array.from({ length: seg + 1 }, (_, i) => a0 + (a1 - a0) * i / seg);
    const rIn = inst.radius - inst.lipWidth / 2, rOut = inst.radius + inst.lipWidth / 2;
    if (inst.includeLip !== false) {
      // リップ: 外側面（環状帯）＋内周面＋外周面（車体色部品として分離可能）
      quadStrip([angles.map(a => pt(rIn, a, inst.lipZ[1])), angles.map(a => pt(rOut, a, inst.lipZ[1]))]);
      quadStrip([angles.map(a => pt(rIn, a, inst.lipZ[0])), angles.map(a => pt(rIn, a, inst.lipZ[1]))]);
      quadStrip([angles.map(a => pt(rOut, a, inst.lipZ[1])), angles.map(a => pt(rOut, a, inst.lipZ[0]))]);
    }
    if (inst.includeTub !== false) {
      // ホイールハウス内壁: 半円筒シェル（内側z〜外側z）＋奥壁（内側zの扇形盤、透け防止）
      quadStrip([angles.map(a => pt(inst.tubRadius, a, inst.tubZ[0])),
                 angles.map(a => pt(inst.tubRadius, a, inst.tubZ[1]))]);
      const center = vertices.length;
      vertices.push([inst.x, inst.y, inst.side * inst.tubZ[0]]);
      const rimBase = vertices.length;
      angles.forEach(a => vertices.push(pt(inst.tubRadius, a, inst.tubZ[0])));
      for (let i = 0; i < seg; i++) faces.push([center, rimBase + i, rimBase + i + 1]);
    }
  });
  return { ...part, instances, mesh: { vertices, faces }, triangles: faces.length };
}


// --- スポーツカー拡張（2026-12-24登録）：曲面パネル ---
// curved-panel-instances: u方向に長く、v方向の上下縁が二次曲線で変化し、
// 法線方向へ膨らむ（dome／bolsterプロファイル）厚み付き曲面パネル。
// ドア（車体曲面と連続する流線型スキン、刃状でない厚み）とシート（座面・背もたれの曲面造形）に使う。
// instance: {origin, uDir, vDir, nDir, lengthU, vMin:[u=-1,0,1での値], vMax:[同],
//   thickness, bulge, profile?, leanV?, cornerRound?, segmentsU?, segmentsV?}
function curvedPanelInstances(part) {
  const p = part.params;
  if (p.rule !== 'explicit') throw new TypeError(`unsupported curved-panel-instances rule: ${p.rule}`);
  const colors = partColors(part);
  const quad = (c, u) => c[1] + (c[2] - c[0]) / 2 * u + (c[0] - 2 * c[1] + c[2]) / 2 * u * u;
  const vertices = [], faces = [], instances = [];
  p.instances.forEach((inst, idx) => {
    const segU = inst.segmentsU || 32, segV = inst.segmentsV || 20;
    const profile = inst.profile || 'dome';
    const cornerRound = inst.cornerRound ?? 0.12;
    const leanV = inst.leanV || 0;
    instances.push({ ...inst, color: inst.color || colors[idx % colors.length] });
    const point = (u, v, outer) => {
      const vLo = quad(inst.vMin, u), vHi = quad(inst.vMax, u);
      const vC = (vLo + vHi) / 2;
      const shrink = 1 - cornerRound * Math.pow(Math.abs(u), 6);
      const vv = vC + ((vLo + (vHi - vLo) * (v + 1) / 2) - vC) * shrink;
      const fu = Math.pow(Math.max(0, Math.cos(u * Math.PI / 2)), 0.7);
      const fv = Math.pow(Math.max(0, Math.cos(v * Math.PI / 2)), 0.7);
      let prof;
      if (profile === 'bolster') prof = fu * (0.30 + 0.70 * Math.pow(Math.abs(v), 3));
      else if (profile === 'cushion') prof = fu * (0.45 + 0.55 * Math.pow(Math.abs(v), 3));
      else prof = fu * fv;
      const off = (outer ? inst.thickness / 2 + inst.bulge * prof
                         : -inst.thickness / 2 + inst.bulge * 0.35 * prof)
                  + leanV * (v + 1) / 2;
      const a = u * inst.lengthU / 2;
      return [0, 1, 2].map(i => inst.origin[i] + inst.uDir[i] * a + inst.vDir[i] * vv + inst.nDir[i] * off);
    };
    const grids = [];
    for (const outer of [true, false]) {
      const grid = [];
      for (let i = 0; i <= segU; i++) {
        const row = [];
        for (let j = 0; j <= segV; j++) {
          row.push(vertices.length);
          vertices.push(point(-1 + 2 * i / segU, -1 + 2 * j / segV, outer));
        }
        grid.push(row);
      }
      grids.push(grid);
      for (let i = 0; i < segU; i++) for (let j = 0; j < segV; j++) {
        const a = grid[i][j], b = grid[i + 1][j], c = grid[i + 1][j + 1], d = grid[i][j + 1];
        if (outer) faces.push([a, b, c], [a, c, d]); else faces.push([a, c, b], [a, d, c]);
      }
    }
    const [go, gi] = grids;
    const edge = (o0, o1, i0, i1) => faces.push([o0, i0, i1], [o0, i1, o1]);
    for (let i = 0; i < segU; i++) { edge(go[i][0], go[i + 1][0], gi[i][0], gi[i + 1][0]); edge(go[i + 1][segV], go[i][segV], gi[i + 1][segV], gi[i][segV]); }
    for (let j = 0; j < segV; j++) { edge(go[segU][j], go[segU][j + 1], gi[segU][j], gi[segU][j + 1]); edge(go[0][j + 1], go[0][j], gi[0][j + 1], gi[0][j]); }
  });
  return { ...part, instances, mesh: { vertices, faces }, triangles: faces.length };
}

// --- スポーツカー拡張（2026-12-24登録）：後面平面サイドミラー ---
// side-mirror-instances: ハウジングは後面が平面（local x=0）の形状で、前方（+x）へ
// 丸く収まる曲面。後面は外形楕円と鏡面楕円の間の環状面（ベゼル色）で、鏡面は
// 同じ平面 x=0 の平面楕円盤として面一に組み込まれる（境界頂点を共有し分離しない）。
// instance: {kind:'housing'|'glass'|'ellipsoid', position, radii, mirrorRadii?,
//   bezelColor?, rotation?, color?}
// housing: position=後面中心、radii=[深さ, 半径Y, 半径Z]、mirrorRadii=[半径Y, 半径Z]
// glass:   position=平面中心、radii=[0, 半径Y, 半径Z]（平面楕円盤）
// ellipsoid: 支柱・取付ベース（中心・半径）
function sideMirrorInstances(part) {
  const p = part.params;
  if (p.rule !== 'explicit') throw new TypeError(`unsupported side-mirror-instances rule: ${p.rule}`);
  const colors = partColors(part);
  const vertices = [], faces = [], faceColors = [], instances = [];
  const SEG = 48;
  const rotMat = (r) => {
    const [rx, ry, rz] = r || [0, 0, 0];
    const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry);
    const cz = Math.cos(rz), sz = Math.sin(rz);
    return [
      [cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx],
      [sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx],
      [-sy, cy * sx, cy * cx],
    ];
  };
  p.instances.forEach((inst, idx) => {
    const color = inst.color || colors[idx % colors.length];
    instances.push({ kind: inst.kind, origin: inst.position, radii: inst.radii,
      ...(inst.mirrorRadii ? { mirrorRadii: inst.mirrorRadii } : {}),
      rotation: inst.rotation || [0, 0, 0], color });
    const R = rotMat(inst.rotation);
    const put = (v) => {
      vertices.push([0, 1, 2].map((i) =>
        inst.position[i] + R[i][0] * v[0] + R[i][1] * v[1] + R[i][2] * v[2]));
      return vertices.length - 1;
    };
    const face = (a, b, c, col) => { faces.push([a, b, c]); faceColors.push(col || color); };
    const ring = (x, ry, rz) => {
      const ids = [];
      for (let j = 0; j < SEG; j++) {
        const a = 2 * Math.PI * j / SEG;
        ids.push(put([x, ry * Math.cos(a), rz * Math.sin(a)]));
      }
      return ids;
    };
    if (inst.kind === 'housing') {
      const [depth, ry, rz] = inst.radii;
      const [my, mz] = inst.mirrorRadii;
      const profile = [[0, 1], [0.20, 0.997], [0.42, 0.975], [0.62, 0.925], [0.80, 0.83], [0.92, 0.66]];
      const rings = profile.map(([u, s]) => ring(depth * u, ry * s, rz * s));
      for (let i = 0; i < rings.length - 1; i++) {
        for (let j = 0; j < SEG; j++) {
          const k = (j + 1) % SEG;
          face(rings[i][j], rings[i + 1][j], rings[i + 1][k]);
          face(rings[i][j], rings[i + 1][k], rings[i][k]);
        }
      }
      const tip = put([depth, 0, 0]);
      const last = rings[rings.length - 1];
      for (let j = 0; j < SEG; j++) face(last[j], tip, last[(j + 1) % SEG]);
      // 後面平面の環状ベゼル（外形楕円〜鏡面楕円、x=0 の平面）
      const inner = ring(0, my, mz);
      const bezel = inst.bezelColor || color;
      for (let j = 0; j < SEG; j++) {
        const k = (j + 1) % SEG;
        face(rings[0][j], inner[k], inner[j], bezel);
        face(rings[0][j], rings[0][k], inner[k], bezel);
      }
    } else if (inst.kind === 'glass') {
      // 平面楕円盤（x=0）。境界はハウジング後面の内側楕円と同一座標で面一。
      const [, ry, rz] = inst.radii;
      const rim = ring(0, ry, rz);
      const center = put([0, 0, 0]);
      for (let j = 0; j < SEG; j++) face(center, rim[(j + 1) % SEG], rim[j]);
    } else if (inst.kind === 'ellipsoid') {
      const [rx, ry, rz] = inst.radii;
      const NU = 24, NV = 12, rows = [];
      for (let i = 0; i <= NV; i++) {
        const phi = Math.PI * i / NV, row = [];
        for (let j = 0; j < NU; j++) {
          const th = 2 * Math.PI * j / NU;
          row.push(put([rx * Math.sin(phi) * Math.cos(th), ry * Math.cos(phi),
            rz * Math.sin(phi) * Math.sin(th)]));
        }
        rows.push(row);
      }
      for (let i = 0; i < NV; i++) for (let j = 0; j < NU; j++) {
        const k = (j + 1) % NU;
        face(rows[i][j], rows[i + 1][j], rows[i + 1][k]);
        face(rows[i][j], rows[i + 1][k], rows[i][k]);
      }
    } else {
      throw new TypeError(`unsupported side-mirror kind: ${inst.kind}`);
    }
  });
  return { ...part, instances, mesh: { vertices, faces, faceColors }, triangles: faces.length };
}

// --- スポーツカー一体成形拡張（2026-12-24登録）：一体成形表面の境界分割生成 ---
// unibody-shell-instances: 車体全体を1つの流線型マスター表面（制御ステーション列×
// 丸み断面プロファイルの閉ロフト格子）として一体成形し、その全面を境界線の領域述語で
// 切り分けて部品群へ割り当てる。隣り合う部品は同じ境界辺・同じ境界頂点を共有するため、
// 閉状態の段差・隙間は原理的に0になる。各部品は厚み（内面は法線方向内側へオフセット、
// 境界には縁壁）を持てる。layer:'overlay' の領域はマスター面のオフセット複製
// （ドア内張り等）として独立に生成し、全面割り当てには参加しない。
// params: {stations:[{x,halfWidth,yBottom,beltY,yTop,topHalf,upperHalf,sideLowY?}],
//   stationSubdivisions, profileSegments:{bottom,lower,sidelow,side,shoulder,upper,top},
//   arches:[{x,y,radius}], regions:[{id,color,thickness,layer?,offsetInward?,when}],
//   doorArticulation:[{parts,hinge,pitchRad,rollRad,phase:{rollLead}}], doorOpen}
// when は clause または clause 配列（いずれか一致）。clause:
//   {cat:[...], side:-1|1, x:[min,max], y:[min,max], zAbs:[min,max], segT:[min,max],
//    xMinByY:[[y,x]...], xMaxByY, zAbsMaxByX:[[x,z]...], zAbsMinByX, yMinByX, yMaxByX}
const UNIBODY_CATS = ['bottom', 'lower', 'sidelow', 'side', 'shoulder', 'upper', 'top'];
function piecewise(pts, v) {
  if (v <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (v <= pts[i][0]) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      return y0 + (y1 - y0) * (v - x0) / Math.max(1e-9, x1 - x0);
    }
  }
  return pts[pts.length - 1][1];
}
// clause.cat の集合化キャッシュ（判定結果は includes と同一、TTI対策の高速化）
const clauseCatSets = new WeakMap();
function clauseCatSet(clause) {
  let set = clauseCatSets.get(clause);
  if (!set) { set = new Set(clause.cat); clauseCatSets.set(clause, set); }
  return set;
}
function unibodyClauseMatch(clause, f) {
  const c = f.centroid;
  if (clause.cat && !clauseCatSet(clause).has(f.cat)) return false;
  if (clause.side !== undefined && f.side !== 0 && f.side !== clause.side) return false;
  if (clause.x && (c[0] < clause.x[0] || c[0] > clause.x[1])) return false;
  if (clause.y && (c[1] < clause.y[0] || c[1] > clause.y[1])) return false;
  if (clause.zAbs && (Math.abs(c[2]) < clause.zAbs[0] || Math.abs(c[2]) > clause.zAbs[1])) return false;
  if (clause.segT && (f.segT < clause.segT[0] || f.segT > clause.segT[1])) return false;
  if (clause.xMinByY && c[0] < piecewise(clause.xMinByY, c[1])) return false;
  if (clause.xMaxByY && c[0] > piecewise(clause.xMaxByY, c[1])) return false;
  if (clause.zAbsMaxByX && Math.abs(c[2]) > piecewise(clause.zAbsMaxByX, c[0])) return false;
  if (clause.zAbsMinByX && Math.abs(c[2]) < piecewise(clause.zAbsMinByX, c[0])) return false;
  if (clause.yMinByX && c[1] < piecewise(clause.yMinByX, c[0])) return false;
  if (clause.yMaxByX && c[1] > piecewise(clause.yMaxByX, c[0])) return false;
  return true;
}
function unibodyRegionMatch(region, f) {
  const clauses = Array.isArray(region.when) ? region.when : [region.when];
  return clauses.some((cl) => unibodyClauseMatch(cl, f));
}
function unibodyStations(stations, subdivisions) {
  const keys = ['halfWidth', 'yBottom', 'beltY', 'yTop', 'topHalf', 'upperHalf', 'sideLowY'];
  const get = (st, k) => k === 'sideLowY' ? (st.sideLowY ?? 0.30) : st[k];
  const cr = (p0, p1, p2, p3, t) => 0.5 * ((2 * p1) + (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
  const out = [];
  for (let i = 0; i < stations.length - 1; i++) {
    const s0 = stations[Math.max(0, i - 1)], s1 = stations[i],
          s2 = stations[i + 1], s3 = stations[Math.min(stations.length - 1, i + 2)];
    for (let j = 0; j < subdivisions; j++) {
      const t = j / subdivisions, st = { x: s1.x + (s2.x - s1.x) * t };
      for (const k of keys) st[k] = cr(get(s0, k), get(s1, k), get(s2, k), get(s3, k), t);
      // 制御値の範囲を超える膨らみを抑え、寸法前提（全幅・全高・最低地上高）を守る
      st.halfWidth = Math.min(st.halfWidth, Math.max(s1.halfWidth, s2.halfWidth));
      st.yTop = Math.min(st.yTop, Math.max(s1.yTop, s2.yTop));
      st.yBottom = Math.max(st.yBottom, Math.min(s1.yBottom, s2.yBottom));
      st.beltY = Math.min(st.beltY, st.yTop - 0.02);
      st.topHalf = Math.max(0.05, Math.min(st.topHalf, st.halfWidth - 0.05));
      st.upperHalf = Math.max(st.topHalf + 0.01, Math.min(st.upperHalf, st.halfWidth - 0.01));
      out.push(st);
    }
  }
  out.push({ ...stations[stations.length - 1], sideLowY: stations[stations.length - 1].sideLowY ?? 0.30 });
  return out;
}
function unibodyProfile(st, profileSegments) {
  const hw = st.halfWidth, yb = st.yBottom, yt = st.yTop;
  const sideLowY = Math.max(yb + 0.09, Math.min(st.sideLowY ?? 0.30, st.beltY - 0.06));
  // 半断面キー（底面中心→上面中心）: [z, y]
  const K = [
    [0, yb], [hw * 0.82, yb], [hw * 0.985, yb + 0.07], [hw, sideLowY],
    [hw * 0.995, st.beltY], [st.upperHalf, (st.beltY + yt) / 2],
    [st.topHalf, yt - 0.015], [0, yt],
  ];
  const ext = [[-K[1][0], K[1][1]], ...K, [-K[6][0], K[6][1]]];
  // 張力付きHermite補間（Catmull-Romの張力を下げ、キー間隔が小さい区間の折れ返しを防ぐ）
  const cr = (p0, p1, p2, p3, t) => {
    const m1 = 0.35 * (p2 - p0) / 2, m2 = 0.35 * (p3 - p1) / 2;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p1 + (t3 - 2 * t2 + t) * m1 +
           (-2 * t3 + 3 * t2) * p2 + (t3 - t2) * m2;
  };
  // prof[catIdx][j]（j=0..seg）: 区間内サンプル（曲面化、寸法範囲へクランプ）
  const prof = UNIBODY_CATS.map((cat, ci) => {
    const seg = profileSegments[cat];
    const pts = [];
    for (let j = 0; j <= seg; j++) {
      const t = j / seg;
      let z = cr(ext[ci][0], ext[ci + 1][0], ext[ci + 2][0], ext[ci + 3][0], t);
      let y = cr(ext[ci][1], ext[ci + 1][1], ext[ci + 2][1], ext[ci + 3][1], t);
      // キー区間の範囲内へクランプし、補間の折れ返し（法線反転）を防ぐ
      z = Math.max(Math.min(K[ci][0], K[ci + 1][0]), Math.min(Math.max(K[ci][0], K[ci + 1][0]), z));
      y = Math.max(Math.min(K[ci][1], K[ci + 1][1]), Math.min(Math.max(K[ci][1], K[ci + 1][1]), y));
      if (j === 0) { z = K[ci][0]; y = K[ci][1]; }
      if (j === seg) { z = K[ci + 1][0]; y = K[ci + 1][1]; }
      pts.push([st.x, y, z]);
    }
    return pts;
  });
  // リング点列と区間列: 底面中心→右側面→上面中心→左側面→（底面中心へ戻る）
  const points = [], segs = [];
  UNIBODY_CATS.forEach((cat, ci) => {
    const seg = profileSegments[cat];
    for (let j = 0; j < seg; j++) {
      points.push(prof[ci][j]);
      segs.push({ cat, segT: (j + 0.5) / seg, side: 1 });
    }
  });
  points.push(prof[6][profileSegments.top]); // 上面中心（左上区間の始点）
  segs.push({ cat: 'top', segT: 1 - 0.5 / profileSegments.top, side: -1 });
  for (let ci = 6; ci >= 0; ci--) {
    const cat = UNIBODY_CATS[ci], seg = profileSegments[cat];
    for (let j = seg - 1; j >= 0; j--) {
      if (ci === 6 && j === seg - 1) continue; // 上面中心は追加済み
      const p = prof[ci][j + 1];
      points.push([p[0], p[1], -p[2]]);
      segs.push({ cat, segT: (j + 0.5) / seg, side: -1 });
    }
  }
  return { points, segs };
}
function unibodyShell(part) {
  const p = part.params;
  if (!Array.isArray(p.stations) || p.stations.length < 2) throw new TypeError('unibody-shell requires params.stations');
  if (!Array.isArray(p.regions) || p.regions.length === 0) throw new TypeError('unibody-shell requires params.regions');
  const regionIds = p.regions.map((r) => r.id);
  if (new Set(regionIds).size !== regionIds.length) throw new TypeError('unibody region id duplicated');
  const stations = unibodyStations(p.stations, p.stationSubdivisions ?? 8);
  const rings = stations.map((st) => unibodyProfile(st, p.profileSegments));
  const ringSize = rings[0].points.length;
  if (!rings.every((r) => r.points.length === ringSize && r.segs.length === ringSize)) {
    throw new TypeError('unibody ring size mismatch');
  }
  const vertices = [];
  rings.forEach((r) => r.points.forEach((pt) => vertices.push(pt)));
  const faces = []; // {v:[i,j,k], cat, segT, side, centroid}
  const addFace = (v, cat, segT, side) => {
    const A = vertices[v[0]], B = vertices[v[1]], C = vertices[v[2]];
    const centroid = [(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3, (A[2] + B[2] + C[2]) / 3];
    faces.push({ v, cat, segT, side: Math.abs(centroid[2]) < 1e-9 ? 0 : Math.sign(centroid[2]), centroid });
  };
  for (let i = 0; i < stations.length - 1; i++) {
    for (let s = 0; s < ringSize; s++) {
      const s2 = (s + 1) % ringSize;
      const a = i * ringSize + s, b = i * ringSize + s2;
      const c = (i + 1) * ringSize + s2, d = (i + 1) * ringSize + s;
      const seg = rings[i].segs[s];
      addFace([a, c, b], seg.cat, seg.segT, seg.side);
      addFace([a, d, c], seg.cat, seg.segT, seg.side);
    }
  }
  // 前後端面キャップ（内側リング2段＋中心点で細分化し、灯火帯の境界を切れるようにする）
  const capNormalOverride = new Map();
  const cap = (stationIdx, cat, flip) => {
    const st = stations[stationIdx], cy = (st.yBottom + st.yTop) / 2;
    const ringBase = stationIdx * ringSize;
    const insetBases = [];
    for (const f of [0.80, 0.60, 0.40, 0.20]) {
      insetBases.push(vertices.length);
      for (let s = 0; s < ringSize; s++) {
        const [x, y, z] = vertices[ringBase + s];
        capNormalOverride.set(vertices.length, [flip ? 1 : -1, 0, 0]);
        vertices.push([x, cy + (y - cy) * f, z * f]);
      }
    }
    const center = vertices.length;
    capNormalOverride.set(center, [flip ? 1 : -1, 0, 0]);
    vertices.push([st.x, cy, 0]);
    const layers = [[ringBase, 1], [insetBases[0], 0.80], [insetBases[1], 0.60], [insetBases[2], 0.40], [insetBases[3], 0.20]];
    for (let li = 0; li < layers.length - 1; li++) {
      const [b0, f0] = layers[li], [b1, f1] = layers[li + 1];
      for (let s = 0; s < ringSize; s++) {
        const s2 = (s + 1) % ringSize;
        const quad = [b0 + s, b0 + s2, b1 + s2, b1 + s];
        if (flip) { addFace([quad[0], quad[2], quad[1]], cat, (f0 + f1) / 2, 0); addFace([quad[0], quad[3], quad[2]], cat, (f0 + f1) / 2, 0); }
        else { addFace([quad[0], quad[1], quad[2]], cat, (f0 + f1) / 2, 0); addFace([quad[0], quad[2], quad[3]], cat, (f0 + f1) / 2, 0); }
      }
    }
    const [b2] = layers[layers.length - 1];
    for (let s = 0; s < ringSize; s++) {
      const s2 = (s + 1) % ringSize;
      if (flip) addFace([b2 + s, center, b2 + s2], cat, 0.10, 0);
      else addFace([b2 + s, b2 + s2, center], cat, 0.10, 0);
    }
  };
  cap(0, 'capRear', false);
  cap(stations.length - 1, 'capFront', true);
  // 曲線境界分割（2026-12-24）: 切り出しラインを滑らかな曲線として定義し、
  // 境界付近の格子面をその曲線で分割してから領域判定する。境界関数は領域述語の
  // 全制約（範囲・境界線関数）とアーチ円から抽出し、全ての面へ同じ順序で適用する。
  // 共有辺上の交点は辺＋関数のキャッシュで一意化するため、隣り合う部品は同じ
  // 境界辺・同じ境界頂点を共有し続け、段差0・隙間0が保たれる。格子階段は解消される。
  const boundaryFns = [];
  const fnByKey = new Map();
  const addBoundaryFn = (key, rawG, sourceId, context) => {
    if (!fnByKey.has(key)) {
      // 頂点座標配列ごとの境界関数値キャッシュ。分割中にマスター頂点は
      // 変更されないため、再計算と同一の値を返す（TTI対策の高速化）。
      const cache = new WeakMap();
      const g = (v) => {
        let r = cache.get(v);
        if (r === undefined) { r = rawG(v); cache.set(v, r); }
        return r;
      };
      const fn = { key, g, sources: new Set(), contexts: [] };
      fnByKey.set(key, fn); boundaryFns.push(fn);
    }
    const fn = fnByKey.get(key);
    if (sourceId) fn.sources.add(sourceId);
    if (context) fn.contexts.push(context);
  };
  for (const region of p.regions) {
    const clauses = Array.isArray(region.when) ? region.when : [region.when];
    for (const cl of clauses) {
      const ctx = { cat: cl.cat || null, side: cl.side, x: cl.x, y: cl.y, zAbs: cl.zAbs, segT: cl.segT };
      if (cl.x) { addBoundaryFn(`x>=${cl.x[0]}`, (v) => v[0] - cl.x[0], region.id, ctx); addBoundaryFn(`x<=${cl.x[1]}`, (v) => v[0] - cl.x[1], region.id, ctx); }
      if (cl.y) { addBoundaryFn(`y>=${cl.y[0]}`, (v) => v[1] - cl.y[0], region.id, ctx); addBoundaryFn(`y<=${cl.y[1]}`, (v) => v[1] - cl.y[1], region.id, ctx); }
      if (cl.zAbs) { addBoundaryFn(`zAbs>=${cl.zAbs[0]}`, (v) => Math.abs(v[2]) - cl.zAbs[0], region.id, ctx); addBoundaryFn(`zAbs<=${cl.zAbs[1]}`, (v) => Math.abs(v[2]) - cl.zAbs[1], region.id, ctx); }
      if (cl.xMinByY) addBoundaryFn(`xByY:${JSON.stringify(cl.xMinByY)}`, (v) => v[0] - piecewise(cl.xMinByY, v[1]), region.id, ctx);
      if (cl.xMaxByY) addBoundaryFn(`xByY:${JSON.stringify(cl.xMaxByY)}`, (v) => v[0] - piecewise(cl.xMaxByY, v[1]), region.id, ctx);
      if (cl.zAbsMaxByX) addBoundaryFn(`zByX:${JSON.stringify(cl.zAbsMaxByX)}`, (v) => Math.abs(v[2]) - piecewise(cl.zAbsMaxByX, v[0]), region.id, ctx);
      if (cl.zAbsMinByX) addBoundaryFn(`zByX:${JSON.stringify(cl.zAbsMinByX)}`, (v) => Math.abs(v[2]) - piecewise(cl.zAbsMinByX, v[0]), region.id, ctx);
      if (cl.yMinByX) addBoundaryFn(`yByX:${JSON.stringify(cl.yMinByX)}`, (v) => v[1] - piecewise(cl.yMinByX, v[0]), region.id, ctx);
      if (cl.yMaxByX) addBoundaryFn(`yByX:${JSON.stringify(cl.yMaxByX)}`, (v) => v[1] - piecewise(cl.yMaxByX, v[0]), region.id, ctx);
    }
  }
  for (const a of (p.arches || [])) {
    addBoundaryFn(`arch:${a.x},${a.y},${a.radius}`, (v) => Math.hypot(v[0] - a.x, v[1] - a.y) - a.radius, 'wheel-arch',
      { cat: ['sidelow', 'side', 'lower', 'bottom', 'shoulder'], x: [a.x - a.radius, a.x + a.radius], y: [a.y - a.radius, a.y + a.radius] });
  }
  const originalVertexCount = vertices.length;
  const splitCache = new Map();
  const intersectVertex = (idA, idB, fn) => {
    const key = `${fn.key}|${Math.min(idA, idB)}_${Math.max(idA, idB)}`;
    if (splitCache.has(key)) return splitCache.get(key);
    const A = vertices[idA], B = vertices[idB];
    const ga = fn.g(A), gb = fn.g(B);
    const t = Math.max(0, Math.min(1, ga / (ga - gb || 1e-12)));
    const id = vertices.length;
    vertices.push(A.map((v, k) => v + (B[k] - v) * t));
    splitCache.set(key, id);
    return id;
  };
  const clipPolygon = (poly, fn, keepPositive, gs) => {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const cur = poly[i], prev = poly[(i + poly.length - 1) % poly.length];
      const gc = gs[i], gp = gs[(i + poly.length - 1) % poly.length];
      const inC = keepPositive ? gc >= -1e-12 : gc <= 1e-12;
      const inP = keepPositive ? gp >= -1e-12 : gp <= 1e-12;
      if (inC) { if (!inP) out.push(intersectVertex(prev, cur, fn)); out.push(cur); }
      else if (inP) out.push(intersectVertex(prev, cur, fn));
    }
    return out.filter((id, i) => i === 0 || id !== out[i - 1]);
  };
  let splitSegmentCount = 0, doorBoundaryMaxDeviation = 0, boundaryMaxDeviation = 0, degenerateSkipped = 0;
  for (const fn of boundaryFns) {
    fn.isDoor = [...fn.sources].some((id) => id.startsWith('door-'));
    for (const ctx of fn.contexts) if (ctx.cat) ctx.catSet = new Set(ctx.cat);
  }
  const isDoorFn = (fn) => fn.isDoor;
  const splitFaces = [];
  // 面カテゴリごとに、関連しうる境界関数だけを元の順序で保持する事前絞り込み。
  // fnRelevant の cat 条件を満たさない関数はどの面でも関連しないため結果は同一。
  const fnsByCat = new Map();
  const fnsForCat = (cat) => {
    let list = fnsByCat.get(cat);
    if (!list) {
      list = boundaryFns.filter((fn) => fn.contexts.some((ctx) => !ctx.catSet || ctx.catSet.has(cat)));
      fnsByCat.set(cat, list);
    }
    return list;
  };
  const fnRelevant = (fn, f) => fn.contexts.some((ctx) => {
    if (ctx.catSet && !ctx.catSet.has(f.cat)) return false;
    if (ctx.side !== undefined && f.side !== 0 && f.side !== ctx.side) return false;
    const c = f.centroid, m = 0.08;
    if (ctx.x && (c[0] < ctx.x[0] - m || c[0] > ctx.x[1] + m)) return false;
    if (ctx.y && (c[1] < ctx.y[0] - m || c[1] > ctx.y[1] + m)) return false;
    if (ctx.zAbs && (Math.abs(c[2]) < ctx.zAbs[0] - m || Math.abs(c[2]) > ctx.zAbs[1] + m)) return false;
    if (ctx.segT && (f.segT < ctx.segT[0] - 0.2 || f.segT > ctx.segT[1] + 0.2)) return false;
    return true;
  });
  for (const f of faces) {
    let polys = [f.v];
    for (const fn of fnsForCat(f.cat)) {
      if (!fnRelevant(fn, f)) continue;
      const next = [];
      for (const poly of polys) {
        const gs = new Array(poly.length);
        let gMin = Infinity, gMax = -Infinity;
        for (let i = 0; i < poly.length; i++) {
          const gv = fn.g(vertices[poly[i]]);
          gs[i] = gv;
          if (gv < gMin) gMin = gv;
          if (gv > gMax) gMax = gv;
        }
        if (!(gMin < -1e-9 && gMax > 1e-9)) { next.push(poly); continue; }
        // 分割線分（交点2点）の中点の曲線からの偏差を実測する
        const crossings = [];
        for (let i = 0; i < poly.length; i++) {
          const a = poly[i], b = poly[(i + 1) % poly.length];
          const ga = gs[i], gb = gs[(i + 1) % poly.length];
          if ((ga < -1e-9 && gb > 1e-9) || (ga > 1e-9 && gb < -1e-9)) crossings.push(intersectVertex(a, b, fn));
        }
        const uniqCross = [...new Set(crossings)];
        if (uniqCross.length === 2) {
          splitSegmentCount++;
          const mid = vertices[uniqCross[0]].map((v, k) => (v + vertices[uniqCross[1]][k]) / 2);
          const dev = Math.abs(fn.g(mid));
          boundaryMaxDeviation = Math.max(boundaryMaxDeviation, dev);
          if (isDoorFn(fn)) doorBoundaryMaxDeviation = Math.max(doorBoundaryMaxDeviation, dev);
        }
        for (const keepPositive of [true, false]) {
          const clipped = clipPolygon(poly, fn, keepPositive, gs);
          if (clipped.length >= 3) next.push(clipped);
        }
      }
      polys = next;
    }
    for (const poly of polys) {
      for (let i = 1; i + 1 < poly.length; i++) {
        const v = [poly[0], poly[i], poly[i + 1]];
        const A = vertices[v[0]], B = vertices[v[1]], C = vertices[v[2]];
        const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2];
        const wx = C[0] - A[0], wy = C[1] - A[1], wz = C[2] - A[2];
        const area2 = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx);
        if (area2 < 1e-14) { degenerateSkipped++; continue; }
        const centroid = [(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3, (A[2] + B[2] + C[2]) / 3];
        splitFaces.push({ v, cat: f.cat, segT: f.segT,
          side: Math.abs(centroid[2]) < 1e-9 ? 0 : Math.sign(centroid[2]), centroid });
      }
    }
  }
  faces.length = 0;
  faces.push(...splitFaces);
  // ホイールアーチ切り欠き: 側面側の面のうち重心がアーチ円内にある面を除去する。
  // 上面・肩の上向き面は切り欠かない（ボンネット／フェンダー上面に穴を開けない）。
  const faceNormal = (f) => {
    const [a, b, c] = f.v.map((i) => vertices[i]);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const l = Math.hypot(...n) || 1;
    return n.map((v) => v / l);
  };
  const arches = p.arches || [];
  const kept = [], removed = [];
  for (const f of faces) {
    const inArch = Math.abs(f.centroid[2]) > 0.40 &&
      ['sidelow', 'side', 'lower', 'bottom', 'shoulder'].includes(f.cat) &&
      arches.some((a) => Math.hypot(f.centroid[0] - a.x, f.centroid[1] - a.y) < a.radius) &&
      faceNormal(f)[1] <= 0.35;
    (inArch ? removed : kept).push(f);
  }
  // 全面割り当て（shell層は先勝ちでちょうど1部品、overlay層は独立複製）
  const shellRegions = p.regions.filter((r) => r.layer !== 'overlay');
  const overlayRegions = p.regions.filter((r) => r.layer === 'overlay');
  const assignment = new Map(); // face -> regionId
  const unmatched = [];
  // 面カテゴリごとに、一致しうる領域だけを元の順序（先勝ち）で保持する事前絞り込み。
  const regionsByCat = new Map();
  const regionsForCat = (cat) => {
    let list = regionsByCat.get(cat);
    if (!list) {
      list = shellRegions.filter((r) => {
        const clauses = Array.isArray(r.when) ? r.when : [r.when];
        return clauses.some((cl) => !cl.cat || clauseCatSet(cl).has(cat));
      });
      regionsByCat.set(cat, list);
    }
    return list;
  };
  for (const f of kept) {
    const region = regionsForCat(f.cat).find((r) => unibodyRegionMatch(r, f));
    if (region) assignment.set(f, region.id); else unmatched.push(f);
  }
  if (unmatched.length) {
    const ex = unmatched.slice(0, 5).map((f) => `${f.cat}@${f.centroid.map((v) => v.toFixed(2)).join(',')}`).join(' ');
    throw new TypeError(`unibody unmatched faces: ${unmatched.length} (${ex})`);
  }
  // マスター頂点法線（overlayオフセット用）
  const masterNormals = vertices.map(() => [0, 0, 0]);
  for (const f of kept) {
    // 面積重み付き（細長い三角形の巻き反転が頂点法線を支配しないようにする）
    const [a, b, c] = f.v.map((i) => vertices[i]);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    for (const i of f.v) for (let k = 0; k < 3; k++) masterNormals[i][k] += n[k];
  }
  masterNormals.forEach((n) => { const l = Math.hypot(...n) || 1; for (let k = 0; k < 3; k++) n[k] /= l; });
  // 端面キャップ内側頂点の法線は軸方向に固定する（細長いキャップ三角形の巻き反転で
  // 内面オフセットが外側へ出るのを防ぐ）
  for (const [i, n] of capNormalOverride) masterNormals[i] = n;
  const buildRegionPart = (region, regionFaces) => {
    const thickness = region.thickness ?? 0;
    const offset = region.offsetInward ?? 0;
    const outVertices = [], outFaces = [], outerIndex = new Map(), innerIndex = new Map();
    const outerPos = (i) => {
      if (offset === 0) return vertices[i];
      const n = masterNormals[i];
      return vertices[i].map((v, k) => v - n[k] * offset);
    };
    const idx = (map, i, pos) => {
      if (!map.has(i)) { map.set(i, outVertices.length); outVertices.push(pos); }
      return map.get(i);
    };
    for (const f of regionFaces) {
      outFaces.push(f.v.map((i) => idx(outerIndex, i, outerPos(i))));
    }
    if (thickness > 0) {
      const innerPos = (i) => {
        const n = masterNormals[i];
        const base = outerPos(i);
        return base.map((v, k) => v - n[k] * thickness);
      };
      for (const f of regionFaces) {
        const [a, b, c] = f.v.map((i) => idx(innerIndex, i, innerPos(i)));
        outFaces.push([a, c, b]);
      }
      // 境界縁壁: 部品内で1回だけ現れる辺（切り分け境界・アーチ開口縁）に立てる
      const edgeCount = new Map(), edgeDir = new Map();
      for (const f of regionFaces) {
        for (let e = 0; e < 3; e++) {
          const a = f.v[e], b = f.v[(e + 1) % 3];
          const key = a < b ? a * 1048576 + b : b * 1048576 + a;
          edgeCount.set(key, (edgeCount.get(key) || 0) + 1);
          if (!edgeDir.has(key)) edgeDir.set(key, [a, b]);
        }
      }
      for (const [key, count] of edgeCount) {
        if (count !== 1) continue;
        const [a, b] = edgeDir.get(key);
        const oa = outerIndex.get(a), ob = outerIndex.get(b);
        const ia = idx(innerIndex, a, innerPos(a)), ib = idx(innerIndex, b, innerPos(b));
        outFaces.push([oa, ob, ib], [oa, ib, ia]);
      }
    }
    const { when, layer, offsetInward, thickness: _t, ...rest } = region;
    const part = {
      ...rest, geometry: 'unibody-shell-instances', shellRegion: layer !== 'overlay',
      thickness, instances: [], mesh: { vertices: outVertices, faces: outFaces },
      triangles: outFaces.length,
    };
    // 境界統計（遅延計算）専用の内部参照。列挙・直列化には含めない。
    Object.defineProperties(part, {
      _outerIndex: { value: outerIndex },
      _faceCount: { value: regionFaces.length },
    });
    return part;
  };
  const facesByRegion = new Map(shellRegions.map((r) => [r.id, []]));
  for (const f of kept) facesByRegion.get(assignment.get(f)).push(f);
  const parts = [];
  for (const region of shellRegions) {
    parts.push(buildRegionPart(region, facesByRegion.get(region.id)));
  }
  for (const region of overlayRegions) {
    parts.push(buildRegionPart(region, kept.filter((f) => unibodyRegionMatch(region, f))));
  }
  // 境界実測（検証用統計）は描画に不要なため、初回アクセス時に計算する
  // （TTI対策の段階分割。値は従来どおり閉状態・ドア姿勢変換前の実測）。
  // ドア開状態の生産では変換前に確定させるため即時計算する。
  const doorOpen = p.doorOpen ?? 0;
  const computeStats = () => {
    // 境界実測（閉状態・ドア姿勢変換前）: 隣接部品ペアの共有境界辺・長さ・共有頂点距離
    const edgeOwners = new Map();
    for (const f of kept) {
      const owner = assignment.get(f);
      for (let e = 0; e < 3; e++) {
        const a = f.v[e], b = f.v[(e + 1) % 3];
        const key = a < b ? a * 1048576 + b : b * 1048576 + a;
        if (!edgeOwners.has(key)) edgeOwners.set(key, { a: Math.min(a, b), b: Math.max(a, b), owners: [] });
        edgeOwners.get(key).owners.push(owner);
      }
    }
    const partById = new Map(parts.map((pt) => [pt.id, pt]));
    const boundaryPairs = new Map();
    let archBoundaryEdges = 0;
    for (const { a, b, owners } of edgeOwners.values()) {
      const uniq = [...new Set(owners)];
      if (uniq.length === 1) { if (owners.length === 1) archBoundaryEdges++; continue; } // アーチ開口縁（リップが覆う）
      const pairKey = uniq.sort().join(' x ');
      if (!boundaryPairs.has(pairKey)) {
        boundaryPairs.set(pairKey, { pair: uniq, edges: 0, length: 0, maxSharedVertexGap: 0, maxStep: 0 });
      }
      const rec = boundaryPairs.get(pairKey);
      rec.edges++;
      rec.length += Math.hypot(...vertices[a].map((v, k) => v - vertices[b][k]));
      for (const vid of [a, b]) {
        const positions = uniq.map((id) => {
          const pt = partById.get(id);
          return pt.mesh.vertices[pt._outerIndex.get(vid)];
        });
        for (let i = 1; i < positions.length; i++) {
          const gap = Math.hypot(...positions[0].map((v, k) => v - positions[i][k]));
          rec.maxSharedVertexGap = Math.max(rec.maxSharedVertexGap, gap);
          rec.maxStep = Math.max(rec.maxStep, gap); // 同一頂点共有のため段差も同値
        }
      }
    }
    // 角接触ペア: 境界辺は共有しないが頂点を共有する部品ペア（4領域が集まる角や
    // 端面境界のT字接合で縁壁同士が接触する）。干渉検査の意図した接続分類に使う。
    const vertexOwners = new Map();
    for (const f of kept) {
      const owner = assignment.get(f);
      for (const vid of f.v) {
        if (!vertexOwners.has(vid)) vertexOwners.set(vid, new Set());
        vertexOwners.get(vid).add(owner);
      }
    }
    const cornerPairMap = new Map();
    for (const owners of vertexOwners.values()) {
      const list = [...owners].sort();
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const key = `${list[i]} x ${list[j]}`;
        if (boundaryPairs.has(key)) continue;
        cornerPairMap.set(key, (cornerPairMap.get(key) || 0) + 1);
      }
    }
    const cornerPairs = [...cornerPairMap.entries()]
      .map(([key, sharedVertices]) => ({ pair: key.split(' x '), sharedVertices }))
      .sort((a, b) => b.sharedVertices - a.sharedVertices);
    return {
      masterFaces: faces.length, keptFaces: kept.length, archRemovedFaces: removed.length,
      assignedFaces: assignment.size, unmatchedFaces: 0,
      stations: stations.length, ringSize,
      regionFaceCounts: Object.fromEntries(parts.map((pt) => [pt.id, pt._faceCount])),
      boundaryPairs: [...boundaryPairs.values()]
        .map((r) => ({ ...r, length: +r.length.toFixed(4) }))
        .sort((x, y) => y.edges - x.edges),
      archBoundaryEdges,
      boundaryFunctionCount: boundaryFns.length,
      boundaryVerticesAdded: vertices.length - originalVertexCount,
      splitSegmentCount, degenerateSkipped,
      boundaryMaxDeviation: +boundaryMaxDeviation.toFixed(6),
      doorBoundaryMaxDeviation: +doorBoundaryMaxDeviation.toFixed(6),
      cornerPairs,
    };
  };
  let cachedStats = doorOpen > 0 ? computeStats() : null;
  // ドア姿勢変換（開状態・中間状態の生産。R=Rx(s*ロール)・Rz(-ピッチ)、ロール先行位相）
  if (doorOpen > 0 && Array.isArray(p.doorArticulation)) {
    const Rx = (a) => { const c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]; };
    const Rz = (a) => { const c = Math.cos(a), s = Math.sin(a); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; };
    const mm = (A, B) => A.map((row, i) => row.map((_, j) => A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j]));
    const mv = (A, v) => A.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);
    for (const door of p.doorArticulation) {
      const s = Math.sign(door.hinge[2]) || 1;
      const lead = door.phase?.rollLead ?? 0.2, span = 1 - lead;
      const tr = Math.min(1, doorOpen / span), tp = Math.max(0, (doorOpen - lead) / span);
      const R = mm(Rx(s * door.rollRad * tr), Rz(-door.pitchRad * tp));
      // 外方張り出し: 開き始めにドア全体を外方へ滑らせ、境界の縁壁・前後フェンダー・
      // ピラーとの干渉を避ける（閉状態の境界共有は不変）
      const slideFactor = doorOpen < 0.3 ? Math.sin(doorOpen / 0.3 * Math.PI / 2)
        : doorOpen < 0.6 ? 1
        : 1 - 0.58 * (() => { const u = (doorOpen - 0.6) / 0.4; return u * u * (3 - 2 * u); })();
      const slide = (door.outSlide ?? 0) * slideFactor;
      for (const pid of door.parts) {
        const pt = partById.get(pid);
        if (!pt) throw new TypeError(`unibody door part not found: ${pid}`);
        pt.mesh.vertices = pt.mesh.vertices.map((v) => {
          const q = mv(R, v.map((x, k) => x - door.hinge[k])).map((x, k) => x + door.hinge[k]);
          q[2] += s * slide;
          return q;
        });
      }
    }
  }
  const result = { parts };
  Object.defineProperty(result, 'stats', {
    enumerable: true,
    get() { if (!cachedStats) cachedStats = computeStats(); return cachedStats; },
  });
  return result;
}

const GENERATORS = {
  'layered-cone': (part) => layeredCone(part),
  cylinder: (part) => cylinder(part),
  star: (part) => star(part),
  'box-instances': (part) => boxInstances(part),
  'cylinder-instances': (part) => cylinderInstances(part),
  'ellipsoid-instances': (part) => ellipsoidInstances(part),
  'frustum-instances': (part) => frustumInstances(part),
  'cone-instances': (part) => coneInstances(part),
  'plane-instances': (part) => planeInstances(part),
  'prism-instances': (part) => prismInstances(part),
  'loft-instances': (part) => loftInstances(part),
  'curved-panel-instances': (part) => curvedPanelInstances(part),
  'wheel-arch-instances': (part) => wheelArchInstances(part),
  'side-mirror-instances': (part) => sideMirrorInstances(part),
};

/**
 * @param {object} spec 仕様JSON（parts[] を含む）
 * @returns {object} 生成済みモデル定義（parts に instances/layers/triangles、全体 bbox・triangles 付き）
 */
export function generatePartList(spec) {
  if (!spec || !Array.isArray(spec.parts) || spec.parts.length === 0) {
    throw new TypeError('spec.parts is required');
  }
  if ('textureUrl' in spec || spec.parts.some((p) => 'textureUrl' in p || 'map' in p)) {
    throw new TypeError('TEXTURE_FORBIDDEN');
  }
  // 共有部品参照（TI-S-I15）は呼び出し側で解決してから渡す。未解決のまま
  // 生成すると形状が欠けるため、黙って進めず明示的に失敗させる。
  const unresolved = spec.parts.find((p) => p && p.ref);
  if (unresolved) throw new TypeError(`UNRESOLVED_PART_REF:${unresolved.id}:${unresolved.ref}`);
  const conePart = spec.parts.find((p) => p.geometry === 'layered-cone');
  const coneParams = conePart ? { ...conePart.params } : null;

  let unibodyShellResult = null;
  const parts = spec.parts.flatMap((part) => {
    if (part.geometry === 'unibody-shell-instances') {
      const shell = unibodyShell(part);
      unibodyShellResult = shell;
      return shell.parts;
    }
    if (part.geometry === 'sphere-instances') {
      if (!coneParams) throw new TypeError('sphere-instances requires a layered-cone part');
      return part.params.rule === 'surface-scatter'
        ? surfaceScatterSpheres(part, coneParams)
        : spiralSpheres(part, coneParams);
    }
    const gen = GENERATORS[part.geometry];
    if (!gen) throw new TypeError(`unsupported geometry: ${part.geometry}`);
    return [gen(part)];
  });

  const triangles = parts.reduce((s, p) => s + p.triangles, 0);
  const bbox = computeBbox(parts);
  const generated = { ...spec, parts, triangles, bbox, generatedBy: 'PartListGenerator' };
  if (unibodyShellResult) {
    // 境界統計は初回アクセス時に計算する（描画経路では計算しない）。
    Object.defineProperty(generated, 'unibodyStats', {
      enumerable: true,
      get() { return unibodyShellResult.stats; },
    });
  }
  return generated;
}

function computeBbox(parts) {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  const grow = (x, y, z, r = 0) => {
    minX = Math.min(minX, x - r); maxX = Math.max(maxX, x + r);
    minY = Math.min(minY, y - r); maxY = Math.max(maxY, y + r);
    minZ = Math.min(minZ, z - r); maxZ = Math.max(maxZ, z + r);
  };
  for (const part of parts) {
    const p = part.params || {};
    if (part.geometry === 'layered-cone') {
      for (const l of part.layers) grow(0, l.centerY, 0, 0), grow(-l.radius, l.centerY - l.height / 2, -l.radius), grow(l.radius, l.centerY + l.height / 2, l.radius);
    } else if (part.geometry === 'cylinder') {
      grow(-p.radius, p.centerY - p.height / 2, -p.radius);
      grow(p.radius, p.centerY + p.height / 2, p.radius);
    } else if (part.geometry === 'star') {
      grow(-p.outerRadius, p.centerY - p.outerRadius, -p.thickness / 2);
      grow(p.outerRadius, p.centerY + p.outerRadius, p.thickness / 2);
    } else if (part.mesh) {
      for (const [x, y, z] of part.mesh.vertices) grow(x, y, z);
    } else if (part.sections) {
      for (const sec of part.sections) for (const [x, y, z] of sec) grow(x, y, z);
    } else if (part.instances) {
      for (const inst of part.instances) {
        const [x, y, z] = inst.position;
        if (inst.size) {
          // バタフライドア拡張: 箱8隅へEuler回転(Rz*Ry*Rx)を適用する厳密bbox
          const [rx, ry, rz] = inst.rotation || [0, 0, 0];
          const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry);
          const cz = Math.cos(rz), sz = Math.sin(rz);
          const R = [
            [cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx],
            [sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx],
            [-sy, cy * sx, cy * cx],
          ];
          for (const dx of [-0.5, 0.5]) for (const dy of [-0.5, 0.5]) for (const dz of [-0.5, 0.5]) {
            const v = [dx * inst.size[0], dy * inst.size[1], dz * inst.size[2]];
            grow(
              x + R[0][0] * v[0] + R[0][1] * v[1] + R[0][2] * v[2],
              y + R[1][0] * v[0] + R[1][1] * v[1] + R[1][2] * v[2],
              z + R[2][0] * v[0] + R[2][1] * v[1] + R[2][2] * v[2],
            );
          }
        } else if (inst.radii) {
          grow(x - inst.radii[0], y - inst.radii[1], z - inst.radii[2]);
          grow(x + inst.radii[0], y + inst.radii[1], z + inst.radii[2]);
        } else if (inst.height !== undefined) {
          // スポーツカー拡張: 円柱軸(+Y)にEuler回転(XYZ)を適用してbboxを求める（車輪のZ軸化に対応）
          const [rx, ry, rz] = inst.rotation || [0, 0, 0];
          const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry);
          const cz = Math.cos(rz), sz = Math.sin(rz);
          // R = Rz*Ry*Rx の第2列（+Y軸の像）
          const axis = [
            cz * sy * sx - sz * cx,
            sz * sy * sx + cz * cx,
            cy * sx,
          ];
          const h2 = inst.height / 2;
          const ex = Math.abs(axis[0]) * h2 + inst.radius * Math.sqrt(Math.max(0, 1 - axis[0] * axis[0]));
          const ey = Math.abs(axis[1]) * h2 + inst.radius * Math.sqrt(Math.max(0, 1 - axis[1] * axis[1]));
          const ez = Math.abs(axis[2]) * h2 + inst.radius * Math.sqrt(Math.max(0, 1 - axis[2] * axis[2]));
          grow(x - ex, y - ey, z - ez);
          grow(x + ex, y + ey, z + ez);
        } else {
          grow(x, y, z, inst.radius || 0);
        }
      }
    }
  }
  return { min: [minX, minY, minZ], max: [maxX, maxY, maxZ] };
}

/** 点灯係数（呼吸×CC11）。消灯は呼び出し側で0にする。 */
export function lightingCoefficient({ elapsedSec = 0, breathingPeriodSec = 2.4, breathingMin = 0.75, cc11 = null } = {}) {
  const breathing = breathingMin + (1 - breathingMin) * (0.5 + 0.5 * Math.sin((2 * Math.PI * elapsedSec) / breathingPeriodSec));
  const cc = cc11 === null || cc11 === undefined ? 1 : 0.7 + 0.6 * Math.min(1, Math.max(0, cc11));
  return breathing * cc;
}
