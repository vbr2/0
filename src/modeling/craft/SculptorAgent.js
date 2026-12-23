import { EnvironmentEngine } from '../engines/EnvironmentEngine.js';
import { PropsEngine } from '../engines/PropsEngine.js';

export class SculptorAgent {
  constructor() {
    this.agentName = 'SculptorAgent';
    this.environmentEngine = new EnvironmentEngine();
    this.propsEngine = new PropsEngine();
  }

  craft(spec = {}) {
    const mesh = this.environmentEngine.generate(spec);
    return {
      agent: this.agentName,
      modelId: spec.modelId || `${this.agentName.toLowerCase()}-item`,
      parts: mesh.parts,
      triangles: mesh.getTriangleCount(),
    };
  }
}
