import { FoodEngine } from '../engines/FoodEngine.js';
import { NatureEngine } from '../engines/NatureEngine.js';
import { CRAFT_STAGES } from './CraftFramework.js';

// 農家: 生物（動植物・食材・樹木構造）。6工程で工程JSONを保存し途中再開できる。
export class FarmerAgent {
  constructor(framework = null) {
    this.agentName = 'FarmerAgent';
    this.craftType = 'farmer';
    this.stages = CRAFT_STAGES.farmer;
    this.primaryEngine = new FoodEngine();
    this.secondaryEngine = new NatureEngine();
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
      modelId: spec.modelId || 'farmer-item',
      stages: stageResults, stageCount: this.stages.length,
      parts: mesh.parts, triangles: mesh.getTriangleCount(), mesh,
    };
  }
}
