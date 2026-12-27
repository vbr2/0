/**
 * 段階5: モデル／エリア／ワールド3層分離と出所記録。
 * 登録モデルJSON（既存承認済み）は変更せず、読込時に配置情報
 * （position/areaId/worldId）をエリア層へ分離してモデル層を
 * 配置なしにする。送受信は3層封筒＋出所6項目で行い、受信時は
 * 検証不合格を配置も保管もせず破棄する。
 */
export const PROVENANCE_FIELDS = ['creator', 'createdAt', 'sourceAreaId', 'engine', 'version', 'parentId'];
export const AREA_LIMITS = {
  high: { maxObjects: 800, maxTriangles: 1200000 },
  low: { maxObjects: 400, maxTriangles: 500000 },
};
export const ANIMAL_MAX_TRIANGLES = 10000;

export function splitThreeLayers(modelJson = {}, areaId = null) {
  const { position, areaId: embeddedAreaId, worldId, ...modelLayer } = modelJson || {};
  return {
    model: modelLayer,
    area: { areaId: areaId || embeddedAreaId || null, placements: position ? [{ modelId: modelJson.id || null, position }] : [] },
    world: { worldId: worldId || null },
  };
}

export function makeProvenance({ creator = 'player', engine = 'modeling', sourceAreaId = null, version = 1, parentId = null, createdAt = null } = {}) {
  return { creator, createdAt: createdAt || new Date().toISOString(), sourceAreaId, engine, version, parentId };
}

export function makeEnvelope({ model, area, world, provenance }) {
  return { kind: 'ai-game-three-layer', model, area, world, provenance };
}

/** 受信時検証。1点でも反すれば破棄（配置も保管もしない）。 */
export function validateReceived(envelope, { profile = 'high', currentObjects = 0, currentTriangles = 0 } = {}) {
  const reasons = [];
  if (!envelope || envelope.kind !== 'ai-game-three-layer') reasons.push('INVALID_ENVELOPE');
  const model = envelope?.model || {};
  if (model.position || model.areaId || model.worldId) reasons.push('PLACEMENT_EMBEDDED_IN_MODEL_LAYER');
  const text = JSON.stringify(model);
  if (/"texture"|"map"\s*:|https?:\/\//.test(text)) reasons.push('TEXTURE_OR_EXTERNAL_URL');
  const triangles = Number(model.triangles ?? model.triangleCount ?? 0);
  if ((model.kind === 'animal' || model.category === 'animal') && triangles > ANIMAL_MAX_TRIANGLES) {
    reasons.push('ANIMAL_TRIANGLE_LIMIT');
  }
  const limit = AREA_LIMITS[profile] || AREA_LIMITS.high;
  if (currentObjects + 1 > limit.maxObjects || currentTriangles + triangles > limit.maxTriangles) {
    reasons.push('AREA_LIMIT_EXCEEDED');
  }
  const prov = envelope?.provenance || {};
  for (const f of PROVENANCE_FIELDS) if (prov[f] === undefined) reasons.push(`PROVENANCE_MISSING:${f}`);
  return {
    ok: reasons.length === 0,
    reasons,
    discarded: reasons.length > 0,
    notice: reasons.length
      ? `受信モデルを検証で破棄しました（${reasons.join(', ')}）。配置も保管もしていません。`
      : '受信モデルは検証に合格しました。',
    limitNotice: reasons.includes('AREA_LIMIT_EXCEEDED')
      ? `エリア上限（${profile}: ${limit.maxObjects}オブジェクト／${limit.maxTriangles.toLocaleString()}三角形）を超えるため配置できません。整理するか別エリアへ配置してください。`
      : null,
  };
}

/** 上限判定と通知文（開始前判定・事前通知・整理提案）。 */
export function judgeAreaLimit({ profile = 'high', objects = 0, triangles = 0, addObjects = 1, addTriangles = 0 } = {}) {
  const limit = AREA_LIMITS[profile] || AREA_LIMITS.high;
  const overObjects = objects + addObjects > limit.maxObjects;
  const overTriangles = triangles + addTriangles > limit.maxTriangles;
  const ok = !overObjects && !overTriangles;
  return {
    ok, profile, limit,
    notice: ok ? null
      : `エリア上限（${profile}: ${limit.maxObjects}オブジェクト／${limit.maxTriangles.toLocaleString()}三角形）を超えます。不要なモデルを整理するか、別エリアでの作成を検討してください。依頼状態は保存し、整理後に再開できます。`,
    suggestion: ok ? null : '整理または別エリア配置',
  };
}
