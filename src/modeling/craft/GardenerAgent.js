import { NatureEngine } from '../engines/NatureEngine.js';
import { EnvironmentEngine } from '../engines/EnvironmentEngine.js';

export class GardenerAgent {
  constructor() {
    this.agentName = 'GardenerAgent';
    this.natureEngine = new NatureEngine();
    this.environmentEngine = new EnvironmentEngine();
  }

  craft(spec = {}) {
    const mesh = this.natureEngine.generate(spec);
    return {
      agent: this.agentName,
      modelId: spec.modelId || `${this.agentName.toLowerCase()}-item`,
      parts: mesh.parts,
      triangles: mesh.getTriangleCount(),
    };
  }
}
