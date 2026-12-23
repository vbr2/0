import { IntermediateMesh } from '../core/IntermediateMesh.js';
import { getMaterialSpec } from '../core/MaterialCatalog.js';

export class EnvironmentEngine {
  constructor() {
    this.kind = 'environment';
  }

  generate(spec = {}) {
    const mat = getMaterialSpec(spec.material || 'stone');
    const partId = spec.partId || 'environment-main';
    const parts = [
      {
        id: partId,
        geometry: spec.geometry || 'box',
        color: spec.color || mat.color,
        roughness: mat.roughness,
        metalness: mat.metalness,
        triangles: Number(spec.triangles ?? 120),
      },
    ];
    return new IntermediateMesh(parts);
  }
}
