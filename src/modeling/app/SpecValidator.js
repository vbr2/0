import { EVENT_SOURCE_CONTRACT } from '../../remote/event-source-contract.js';
import { attachContracts } from '../../remote/operable-base.js';
import {
  COMMON_SPEC_FIELDS, validateAgainstSchema, findTextureViolation,
} from '../core/engine-base.js';

// 仕様JSONとして許可するキー（未知キーは拒否する）
export const ALLOWED_SPEC_KEYS = new Set([
  ...Object.keys(COMMON_SPEC_FIELDS),
  'category', 'engineKind', 'modelKind', 'description', 'note', 'triangles',
  'geometry', 'shape', 'createdYear', 'disappearedYear', 'removedYear',
  'published', 'approval', 'era', 'animation', 'construction', 'articulation',
  'initialDeterminedValues', 'bbox', 'generatedBy', 'unibodyStats', 'sidewalk',
  'bridgeTypes', 'vehicle', 'strait', 'sex', 'heightM', 'emissive',
  'emissiveIntensity', 'instances', 'layers', 'mesh', 'pieces', 'style',
  'provenance', 'entryKind', 'approvalState', 'approvalChannel',
  'ownerId', 'specHash', 'lod', 'materials', 'constraints', 'frame', 'camera',
  'meta', 'physics', 'shader',
]);
// 配置先の埋め込みは仕様層に置かない（モデル／エリア／ワールドの3層境界）
export const PLACEMENT_KEYS = new Set(['position', 'areaId', 'worldId', 'placement', 'transform']);

const THREE_VOCAB_RE = /BufferGeometry|MeshStandardMaterial|MeshBasicMaterial|THREE\./;

function scanSpecValue(value, errors, seen) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) errors.push('NON_FINITE_NUMBER');
    return;
  }
  if (typeof value === 'string') {
    if (THREE_VOCAB_RE.test(value)) errors.push('THREE_VOCAB_FORBIDDEN');
    return;
  }
  if (!value || typeof value !== 'object' || seen.has(value)) return;
  seen.add(value);
  for (const v of Object.values(value)) scanSpecValue(v, errors, seen);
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

  // schema はエンジンの getSpecSchema() 結果（任意）。
  // 宣言されていない未知キー・型違い・種別外サブ項目はすべて拒否する。
  validate(spec, schema = null) {
    const errors = [];
    if (!spec || typeof spec !== 'object' || Array.isArray(spec)) {
      errors.push('INVALID_OBJECT');
    } else {
      if (!spec.name && !spec.modelId && !spec.kind && !spec.engine) {
        errors.push('MISSING_IDENTIFIER');
      }
      for (const field of ['modelId', 'name', 'kind', 'engine']) {
        if (spec[field] !== undefined && typeof spec[field] !== 'string') {
          errors.push(`INVALID_TYPE:${field}`);
        }
      }
      for (const field of ['triangles', 'width', 'height', 'depth', 'targetLimit', 'budget', 'seed', 'scale']) {
        if (spec[field] !== undefined
            && (typeof spec[field] !== 'number' || !Number.isFinite(spec[field]) || spec[field] < 0)) {
          errors.push(`INVALID_TYPE:${field}`);
        }
      }
      if (spec.size !== undefined) {
        if (!spec.size || typeof spec.size !== 'object') errors.push('INVALID_TYPE:size');
        else {
          for (const field of ['width', 'height', 'depth']) {
            if (spec.size[field] !== undefined
                && (typeof spec.size[field] !== 'number' || !(spec.size[field] > 0))) {
              errors.push(`INVALID_TYPE:size.${field}`);
            }
          }
        }
      }
      if (spec.colors !== undefined) {
        if (!spec.colors || typeof spec.colors !== 'object') errors.push('INVALID_TYPE:colors');
        else {
          for (const [key, value] of Object.entries(spec.colors)) {
            if (typeof value !== 'string' || !/^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(value)) {
              errors.push(`INVALID_COLOR:${key}`);
            }
          }
        }
      }
      for (const key of Object.keys(spec)) {
        if (PLACEMENT_KEYS.has(key)) errors.push(`PLACEMENT_EMBEDDED:${key}`);
        else if (!ALLOWED_SPEC_KEYS.has(key)) errors.push(`UNKNOWN_KEY:${key}`);
      }
      if (spec.parts !== undefined) {
        if (!Array.isArray(spec.parts)) errors.push('INVALID_TYPE:parts');
        else {
          for (const part of spec.parts) {
            if (!part || typeof part !== 'object') { errors.push('INVALID_PART'); continue; }
            for (const key of Object.keys(part)) {
              if (PLACEMENT_KEYS.has(key) && key !== 'position') {
                errors.push(`PLACEMENT_EMBEDDED:part.${key}`);
              }
            }
          }
        }
      }
      const textureViolation = findTextureViolation(spec);
      if (textureViolation) errors.push(textureViolation);
      scanSpecValue(spec, errors, new Set());
      if (typeof spec.triangles === 'number' && typeof spec.targetLimit === 'number'
          && spec.triangles > spec.targetLimit) {
        errors.push('OVER_TARGET_LIMIT');
      }
      // エンジン別スキーマ（種別・paramsサブ項目・型）
      if (schema) {
        const schemaResult = validateAgainstSchema(spec, schema);
        for (const e of schemaResult.errors) {
          if (!errors.includes(e)) errors.push(e);
        }
      }
    }
    const ok = errors.length === 0;
    this._eventBus?.publish({
      type: 'modeling.spec-validated',
      sourceId: 'modeling.SpecValidator',
      ok, errors,
    });
    return { ok, errors };
  }

  // 生成前判定: estimate の上限（min(予算,対象上限)）超過は警告して止める
  validateEstimate(spec, estimate) {
    const base = this.validate(spec);
    const errors = [...base.errors];
    const warnings = [];
    if (estimate && !estimate.withinLimit) {
      warnings.push(estimate.warning);
      errors.push('OVER_TRIANGLE_LIMIT');
    }
    return { ok: errors.length === 0, errors, warnings, estimate: estimate || null };
  }
}
