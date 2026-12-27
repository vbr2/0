// モデリングエンジン共通基盤（段階3）。three非依存の中間形式で実形状
// （頂点・面）を決定的に生成し、三角形数は生成形状から実測する。
// 仕様の自己申告 triangles は合否・生成数に使わない。
import { IntermediateMesh } from './IntermediateMesh.js';
import { getMaterialSpec } from './MaterialCatalog.js';

export const LOD_LEVELS = ['simple', 'standard', 'high'];
export function normalizeLod(lod) {
  if (lod === 0 || lod === 'simple' || lod === 'low') return 'simple';
  if (lod === 2 || lod === 'high') return 'high';
  return 'standard';
}
export const LOD_INDEX = { simple: 0, standard: 1, high: 2 };
// 要件定義書5.2 単体予算（簡易/標準/高精細）
export const ENGINE_BUDGETS = {
  environment: [2000, 20000, 100000],
  building: [500, 5000, 50000],
  furniture: [200, 2000, 20000],
  props: [250, 1000, 10000],
  nature: [500, 5000, 30000],
  character: [1000, 10000, 60000],
  vehicle: [500, 5000, 40000],
  food: [100, 1000, 10000],
  animal: [1000, 10000, 60000],
  physics: [null, null, null],
  material: [null, null, null],
};
export const ANIMAL_TRIANGLE_LIMIT = 10000;

export function hashString(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}
export function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
}
export function specHashOf(spec) {
  return hashString(stableStringify(spec ?? {}));
}
export function seededRandom(seed) {
  let a = (Number(seed) || 0) >>> 0 || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function specSize(spec = {}, fallback = { width: 1, height: 1, depth: 1 }) {
  const s = spec.size && typeof spec.size === 'object' ? spec.size : spec;
  const num = (v, d) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d);
  const scale = Number.isFinite(Number(spec.scale)) && Number(spec.scale) > 0 ? Number(spec.scale) : 1;
  return {
    width: num(s.width, fallback.width) * scale,
    height: num(s.height, fallback.height) * scale,
    depth: num(s.depth, fallback.depth) * scale,
  };
}
export function specColor(spec, key, fallback) {
  const c = spec?.colors?.[key] ?? (key === 'body' ? spec?.color : undefined);
  return typeof c === 'string' && /^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(c) ? c : fallback;
}

// ---- 実形状ビルダ（頂点・面） ----
function quadFaces(faces, a, b, c, d) { faces.push([a, b, c], [a, c, d]); }

export function boxGeometry(w, h, d, seg = 1) {
  const s = Math.max(1, Math.round(seg));
  const vertices = []; const faces = [];
  const facesDef = [
    // [origin, u, v] 各面を s×s 分割
    [[-w / 2, -h / 2, d / 2], [w, 0, 0], [0, h, 0]],
    [[w / 2, -h / 2, -d / 2], [-w, 0, 0], [0, h, 0]],
    [[w / 2, -h / 2, d / 2], [0, 0, -d], [0, h, 0]],
    [[-w / 2, -h / 2, -d / 2], [0, 0, d], [0, h, 0]],
    [[-w / 2, h / 2, d / 2], [w, 0, 0], [0, 0, -d]],
    [[-w / 2, -h / 2, -d / 2], [w, 0, 0], [0, 0, d]],
  ];
  for (const [o, u, v] of facesDef) {
    const base = vertices.length;
    for (let j = 0; j <= s; j += 1) {
      for (let i = 0; i <= s; i += 1) {
        vertices.push([
          o[0] + (u[0] * i) / s + (v[0] * j) / s,
          o[1] + (u[1] * i) / s + (v[1] * j) / s,
          o[2] + (u[2] * i) / s + (v[2] * j) / s,
        ]);
      }
    }
    for (let j = 0; j < s; j += 1) {
      for (let i = 0; i < s; i += 1) {
        const a = base + j * (s + 1) + i;
        quadFaces(faces, a, a + 1, a + s + 2, a + s + 1);
      }
    }
  }
  return { vertices, faces };
}

