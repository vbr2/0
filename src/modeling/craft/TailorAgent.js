import { CharacterEngine } from '../engines/CharacterEngine.js';
import { PhysicsEngine } from '../engines/PhysicsEngine.js';
import { CRAFT_STAGES } from './CraftFramework.js';

// テイラー: 型紙を正本とする6工程。試着検査8項目と修正サイクル。
// 現行アバター（衣装なし）へ衣装を戻すものではなく、型紙資産の生産・検証。
export const MEASUREMENT_FIELDS = [
  'height', 'neck', 'shoulder', 'chest', 'waist', 'hip', 'arm', 'sleeve', 'inseam', 'leg',
];
export const PATTERN_PIECES = [
  'front', 'back', 'sleeve', 'cuff', 'collar', 'collar-stand', 'placket', 'pocket',
];
export const FABRICS = {
  cotton: { weight: 180, stretch: 0.05, bend: 0.4, friction: 0.5, wrinkle: 0.6 },
  silk: { weight: 80, stretch: 0.03, bend: 0.15, friction: 0.3, wrinkle: 0.4 },
  wool: { weight: 280, stretch: 0.08, bend: 0.5, friction: 0.6, wrinkle: 0.3 },
  denim: { weight: 340, stretch: 0.02, bend: 0.8, friction: 0.7, wrinkle: 0.5 },
  linen: { weight: 160, stretch: 0.02, bend: 0.45, friction: 0.5, wrinkle: 0.9 },
  knit: { weight: 200, stretch: 0.35, bend: 0.1, friction: 0.4, wrinkle: 0.2 },
};
export const FITTING_CHECKS = ['着丈', '肩幅', '胸囲', '袖', '襟', 'シワ', '衝突', '縫製'];

export class TailorAgent {
  constructor(framework = null) {
    this.agentName = 'TailorAgent';
    this.craftType = 'tailor';
    this.stages = CRAFT_STAGES.tailor;
    this.characterEngine = new CharacterEngine();
    this.physicsEngine = new PhysicsEngine();
    this.framework = framework;
  }

  // 型紙（独立した2Dデータ）を正本として作る
  createPattern(measurements = {}, design = {}) {
    const m = {
      height: 1700, neck: 380, shoulder: 440, chest: 920, waist: 780,
      hip: 940, arm: 300, sleeve: 600, inseam: 760, leg: 540, ...measurements,
    };
    const ease = design.silhouette === 'slim' ? 40 : 90;
    const pieces = PATTERN_PIECES.map((id) => {
      const width = id === 'front' || id === 'back' ? (m.chest + ease) / 2
        : id === 'sleeve' ? m.arm + 80
          : id === 'collar' || id === 'collar-stand' ? m.neck
            : id === 'pocket' ? 120 : 90;
      const height = id === 'front' || id === 'back' ? m.height * 0.42
        : id === 'sleeve' ? m.sleeve
          : id === 'pocket' ? 133 : 60;
      return {
        id, widthMm: Math.round(width), heightMm: Math.round(height),
        seamAllowanceMm: 10, grain: design.bias ? 'bias' : 'straight',
        notches: 2, darts: id === 'front' || id === 'back' ? 1 : 0,
        sewEdges: id === 'front' ? ['side-left', 'side-right', 'shoulder-left', 'shoulder-right']
          : id === 'back' ? ['side-left', 'side-right', 'shoulder-left', 'shoulder-right'] : [],
      };
    });
    return {
      measurements: m, easeMm: ease, pieces,
      details: {
        collar: design.collar || 'point',
        button: { ligne: 18, diameterMm: 11.4, holes: 4, count: 5, spacingMm: 85 },
        pocket: { widthMm: 120, depthMm: 133, fromShoulderMm: 203, fromPlacketMm: 44 },
      },
    };
  }

  // 縫い合わせる辺の長さ照合
  validateSeams(pattern) {
    const front = pattern.pieces.find((p) => p.id === 'front');
    const back = pattern.pieces.find((p) => p.id === 'back');
    const sideDiff = Math.abs((front?.heightMm || 0) - (back?.heightMm || 0));
    return { ok: sideDiff <= 2, sideDiffMm: sideDiff };
  }

