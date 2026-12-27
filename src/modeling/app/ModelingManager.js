import { attachContracts } from '../../remote/operable-base.js';
import { EVENT_SOURCE_CONTRACT } from '../../remote/event-source-contract.js';
import { START_STOP_CONTRACT } from '../../remote/start-stop-contract.js';
import { EngineLoader } from './EngineLoader.js';
import { SpecValidator } from './SpecValidator.js';
import { VerificationEngine } from './VerificationEngine.js';
import { CacheStore } from './CacheStore.js';
import { getQualityPreset } from './Presets.js';
import { ModelValidationGate, modelTriangles } from '../model-validation-gate.js';
import { specHashOf, normalizeLod } from '../core/engine-base.js';
import { CraftFramework } from '../craft/CraftFramework.js';

const ENGINE_NAME_BY_KIND = {
  environment: 'Environment', building: 'Building', furniture: 'Furniture',
  props: 'Props', nature: 'Nature', character: 'Character',
  vehicle: 'Vehicle', food: 'Food', animal: 'Animal',
  physics: 'Physics', material: 'Material',
};
const CRAFT_BY_ENGINE = {
  Building: 'carpenter', Furniture: 'carpenter', Environment: 'gardener',
  Props: 'sculptor', Character: 'tailor', Nature: 'gardener',
  Animal: 'farmer', Food: 'farmer', Vehicle: 'karakuri',
};

// モデリング管理システム: ジョブ・解錠/喪失・演奏・エリア上限の停止保存、
// 承認2区分・仮出現・出所記録・受信時検証・図鑑向け記録。
export class ModelingManager {
  constructor(eventBus = null, deps = {}) {
    this._eventBus = eventBus;
    this._state = 'ready';
    this.engineLoader = deps.engineLoader || new EngineLoader(eventBus);
    this.specValidator = deps.specValidator || new SpecValidator(eventBus);
    this.verificationEngine = deps.verificationEngine || new VerificationEngine(eventBus);
    this.cacheStore = deps.cacheStore || new CacheStore(eventBus);
    this.craftFramework = deps.craftFramework || new CraftFramework(eventBus, this.cacheStore);
    this.validationGate = deps.validationGate || new ModelValidationGate(eventBus, deps.qualityProfile || 'low');
    this._qualityProfile = deps.qualityProfile || 'low';
    this._llmUnlocked = false;
    this._jobs = new Map();
    this._jobSeq = 0;
    this._provisional = new Map(); // localModelId -> 仮出現レコード
    this._receiveLog = [];
    attachContracts(this, {
      stableId: 'modeling.ModelingManager',
      className: 'ModelingManager',
      systemId: 'modeling',
      contracts: [EVENT_SOURCE_CONTRACT, START_STOP_CONTRACT],
      operations: {},
      snapshot: () => ({
        state: this._state, llmUnlocked: this._llmUnlocked,
        jobCount: this._jobs.size, provisionalCount: this._provisional.size,
      }),
    });
  }

  start() { this._state = 'running'; }
  stop() { this._state = 'stopped'; }
  setLlmUnlocked(unlocked) {
    this._llmUnlocked = Boolean(unlocked);
    return this._llmUnlocked;
  }
  isLlmUnlocked() { return this._llmUnlocked; }

  pauseJob(jobId) {
    this._state = 'paused';
    this._eventBus?.publish({ type: 'modeling.job-paused', sourceId: 'modeling.ModelingManager', jobId });
  }

  resumeJob(jobId) {
    this._state = 'running';
    this._eventBus?.publish({ type: 'modeling.job-resumed', sourceId: 'modeling.ModelingManager', jobId });
  }

