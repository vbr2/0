import { IntermediateMesh } from '../core/IntermediateMesh.js';
import { getMaterialSpec } from '../core/MaterialCatalog.js';

export class MaterialEngine {
  constructor() {
    this.kind = 'material';
  }

  generate(spec = {}) {
    const mat = getMaterialSpec(spec.material || 'plaster');
    const partId = spec.partId || 'material-main';
    const parts = [
      {
        id: partId,
        geometry: spec.geometry || 'box',
        color: spec.color || mat.color,
        roughness: mat.roughness,
        metalness: mat.metalness,
        triangles: Number(spec.triangles ?? 0),
      },
    ];
    return new IntermediateMesh(parts);
  }
}