export function cylinderGeometry(rTop, rBottom, h, radial = 12, heightSeg = 1, capped = true) {
  const vertices = []; const faces = [];
  for (let j = 0; j <= heightSeg; j += 1) {
    const t = j / heightSeg;
    const r = rBottom + (rTop - rBottom) * t;
    const y = -h / 2 + h * t;
    for (let i = 0; i < radial; i += 1) {
      const a = (i / radial) * Math.PI * 2;
      vertices.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    }
  }
  for (let j = 0; j < heightSeg; j += 1) {
    for (let i = 0; i < radial; i += 1) {
      const a = j * radial + i; const b = j * radial + ((i + 1) % radial);
      quadFaces(faces, a, b, b + radial, a + radial);
    }
  }
  if (capped) {
    const topC = vertices.length; vertices.push([0, h / 2, 0]);
    const botC = vertices.length; vertices.push([0, -h / 2, 0]);
    const topBase = heightSeg * radial;
    for (let i = 0; i < radial; i += 1) {
      faces.push([topC, topBase + i, topBase + ((i + 1) % radial)]);
      faces.push([botC, (i + 1) % radial, i]);
    }
  }
  return { vertices, faces };
}

export function sphereGeometry(rx, ry, rz, widthSeg = 12, heightSeg = 8) {
  const vertices = []; const faces = [];
  for (let j = 0; j <= heightSeg; j += 1) {
    const phi = (j / heightSeg) * Math.PI;
    for (let i = 0; i < widthSeg; i += 1) {
      const theta = (i / widthSeg) * Math.PI * 2;
      vertices.push([
        rx * Math.sin(phi) * Math.cos(theta),
        ry * Math.cos(phi),
        rz * Math.sin(phi) * Math.sin(theta),
      ]);
    }
  }
  for (let j = 0; j < heightSeg; j += 1) {
    for (let i = 0; i < widthSeg; i += 1) {
      const a = j * widthSeg + i; const b = j * widthSeg + ((i + 1) % widthSeg);
      quadFaces(faces, a, b, b + widthSeg, a + widthSeg);
    }
  }
  return { vertices, faces };
}

// 回転体: profile=[[r,y],...] を radial 分割で回す（ボウル等のLathe）
export function latheGeometry(profile, radial = 14) {
  const vertices = []; const faces = [];
  for (const [r, y] of profile) {
    for (let i = 0; i < radial; i += 1) {
      const a = (i / radial) * Math.PI * 2;
      vertices.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    }
  }
  for (let j = 0; j < profile.length - 1; j += 1) {
    for (let i = 0; i < radial; i += 1) {
      const a = j * radial + i; const b = j * radial + ((i + 1) % radial);
      quadFaces(faces, a, b, b + radial, a + radial);
    }
  }
  return { vertices, faces };
}

// 切妻屋根などの三角柱（断面三角形を奥行き方向へ押し出し、分割付き）
export function prismGeometry(w, h, d, seg = 1) {
  const s = Math.max(1, Math.round(seg));
  const vertices = []; const faces = [];
  const tri = [[-w / 2, 0], [w / 2, 0], [0, h]];
  for (let k = 0; k <= s; k += 1) {
    const z = -d / 2 + (d * k) / s;
    for (const [x, y] of tri) vertices.push([x, y, z]);
  }
  for (let k = 0; k < s; k += 1) {
    for (let e = 0; e < 3; e += 1) {
      const a = k * 3 + e; const b = k * 3 + ((e + 1) % 3);
      quadFaces(faces, a, b, b + 3, a + 3);
    }
  }
  faces.push([0, 2, 1]);
  const last = s * 3;
  faces.push([last, last + 1, last + 2]);
  return { vertices, faces };
}

// 地形・布の格子面。heightAt(u,v) で高さを与える
export function gridGeometry(w, d, segX, segZ, heightAt = () => 0) {
  const vertices = []; const faces = [];
  for (let j = 0; j <= segZ; j += 1) {
    for (let i = 0; i <= segX; i += 1) {
      const u = i / segX; const v = j / segZ;
      vertices.push([-w / 2 + w * u, heightAt(u, v), -d / 2 + d * v]);
    }
  }
  for (let j = 0; j < segZ; j += 1) {
    for (let i = 0; i < segX; i += 1) {
      const a = j * (segX + 1) + i;
      quadFaces(faces, a, a + 1, a + segX + 2, a + segX + 1);
    }
  }
  return { vertices, faces };
}