  // エリア上限の開始前判定（モデル単位・部品三角形合計・距離間引き非表示も含む）
  checkAreaLimit(candidateTriangles, currentUsage = { objects: 0, triangles: 0 }, profile = this._qualityProfile) {
    const preset = getQualityPreset(profile);
    const objectsAfter = Number(currentUsage.objects || 0) + 1;
    const trianglesAfter = Number(currentUsage.triangles || 0) + Number(candidateTriangles || 0);
    const ok = objectsAfter <= preset.maxObjectsPerArea
      && trianglesAfter <= preset.maxTrianglesPerArea;
    return {
      ok, profile,
      objectsAfter, trianglesAfter,
      maxObjects: preset.maxObjectsPerArea,
      maxTriangles: preset.maxTrianglesPerArea,
      proposal: ok ? null : '整理（削除・統合）するか、別エリアを作成してください',
      message: ok ? null
        : `エリア上限を超えるため生産を開始しません（${objectsAfter}/${preset.maxObjectsPerArea}オブジェクト、${trianglesAfter}/${preset.maxTrianglesPerArea}三角形）。整理（削除・統合）するか、別エリアを作成してください。`,
    };
  }

  provenanceOf(spec = {}, extra = {}) {
    const p = spec.provenance || {};
    return {
      author: extra.author ?? p.author ?? spec.author ?? 'player',
      publishable: extra.publishable ?? p.publishable ?? spec.publishable ?? false,
      sourceModelRef: extra.sourceModelRef ?? p.sourceModelRef ?? spec.sourceModelRef ?? null,
      lineage: structuredClone(extra.lineage ?? p.lineage ?? spec.lineage ?? []),
      createdDate: extra.createdDate ?? p.createdDate ?? spec.createdDate
        ?? new Date().toISOString().slice(0, 10),
      removedDate: extra.removedDate ?? p.removedDate ?? spec.removedDate ?? null,
    };
  }

  // 改変時は系譜へ追記し、元の出所と作成年月日を消さない
  appendLineage(record, { author, summary, at } = {}) {
    const next = structuredClone(record);
    next.lineage = [...(next.lineage || []), {
      author: author || 'player',
      at: at || new Date().toISOString(),
      summary: summary || '改変',
    }];
    return next;
  }

  encyclopediaRecord(model, { entryKind = 'created', locationRef = 'skate', createdDate } = {}) {
    const provenance = this.provenanceOf(model);
    return {
      entryKind: entryKind === 'encountered' ? 'encountered' : 'created',
      subjectType: model?.engine === 'animal' || model?.kind === 'animal' ? 'animal' : 'model',
      createdDate: String(createdDate ?? provenance.createdDate),
      author: String(provenance.author),
      locationRef: String(locationRef),
    };
  }

  // 受信時検証: 不合格は配置も保管もせず破棄し、理由を提示・記録する
  async receiveModel(modelJson, options = {}) {
    const normalized = {
      ...modelJson,
      modelId: modelJson?.modelId || modelJson?.localModelId || 'received-model',
    };
    const result = this.validationGate.receiveValidation(normalized, options);
    const record = {
      modelId: normalized.modelId,
      passed: result.passed, rejectReasons: result.rejectReasons,
      storable: result.storable, at: new Date().toISOString(),
    };
    this._receiveLog.push(record);
    await this.cacheStore.putRecord('manifests', {
      modelId: normalized.modelId,
      version: String(modelJson?.version || '1'),
      lod: normalizeLod(modelJson?.lod || 'standard'),
      triangles: modelTriangles(normalized),
      bbox: normalized.bbox || { width: 0, height: 0, depth: 0 },
      measured: {}, physicsCheck: { collisionChecked: false, contactPairs: [], penetrationCount: 0 },
      gates: {}, score: result.passed ? 5 : 0, bestSpecHash: specHashOf(normalized),
      receiveValidation: {
        passed: result.passed, rejectReasons: result.rejectReasons, storable: result.storable,
      },
    }).catch(() => {});
    if (!result.passed) {
      this._eventBus?.publish({
        type: 'modeling.receive-rejected', sourceId: 'modeling.ModelingManager',
        modelId: normalized.modelId, rejectReasons: result.rejectReasons,
        message: `受信モデルを破棄しました: ${result.rejectReasons.join(' / ')}`,
      });
      return { ...result, stored: false, message: `受信モデルを破棄しました: ${result.rejectReasons.join(' / ')}` };
    }
    const provenance = this.provenanceOf(modelJson);
    await this.cacheStore.putRecord('player_models', {
      localModelId: normalized.modelId,
      version: String(modelJson?.version || '1'),
      specHash: specHashOf(modelJson?.specJson || modelJson),
      specJson: modelJson?.specJson || modelJson,
      ...provenance,
      approvalState: 'provisional',
      approvalChannel: options.channel || 'chat',
      receivedFromPeer: true,
    });
    return { ...result, stored: true, provenance };
  }

