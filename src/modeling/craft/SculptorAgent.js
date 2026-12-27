import { EnvironmentEngine } from '../engines/EnvironmentEngine.js';
import { PropsEngine } from '../engines/PropsEngine.js';
import { CRAFT_STAGES } from './CraftFramework.js';
import { CommandExecutor, assertMaterialOperation, MATERIAL_OPERATIONS } from './CommandExecutor.js';

// 彫刻家: 氷・石の造形。6工程、素材別許可操作、造形方式併用、履歴連番復元。
export const SCULPT_METHODS = ['sculpt', 'voxel', 'metaball', 'polygon'];
export const SCULPT_MATERIALS = {
  clay: { hardness: 0.2, density: 1.6, color: '#a9714b' },
  marble: { hardness: 0.85, density: 2.7, color: '#e8e6e1' },
  stone: { hardness: 0.9, density: 2.6, color: '#8f969e' },
  ice: { hardness: 0.5, density: 0.92, color: '#dbeafe' },
  wood: { hardness: 0.55, density: 0.6, color: '#7c5338' },
  metal: { hardness: 0.95, density: 7.8, color: '#9ca3af' },
};

export class SculptorAgent {
  constructor(framework = null) {
    this.agentName = 'SculptorAgent';
    this.craftType = 'sculptor';
    this.stages = CRAFT_STAGES.sculptor;
    this.environmentEngine = new EnvironmentEngine();
    this.propsEngine = new PropsEngine();
    this.framework = framework;
    this.executor = new CommandExecutor(null);
  }

  allowedOperations(material) {
    return [...(MATERIAL_OPERATIONS[material] || [])];
  }

  // 造形操作を形状状態へ反映する。素材に許されていない操作はエラー。
  applyOperation(state, command) {
    const check = assertMaterialOperation(command.material, command.op);
    if (!check.ok) throw new Error(check.reason);
    const next = structuredClone(state || { volume: 1, detail: 0, smoothness: 0, method: 'sculpt' });
    const amount = Number(command.params?.amount ?? 0.05);
    switch (command.op) {
      case 'add': case '盛る': next.volume += amount; break;
      case 'carve': case '削る': case '彫る': case 'chisel':
        next.volume = Math.max(0.05, next.volume - amount);
        next.detail = (next.detail || 0) + 1;
        break;
      case 'push': case '押す': next.deformed = (next.deformed || 0) + amount; break;
      case 'pull': case '引く': next.deformed = (next.deformed || 0) - amount; break;
      case 'split': case '割る': next.pieces = (next.pieces || 1) + 1; break;
      case 'polish': case '磨く': case '研磨': next.smoothness = Math.min(1, (next.smoothness || 0) + 0.25); break;
      case 'smooth': next.smoothness = Math.min(1, (next.smoothness || 0) + 0.15); break;
      case 'cut': case '切る': next.volume = Math.max(0.05, next.volume - amount * 2); break;
      case 'plane': next.smoothness = Math.min(1, (next.smoothness || 0) + 0.1); break;
      case 'cast': case '鋳造': next.cast = true; break;
      case 'join': case '接合': next.joined = true; break;
      case 'paint': case '着色': next.color = command.params?.color || next.color; break;
      default: throw new Error(`UNKNOWN_OPERATION:${command.op}`);
    }
    if (command.params?.method) {
      if (!SCULPT_METHODS.includes(command.params.method)) {
        throw new Error(`UNKNOWN_METHOD:${command.params.method}`);
      }
      next.method = command.params.method;
      next.methodsUsed = [...new Set([...(next.methodsUsed || []), command.params.method])];
    }
    return next;
  }

  async craft(spec = {}, lod = 'standard') {
    const material = spec.material || 'stone';
    const stageResults = [];
    stageResults.push({ stage: 1, name: this.stages[0], material });
    stageResults.push({
      stage: 2, name: this.stages[1],
      materialSpec: SCULPT_MATERIALS[material] || null,
      allowedOperations: this.allowedOperations(material),
    });
    // 荒取り〜造形〜細部: 造形方式を併用し、操作ごとに履歴を残す
    this.executor.setInitialState({ volume: 1, detail: 0, smoothness: 0, method: 'voxel' });
    const opsByMaterial = {
      marble: ['split', 'carve', 'chisel', 'polish'],
      stone: ['split', 'carve', 'chisel', 'polish'],
      ice: ['carve', 'chisel', 'polish'],
      clay: ['add', 'carve', 'push', 'smooth'],
      wood: ['cut', 'carve', 'plane'],
      metal: ['cast', 'join', 'polish'],
    };
    const ops = opsByMaterial[material] || ['carve', 'polish'];
    const methods = ['voxel', 'sculpt', 'metaball', 'polygon'];
    const results = ops.map((op, i) => this.executor.execute(
      { api: 'sculpt', op, material, params: { method: methods[i % methods.length] } },
      (state, cmd) => this.applyOperation(state, cmd),
    ));
    stageResults.push({ stage: 3, name: this.stages[2], method: 'voxel' });
    stageResults.push({ stage: 4, name: this.stages[3], operations: results.map((r) => r.ok) });
    stageResults.push({ stage: 5, name: this.stages[4], method: 'polygon' });
    const engine = spec.kind === 'bridge' || spec.kind === 'terrain'
      ? this.environmentEngine : this.propsEngine;
    const mesh = engine.generate(spec, lod, { allowOverLimit: true });
    stageResults.push({ stage: 6, name: this.stages[5], smoothness: this.executor.getState()?.smoothness });
    return {
      agent: this.agentName, craftType: this.craftType,
      modelId: spec.modelId || 'sculptor-item',
      stages: stageResults, stageCount: this.stages.length,
      material, methodsUsed: this.executor.getState()?.methodsUsed || [],
      operationLog: this.executor.getOperationLog(),
      parts: mesh.parts, triangles: mesh.getTriangleCount(), mesh,
    };
  }

  // 履歴の連番で以前の状態へ戻す
  rollbackTo(sequence) { return this.executor.rollbackTo(sequence); }
}
