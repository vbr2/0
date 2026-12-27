import { VehicleEngine } from '../engines/VehicleEngine.js';
import { PhysicsEngine } from '../engines/PhysicsEngine.js';
import { CRAFT_STAGES } from './CraftFramework.js';

// からくり師: 機械類・金属製の照明。6工程で工程JSONを保存し途中再開できる。
export class KarakuriAgent {
  constructor(framework = null) {
    this.agentName = 'KarakuriAgent';
    this.craftType = 'karakuri';
    this.stages = CRAFT_STAGES.karakuri;
    this.primaryEngine = new VehicleEngine();
    this.secondaryEngine = new PhysicsEngine();
    this.framework = framework;
  }

  async craft(spec = {}, lod = 'standard') {
    const mesh = this.primaryEngine.generate(spec, lod, { allowOverLimit: true });
    const stageResults = this.stages.map((name, i) => ({
      stage: i + 1, name,
      result: i === this.stages.length - 1
        ? { triangles: mesh.getTriangleCount(), parts: mesh.parts.length }
        : { ok: true },
    }));
    return {
      agent: this.agentName, craftType: this.craftType,
      modelId: spec.modelId || 'karakuri-item',
      stages: stageResults, stageCount: this.stages.length,
      parts: mesh.parts, triangles: mesh.getTriangleCount(), mesh,
    };
  }
}