  // 試着検査8項目（共通物理コアの布シミュレーション結果を使う）
  async inspectFit(pattern, fabricName = 'cotton', lod = 'simple') {
    const fabric = FABRICS[fabricName] || FABRICS.cotton;
    const sim = await this.physicsEngine.simulate(null, {
      mode: 'cloth', lod, grid: 8, steps: 90,
      size: { width: pattern.pieces[0].widthMm / 1000, height: pattern.pieces[0].heightMm / 1000 },
      friction: fabric.friction,
    });
    const m = pattern.measurements;
    const front = pattern.pieces.find((p) => p.id === 'front');
    const checks = [
      { id: '着丈', ok: Math.abs(front.heightMm - m.height * 0.42) <= 20 },
      { id: '肩幅', ok: m.shoulder >= 380 && m.shoulder <= 520 },
      { id: '胸囲', ok: front.widthMm * 2 >= m.chest && front.widthMm * 2 <= m.chest + 160 },
      { id: '袖', ok: Math.abs((pattern.pieces.find((p) => p.id === 'sleeve')?.heightMm || 0) - m.sleeve) <= 15 },
      { id: '襟', ok: Math.abs((pattern.pieces.find((p) => p.id === 'collar')?.widthMm || 0) - m.neck) <= 10 },
      { id: 'シワ', ok: sim.ok && fabric.wrinkle <= 0.95 },
      { id: '衝突', ok: sim.collisionChecked === true && sim.penetrationCount === 0 },
      { id: '縫製', ok: this.validateSeams(pattern).ok },
    ];
    return { ok: checks.every((c) => c.ok), checks, simulation: sim };
  }

  async craft(spec = {}, lod = 'standard') {
    const stageResults = [];
    const measurements = spec.measurements || {};
    stageResults.push({ stage: 1, name: this.stages[0], fields: MEASUREMENT_FIELDS.length });
    stageResults.push({ stage: 2, name: this.stages[1], silhouette: spec.params?.silhouette || 'regular' });
    let pattern = this.createPattern(measurements, spec.params || {});
    stageResults.push({ stage: 3, name: this.stages[2], pieces: pattern.pieces.map((p) => p.id) });
    const fabricName = spec.fabric || 'cotton';
    stageResults.push({ stage: 4, name: this.stages[3], fabric: fabricName, fabricSpec: FABRICS[fabricName] });
    stageResults.push({ stage: 5, name: this.stages[4], seams: this.validateSeams(pattern) });
    // 試着・調整: 修正サイクル（型紙を修正して再シミュレーション、最大3回で収束判定）
    let fitting = null;
    const cycles = [];
    for (let cycle = 0; cycle < 3; cycle += 1) {
      fitting = await this.inspectFit(pattern, fabricName, 'simple');
      cycles.push({ cycle, ok: fitting.ok, failed: fitting.checks.filter((c) => !c.ok).map((c) => c.id) });
      if (fitting.ok) break;
      // ゆとりを増やして型紙を修正する
      pattern = this.createPattern(measurements, {
        ...(spec.params || {}),
        silhouette: 'regular',
      });
      pattern.easeMm += 20 * (cycle + 1);
      pattern.pieces = pattern.pieces.map((p) => (p.id === 'front' || p.id === 'back'
        ? { ...p, widthMm: p.widthMm + 10 } : p));
    }
    stageResults.push({ stage: 6, name: this.stages[5], fitting: fitting.checks, cycles });
    const mesh = this.characterEngine.generate(
      { ...spec, kind: 'garment' }, lod, { allowOverLimit: true },
    );
    return {
      agent: this.agentName, craftType: this.craftType,
      modelId: spec.modelId || 'tailor-item',
      stages: stageResults, stageCount: this.stages.length,
      pattern, fitting, cycles,
      parts: mesh.parts, triangles: mesh.getTriangleCount(), mesh,
    };
  }
}
