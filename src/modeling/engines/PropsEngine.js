import { IntermediateMesh } from '../core/IntermediateMesh.js';
import { getMaterialSpec } from '../core/MaterialCatalog.js';

export class PropsEngine {
  constructor() {
    this.kind = 'props';
  }

  generate(spec = {}) {
    const mat = getMaterialSpec(spec.material || 'wood');
    const partId = spec.partId || 'props-main';
    const parts = [
      {
        id: partId,
        geometry: spec.geometry || 'cylinder',
        color: spec.color || mat.color,
        roughness: mat.roughness,
        metalness: mat.metalness,
        triangles: Number(spec.triangles ?? 48),
      },
    ];
    return new IntermediateMesh(parts);
  }
}
