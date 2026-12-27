import { EVENT_SOURCE_CONTRACT } from '../../remote/event-source-contract.js';
import { attachContracts } from '../../remote/operable-base.js';

// 仕様JSONとして許可するキー（未知キーは拒否する。従来は未知キー・
// 型違い・texture/map外部URL・three語彙がすべて合格していた）
export const ALLOWED_SPEC_KEYS = new Set([
  'modelId', 'id', 'name', 'kind', 'type', 'category', 'engine', 'engineKind',
  'modelKind', 'species', 'artisan', 'description', 'note', 'width', 'height',
  'depth', 'triangles', 'targetLimit', 'budget', 'parts', 'geometry', 'material',
  'color', 'colors', 'shape', 'profile', 'segments', 'radius', 'length', 'scale',
  'createdYear', 'disappearedYear', 'removedYear', 'published', 'version',
  'reference', 'approval', 'era', 'animation', 'construction', 'articulation',
  'initialDeterminedValues', 'bbox', 'generatedBy', 'unibodyStats', 'sidewalk',
  'bridgeTypes', 'vehicle', 'strait', 'sex', 'heightM', 'emissive',
  'emissiveIntensity', 'params', 'instances', 'layers', 'mesh', 'pieces', 'style',
]);
// 配置先の埋め込みは仕様層に置かない（モデル／エリア／ワールドの3層境界）
export const PLACEMENT_KEYS = new Set(['position', 'areaId', 'worldId', 'placement', 'transform']);

const TEXTURE_KEYS = new Set([
  'texture', 'textureUrl', 'map', 'image', 'imageUrl', 'normalMap',
  'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'bumpMap',
]);
const THREE_VOCAB_RE = /BufferGeometry|MeshStandardMaterial|MeshBasicMaterial|THREE\./;

function scanSpecValue(value, errors, seen) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) errors.push('NON_FINITE_NUMBER');
    return;
  }
  if (typeof value === 'string') {
    if (/^https?:\/\//i.test(value) || /^data:image\//i.test(value)) errors.push('EXTERNAL_URL_FORBIDDEN');
    if (THREE_VOCAB_RE.test(value)) errors.push('THREE_VOCAB_FORBIDDEN');
    return;
  }
  if (!value || typeof value !== 'object' || seen.has(value)) return;
  seen.add(value);
  for (const [key, v] of Object.entries(value)) {
    if (TEXTURE_KEYS.has(key) && v != null && v !== '' && v !== false) {
      errors.push(`TEXTURE_FORBIDDEN:${key}`);
      continue;
    }
    scanSpecValue(v, errors, seen);
  }
}

export class SpecValidator {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._state = 'ready';
    attachContracts(this, {
      stableId: 'modeling.SpecValidator',
      className: 'SpecValidator',
      systemId: 'modeling',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {
        validate: {
          params: [{ name: 'spec', type: 'object', required: true }],
          handler: ({ spec }) => this.validate(spec),
        },
      },
      snapshot: () => ({ state: this._state }),
    });
  }

  validate(spec) {
    const errors = [];
    if (!spec || typeof spec !== 'object' || Array.isArray(spec)) {
      errors.push('INVALID_OBJECT');
    } else {
      if (!spec.name && !spec.modelId) errors.push('MISSING_IDENTIFIER');
      if (spec.modelId !== undefined && typeof spec.modelId !== 'string') errors.push('INVALID_TYPE:modelId');
      if (spec.name !== undefined && typeof spec.name !== 'string') errors.push('INVALID_TYPE:name');
      for (const field of ['triangles', 'width', 'height', 'depth', 'targetLimit', 'budget']) {
        if (spec[field] !== undefined
            && (!Number.isFinite(Number(spec[field])) || typeof spec[field] !== 'number' || spec[field] < 0)) {
          errors.push(`INVALID_TYPE:${field}`);
        }
      }
      // 未知キー・配置先埋め込み（3層境界違反）を拒否する
      for (const key of Object.keys(spec)) {
        if (PLACEMENT_KEYS.has(key)) errors.push(`PLACEMENT_EMBEDDED:${key}`);
        else if (!ALLOWED_SPEC_KEYS.has(key)) errors.push(`UNKNOWN_KEY:${key}`);
      }
      if (spec.parts !== undefined) {
        if (!Array.isArray(spec.parts)) {
          errors.push('INVALID_TYPE:parts');
        } else {
          for (const part of spec.parts) {
            if (!part || typeof part !== 'object') { errors.push('INVALID_PART'); continue; }
            if (part.triangles !== undefined
                && (typeof part.triangles !== 'number' || !Number.isFinite(part.triangles) || part.triangles < 0)) {
              errors.push('INVALID_TYPE:part.triangles');
            }
          }
        }
      }
      // texture/map・外部URL・three固有語彙・NaN/Infinityを再帰的に拒否
      scanSpecValue(spec, errors, new Set());
      if (typeof spec.triangles === 'number' && typeof spec.targetLimit === 'number'
          && spec.triangles > spec.targetLimit) {
        errors.push('OVER_TARGET_LIMIT');
      }
    }
    const ok = errors.length === 0;
    this._eventBus?.publish({
      type: 'modeling.spec-validated',
      sourceId: 'modeling.SpecValidator',
      ok,
      errors,
    });
    return { ok, errors };
  }
}
