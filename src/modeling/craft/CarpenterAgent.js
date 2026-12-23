import { BuildingEngine } from '../engines/BuildingEngine.js';
import { FurnitureEngine } from '../engines/FurnitureEngine.js';
import { PropsEngine } from '../engines/PropsEngine.js';

export class CarpenterAgent {
  constructor() {
    this.agentName = 'CarpenterAgent';
    this.buildingEngine = new BuildingEngine();
    this.furnitureEngine = new FurnitureEngine();
    this.propsEngine = new PropsEngine();
  }

  craft(spec = {}) {
    const mesh = this.buildingEngine.generate(spec);
    return {
      agent: this.agentName,
      modelId: spec.modelId || `${this.agentName.toLowerCase()}-item`,
      parts: mesh.parts,
      triangles: mesh.getTriangleCount(),
    };
  }
}
