import { FoodEngine } from '../engines/FoodEngine.js';
import { NatureEngine } from '../engines/NatureEngine.js';

export class FarmerAgent {
  constructor() {
    this.agentName = 'FarmerAgent';
    this.foodEngine = new FoodEngine();
    this.natureEngine = new NatureEngine();
  }

  craft(spec = {}) {
    const mesh = this.foodEngine.generate(spec);
    return {
      agent: this.agentName,
      modelId: spec.modelId || `${this.agentName.toLowerCase()}-item`,
      parts: mesh.parts,
      triangles: mesh.getTriangleCount(),
    };
  }
}
