import { VehicleEngine } from '../engines/VehicleEngine.js';
import { AnimalEngine } from '../engines/AnimalEngine.js';
import { PhysicsEngine } from '../engines/PhysicsEngine.js';

export class KarakuriAgent {
  constructor() {
    this.agentName = 'KarakuriAgent';
    this.vehicleEngine = new VehicleEngine();
    this.animalEngine = new AnimalEngine();
    this.physicsEngine = new PhysicsEngine();
  }

  craft(spec = {}) {
    const mesh = this.vehicleEngine.generate(spec);
    return {
      agent: this.agentName,
      modelId: spec.modelId || `${this.agentName.toLowerCase()}-item`,
      parts: mesh.parts,
      triangles: mesh.getTriangleCount(),
    };
  }
}
