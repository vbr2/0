import { EVENT_SOURCE_CONTRACT } from '../../remote/event-source-contract.js';
import { attachContracts } from '../../remote/operable-base.js';

// 公式モデル用: モデル定義JSON・models-manifest.json 変換と公開状態管理。
// AIゲーム設計規約のサンプル承認を受けた公式モデルのみ登録・公開する。
// プレイヤー創作モデルはここへ登録しない（player_models 側）。
export class ModelManifestBridge {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._state = 'ready';
    this._published = new Set();
    this._approvedSamples = new Set();
    this._records = new Map(); // modelId -> manifest record
    attachContracts(this, {
      stableId: 'modeling.ModelManifestBridge',
      className: 'ModelManifestBridge',
      systemId: 'modeling',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {},
      snapshot: () => ({
        state: this._state,
        publishedCount: this._published.size,
        approvedCount: this._approvedSamples.size,
        recordCount: this._records.size,
      }),
    });
  }

  // モデル定義JSONへ変換（モデル層のみ。配置先はエリア層が持つ）
  toModelDefinition(model) {
    const parts = model?.parts || [];
    return {
      modelId: model?.modelId || model?.localModelId,
      name: model?.name || model?.modelId || model?.localModelId,
      type: model?.type || model?.engine || 'prop',
      engine: model?.engine || null,
      triangles: parts.reduce((s, p) => s + (p.faces?.length ?? (Number(p.triangles) || 0)), 0),
      width: model?.width ?? model?.bbox?.width ?? null,
      height: model?.height ?? model?.bbox?.height ?? null,
      depth: model?.depth ?? model?.bbox?.depth ?? null,
      parts,
      provenance: model?.provenance || {
        author: model?.author ?? null,
        publishable: model?.publishable ?? false,
        sourceModelRef: model?.sourceModelRef ?? null,
        lineage: model?.lineage ?? [],
        createdDate: model?.createdDate ?? null,
        removedDate: model?.removedDate ?? null,
      },
    };
  }

  toManifestRecord(model, { published = false } = {}) {
    const definition = this.toModelDefinition(model);
    return {
      modelId: definition.modelId,
      name: definition.name,
      type: definition.type,
      definition: `src/assets/models/${definition.modelId}.json`,
      triangles: definition.triangles,
      version: String(model?.version || '1'),
      published: Boolean(published),
      approval: this._approvedSamples.has(definition.modelId)
        ? { state: 'approved' } : { state: 'pending' },
    };
  }

  // 公式登録。サンプル承認が無いモデルは登録・公開しない。
  registerOfficial(model, { publish = false } = {}) {
    const modelId = model?.modelId || model?.localModelId;
    if (!modelId) return { ok: false, reason: 'MISSING_MODEL_ID' };
    // モデリングエンジン経由でない作成物は登録対象外（TI-E32-01①）。
    if (!model.specHash && model.source !== 'modeling') {
      return { ok: false, reason: 'NOT_FROM_MODELING' };
    }
    if (!this._approvedSamples.has(modelId)) {
      this._eventBus?.publish({
        type: 'modeling.registration-rejected', sourceId: 'modeling.ModelManifestBridge',
        modelId, reason: 'SAMPLE_APPROVAL_REQUIRED',
        message: 'サンプル承認が無いため公式登録しません。承認材料を提示してください。',
      });
      return { ok: false, reason: 'SAMPLE_APPROVAL_REQUIRED', modelId };
    }
    const definition = this.toModelDefinition(model);
    const record = this.toManifestRecord(model, { published: publish });
    this._records.set(modelId, record);
    if (publish) this._published.add(modelId);
    this._eventBus?.publish({
      type: 'modeling.model-registered', sourceId: 'modeling.ModelManifestBridge',
      modelId, published: publish,
    });
    return { ok: true, definition, manifestRecord: record };
  }

  approveSample(modelId) {
    if (this._approvedSamples.has(modelId)) {
      return { ok: false, duplicate: true, reason: 'ALREADY_APPROVED', modelId };
    }
    this._approvedSamples.add(modelId);
    this._eventBus?.publish({
      type: 'modeling.sample-approved',
      sourceId: 'modeling.ModelManifestBridge',
      modelId,
    });
    return { ok: true, modelId };
  }

  rejectSample(modelId) {
    const was = this._approvedSamples.delete(modelId);
    this._published.delete(modelId);
    const record = this._records.get(modelId);
    if (record) record.published = false;
    this._eventBus?.publish({
      type: 'modeling.sample-rejected', sourceId: 'modeling.ModelManifestBridge', modelId,
    });
    return { ok: true, modelId, wasApproved: was };
  }

  // 未承認モデルは公開集合へ入れない
  publishModel(modelId) {
    if (!this._approvedSamples.has(modelId)) {
      this._eventBus?.publish({
        type: 'modeling.publish-rejected', sourceId: 'modeling.ModelManifestBridge',
        modelId, reason: 'SAMPLE_APPROVAL_REQUIRED',
      });
      return { ok: false, reason: 'SAMPLE_APPROVAL_REQUIRED', modelId };
    }
    this._published.add(modelId);
    const record = this._records.get(modelId);
    if (record) record.published = true;
    this._eventBus?.publish({
      type: 'modeling.model-published',
      sourceId: 'modeling.ModelManifestBridge',
      modelId,
    });
    return { ok: true, modelId, published: true };
  }

  unpublishModel(modelId) {
    this._published.delete(modelId);
    const record = this._records.get(modelId);
    if (record) record.published = false;
    return { ok: true, modelId, published: false };
  }

  isApproved(modelId) { return this._approvedSamples.has(modelId); }
  isPublished(modelId) { return this._published.has(modelId); }
  // 未承認・未公開は通常配置に表示しない
  isNormallyVisible(modelId) {
    return this._approvedSamples.has(modelId) && this._published.has(modelId);
  }
  listRecords() { return [...this._records.values()].map((r) => structuredClone(r)); }
}