  getReceiveLog() { return structuredClone(this._receiveLog); }

  // 仮出現: 所定位置に出現させ、承認待ちの間は仮出現状態で表示し続ける。
  // 通常配置として扱わない。対象オブジェクト連動（ライトアップ）を返す。
  async provisionalAppear(model, { locationRef = 'skate', targetObjectId = null, channel = 'chat', author, approvalType = 'player' } = {}) {
    const localModelId = model?.localModelId || model?.modelId || `player-${Date.now()}`;
    const provenance = this.provenanceOf(model, { author });
    const record = {
      localModelId,
      version: String(model?.version || '1'),
      specHash: specHashOf(model?.specJson || model),
      specJson: model?.specJson || model,
      ...provenance,
      approvalState: 'provisional',
      approvalType,
      published: false,
      approvalChannel: channel,
      receivedFromPeer: Boolean(model?.receivedFromPeer),
      locationRef, targetObjectId,
      provisional: true, normalPlacement: false,
      highlightTarget: targetObjectId,
    };
    this._provisional.set(localModelId, record);
    await this.cacheStore.putRecord('player_models', record);
    this._eventBus?.publish({
      type: 'modeling.provisional-appeared', sourceId: 'modeling.ModelingManager',
      localModelId, locationRef, targetObjectId,
      message: '完成モデルが所定位置に仮出現しました。承認または差し戻しをしてください。',
    });
    return structuredClone(record);
  }

  // プレイヤー承認（氷面/チャットどちらでも同一レコード、二重操作防止）
  async decidePlayerApproval(localModelId, decision, channel = 'chat') {
    return this.decideApproval(localModelId, decision, channel, 'player');
  }

  // 承認2区分の決定（TI-TM-I14）。期待区分と保存区分が違う決定は拒否し、
  // 公式サンプル承認（official-sample）の承認でのみ登録・公開する。
  async decideApproval(localModelId, decision, channel = 'chat', expectedType = 'player') {
    const record = this._provisional.get(localModelId)
      || (await this.cacheStore.listRecords('player_models'))
        .find((r) => r.localModelId === localModelId);
    if (!record) return { ok: false, reason: `MODEL_NOT_FOUND:${localModelId}` };
    const actualType = record.approvalType || 'player';
    if (expectedType && expectedType !== actualType) {
      return { ok: false, reason: `APPROVAL_TYPE_MISMATCH:${expectedType}!=${actualType}` };
    }
    if (record.approvalState === 'approved' || record.approvalState === 'rejected') {
      return {
        ok: false, duplicate: true,
        reason: `ALREADY_DECIDED:${record.approvalState}`,
        record: structuredClone(record),
      };
    }
    const approved = decision === 'approve';
    const next = {
      ...record,
      approvalState: approved ? 'approved' : 'rejected',
      approvalType: actualType,
      // 公式サンプル承認の承認後にのみ登録・公開する。プレイヤー承認は配置確定のみ。
      published: approved && actualType === 'official-sample',
      approvalChannel: channel,
      provisional: false,
      normalPlacement: approved,
      decidedAt: new Date().toISOString(),
    };
    this._provisional.set(localModelId, next);
    await this.cacheStore.putRecord('player_models', next);
    this._eventBus?.publish({
      type: actualType === 'official-sample'
        ? (decision === 'approve' ? 'modeling.official-approved' : 'modeling.official-rejected')
        : (decision === 'approve' ? 'modeling.player-approved' : 'modeling.player-rejected'),
      sourceId: 'modeling.ModelingManager',
      localModelId, channel: next.approvalChannel,
      message: decision === 'approve'
        ? '承認しました。モデルを配置として確定します。'
        : '差し戻しました。仮出現を取り消し、パラメータ差分で再生産できます。',
    });
    return { ok: true, record: structuredClone(next) };
  }

