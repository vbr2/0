import { attachContracts } from '../../remote/operable-base.js';
import { EVENT_SOURCE_CONTRACT } from '../../remote/event-source-contract.js';
import { ARTISAN_ENGINE_SELECTION, BRIDGE_ARTISANS } from '../app/EngineLoader.js';

// 6職種と工程定義。家具職人は独立職種として登録せず大工に含める。
export const CRAFT_STAGES = {
  carpenter: ['設計', '材料・部材', '加工', '組立', '仕上げ'],
  tailor: ['採寸', 'デザイン・設計', '型紙作成', '布地選択・裁断', '縫製', '試着・調整'],
  sculptor: ['構想・設計', '素材準備', '荒取り', '造形', '細部彫刻', '仕上げ'],
  human_sculptor: ['骨格', '荒取り', '肉付け', '頭部', '手足', '細部', '仕上げ'],
  gardener: ['構想・設計', '測量', '材料・植栽', '整地・加工', '施工', '検査'],
  farmer: ['調査', '細分解', '階層化', '設計', '造形', '検査'],
  karakuri: ['構想・設計', '材料・部品', '加工', '組立', '仕上げ・調整', '検査'],
};
export const CRAFT_SCOPES = {
  carpenter: '木で作れる構造物・建築・家具・木の橋',
  tailor: '衣料（型紙衣装）',
  sculptor: '氷・石の造形・石の橋・氷の橋',
  gardener: '地形・森・道などの土木（橋は作らない）',
  farmer: '生物（動植物・食材・樹木構造）',
  karakuri: '機械類・金属製の照明',
};
// 8共通機能への対応づけ（登録には全機能の対応が必須）
export const COMMON_FUNCTIONS = ['構想', '測定', '材料準備', '加工', '接合', '組立', '仕上げ', '検査'];
export const DESIGN_DOC_TYPES = ['modeling_req', 'appearance', 'detail', 'data', 'test'];

export class CraftFramework {
  constructor(eventBus = null, cacheStore = null) {
    this._eventBus = eventBus;
    this._cacheStore = cacheStore;
    this._state = 'ready';
    this.professions = Object.keys(CRAFT_STAGES);
    this._pipelines = new Map(); // projectId -> pipeline record
    attachContracts(this, {
      stableId: 'modeling.CraftFramework',
      className: 'CraftFramework',
      systemId: 'modeling',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {},
      snapshot: () => ({ state: this._state, professions: this.professions }),
    });
  }

  setStage(stage) {
    this._state = stage;
    this._eventBus?.publish({ type: 'modeling.craft-stage-changed', sourceId: 'modeling.CraftFramework', stage });
  }

  stagesFor(craftType) { return [...(CRAFT_STAGES[craftType] || [])]; }
  enginesFor(craftType) { return [...(ARTISAN_ENGINE_SELECTION[craftType] || [])]; }
  scopeFor(craftType) { return CRAFT_SCOPES[craftType] || null; }

  // 橋の主担当を一意に決める。庭師は橋を作らない。
  bridgeArtisan(bridgeKind) { return BRIDGE_ARTISANS[bridgeKind] || null; }
  assertBridgeArtisan(bridgeKind, craftType) {
    const owner = this.bridgeArtisan(bridgeKind);
    if (!owner) return { ok: false, reason: `UNKNOWN_BRIDGE_KIND:${bridgeKind}` };
    if (owner !== craftType) {
      return { ok: false, reason: `BRIDGE_ARTISAN_MISMATCH:${bridgeKind}は${owner}の担当（${craftType}ではない）`, owner };
    }
    return { ok: true, owner };
  }

  // 工程パイプライン開始。各工程結果はJSONで保存し途中再開できる。
  async startPipeline({ projectId, craftType, spec = {} }) {
    if (!CRAFT_STAGES[craftType]) throw new Error(`UNKNOWN_CRAFT:${craftType}`);
    const record = {
      projectId, craftType, currentStage: 0,
      stages: {}, operationLog: [], pauseState: 'running',
      pauseReason: null, midiSnapshot: null, spec,
      updatedAt: new Date().toISOString(),
    };
    this._pipelines.set(projectId, record);
    await this._savePipeline(record);
    return structuredClone(record);
  }

  async _savePipeline(record) {
    record.updatedAt = new Date().toISOString();
    if (this._cacheStore) {
      await this._cacheStore.putRecord('pipelines', {
        projectId: record.projectId, craftType: record.craftType,
        currentStage: record.currentStage, stages: record.stages,
        operationLog: record.operationLog, pauseState: record.pauseState,
        pauseReason: record.pauseReason, midiSnapshot: record.midiSnapshot,
        spec: record.spec, updatedAt: record.updatedAt,
      });
    }
  }

