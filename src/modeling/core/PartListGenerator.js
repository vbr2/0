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

const GENERATORS = {
  'layered-cone': (part) => layeredCone(part),
  cylinder: (part) => cylinder(part),
  star: (part) => star(part),
  'box-instances': (part) => boxInstances(part),
  'cylinder-instances': (part) => cylinderInstances(part),
  'ellipsoid-instances': (part) => ellipsoidInstances(part),
  'frustum-instances': (part) => frustumInstances(part),
  'cone-instances': (part) => coneInstances(part),
  'prism-instances': (part) => prismInstances(part),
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
  const conePart = spec.parts.find((p) => p.geometry === 'layered-cone');
  const coneParams = conePart ? { ...conePart.params } : null;

  const parts = spec.parts.map((part) => {
    if (part.geometry === 'sphere-instances') {
      if (!coneParams) throw new TypeError('sphere-instances requires a layered-cone part');
      return part.params.rule === 'surface-scatter'
        ? surfaceScatterSpheres(part, coneParams)
        : spiralSpheres(part, coneParams);
    }
    const gen = GENERATORS[part.geometry];
    if (!gen) throw new TypeError(`unsupported geometry: ${part.geometry}`);
    return gen(part);
  });

  const triangles = parts.reduce((s, p) => s + p.triangles, 0);
  const bbox = computeBbox(parts);
  return { ...spec, parts, triangles, bbox, generatedBy: 'PartListGenerator' };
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
    } else if (part.instances) {
      for (const inst of part.instances) {
        const [x, y, z] = inst.position;
        if (inst.size) {
          // 回転Zのみ考慮した近似（箱の4隅）
          const a = (inst.rotation && inst.rotation[2]) || 0;
          const ex = Math.abs(Math.cos(a)) * inst.size[0] / 2 + Math.abs(Math.sin(a)) * inst.size[1] / 2;
          const ax = (inst.rotation && inst.rotation[0]) || 0;
          const ey = Math.abs(Math.sin(a)) * inst.size[0] / 2
            + (Math.abs(Math.cos(ax)) * inst.size[1] + Math.abs(Math.sin(ax)) * inst.size[2]) / 2 * Math.abs(Math.cos(a));
          const ez = (Math.abs(Math.sin(ax)) * inst.size[1] + Math.abs(Math.cos(ax)) * inst.size[2]) / 2;
          const ay = (inst.rotation && inst.rotation[1]) || 0;
          const ex2 = Math.abs(Math.cos(ay)) * ex + Math.abs(Math.sin(ay)) * ez;
          const ez2 = Math.abs(Math.sin(ay)) * ex + Math.abs(Math.cos(ay)) * ez;
          grow(x - ex2, y - ey, z - ez2);
          grow(x + ex2, y + ey, z + ez2);
        } else if (inst.radii) {
          grow(x - inst.radii[0], y - inst.radii[1], z - inst.radii[2]);
          grow(x + inst.radii[0], y + inst.radii[1], z + inst.radii[2]);
        } else if (inst.height !== undefined) {
          const a = (inst.rotation && inst.rotation[2]) || 0;
          const dx = -Math.sin(a) * inst.height / 2;
          const dy = Math.cos(a) * inst.height / 2;
          grow(x - Math.abs(dx) - inst.radius, y - Math.abs(dy) - inst.radius, z - inst.radius);
          grow(x + Math.abs(dx) + inst.radius, y + Math.abs(dy) + inst.radius, z + inst.radius);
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
