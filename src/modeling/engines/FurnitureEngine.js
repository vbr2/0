import { IntermediateMesh } from '../core/IntermediateMesh.js';
import { getMaterialSpec } from '../core/MaterialCatalog.js';

export class FurnitureEngine {
  constructor() {
    this.kind = 'furniture';
  }

  generate(spec = {}) {
    const mat = getMaterialSpec(spec.material || 'wood');
    const partId = spec.partId || 'furniture-main';
    const parts = [
      {
        id: partId,
        geometry: spec.geometry || 'box',
        color: spec.color || mat.color,
        roughness: mat.roughness,
        metalness: mat.metalness,
        triangles: Number(spec.triangles ?? 96),
      },
    ];
    return new IntermediateMesh(parts);
  }
}