export function transformGeometry(geom, { offset = [0, 0, 0], rotateY = 0, rotateZ = 0, rotateX = 0, scale = [1, 1, 1] } = {}) {
  const cy = Math.cos(rotateY); const sy = Math.sin(rotateY);
  const cz = Math.cos(rotateZ); const sz = Math.sin(rotateZ);
  const cx = Math.cos(rotateX); const sx = Math.sin(rotateX);
  const vertices = geom.vertices.map(([x0, y0, z0]) => {
    let x = x0 * scale[0]; let y = y0 * scale[1]; let z = z0 * scale[2];
    [x, y] = [x * cz - y * sz, x * sz + y * cz];
    [y, z] = [y * cx - z * sx, y * sx + z * cx];
    [x, z] = [x * cy + z * sy, -x * sy + z * cy];
    return [x + offset[0], y + offset[1], z + offset[2]];
  });
  return { vertices, faces: geom.faces.map((f) => [...f]) };
}

export function makePart(id, geom, { color, material = 'wood', roughness, metalness, opacity } = {}) {
  const mat = getMaterialSpec(material);
  let min = [Infinity, Infinity, Infinity]; let max = [-Infinity, -Infinity, -Infinity];
  for (const v of geom.vertices) {
    for (let i = 0; i < 3; i += 1) {
      if (v[i] < min[i]) min[i] = v[i];
      if (v[i] > max[i]) max[i] = v[i];
    }
  }
  if (!geom.vertices.length) { min = [0, 0, 0]; max = [0, 0, 0]; }
  return {
    id,
    geometry: 'mesh',
    color: color || mat.color,
    material,
    roughness: roughness ?? mat.roughness,
    metalness: metalness ?? mat.metalness,
    ...(opacity !== undefined ? { opacity } : {}),
    vertices: geom.vertices,
    faces: geom.faces,
    triangles: geom.faces.length,
    bbox: {
      min, max,
      width: max[0] - min[0], height: max[1] - min[1], depth: max[2] - min[2],
    },
  };
}

export function meshBbox(parts) {
  let min = [Infinity, Infinity, Infinity]; let max = [-Infinity, -Infinity, -Infinity];
  for (const p of parts) {
    const vs = Array.isArray(p.vertices) && p.vertices.length ? p.vertices : null;
    if (vs) {
      for (const v of vs) for (let i = 0; i < 3; i += 1) {
        if (v[i] < min[i]) min[i] = v[i];
        if (v[i] > max[i]) max[i] = v[i];
      }
    } else if (p.bbox?.min) {
      for (let i = 0; i < 3; i += 1) {
        if (p.bbox.min[i] < min[i]) min[i] = p.bbox.min[i];
        if (p.bbox.max[i] > max[i]) max[i] = p.bbox.max[i];
      }
    }
  }
  if (!Number.isFinite(min[0])) { min = [0, 0, 0]; max = [0, 0, 0]; }
  return {
    min, max,
    width: max[0] - min[0], height: max[1] - min[1], depth: max[2] - min[2],
  };
}

export function meshHash(parts) {
  const rounded = parts.map((p) => [
    p.id, p.color,
    (p.vertices || []).map((v) => v.map((n) => Math.round(n * 1e6) / 1e6)),
    p.faces || [],
  ]);
  return hashString(stableStringify(rounded));
}