  getProvisional(localModelId) {
    const record = this._provisional.get(localModelId);
    return record ? structuredClone(record) : null;
  }

  listProvisional() {
    return [...this._provisional.values()].map((r) => structuredClone(r));
  }

  // 生産ジョブ。エリア内呼び出しはLLM解錠が前提（開発者モードは対象外）。
  async produce(spec = {}, options = {}) {
    const {
      lod = 'standard', callMode = 'area', craftType = null,
      currentUsage = { objects: 0, triangles: 0 },
      reference = null, author = 'player', locationRef = 'skate',
      targetObjectId = null, channel = 'chat', projectId = null,
      approvalType = 'player',
    } = options;
    const level = normalizeLod(lod);
    const engineName = ENGINE_NAME_BY_KIND[spec.engine]
      || Object.keys(ENGINE_NAME_BY_KIND).map((k) => ENGINE_NAME_BY_KIND[k])
        .find((name) => name.toLowerCase() === String(spec.engine || '').toLowerCase())
      || 'Props';
    const craft = craftType || CRAFT_BY_ENGINE[engineName] || 'carpenter';
    const jobId = `job-${++this._jobSeq}`;
    const job = {
      jobId, status: 'accepted', callMode, craftType: craft,
      engine: engineName, lod: level, spec: structuredClone(spec),
      approvalState: 'draft', pauseState: 'running',
    };
    this._jobs.set(jobId, job);

    if (callMode === 'area' && !this._llmUnlocked) {
      job.status = 'blocked';
      job.reason = 'LLM_LOCKED';
      return {
        ok: false, jobId, status: 'blocked', reason: 'LLM_LOCKED',
        message: '職人対話モデリングはLLMセットアップ完了で解錠されます。チャットからセットアップしてください。',
      };
    }
    // 職人の標準選択＋Physics・Materialを読み込む（追加読み込み可）
    await this.engineLoader.loadForArtisan(craft);
    const engine = await this.engineLoader.ensureEngine(engineName);
    if (!engine) {
      job.status = 'failed'; job.reason = `ENGINE_LOAD_FAILED:${engineName}`;
      return { ok: false, jobId, status: 'failed', reason: job.reason };
    }
    const schema = engine.getSpecSchema();
    const validation = this.specValidator.validate(spec, schema);
    if (!validation.ok) {
      job.status = 'failed'; job.reason = validation.errors.join(',');
      return { ok: false, jobId, status: 'failed', reason: job.reason, errors: validation.errors };
    }
    const estimate = engine.estimate(spec, level);
    if (!estimate.withinLimit) {
      job.status = 'failed'; job.reason = estimate.warning;
      return { ok: false, jobId, status: 'failed', reason: estimate.warning, estimate };
    }
    // 開始前エリア上限判定
    const areaCheck = this.checkAreaLimit(estimate.estimatedTriangles, currentUsage);
    if (!areaCheck.ok) {
      job.status = 'blocked'; job.pauseState = 'paused_by_area_limit';
      await this._savePipelinePause(job, 'paused_by_area_limit', areaCheck.message);
      this._eventBus?.publish({
        type: 'modeling.area-limit-exceeded', sourceId: 'modeling.ModelingManager',
        jobId, message: areaCheck.message, proposal: areaCheck.proposal,
      });
      return { ok: false, jobId, status: 'blocked', reason: 'AREA_LIMIT', ...areaCheck };
    }
    // 設計書5点自動保存（対話記録）。対話だけで生産に進まない前提は
    // ここでは仕様が確定済みであることを条件とする。
    const pid = projectId || jobId;
    const designDocs = await this.craftFramework.saveDesignDocs(pid, {
      craftType: craft, request: spec.name || spec.kind || engineName,
      dimensions: spec.size ? JSON.stringify(spec.size) : '',
      colors: spec.colors ? JSON.stringify(spec.colors) : '',
    });
    job.status = 'generating';
    let mesh;
    try {
      // キャッシュ照会（同一仕様ハッシュ・LOD・エンジン実装）
      const specHash = specHashOf(spec);
      const cached = await this.cacheStore.getMesh({
        specHash, lod: level, engineVersion: engine.engineVersion || 'stage3-1',
      });
      if (cached?.meshes?.length) {
        const { IntermediateMesh } = await import('../core/IntermediateMesh.js');
        mesh = new IntermediateMesh(cached.meshes);
        mesh.engine = engine.kind; mesh.lod = level;
        mesh.modelId = spec.modelId || null; mesh.specHash = specHash;
        mesh.bbox = mesh.getBbox();
        job.cacheHit = true;
      } else {
        mesh = engine.generate(spec, level);
        await this.cacheStore.putMesh({
          specHash, lod: level, engineVersion: engine.engineVersion || 'stage3-1',
          triangles: mesh.getTriangleCount(), meshes: mesh.parts,
          modelId: spec.modelId || pid, version: String(spec.version || '1'),
        });
      }
      // Material付与（常時読み込みエンジン）
      const materialEngine = await this.engineLoader.ensureEngine('Material');
      if (materialEngine && spec.material) {
        mesh = materialEngine.applyMaterial(mesh, { material: spec.material, color: spec.color }, level);
      }
    } catch (err) {
      job.status = 'failed'; job.reason = err?.code || err?.message;
      return { ok: false, jobId, status: 'failed', reason: job.reason, estimate };
    }
    // 共通物理コアで接触検証
    let physics = null;
    const physicsEngine = await this.engineLoader.ensureEngine('Physics');
    if (physicsEngine) {
      physics = await physicsEngine.simulate(mesh, { steps: 120, dropHeight: 0.2 });
    }
    const verification = this.verificationEngine.verify(mesh, spec, reference, physics);
    const provenance = this.provenanceOf(spec, { author });
    const modelJson = mesh.toModelJson ? mesh.toModelJson() : { parts: mesh.parts };
    const record = {
      ...modelJson,
      localModelId: spec.modelId || pid,
      version: String(spec.version || '1'),
      specJson: structuredClone(spec),
      ...provenance,
    };
    // 仕様・検証結果を保管庫へ保存
    await this.cacheStore.putRecord('specs', {
      modelId: record.localModelId, version: record.version,
      ownerId: locationRef, specHash: specHashOf(spec), specJson: structuredClone(spec),
      callMode, craftType: craft,
      designDocRefs: designDocs.map((d) => `${pid}:${d.docType}`),
      approvalType, approvalState: 'provisional',
      createdDate: provenance.createdDate, removedDate: provenance.removedDate,
      provenance, updatedAt: new Date().toISOString(),
    });
    await this.cacheStore.putRecord('manifests', {
      modelId: record.localModelId, version: record.version, lod: level,
      triangles: mesh.getTriangleCount(), bbox: mesh.getBbox(),
      measured: {
        occupancy: verification.measured.occupancy,
        centerU: verification.measured.centerU,
        ratio: verification.measured.ratio,
        iou: verification.measured.iou,
      },
      physicsCheck: {
        collisionChecked: physics?.collisionChecked ?? false,
        contactPairs: physics?.contactPairs || [],
        penetrationCount: physics?.penetrationCount ?? 0,
      },
      gates: verification.gates, score: verification.score,
      bestSpecHash: specHashOf(spec), receiveValidation: null,
    });
    const provisional = await this.provisionalAppear(record, {
      locationRef, targetObjectId, channel, author, approvalType,
    });
    job.status = 'completed';
    job.approvalState = 'provisional';
    this._eventBus?.publish({
      type: 'modeling.production-completed', sourceId: 'modeling.ModelingManager',
      jobId, localModelId: record.localModelId, score: verification.score,
      triangles: mesh.getTriangleCount(),
    });
    return {
      ok: true, jobId, status: 'completed', engine: engineName, craftType: craft,
      mesh, model: record, provisional, verification, physics, estimate,
      designDocs, provenance,
      encyclopedia: this.encyclopediaRecord(record, { entryKind: 'created', locationRef }),
    };
  }

