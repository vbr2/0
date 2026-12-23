import { IntermediateMesh } from '../core/IntermediateMesh.js';
import { getMaterialSpec } from '../core/MaterialCatalog.js';

export class CharacterEngine {
  constructor() {
    this.kind = 'character';
  }

  generate(spec = {}) {
    const mat = getMaterialSpec(spec.material || 'fabric');
    const partId = spec.partId || 'character-main';
    const parts = [
      {
        id: partId,
        geometry: spec.geometry || 'cylinder',
        color: spec.color || mat.color,
        roughness: mat.roughness,
        metalness: mat.metalness,
        triangles: Number(spec.triangles ?? 180),
      },
    ];
    return new IntermediateMesh(parts);
  }
}
