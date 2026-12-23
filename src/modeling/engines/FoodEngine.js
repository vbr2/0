import { IntermediateMesh } from '../core/IntermediateMesh.js';
import { getMaterialSpec } from '../core/MaterialCatalog.js';

export class FoodEngine {
  constructor() {
    this.kind = 'food';
  }

  generate(spec = {}) {
    const mat = getMaterialSpec(spec.material || 'accent');
    const partId = spec.partId || 'food-main';
    const parts = [
      {
        id: partId,
        geometry: spec.geometry || 'icosahedron',
        color: spec.color || mat.color,
        roughness: mat.roughness,
        metalness: mat.metalness,
        triangles: Number(spec.triangles ?? 40),
      },
    ];
    return new IntermediateMesh(parts);
  }
}