  async _savePipelinePause(job, pauseState, pauseReason, midiSnapshot = null) {
    job.pauseState = pauseState;
    await this.cacheStore.putRecord('pipelines', {
      projectId: job.jobId, craftType: job.craftType,
      currentStage: 0, stages: {}, operationLog: [],
      pauseState, pauseReason, midiSnapshot,
      spec: job.spec, updatedAt: new Date().toISOString(),
    }).catch(() => {});
  }

  // LLM喪失・演奏優先・エリア上限で生産中ジョブを保存して停止する
  /** LLM喪失・演奏優先で退避する下書きスナップショット。 */
  modelingDraftSnapshot() {
    return {
      jobs: [...this._jobs.values()].map((j) => ({
        jobId: j.jobId, status: j.status, pauseState: j.pauseState || null,
        spec: j.spec || null, craftType: j.craftType || null,
      })),
      llmUnlocked: this._llmUnlocked,
      savedAt: new Date().toISOString(),
    };
  }

  async pauseProduction(pauseState, pauseReason = null, midiSnapshot = null) {
    this._draftSnapshot = this.modelingDraftSnapshot();
    const paused = [];
    for (const job of this._jobs.values()) {
      if (job.status === 'generating' || job.status === 'accepted') {
        job.status = 'paused';
        await this._savePipelinePause(job, pauseState, pauseReason, midiSnapshot);
        paused.push(job.jobId);
      }
    }
    this._eventBus?.publish({
      type: 'modeling.production-paused', sourceId: 'modeling.ModelingManager',
      pauseState, pauseReason, jobIds: paused,
    });
    return paused;
  }

