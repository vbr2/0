import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { attachContracts } from '../remote/operable-base.js';
import { getQualityPreset } from './app/Presets.js';

const COLOR_RE = /^#[0-9a-fA-F]{6}$/;

// 動物1体あたりの三角形上限（2026-12-03決定。時代ごとに表示され
// 同時表示されない前提）。10,001三角形が合格していた是正でゲート判定する。
export const ANIMAL_TRIANGLE_LIMIT = 10000;

const ANIMAL_ID_RE = /(^|[-_])(animal|mammoth|dodo|tyrannosaurus|t-rex)([-_]|$)/i;

export function isAnimalModel(modelJson) {
  if (!modelJson || typeof modelJson !== 'object') return false;
  for (const field of ['type', 'kind', 'category', 'engine', 'engineKind', 'modelKind', 'species']) {
    if (String(modelJson[field] ?? '').toLowerCase() === 'animal') return true;
  }
  return ANIMAL_ID_RE.test(String(modelJson.modelId ?? ''))
    || ANIMAL_ID_RE.test(String(modelJson.id ?? ''));
}

export function modelTriangles(modelJson) {
  const parts = Array.isArray(modelJson?.parts) ? modelJson.parts : [];
  const partsSum = parts.reduce((sum, part) => sum + (Number(part?.triangles) || 0), 0);
  return Math.max(partsSum, Number(modelJson?.triangles) || 0);
}

const TEXTURE_KEYS = new Set([
  'texture', 'textureUrl', 'map', 'image', 'imageUrl', 'normalMap',
  'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'bumpMap',
]);