  async loadPipeline(projectId, craftType) {
    if (this._pipelines.has(projectId)) return structuredClone(this._pipelines.get(projectId));
    if (this._cacheStore && craftType) {
      const record = await this._cacheStore.getRecord('pipelines', { projectId, craftType });
      if (record) {
        this._pipelines.set(projectId, record);
        return structuredClone(record);
      }
    }
    return null;
  }

  // 工程を1つ実行して保存する。runStage(stageIndex, stageName, record) が結果JSONを返す。
  async runStage(projectId, stageIndex, runStage) {
    const record = this._pipelines.get(projectId);
    if (!record) throw new Error(`PIPELINE_NOT_FOUND:${projectId}`);
    if (record.pauseState !== 'running') {
      return { ok: false, reason: `PAUSED:${record.pauseState}`, record: structuredClone(record) };
    }
    const stageNames = CRAFT_STAGES[record.craftType];
    if (stageIndex < 0 || stageIndex >= stageNames.length) {
      return { ok: false, reason: `STAGE_OUT_OF_RANGE:${stageIndex}` };
    }
    const result = await runStage(stageIndex, stageNames[stageIndex], structuredClone(record));
    record.stages[`stage${stageIndex + 1}`] = {
      name: stageNames[stageIndex], result, completedAt: new Date().toISOString(),
    };
    record.currentStage = Math.max(record.currentStage, stageIndex + 1);
    record.operationLog.push({
      seq: record.operationLog.length + 1,
      op: 'stage', stage: stageIndex + 1, name: stageNames[stageIndex],
      at: new Date().toISOString(),
    });
    await this._savePipeline(record);
    this._eventBus?.publish({
      type: 'modeling.craft-stage-completed', sourceId: 'modeling.CraftFramework',
      projectId, craftType: record.craftType, stage: stageIndex + 1,
    });
    return { ok: true, record: structuredClone(record), result };
  }

  // 保存済み工程から途中再開する（次工程番号を返す）
  async resumePipeline(projectId, craftType) {
    const record = await this.loadPipeline(projectId, craftType);
    if (!record) return null;
    record.pauseState = 'running';
    record.pauseReason = null;
    this._pipelines.set(projectId, record);
    await this._savePipeline(record);
    return { record: structuredClone(record), nextStage: record.currentStage };
  }

  async pausePipeline(projectId, pauseState, pauseReason = null, midiSnapshot = null) {
    const record = this._pipelines.get(projectId);
    if (!record) return false;
    record.pauseState = pauseState;
    record.pauseReason = pauseReason;
    if (midiSnapshot) record.midiSnapshot = midiSnapshot;
    await this._savePipeline(record);
    this._eventBus?.publish({
      type: 'modeling.pipeline-paused', sourceId: 'modeling.CraftFramework',
      projectId, pauseState, pauseReason,
    });
    return true;
  }

  // 設計書5点を対話記録として自動保存し簡易検証する。対話だけで生産に進まない。
  async saveDesignDocs(projectId, dialogue = {}) {
    const titles = {
      modeling_req: 'モデリング要件定義書', appearance: '外観設計書',
      detail: '詳細設計書', data: 'データ設計書', test: 'テスト仕様書',
    };
    const docs = [];
    for (const docType of DESIGN_DOC_TYPES) {
      const content = dialogue[docType] || [
        `# ${titles[docType]}（自動記録）`,
        `- プロジェクト: ${projectId}`,
        `- 職種: ${dialogue.craftType || '未定'}`,
        `- 要望: ${dialogue.request || ''}`,
        `- 寸法: ${dialogue.dimensions || '対話で確定する'}`,
        `- 色分け: ${dialogue.colors || '対話で確定する'}`,
        '- テクスチャは使わず、形と色分けで表現する。',
      ].join('\n');
      const simpleValidated = content.length > 20 && !/texture|テクスチャ画像/i.test(content.replace('テクスチャは使わず', ''));
      const record = {
        projectId, docType, contentMarkdown: content,
        simpleValidated, updatedAt: new Date().toISOString(),
      };
      if (this._cacheStore) await this._cacheStore.putRecord('design_docs_auto', record);
      docs.push(record);
    }
    return docs;
  }

  async listDesignDocs(projectId) {
    if (!this._cacheStore) return [];
    const all = await this._cacheStore.listRecords('design_docs_auto');
    return all.filter((d) => d.projectId === projectId);
  }
}
