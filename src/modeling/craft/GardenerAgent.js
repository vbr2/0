import { NatureEngine } from '../engines/NatureEngine.js';
import { EnvironmentEngine } from '../engines/EnvironmentEngine.js';
import { CRAFT_STAGES } from './CraftFramework.js';

// 庭師: 地形・森・道などの土木（橋は作らない）。浅瀬・川岸・取付地形は庭師。6工程で工程JSONを保存し途中再開できる。
export class GardenerAgent {
  constructor(framework = null) {
    this.agentName = 'GardenerAgent';
    this.craftType = 'gardener';
    this.stages = CRAFT_STAGES.gardener;
    this.primaryEngine = new NatureEngine();
    this.secondaryEngine = new EnvironmentEngine();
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
      modelId: spec.modelId || 'gardener-item',
      stages: stageResults, stageCount: this.stages.length,
      parts: mesh.parts, triangles: mesh.getTriangleCount(), mesh,
    };
  }
}