  async resumeProduction() {
    const resumed = [];
    for (const job of this._jobs.values()) {
      if (job.status === 'paused') {
        if (job.pauseState === 'paused_by_llm_loss' && !this._llmUnlocked) continue;
        job.status = 'accepted';
        job.pauseState = 'running';
        resumed.push(job.jobId);
      }
    }
    if (resumed.length) {
      this._eventBus?.publish({
        type: 'modeling.production-resumed', sourceId: 'modeling.ModelingManager',
        jobIds: resumed,
      });
    }
    return resumed;
  }

  getJob(jobId) {
    const job = this._jobs.get(jobId);
    return job ? structuredClone({ ...job, spec: job.spec }) : null;
  }

  // 途中到達時のエリア上限停止（開始前判定をすり抜けた場合）
  async onAreaLimitReached(jobId, currentUsage) {
    const job = this._jobs.get(jobId);
    const check = this.checkAreaLimit(0, currentUsage);
    if (job) {
      job.status = 'paused';
      await this._savePipelinePause(job, 'paused_by_area_limit', check.message);
    }
    this._eventBus?.publish({
      type: 'modeling.area-limit-exceeded', sourceId: 'modeling.ModelingManager',
      jobId, message: check.message || 'エリア上限に到達したため生産を停止しました。整理（削除・統合）するか、別エリアを作成してください。',
      proposal: '整理（削除・統合）するか、別エリアを作成してください',
    });
    return check;
  }
}
