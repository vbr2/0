import { EVENT_SOURCE_CONTRACT } from '../../remote/event-source-contract.js';
import { attachContracts } from '../../remote/operable-base.js';
import {
  renderMask, maskIoU, meshBbox, findTextureViolation, specHashOf,
} from '../core/engine-base.js';
import { ModelValidationGate, modelTriangles } from '../model-validation-gate.js';

// 9ゲート実測。閾値は3Dモデリング検証チェックリスト第1章を緩めない:
// G1占有率±10% / G2主要要素数一致 / G3中心位置±5% / G4固有比率±10% /
// G5副次要素 / G6三角形数一致・上限以内 / G7テクスチャ不使用・色分け /
// G8破損形状なし・寸法 / G9 collisionChecked・めり込みなし
// 参照（元画像の実測値）が無い場合は G1〜G5 を合格にしない。
export const GATE_THRESHOLDS = {
  occupancyTolerance: 0.10,
  centerTolerance: 0.05,
  ratioTolerance: 0.10,
  iouThreshold: 0.90,
};

function partsOf(model) {
  return Array.isArray(model?.parts) ? model.parts : [];
}

export class VerificationEngine {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._state = 'ready';
    this._bestSpec = null;
    this._oscillationCounts = {};
    attachContracts(this, {
      stableId: 'modeling.VerificationEngine',
      className: 'VerificationEngine',
      systemId: 'modeling',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {
        verify: {
          params: [{ name: 'model', type: 'object', required: true }],
          handler: ({ model }) => this.verify(model),
        },
      },
      snapshot: () => ({ state: this._state }),
    });
  }

  measure(model, reference = null) {
    const parts = partsOf(model);
    const mask = renderMask(parts);
    const measured = {
      occupancy: mask.occupancy,
      centerU: mask.centerU,
      centerV: mask.centerV,
      aspect: mask.aspect,
      ratio: mask.bbox.width > 0 ? mask.bbox.height / mask.bbox.width : 0,
      elementCount: parts.length,
      triangles: modelTriangles(model),
      bbox: mask.bbox,
      iou: null,
    };
    if (reference?.parts) {
      measured.iou = maskIoU(mask, renderMask(reference.parts));
    } else if (reference?.mask) {
      measured.iou = maskIoU(mask, reference.mask);
    }
    return measured;
  }

  verify(model, spec = {}, reference = null, physics = null) {
    const parts = partsOf(model);
    const measured = this.measure(model, reference);
    const ref = reference || spec.reference || null;
    const gates = {};
    const reasons = {};
    const within = (actual, expected, tol) => expected !== undefined && expected !== null
      && Math.abs(actual - expected) <= Math.abs(expected) * tol;
    // G1 占有率
    if (ref?.occupancy !== undefined) {
      gates.G1 = within(measured.occupancy, ref.occupancy, GATE_THRESHOLDS.occupancyTolerance)
        && (measured.iou === null || measured.iou >= GATE_THRESHOLDS.iouThreshold);
      if (!gates.G1) reasons.G1 = `OCCUPANCY:${measured.occupancy.toFixed(4)}vs${ref.occupancy}`;
    } else { gates.G1 = false; reasons.G1 = 'REFERENCE_REQUIRED:occupancy'; }
    // G2 主要要素数
    if (ref?.elementCount !== undefined) {
      gates.G2 = measured.elementCount === ref.elementCount;
      if (!gates.G2) reasons.G2 = `ELEMENT_COUNT:${measured.elementCount}vs${ref.elementCount}`;
    } else if (Array.isArray(ref?.elements)) {
      const ids = new Set(parts.map((p) => p.id));
      gates.G2 = ref.elements.every((id) => ids.has(id));
      if (!gates.G2) reasons.G2 = 'ELEMENT_MISSING';
    } else { gates.G2 = false; reasons.G2 = 'REFERENCE_REQUIRED:elementCount'; }
    // G3 中心位置
    if (ref?.centerU !== undefined) {
      gates.G3 = Math.abs(measured.centerU - ref.centerU) <= GATE_THRESHOLDS.centerTolerance;
      if (!gates.G3) reasons.G3 = `CENTER_U:${measured.centerU.toFixed(4)}vs${ref.centerU}`;
    } else { gates.G3 = false; reasons.G3 = 'REFERENCE_REQUIRED:centerU'; }
    // G4 固有比率（高さ/幅）
    const refRatio = ref?.ratio ?? (ref?.aspect ? 1 / ref.aspect : undefined);
    if (refRatio !== undefined) {
      gates.G4 = within(measured.ratio, refRatio, GATE_THRESHOLDS.ratioTolerance);
      if (!gates.G4) reasons.G4 = `RATIO:${measured.ratio.toFixed(4)}vs${refRatio}`;
    } else { gates.G4 = false; reasons.G4 = 'REFERENCE_REQUIRED:ratio'; }
    // G5 副次要素
    if (Array.isArray(ref?.secondaryElements)) {
      const ids = new Set(parts.map((p) => p.id));
      gates.G5 = ref.secondaryElements.every((id) => ids.has(id));
      if (!gates.G5) reasons.G5 = 'SECONDARY_ELEMENT_MISSING';
    } else if (ref) {
      gates.G5 = parts.length > 0;
    } else { gates.G5 = false; reasons.G5 = 'REFERENCE_REQUIRED:secondaryElements'; }
    // G6 三角形数: 実測と申告の一致・上限以内（動物上限含む）
    const gate = new ModelValidationGate(null, spec.qualityProfile || 'low');
    const gateResult = gate.validateModelData(model?.toModelJson ? model.toModelJson() : model);
    const declared = model?.triangles;
    const limit = spec.targetLimit ? Number(spec.targetLimit) : null;
    gates.G6 = (declared === undefined || declared === measured.triangles)
      && (limit === null || measured.triangles <= limit)
      && !gateResult.failedGates?.includes('G6');
    if (!gates.G6) reasons.G6 = `TRIANGLES:${measured.triangles}${limit ? `>${limit}` : ''}`;
    // G7 テクスチャ不使用・色分け
    const textureViolation = findTextureViolation(model);
    gates.G7 = !textureViolation
      && parts.every((p) => !p.color || /^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(p.color));
    if (!gates.G7) reasons.G7 = textureViolation || 'INVALID_COLOR';
    // G8 破損形状なし・寸法正
    const broken = parts.some((p) => (p.vertices || []).some((v) => v.some((n) => !Number.isFinite(n)))
      || (p.faces || []).some((f) => !Array.isArray(f) || f.length < 3
        || f.some((idx) => !Number.isInteger(idx) || idx < 0 || idx >= (p.vertices || []).length)));
    gates.G8 = parts.length > 0 && !broken
      && measured.bbox.width > 0 && measured.bbox.height > 0;
    if (!gates.G8) reasons.G8 = broken ? 'BROKEN_GEOMETRY' : 'INVALID_DIMENSIONS';
    // G9 接触検証
    const collisionChecked = physics?.collisionChecked ?? model?.collisionChecked ?? false;
    const penetrationCount = physics?.penetrationCount ?? model?.penetrationCount ?? null;
    gates.G9 = collisionChecked === true && (penetrationCount === null || penetrationCount === 0);
    if (!gates.G9) reasons.G9 = collisionChecked ? `PENETRATION:${penetrationCount}` : 'COLLISION_NOT_CHECKED';

    const failedGates = Object.keys(gates).filter((g) => !gates[g]);
    const passed = failedGates.length === 0;
    const score = passed ? 5 : Math.max(0, 5 - failedGates.length * 0.5);
    const result = {
      passed, score, gates, failedGates, reasons, measured,
      collisionChecked: collisionChecked === true,
      contactPairs: physics?.contactPairs || [],
      // モデル側差分の提示（カメラは固定し、モデル側スケールで合わせる）
      suggestedDiff: this.suggestDiff(failedGates[0], measured, ref),
    };
    this._eventBus?.publish({
      type: 'modeling.verification-completed',
      sourceId: 'modeling.VerificationEngine',
      passed, score, failedGates,
    });
    return result;
  }

  // 未達ゲート1件分のモデル側パラメータ差分だけを提示する
  suggestDiff(gateId, measured, ref) {
    if (!gateId || !ref) return null;
    if (gateId === 'G1' && ref.occupancy && measured.occupancy > 0) {
      return { gate: 'G1', scale: Math.sqrt(ref.occupancy / measured.occupancy) };
    }
    if (gateId === 'G3' && ref.centerU !== undefined) {
      return { gate: 'G3', offsetU: ref.centerU - measured.centerU };
    }
    if (gateId === 'G4') {
      const refRatio = ref.ratio ?? (ref.aspect ? 1 / ref.aspect : null);
      if (refRatio && measured.ratio > 0) {
        return { gate: 'G4', heightScale: refRatio / measured.ratio };
      }
    }
    return { gate: gateId, manual: true };
  }

  applyDiff(spec, diff) {
    const next = structuredClone(spec);
    if (!diff || diff.manual) return next;
    if (diff.scale) next.scale = (Number(next.scale) || 1) * diff.scale;
    if (diff.heightScale) {
      const size = { ...(next.size || {}) };
      const height = Number(size.height ?? next.height ?? 1);
      size.height = height * diff.heightScale;
      if (size.width === undefined && next.width !== undefined) size.width = next.width;
      if (size.depth === undefined && next.depth !== undefined) size.depth = next.depth;
      next.size = size;
    }
    if (diff.offsetU) {
      next.params = { ...(next.params || {}), offsetU: (next.params?.offsetU || 0) + diff.offsetU };
    }
    return next;
  }

  // 検証→訂正→再生成→再検証ループ。
  // generate(spec) は mesh または {mesh, physics} を返す（async可）。
  async verifyAndCorrect({ spec, generate, reference = null, maxIterations = 10, signal = null }) {
    const history = [];
    let currentSpec = structuredClone(spec);
    let best = null;
    let prevPassed = new Set();
    const gateFlips = {};
    let oneParamMode = false;
    for (let iteration = 0; iteration <= maxIterations; iteration += 1) {
      if (signal?.cancelled) {
        return { status: 'interrupted', reason: 'CANCELLED', history, bestSpec: best?.spec || null, bestScore: best?.score ?? null };
      }
      let generated;
      try {
        generated = await generate(structuredClone(currentSpec));
      } catch (err) {
        return {
          status: 'interrupted',
          reason: err?.code || err?.message || 'GENERATION_ERROR',
          history, bestSpec: best?.spec || null, bestScore: best?.score ?? null,
        };
      }
      const mesh = generated?.mesh || generated;
      const physics = generated?.physics || null;
      const result = this.verify(mesh, currentSpec, reference, physics);
      const entry = {
        iteration, specHash: specHashOf(currentSpec),
        score: result.score, failedGates: result.failedGates,
        measured: {
          occupancy: result.measured.occupancy, centerU: result.measured.centerU,
          ratio: result.measured.ratio, triangles: result.measured.triangles,
        },
      };
      history.push(entry);
      if (!best || result.score > best.score) {
        best = { spec: structuredClone(currentSpec), score: result.score, result };
        this._bestSpec = best.spec;
      }
      if (result.passed && result.collisionChecked) {
        return {
          status: 'passed', score: 5, history,
          bestSpec: currentSpec, bestSpecHash: specHashOf(currentSpec), result,
        };
      }
      // 回帰検出: 通過済みゲートが未達へ戻ったら最良版へ戻す
      const nowPassed = new Set(Object.keys(result.gates).filter((g) => result.gates[g]));
      const regressed = [...prevPassed].filter((g) => !nowPassed.has(g));
      for (const g of regressed) gateFlips[g] = (gateFlips[g] || 0) + 1;
      this._oscillationCounts = { ...gateFlips };
      const oscillating = Object.entries(gateFlips).find(([, n]) => n >= 2);
      if (oscillating) {
        return {
          status: 'cutoff', reason: `OSCILLATION:${oscillating[0]}`,
          history, bestSpec: best.spec, bestSpecHash: specHashOf(best.spec),
          bestScore: best.score, oneParamMode: true, delegateToHuman: true,
        };
      }
      if (regressed.length && best && specHashOf(currentSpec) !== specHashOf(best.spec)) {
        currentSpec = structuredClone(best.spec);
        oneParamMode = true;
        prevPassed = nowPassed;
        continue;
      }
      prevPassed = nowPassed;
      if (iteration === maxIterations) break;
      const diff = result.suggestedDiff;
      if (!diff || diff.manual) {
        return {
          status: 'cutoff', reason: `NO_AUTOMATIC_DIFF:${result.failedGates[0]}`,
          history, bestSpec: best.spec, bestSpecHash: specHashOf(best.spec),
          bestScore: best.score, delegateToHuman: true,
        };
      }
      const nextSpec = this.applyDiff(currentSpec, diff);
      // 改善差分が閾値未満なら打ち切り（最良仕様を保持ロック）
      const change = Math.abs((diff.scale || diff.heightScale || 1) - 1)
        + Math.abs(diff.offsetU || 0);
      if (change < 0.001) {
        return {
          status: 'cutoff', reason: 'IMPROVEMENT_BELOW_THRESHOLD',
          history, bestSpec: best.spec, bestSpecHash: specHashOf(best.spec),
          bestScore: best.score, delegateToHuman: true,
        };
      }
      entry.diff = diff;
      entry.oneParamMode = oneParamMode;
      currentSpec = nextSpec;
    }
    return {
      status: 'cutoff', reason: 'MAX_ITERATIONS',
      history, bestSpec: best?.spec || null,
      bestSpecHash: best ? specHashOf(best.spec) : null,
      bestScore: best?.score ?? null, delegateToHuman: true,
    };
  }
}
