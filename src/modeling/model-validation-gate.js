import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { attachContracts } from '../remote/operable-base.js';
import { getQualityPreset } from './app/Presets.js';

const COLOR_RE = /^#[0-9a-fA-F]{6}$/;

/**
 * 9ゲート検証（全ゲート通過で5点満点）。
 */
export class ModelValidationGate {
  constructor(eventBus = null, qualityProfile = 'low') {
    this._eventBus = eventBus;
    this._profile = qualityProfile;
    this._state = 'ready';

    attachContracts(this, {
      stableId: 'modeling.ModelValidationGate',
      className: 'ModelValidationGate',
      systemId: 'modeling',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {
        validateModelData: {
          params: [{ name: 'modelJson', type: 'object', required: true }],
          handler: ({ modelJson }) => this.validateModelData(modelJson),
        },
        scoreGate: {
          params: [
            { name: 'modelJson', type: 'object', required: true },
            { name: 'gateId', type: 'string', required: true },
          ],
          handler: ({ modelJson, gateId }) => this.scoreGate(modelJson, gateId),
        },
      },
      snapshot: () => ({ state: this._state, profile: this._profile }),
    });
  }

  _evalGate(modelJson, gateId) {
    const preset = getQualityPreset(this._profile);
    const parts = Array.isArray(modelJson?.parts) ? modelJson.parts : [];
    const tris = parts.reduce((s, p) => s + Number(p?.triangles || 0), 0);
    switch (gateId) {
      case 'G1': return Boolean(modelJson && typeof modelJson === 'object' && modelJson.modelId);
      case 'G2': return !('textureUrl' in (modelJson || {})) && parts.every((p) => !('map' in (p || {})) && !('textureUrl' in (p || {})));
      case 'G3': return (modelJson?.width ?? 1) > 0 && (modelJson?.height ?? 1) > 0 && (modelJson?.depth ?? 1) > 0;
      case 'G4': return parts.length > 0;
      case 'G5': return parts.every((p) => !p?.color || COLOR_RE.test(p.color));
      case 'G6': return tris <= preset.maxTrianglesPerArea;
      case 'G7': return parts.length <= preset.maxObjectsPerArea;
      case 'G8': return Math.max(modelJson?.width ?? 1, modelJson?.height ?? 1, modelJson?.depth ?? 1) <= 200;
      case 'G9': return new Set(parts.map((p) => p?.id)).size === parts.length;
      default: return false;
    }
  }

  validateModelData(modelJson) {
    if (!modelJson || typeof modelJson !== 'object') {
      return { ok: false, reason: 'INVALID_MODEL', failedGates: ['G1'] };
    }
    if ('textureUrl' in modelJson) {
      return { ok: false, reason: 'TEXTURE_FORBIDDEN', failedGates: ['G2'] };
    }
    const gates = ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8', 'G9'];
    const failedGates = gates.filter((g) => !this._evalGate(modelJson, g));
    return {
      ok: failedGates.length === 0,
      reason: failedGates.length === 0 ? null : `GATE_FAILED:${failedGates.join(',')}`,
      score: failedGates.length === 0 ? 5 : Math.max(0, 5 - failedGates.length),
      failedGates,
    };
  }

  canPlaceInArea(modelJson, currentUsage = { objects: 0, triangles: 0 }) {
    const preset = getQualityPreset(this._profile);
    const tris = Number(modelJson?.triangles || 0);
    return (
      Number(currentUsage.objects || 0) + 1 <= preset.maxObjectsPerArea &&
      Number(currentUsage.triangles || 0) + tris <= preset.maxTrianglesPerArea
    );
  }

  scoreGate(modelJson, gateId) {
    const passed = this._evalGate(modelJson, gateId);
    const res = { gateId, score: passed ? 5 : 0, passed };
    this._eventBus?.publish({
      type: 'modeling.gate-judged',
      sourceId: 'modeling.ModelValidationGate',
      gateId,
      passed,
    });
    return res;
  }
}