// texture/map系キー・外部URL文字列を再帰的に探す（テクスチャ不使用の強制）
export function hasTextureOrExternalUrl(value, seen = new Set()) {
  if (!value || typeof value !== 'object') {
    return typeof value === 'string'
      && (/^https?:\/\//i.test(value) || /^data:image\//i.test(value));
  }
  if (seen.has(value)) return false;
  seen.add(value);
  for (const [key, v] of Object.entries(value)) {
    if (TEXTURE_KEYS.has(key) && v != null && v !== '' && v !== false) return true;
    if (hasTextureOrExternalUrl(v, seen)) return true;
  }
  return false;
}

// NaN・Infinity・不正face index等の破損形状を探す
export function hasBrokenGeometry(modelJson) {
  const parts = Array.isArray(modelJson?.parts) ? modelJson.parts : [];
  for (const part of parts) {
    if (!part || typeof part !== 'object') return true;
    if (part.triangles !== undefined
        && (!Number.isFinite(Number(part.triangles)) || Number(part.triangles) < 0)) return true;
    const mesh = part.mesh;
    if (mesh && typeof mesh === 'object') {
      const vertices = Array.isArray(mesh.vertices) ? mesh.vertices : [];
      for (const v of vertices) {
        const coords = Array.isArray(v) ? v : [v?.x, v?.y, v?.z];
        if (coords.some((c) => !Number.isFinite(Number(c)))) return true;
      }
      const faces = Array.isArray(mesh.faces) ? mesh.faces : [];
      for (const f of faces) {
        if (!Array.isArray(f) || f.length < 3) return true;
        if (f.some((idx) => !Number.isInteger(idx) || idx < 0 || idx >= vertices.length)) return true;
      }
    }
    // 部品内の数値にNaN/Infinityが混ざっていないか（params・instances含む）
    const stack = [part];
    const seen = new Set();
    while (stack.length) {
      const cur = stack.pop();
      if (typeof cur === 'number') {
        if (!Number.isFinite(cur)) return true;
      } else if (cur && typeof cur === 'object' && !seen.has(cur)) {
        seen.add(cur);
        for (const v of Object.values(cur)) stack.push(v);
      }
    }
  }
  return false;
}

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
    const tris = modelTriangles(modelJson);
    switch (gateId) {
      case 'G1': return Boolean(modelJson && typeof modelJson === 'object'
        && typeof modelJson.modelId === 'string' && modelJson.modelId);
      case 'G2': return !hasTextureOrExternalUrl(modelJson);
      case 'G3': return [modelJson?.width ?? 1, modelJson?.height ?? 1, modelJson?.depth ?? 1]
        .every((d) => Number.isFinite(Number(d)) && Number(d) > 0);
      case 'G4': return parts.length > 0 && !hasBrokenGeometry(modelJson);
      case 'G5': return parts.every((p) => !p?.color || COLOR_RE.test(p.color));
      case 'G6': return tris <= preset.maxTrianglesPerArea
        && (!isAnimalModel(modelJson) || tris <= ANIMAL_TRIANGLE_LIMIT);
      case 'G7': return 1 <= preset.maxObjectsPerArea; // モデル単位（部品は数えない）
      case 'G8': return Math.max(modelJson?.width ?? 1, modelJson?.height ?? 1, modelJson?.depth ?? 1) <= 200;
      case 'G9': return new Set(parts.map((p) => p?.id)).size === parts.length;
      default: return false;
    }
  }

  validateModelData(modelJson) {
    if (!modelJson || typeof modelJson !== 'object') {
      return { ok: false, reason: 'INVALID_MODEL', failedGates: ['G1'] };
    }
    if (hasTextureOrExternalUrl(modelJson)) {
      return { ok: false, reason: 'TEXTURE_FORBIDDEN', failedGates: ['G2'], score: 4 };
    }
    if (isAnimalModel(modelJson) && modelTriangles(modelJson) > ANIMAL_TRIANGLE_LIMIT) {
      return {
        ok: false, reason: `ANIMAL_TRIANGLE_LIMIT_EXCEEDED:${modelTriangles(modelJson)}>${ANIMAL_TRIANGLE_LIMIT}`,
        failedGates: ['G6'], score: 4,
      };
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
    // 部品三角形合計も判定する（trianglesフィールドのみ見て
    // 部品合計600,000が配置可だった是正）。動物上限も配置で守る。
    const tris = modelTriangles(modelJson);
    if (isAnimalModel(modelJson) && tris > ANIMAL_TRIANGLE_LIMIT) return false;
    if (hasTextureOrExternalUrl(modelJson) || hasBrokenGeometry(modelJson)) return false;
    return (
      Number(currentUsage.objects || 0) + 1 <= preset.maxObjectsPerArea &&
      Number(currentUsage.triangles || 0) + tris <= preset.maxTrianglesPerArea
    );
  }

  // 受信時検証（要件定義書7.5）: 不合格は配置も保管もせず破棄し理由を返す。
  // 過大データ・品質ゲート未達も拒否する。
  receiveValidation(modelJson, { maxBytes = 2_000_000, currentUsage = null } = {}) {
    const rejectReasons = [];
    let bytes = 0;
    try { bytes = JSON.stringify(modelJson || {}).length; } catch (_e) { bytes = Infinity; }
    if (bytes > maxBytes) rejectReasons.push(`OVERSIZED_DATA:${bytes}>${maxBytes}`);
    if (!modelJson || typeof modelJson !== 'object' || Array.isArray(modelJson)) {
      rejectReasons.push('INVALID_MODEL');
    } else {
      if (hasTextureOrExternalUrl(modelJson)) rejectReasons.push('TEXTURE_FORBIDDEN');
      if (hasBrokenGeometry(modelJson)) rejectReasons.push('BROKEN_GEOMETRY');
      if (isAnimalModel(modelJson) && modelTriangles(modelJson) > ANIMAL_TRIANGLE_LIMIT) {
        rejectReasons.push(`ANIMAL_TRIANGLE_LIMIT_EXCEEDED:${modelTriangles(modelJson)}>${ANIMAL_TRIANGLE_LIMIT}`);
      }
      const placement = ['position', 'areaId', 'worldId'].filter((k) => k in modelJson);
      // 配置先埋め込みはモデル層の仕様としては拒否する（受信モデルの3層境界）
      if (modelJson.specJson && typeof modelJson.specJson === 'object') {
        const embedded = ['position', 'areaId', 'worldId'].filter((k) => k in modelJson.specJson);
        if (embedded.length) rejectReasons.push(`PLACEMENT_EMBEDDED:${embedded.join(',')}`);
      }
      const gateResult = this.validateModelData(modelJson);
      if (!gateResult.ok) rejectReasons.push(`QUALITY_GATE_FAILED:${gateResult.failedGates.join(',')}`);
      if (currentUsage && !this.canPlaceInArea(modelJson, currentUsage)) {
        rejectReasons.push('AREA_LIMIT_EXCEEDED');
      }
      void placement;
    }
    const passed = rejectReasons.length === 0;
    const result = { passed, rejectReasons, storable: passed, bytes };
    this._eventBus?.publish({
      type: 'modeling.receive-validated',
      sourceId: 'modeling.ModelValidationGate',
      passed, rejectReasons,
    });
    return result;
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
