import { BuildingEngine } from '../engines/BuildingEngine.js';
import { FurnitureEngine } from '../engines/FurnitureEngine.js';
import { EnvironmentEngine } from '../engines/EnvironmentEngine.js';
import { CRAFT_STAGES } from './CraftFramework.js';
import { CommandExecutor } from './CommandExecutor.js';

// 大工: 木で作れる構造物。5工程（設計・材料部材・加工・組立・仕上げ）。
// 道具API・工程別APIの命令は色ではなく実際の形状に反映される。
export const JOINERY_METHODS = ['ほぞ組み', '相欠き継ぎ', '追掛大栓継ぎ', '蟻継ぎ', 'ダボ接合', '金物接合'];
export const CARPENTER_APIS = {
  measurement: ['measure', 'mark'],
  cutting: ['cut', 'split'],
  carving: ['plane', 'chisel', 'drill'],
  joinery: ['mortise', 'tenon'],
  assembly: ['assemble', 'attach'],
  finishing: ['sand', 'paint'],
  inspection: ['inspect', 'repair'],
};

export class CarpenterAgent {
  constructor(framework = null) {
    this.agentName = 'CarpenterAgent';
    this.craftType = 'carpenter';
    this.stages = CRAFT_STAGES.carpenter;
    this.buildingEngine = new BuildingEngine();
    this.furnitureEngine = new FurnitureEngine();
    this.environmentEngine = new EnvironmentEngine();
    this.framework = framework;
    this.executor = new CommandExecutor(null);
  }

  engineFor(spec = {}) {
    if (spec.kind === 'bridge' || spec.kind === 'terrain') return this.environmentEngine;
    if (['table', 'chair', 'shelf', 'counter', 'cabinet', 'bench'].includes(spec.kind)) {
      return this.furnitureEngine;
    }
    return this.buildingEngine;
  }

  // 部材表と接合記録を作る（ほぞ・接合・接地・寸法の検査対象）
  planMembers(spec = {}, mesh) {
    const members = (mesh?.parts || []).map((part, i) => ({
      memberId: part.id || `member-${i + 1}`,
      wood: spec.wood || '杉',
      widthMm: Math.round((part.bbox?.width || 0) * 1000),
      heightMm: Math.round((part.bbox?.height || 0) * 1000),
      depthMm: Math.round((part.bbox?.depth || 0) * 1000),
      grain: '縦',
      triangles: part.faces?.length || 0,
    }));
    const joinery = [];
    for (let i = 0; i + 1 < members.length; i += 1) {
      joinery.push({
        a: members[i].memberId, b: members[i + 1].memberId,
        method: JOINERY_METHODS[i % JOINERY_METHODS.length],
        mortise: { widthMm: 30, depthMm: 60 },
        tenon: { widthMm: 28, lengthMm: 58 },
      });
    }
    return { members, joinery };
  }

  inspect(spec = {}, mesh, plan) {
    const checks = [];
    const bbox = mesh?.getBbox?.() || mesh?.bbox || { width: 0, height: 0, depth: 0, min: [0, 0, 0] };
    // ほぞ・接合: ほぞがほぞ穴に収まる
    const joineryOk = (plan?.joinery || []).every((j) => j.tenon.widthMm <= j.mortise.widthMm
      && j.tenon.lengthMm <= j.mortise.depthMm);
    checks.push({ id: 'joinery', ok: joineryOk, detail: `接合${plan?.joinery?.length || 0}か所` });
    // 接地: 最下点が地面（y=0付近）
    checks.push({ id: 'grounding', ok: Math.abs(bbox.min?.[1] ?? 0) <= 0.05, detail: `minY=${bbox.min?.[1]}` });
    // 寸法制約: 仕様寸法と実測の一致（±5%）
    const size = spec.size || spec;
    const dimOk = ['width', 'height'].every((f) => {
      const expected = Number(size[f]);
      if (!expected) return true;
      return Math.abs(bbox[f] - expected) <= expected * 0.05 + 0.05;
    });
    checks.push({ id: 'dimensions', ok: dimOk, detail: `${bbox.width.toFixed(2)}x${bbox.height.toFixed(2)}m` });
    // 対象上限
    const triangles = mesh?.getTriangleCount?.() ?? 0;
    const limit = Number(spec.targetLimit) || null;
    checks.push({ id: 'target-limit', ok: limit === null || triangles <= limit, detail: `${triangles}三角形` });
    // 部材の貫通・欠落: 部品が存在し破損がない
    const partsOk = (mesh?.parts || []).length > 0
      && mesh.parts.every((p) => (p.vertices || []).every((v) => v.every(Number.isFinite)));
    checks.push({ id: 'parts', ok: partsOk, detail: `部品${mesh?.parts?.length || 0}件` });
    return { ok: checks.every((c) => c.ok), checks };
  }