// 正面固定カメラ（直交投影）の投影マスク実測。占有率・中心u/v・縦横比を返す
export function renderMask(parts, { grid = 96, view = 'front' } = {}) {
  const bbox = meshBbox(parts);
  const axes = view === 'side' ? [2, 1] : view === 'top' ? [0, 2] : [0, 1];
  const w = Math.max(bbox.max[axes[0]] - bbox.min[axes[0]], 1e-9);
  const h = Math.max(bbox.max[axes[1]] - bbox.min[axes[1]], 1e-9);
  const cells = new Uint8Array(grid * grid);
  const toCell = (v, axis, span) => {
    const t = (v - bbox.min[axis]) / span;
    return Math.min(grid - 1, Math.max(0, Math.floor(t * grid)));
  };
  for (const p of parts) {
    const vs = p.vertices || [];
    for (const f of p.faces || []) {
      const pts = f.map((idx) => vs[idx]).filter(Boolean);
      if (pts.length < 3) continue;
      const xs = pts.map((v) => toCell(v[axes[0]], axes[0], w));
      const ys = pts.map((v) => toCell(v[axes[1]], axes[1], h));
      const x0 = Math.min(...xs); const x1 = Math.max(...xs);
      const y0 = Math.min(...ys); const y1 = Math.max(...ys);
      // 三角形内判定（重心座標）で塗る
      const [ax, ay] = [pts[0][axes[0]], pts[0][axes[1]]];
      const [bx, by] = [pts[1][axes[0]], pts[1][axes[1]]];
      const [cx, cy] = [pts[2][axes[0]], pts[2][axes[1]]];
      const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
      for (let gy = y0; gy <= y1; gy += 1) {
        for (let gx = x0; gx <= x1; gx += 1) {
          const px = bbox.min[axes[0]] + ((gx + 0.5) / grid) * w;
          const py = bbox.min[axes[1]] + ((gy + 0.5) / grid) * h;
          if (Math.abs(den) < 1e-12) { cells[gy * grid + gx] = 1; continue; }
          const l1 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / den;
          const l2 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / den;
          const l3 = 1 - l1 - l2;
          if (l1 >= -0.01 && l2 >= -0.01 && l3 >= -0.01) cells[gy * grid + gx] = 1;
        }
      }
    }
  }
  let filled = 0; let sumX = 0; let sumY = 0;
  for (let gy = 0; gy < grid; gy += 1) {
    for (let gx = 0; gx < grid; gx += 1) {
      if (cells[gy * grid + gx]) { filled += 1; sumX += gx + 0.5; sumY += gy + 0.5; }
    }
  }
  return {
    grid, cells, view,
    occupancy: filled / (grid * grid),
    centerU: filled ? sumX / filled / grid : 0.5,
    centerV: filled ? sumY / filled / grid : 0.5,
    aspect: w / h,
    bbox,
  };
}
export function maskIoU(a, b) {
  if (!a?.cells || !b?.cells || a.grid !== b.grid) return 0;
  let inter = 0; let union = 0;
  for (let i = 0; i < a.cells.length; i += 1) {
    if (a.cells[i] && b.cells[i]) inter += 1;
    if (a.cells[i] || b.cells[i]) union += 1;
  }
  return union ? inter / union : 0;
}

// 共通仕様スキーマ。エンジン別は extra で種別・サブ項目を足す
export const COMMON_SPEC_FIELDS = {
  modelId: 'string', id: 'string', name: 'string', kind: 'string', type: 'string',
  engine: 'string', seed: 'number', scale: 'number', version: 'string',
  width: 'number', height: 'number', depth: 'number',
  size: 'object', colors: 'object', color: 'string', material: 'string',
  targetLimit: 'number', budget: 'number', reference: 'object',
  params: 'object', parts: 'array', createdDate: 'string', removedDate: 'string',
  author: 'string', publishable: 'boolean', sourceModelRef: 'string',
  lineage: 'array', approvalType: 'string', callMode: 'string',
  craftType: 'string', designDocRefs: 'array', species: 'string',
  segments: 'number', radius: 'number', length: 'number', profile: 'array',
  phase: 'number', pattern: 'object', measurements: 'object', fabric: 'string',
  objectKind: 'string',
};

export function validateAgainstSchema(spec, schema) {
  const errors = [];
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) return { ok: false, errors: ['INVALID_OBJECT'] };
  const fields = { ...COMMON_SPEC_FIELDS, ...(schema?.fields || {}) };
  for (const [key, value] of Object.entries(spec)) {
    if (!(key in fields)) { errors.push(`UNKNOWN_KEY:${key}`); continue; }
    const t = fields[key];
    const actual = Array.isArray(value) ? 'array' : typeof value;
    if (value !== null && value !== undefined && actual !== t) errors.push(`INVALID_TYPE:${key}`);
  }
  if (schema?.kinds && spec.kind !== undefined && !schema.kinds.includes(spec.kind)) {
    errors.push(`KIND_NOT_SUPPORTED:${spec.kind}`);
  }
  // 種別外サブ項目: params のキーは schema.params に宣言されたものだけ
  if (spec.params && typeof spec.params === 'object') {
    const allowed = new Set(schema?.params || []);
    for (const key of Object.keys(spec.params)) {
      if (!allowed.has(key)) errors.push(`PARAM_NOT_SUPPORTED:${key}`);
    }
  }
  return { ok: errors.length === 0, errors };
}

