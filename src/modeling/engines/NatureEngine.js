import { IntermediateMesh } from '../core/IntermediateMesh.js';
import { getMaterialSpec } from '../core/MaterialCatalog.js';

export class NatureEngine {
  constructor() {
    this.kind = 'nature';
  }

  generate(spec = {}) {
    const mat = getMaterialSpec(spec.material || 'foliage');
    const partId = spec.partId || 'nature-main';
    const parts = [
      {
        id: partId,
        geometry: spec.geometry || 'cone-stack',
        color: spec.color || mat.color,
        roughness: mat.roughness,
        metalness: mat.metalness,
        triangles: Number(spec.triangles ?? 160),
      },
    ];
    return new IntermediateMesh(parts);
  }
}
