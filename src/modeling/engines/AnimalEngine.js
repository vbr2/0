import { IntermediateMesh } from '../core/IntermediateMesh.js';
import { getMaterialSpec } from '../core/MaterialCatalog.js';

export class AnimalEngine {
  constructor() {
    this.kind = 'animal';
  }

  generate(spec = {}) {
    const mat = getMaterialSpec(spec.material || 'wood');
    const partId = spec.partId || 'animal-main';
    const parts = [
      {
        id: partId,
        geometry: spec.geometry || 'icosahedron',
        color: spec.color || mat.color,
        roughness: mat.roughness,
        metalness: mat.metalness,
        triangles: Number(spec.triangles ?? 140),
      },
    ];
    return new IntermediateMesh(parts);
  }
}