const TEXTURE_KEYS = new Set([
  'texture', 'textureUrl', 'map', 'image', 'imageUrl', 'normalMap',
  'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'bumpMap',
]);
export function findTextureViolation(value, seen = new Set()) {
  if (typeof value === 'string') {
    return /^https?:\/\//i.test(value) || /^data:image\//i.test(value) ? 'EXTERNAL_URL_FORBIDDEN' : null;
  }
  if (!value || typeof value !== 'object' || seen.has(value)) return null;
  seen.add(value);
  for (const [key, v] of Object.entries(value)) {
    if (TEXTURE_KEYS.has(key) && v != null && v !== '' && v !== false) return `TEXTURE_FORBIDDEN:${key}`;
    const found = findTextureViolation(v, seen);
    if (found) return found;
  }
  return null;
}

// 仕様 parts（部品定義）からの生成。LODで分割数が変わる
export function partsFromSpec(spec, lod) {
  const segScale = [1, 2, 4][LOD_INDEX[lod]];
  return (spec.parts || []).map((def, i) => {
    const size = specSize(def, { width: 0.5, height: 0.5, depth: 0.5 });
    const offset = Array.isArray(def.offset) ? def.offset : [0, size.height / 2, 0];
    let geom;
    switch (def.geometry) {
      case 'cylinder':
        geom = cylinderGeometry(size.width / 2, size.width / 2, size.height, 8 * segScale, segScale);
        break;
      case 'sphere':
        geom = sphereGeometry(size.width / 2, size.height / 2, size.depth / 2, 8 * segScale, 6 * segScale);
        break;
      case 'cone':
        geom = cylinderGeometry(0.001, size.width / 2, size.height, 8 * segScale, segScale);
        break;
      case 'prism':
        geom = prismGeometry(size.width, size.height, size.depth, segScale);
        break;
      default:
        geom = boxGeometry(size.width, size.height, size.depth, segScale);
    }
    geom = transformGeometry(geom, {
      offset,
      rotateY: Number(def.rotateY) || 0,
      rotateZ: Number(def.rotateZ) || 0,
      rotateX: Number(def.rotateX) || 0,
    });
    return makePart(def.id || `part-${i + 1}`, geom, {
      color: def.color, material: def.material || spec.material || 'wood',
    });
  });
}

export class BaseEngine {
  constructor(kind, { kinds = [], params = [], fields = {}, defaultSize } = {}) {
    this.kind = kind;
    this.moduleId = `modeling-${kind}`;
    this.engineVersion = 'stage3-1';
    this._kinds = kinds;
    this._params = params;
    this._fields = fields;
    this._defaultSize = defaultSize || { width: 1, height: 1, depth: 1 };
    this._cancelled = new Set();
  }

  getSpecSchema() {
    return {
      engine: this.kind,
      moduleId: this.moduleId,
      kinds: [...this._kinds],
      params: [...this._params],
      fields: { ...COMMON_SPEC_FIELDS, ...this._fields },
      lodLevels: [...LOD_LEVELS],
      budgets: ENGINE_BUDGETS[this.kind] ? [...ENGINE_BUDGETS[this.kind]] : [],
    };
  }

  budgetFor(lod) {
    const budgets = ENGINE_BUDGETS[this.kind] || [];
    return budgets[LOD_INDEX[normalizeLod(lod)]] ?? null;
  }

  // 上限 = min(単体予算, 対象上限)。動物は10000も上限に含める
  limitFor(spec = {}, lod = 'standard') {
    const limits = [];
    const budget = this.budgetFor(lod);
    if (budget !== null) limits.push(budget);
    if (Number.isFinite(Number(spec.targetLimit)) && Number(spec.targetLimit) > 0) {
      limits.push(Number(spec.targetLimit));
    }
    if (this.kind === 'animal') limits.push(ANIMAL_TRIANGLE_LIMIT);
    return limits.length ? Math.min(...limits) : null;
  }