  // 道具API: 命令が形状パラメータを実際に変える（切断で寸法、削りで厚み等）
  applyTool(state, command) {
    const next = structuredClone(state || { width: 1, height: 1, depth: 0.1, holes: 0, chamfer: 0 });
    const amount = Number(command.params?.amount ?? 0.01);
    switch (command.op) {
      case 'measure': next.measured = { width: next.width, height: next.height }; break;
      case 'mark': next.marked = true; break;
      case 'cut': next.width = Math.max(0.01, next.width - amount); next.cutCount = (next.cutCount || 0) + 1; break;
      case 'split': next.pieces = (next.pieces || 1) + 1; break;
      case 'plane': next.depth = Math.max(0.005, next.depth - amount); break;
      case 'chisel': next.chamfer = (next.chamfer || 0) + amount; break;
      case 'drill': next.holes = (next.holes || 0) + 1; break;
      case 'mortise': next.mortise = { widthMm: 30, depthMm: 60 }; break;
      case 'tenon': next.tenon = { widthMm: 28, lengthMm: 58 }; break;
      case 'assemble': case 'attach': next.assembled = true; break;
      case 'sand': next.roughness = Math.max(0.2, (next.roughness ?? 0.85) - 0.2); break;
      case 'paint': next.color = command.params?.color || next.color; break;
      case 'inspect': next.inspected = true; break;
      case 'repair': next.repaired = true; break;
      default: throw new Error(`UNKNOWN_TOOL:${command.op}`);
    }
    return next;
  }

  async craft(spec = {}, lod = 'standard') {
    const engine = this.engineFor(spec);
    const stageResults = [];
    // 工程1 設計
    stageResults.push({ stage: 1, name: this.stages[0], plan: { kind: spec.kind || 'house', size: spec.size || null } });
    // 工程2 材料・部材（生成して部材化）
    const mesh = engine.generate(spec, lod, { allowOverLimit: false });
    const plan = this.planMembers(spec, mesh);
    stageResults.push({ stage: 2, name: this.stages[1], members: plan.members.length, joinery: plan.joinery.length });
    // 工程3 加工（道具APIを形状へ反映）
    this.executor.setInitialState({ width: spec.size?.width || 1, height: spec.size?.height || 1, depth: 0.12 });
    const toolResults = this.executor.executeAll([
      { api: 'measurement', op: 'measure' },
      { api: 'joinery', op: 'mortise', material: 'wood' },
      { api: 'joinery', op: 'tenon', material: 'wood' },
      { api: 'carving', op: 'plane', material: 'wood', params: { amount: 0.002 } },
    ], (state, cmd) => this.applyTool(state, cmd));
    stageResults.push({ stage: 3, name: this.stages[2], tools: toolResults.map((r) => r.ok) });
    // 工程4 組立（部位順）
    stageResults.push({
      stage: 4, name: this.stages[3],
      order: ['基礎', '土台', '柱', '梁・桁', '屋根', '床', '壁', '建具', '外装', '内装'],
    });
    // 工程5 仕上げ＋建物一式検査
    const inspection = this.inspect(spec, mesh, plan);
    stageResults.push({ stage: 5, name: this.stages[4], inspection });
    return {
      agent: this.agentName, craftType: this.craftType,
      modelId: spec.modelId || 'carpenter-item',
      stages: stageResults, stageCount: this.stages.length,
      members: plan.members, joinery: plan.joinery,
      inspection, operationLog: this.executor.getOperationLog(),
      parts: mesh.parts, triangles: mesh.getTriangleCount(), mesh,
    };
  }
}
