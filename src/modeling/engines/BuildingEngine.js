import { IntermediateMesh } from '../core/IntermediateMesh.js';
import { getMaterialSpec } from '../core/MaterialCatalog.js';

export class BuildingEngine {
  constructor() {
    this.kind = 'building';
  }

  generate(spec = {}) {
    const mat = getMaterialSpec(spec.material || 'plaster');
    const partId = spec.partId || 'building-main';
    const parts = [
      {
        id: partId,
        geometry: spec.geometry || 'box',
        color: spec.color || mat.color,
        roughness: mat.roughness,
        metalness: mat.metalness,
        triangles: Number(spec.triangles ?? 240),
      },
    ];
    return new IntermediateMesh(parts);
  }
}
