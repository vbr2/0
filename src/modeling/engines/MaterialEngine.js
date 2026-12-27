import {
  BaseEngine, LOD_INDEX, normalizeLod, findTextureViolation,
} from '../core/engine-base.js';
import { IntermediateMesh } from '../core/IntermediateMesh.js';
import { MATERIAL_CATALOG, getMaterialSpec, proceduralShader } from '../core/MaterialCatalog.js';

// 材質付与型: generate は材質セットを返し、単独では形状を作らない。
// simple=単色 / standard=PBR / high=PBR+プロシージャルShader（画像なし）
export class MaterialEngine extends BaseEngine {
  constructor() {
    super('material', {
      kinds: ['material-set'],
      params: ['pattern'],
      fields: { materials: 'array' },
      defaultSize: { width: 1, height: 1, depth: 1 },
    });
  }

  buildParts() { return []; }

  materialSet(spec = {}, lod = 'standard') {
    const level = normalizeLod(lod);
    const names = Array.isArray(spec.materials) && spec.materials.length
      ? spec.materials
      : [spec.material || 'wood'];
    return names.map((entry) => {
      const name = typeof entry === 'string' ? entry : entry?.name || 'wood';
      const base = getMaterialSpec(name);
      const color = (typeof entry === 'object' && entry?.color) || spec.color || base.color;
      if (level === 'simple') {
        return { name, color, roughness: 1, metalness: 0 };
      }
      const mat = {
        name, color,
        roughness: base.roughness, metalness: base.metalness,
        ...(base.opacity !== undefined ? { opacity: base.opacity } : {}),
      };
      if (level === 'high') {
        const pattern = spec.params?.pattern || base.shaderPattern || 'flat';
        mat.shader = proceduralShader(pattern, color);
      }
      return mat;
    });
  }

  generate(spec = {}, lod = 'standard', options = {}) {
    const violation = findTextureViolation(spec);
    if (violation) {
      const err = new Error(violation);
      err.code = violation;
      throw err;
    }
    const level = normalizeLod(lod);
    const mesh = new IntermediateMesh([]);
    mesh.engine = this.kind;
    mesh.lod = level;
    mesh.modelId = spec.modelId || spec.id || null;
    mesh.materials = this.materialSet(spec, level);
    mesh.hash = mesh.materials.map((m) => `${m.name}:${m.color}`).join('|');
    options.onProgress?.({ phase: 'generate', ratio: 1, engine: this.kind, lod: level });
    return mesh;
  }

  estimate(spec = {}, lod = 'standard') {
    const level = normalizeLod(lod);
    return {
      engine: this.kind, lod: level,
      estimatedTriangles: 0, estimatedMs: 1,
      budget: null, targetLimit: Number(spec.targetLimit) || null, limit: null,
      withinLimit: true, warning: null,
      materialCount: this.materialSet(spec, level).length,
      shader: level === 'high',
    };
  }

  applyMaterial(object3d, materialSpec = {}, lod = 'standard') {
    const level = normalizeLod(lod);
    const violation = findTextureViolation(materialSpec);
    if (violation) {
      const err = new Error(violation);
      err.code = violation;
      throw err;
    }
    const set = this.materialSet(materialSpec, level);
    const byName = new Map(set.map((m) => [m.name, m]));
    const parts = (object3d?.parts || []).map((part) => {
      const mat = byName.get(part.material) || set[0];
      const next = {
        ...part,
        // 色分けは部品色を優先し、材質指定色は materialSpec.color 明示時のみ上書き
        color: materialSpec.color || part.color || mat.color,
        material: mat.name,
        roughness: mat.roughness,
        metalness: mat.metalness,
      };
      if (mat.opacity !== undefined) next.opacity = mat.opacity;
      if (level === 'high' && mat.shader) next.shader = mat.shader;
      else delete next.shader;
      return next;
    });
    const mesh = new IntermediateMesh(parts);
    mesh.engine = object3d?.engine || this.kind;
    mesh.lod = level;
    mesh.modelId = object3d?.modelId || null;
    mesh.materials = set;
    mesh.bbox = object3d?.bbox || mesh.getBbox();
    mesh.hash = object3d?.hash || null;
    return mesh;
  }

  validate(object3d, spec = {}) {
    const violation = findTextureViolation(object3d) || findTextureViolation(spec);
    const materials = object3d?.materials || this.materialSet(spec, object3d?.lod || 'standard');
    const errors = [];
    if (violation) errors.push(violation);
    for (const m of materials) {
      if (!MATERIAL_CATALOG[m.name] && !spec.materials) errors.push(`UNKNOWN_MATERIAL:${m.name}`);
      if (m.shader && m.shader.type !== 'procedural') errors.push('NON_PROCEDURAL_SHADER');
    }
    return {
      ok: errors.length === 0, errors,
      triangles: object3d?.getTriangleCount?.() ?? 0,
      textureFree: !violation,
      withinBudget: true,
      materials,
    };
  }
}
