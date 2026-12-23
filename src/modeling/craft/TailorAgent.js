import { CharacterEngine } from '../engines/CharacterEngine.js';

export class TailorAgent {
  constructor() {
    this.agentName = 'TailorAgent';
    this.characterEngine = new CharacterEngine();
  }

  craft(spec = {}) {
    const mesh = this.characterEngine.generate(spec);
    return {
      agent: this.agentName,
      modelId: spec.modelId || `${this.agentName.toLowerCase()}-item`,
      parts: mesh.parts,
      triangles: mesh.getTriangleCount(),
    };
  }
}
