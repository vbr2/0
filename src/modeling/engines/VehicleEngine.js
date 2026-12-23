import { IntermediateMesh } from '../core/IntermediateMesh.js';
import { getMaterialSpec } from '../core/MaterialCatalog.js';

export class VehicleEngine {
  constructor() {
    this.kind = 'vehicle';
  }

  generate(spec = {}) {
    const mat = getMaterialSpec(spec.material || 'metal');
    const partId = spec.partId || 'vehicle-main';
    const parts = [
      {
        id: partId,
        geometry: spec.geometry || 'box',
        color: spec.color || mat.color,
        roughness: mat.roughness,
        metalness: mat.metalness,
        triangles: Number(spec.triangles ?? 220),
      },
    ];
    return new IntermediateMesh(parts);
  }
}