  estimate(spec = {}, lod = 'standard') {
    const level = normalizeLod(lod);
    const started = Date.now();
    let triangles = 0;
    try {
      triangles = this.buildParts(spec, level).reduce((s, p) => s + p.faces.length, 0);
    } catch (_e) { triangles = 0; }
    const limit = this.limitFor(spec, level);
    const withinLimit = limit === null || triangles <= limit;
    return {
      engine: this.kind, lod: level,
      estimatedTriangles: triangles,
      estimatedMs: Math.max(1, Date.now() - started),
      budget: this.budgetFor(level),
      targetLimit: Number(spec.targetLimit) || null,
      limit,
      withinLimit,
      warning: withinLimit ? null
        : `TRIANGLE_LIMIT_EXCEEDED:${triangles}>${limit}（生成前に仕様を見直してください）`,
    };
  }

  cancel(jobId) { this._cancelled.add(jobId); return true; }

  generate(spec = {}, lod = 'standard', options = {}) {
    const level = normalizeLod(lod);
    if (options.jobId && this._cancelled.has(options.jobId)) {
      this._cancelled.delete(options.jobId);
      const err = new Error('GENERATION_CANCELLED');
      err.code = 'GENERATION_CANCELLED';
      throw err;
    }
    const textureViolation = findTextureViolation(spec);
    if (textureViolation) {
      const err = new Error(textureViolation);
      err.code = textureViolation;
      throw err;
    }
    const estimate = this.estimate(spec, level);
    if (!estimate.withinLimit && !options.allowOverLimit) {
      const err = new Error(estimate.warning);
      err.code = 'TRIANGLE_LIMIT_EXCEEDED';
      err.estimate = estimate;
      throw err;
    }
    options.onProgress?.({ phase: 'generate', ratio: 0.5, engine: this.kind, lod: level });
    const parts = this.buildParts(spec, level);
    const mesh = new IntermediateMesh(parts);
    mesh.engine = this.kind;
    mesh.lod = level;
    mesh.modelId = spec.modelId || spec.id || null;
    mesh.specHash = specHashOf(spec);
    mesh.hash = meshHash(parts);
    mesh.bbox = meshBbox(parts);
    mesh.estimate = estimate;
    options.onProgress?.({ phase: 'generate', ratio: 1, engine: this.kind, lod: level });
    return mesh;
  }

  buildParts(spec, lod) {
    if (Array.isArray(spec.parts) && spec.parts.length) return partsFromSpec(spec, lod);
    const size = specSize(spec, this._defaultSize);
    const seg = [1, 2, 4][LOD_INDEX[lod]];
    const geom = transformGeometry(
      boxGeometry(size.width, size.height, size.depth, seg),
      { offset: [0, size.height / 2, 0] },
    );
    return [makePart(`${this.kind}-main`, geom, {
      color: specColor(spec, 'body', undefined), material: spec.material || 'wood',
    })];
  }

  validate(object3d, spec = {}) {
    const errors = [];
    const parts = object3d?.parts || [];
    if (!parts.length && this.kind !== 'material') errors.push('NO_PARTS');
    const textureViolation = findTextureViolation(object3d);
    if (textureViolation) errors.push(textureViolation);
    let triangles = 0;
    for (const p of parts) {
      triangles += Array.isArray(p.faces) ? p.faces.length : Number(p.triangles) || 0;
      for (const v of p.vertices || []) {
        if (v.some((n) => !Number.isFinite(n))) errors.push('BROKEN_GEOMETRY:NON_FINITE_VERTEX');
      }
      for (const f of p.faces || []) {
        if (!Array.isArray(f) || f.length < 3
          || f.some((idx) => !Number.isInteger(idx) || idx < 0 || idx >= (p.vertices || []).length)) {
          errors.push('BROKEN_GEOMETRY:INVALID_FACE');
        }
      }
    }
    const limit = this.limitFor(spec, object3d?.lod || 'standard');
    if (limit !== null && triangles > limit) errors.push(`TRIANGLE_LIMIT_EXCEEDED:${triangles}>${limit}`);
    const size = specSize(spec, this._defaultSize);
    const bbox = meshBbox(parts);
    const sizeOk = parts.length === 0
      || (Math.abs(bbox.width - size.width) <= Math.max(0.02 * size.width, 0.02)
        && Math.abs(bbox.height - size.height) <= Math.max(0.05 * size.height, 0.05));
    return {
      ok: errors.length === 0,
      errors: [...new Set(errors)],
      triangles,
      bbox,
      textureFree: !textureViolation,
      withinBudget: limit === null || triangles <= limit,
      sizeMatchesSpec: sizeOk,
    };
  }
}
