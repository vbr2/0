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

const GENERATORS = {
  'layered-cone': (part) => layeredCone(part),
  cylinder: (part) => cylinder(part),
  star: (part) => star(part),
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
      for (const inst of part.instances) grow(...inst.position, inst.radius);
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
