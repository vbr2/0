import { BaseArea } from './base-area.js';
import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { START_STOP_CONTRACT } from '../remote/start-stop-contract.js';
import { attachContracts } from '../remote/operable-base.js';

export class KaitakuArea extends BaseArea {
  constructor(validationGate = null, agingEvaluator = null, eventBus = null) {
    super('kaitaku', 'area', {}, {});
    this._validationGate = validationGate;
    this._agingEvaluator = agingEvaluator;
    this._eventBus = eventBus;
    
    // 開拓ゲーム本体の状態
    this._wood = 0;         // 加工済み木材
    this._logs = 0;         // 丸太
    this._stage = 1;        // 開拓段階 (1〜3)
    this._felledTrees = new Set(); // 伐採済み木のID記録
    this._mowedCells = new Set();  // 草刈り済み格子ID ("x,z"形式)
    this._milledTotal = 0; // 製材総数（段階判定は所持木材でなく累計。開拓詳細4.5節）
    this._hasFarm = false;         // 畑区画作成済みか (段階2解錠)
    this._farm = null;             // {createdYear, plantedYear, growth} 作付け・生育・収穫
    this._roadBuilt = false;       // 段階2解錠で道を敷設する
    
    // 道具所持状態（要点指示書: チェーンソーは伐採時間1/2初期所持、斧・鎌=true、モア=false）
    this._tools = {
      axe: true,
      sickle: true,
      chainsaw: true,
      mower: false,
    };

    attachContracts(this, {
      stableId: 'kaitaku.KaitakuArea',
      className: 'KaitakuArea',
      systemId: 'kaitaku',
      contracts: [EVENT_SOURCE_CONTRACT, START_STOP_CONTRACT],
      operations: {
        harvestWood: {
          params: [{ name: 'amount', type: 'number', required: true }],
          handler: ({ amount }) => this.harvestWood(amount),
        },
        advanceStage: { params: [], handler: () => this.advanceStage() },
        fellTree: {
          params: [
            { name: 'treeId', type: 'string', required: true },
            { name: 'tool', type: 'string', required: false },
          ],
          handler: ({ treeId, tool }) => this.fellTree(treeId, tool),
        },
        mowCell: {
          params: [
            { name: 'x', type: 'number', required: true },
            { name: 'z', type: 'number', required: true },
          ],
          handler: ({ x, z }) => this.mowCell(x, z),
        },
        millLog: { params: [], handler: () => this.millLog() },
        createFarmPlot: { params: [], handler: () => this.createFarmPlot() },
      },
      snapshot: () => this.getState(),
      onDispose: () => super.dispose(),
    });
  }

  start() { this.enter(); }
  stop() { this.exit(); }

  enter(context = {}) {
    super.enter(context);
    const event = { type: 'kaitaku.area-entered', sourceId: 'kaitaku.KaitakuArea' };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }

  // 伐採 (同じ木の再伐採無効、チェーンソー所持時は時間1/2: 開発用暫定値ベース)
  fellTree(treeId, tool = 'axe') {
    if (this._felledTrees.has(treeId)) {
      return { success: false, reason: 'already_felled', logs: this._logs };
    }
    this._felledTrees.add(treeId);
    this._logs += 1; // 木1本→丸太1本（開拓詳細4.5節）
    // 伐採時間: 斧の絶対値は設計書未決のため開発用暫定値4秒、チェーンソーは1/2（開拓詳細4.5節）
    const durationSec = tool === 'chainsaw' && this._tools.chainsaw ? 2 : 4;
    this._updateStage();

    const event = {
      type: 'kaitaku.tree-felled',
      sourceId: 'kaitaku.KaitakuArea',
      treeId,
      logs: this._logs,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return { success: true, logs: this._logs, durationSec, stage: this._stage };
  }

  // 草刈り (1m格子、再刈り無効)
  mowCell(x, z) {
    const cellKey = `${Math.floor(x)},${Math.floor(z)}`;
    if (this._mowedCells.has(cellKey)) {
      return { success: false, reason: 'already_mowed' };
    }
    this._mowedCells.add(cellKey);
    this._updateStage();

    const event = {
      type: 'kaitaku.cell-mowed',
      sourceId: 'kaitaku.KaitakuArea',
      x: Math.floor(x),
      z: Math.floor(z),
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return { success: true, mowedCount: this._mowedCells.size, stage: this._stage };
  }

  // 製材 (丸太1 → 木材4)
  millLog() {
    if (this._logs <= 0) {
      return { success: false, reason: 'no_logs', wood: this._wood };
    }
    this._logs -= 1;
    this._wood += 4; // 丸太1本→木材4（開拓詳細4.5節）
    this._milledTotal += 4;
    this._updateStage();

    const event = {
      type: 'kaitaku.log-milled',
      sourceId: 'kaitaku.KaitakuArea',
      logs: this._logs,
      wood: this._wood,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return { success: true, logs: this._logs, wood: this._wood, milledTotal: this._milledTotal, stage: this._stage };
  }

  // 段階判定（開拓詳細4.5節: 段階2=伐採2/草刈り6/製材総数4、段階3=伐採5/草刈り20/製材総数16、3条件AND）
  evaluateStage() {
    const f = this._felledTrees.size, m = this._mowedCells.size, s = this._milledTotal;
    if (f >= 5 && m >= 20 && s >= 16) return 3;
    if (f >= 2 && m >= 6 && s >= 4) return 2;
    return 1;
  }

  _updateStage() {
    const evaluated = this.evaluateStage();
    if (evaluated > this._stage) {
      this._stage = evaluated;
      if (this._stage >= 2) this._roadBuilt = true; // 段階2解錠で道を敷設
      const event = { type: 'kaitaku.stage-advanced', sourceId: 'kaitaku.KaitakuArea', stage: this._stage };
      this._emitDirectEvent(event);
      this._eventBus?.publish(event);
    }
    return this._stage;
  }

  // 互換操作: 閾値判定の結果へ進める（閾値未達では進まない）
  advanceStage() {
    return this._updateStage();
  }

  getStage() {
    return this._stage;
  }

  harvestWood(amount) {
    this._wood += Math.max(0, Number(amount || 0));
    const event = {
      type: 'kaitaku.wood-harvested',
      sourceId: 'kaitaku.KaitakuArea',
      wood: this._wood,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return this._wood;
  }

  spendWood(amount) {
    const amt = Math.max(0, Number(amount || 0));
    if (this._wood < amt) {
      return false;
    }
    this._wood -= amt;
    const event = {
      type: 'kaitaku.wood-spent',
      sourceId: 'kaitaku.KaitakuArea',
      wood: this._wood,
      spent: amt,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return true;
  }

  getWood() {
    return this._wood;
  }

  // 畑区画作成 (2.0×3.0m、段階2未満は不可)
  createFarmPlot() {
    if (this._stage < 2) {
      return { success: false, reason: 'stage_too_low', message: '段階2以上で解錠されます。' };
    }
    if (this._hasFarm) {
      return { success: false, reason: 'already_exists', message: 'すでに畑が作成されています。' };
    }
    this._hasFarm = true;
    this._farm = { createdYear: 2026, plantedYear: null, growth: 0 };
    const event = {
      type: 'kaitaku.farm-created',
      sourceId: 'kaitaku.KaitakuArea',
      dimensions: { width: 2.0, depth: 3.0 },
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return { success: true, dimensions: { width: 2.0, depth: 3.0 } };
  }

  // 畑: 作付け→生育（経年）→収穫。作成年月日を持ち経年変化する。
  plantCrop(year = 2026) {
    if (!this._hasFarm) return { success: false, reason: 'no_farm' };
    this._farm.plantedYear = year;
    this._farm.growth = 0;
    return { success: true, plantedYear: year };
  }

  farmGrowthAt(year = 2026) {
    if (!this._farm) return { hasFarm: false, growth: 0, stage: 'none' };
    if (this._farm.plantedYear == null) {
      return { hasFarm: true, growth: 0, stage: 'fallow', createdYear: this._farm.createdYear };
    }
    const age = Math.max(0, year - this._farm.plantedYear);
    const growth = Math.min(1, age / 1); // 1年で収穫可能（開発用暫定値）
    const stage = growth >= 1 ? 'harvestable' : growth > 0.4 ? 'growing' : 'sprout';
    return { hasFarm: true, growth, stage, createdYear: this._farm.createdYear, plantedYear: this._farm.plantedYear };
  }

  harvestCrop(year = 2026) {
    const g = this.farmGrowthAt(year);
    if (g.stage !== 'harvestable') return { success: false, reason: 'not_ready', stage: g.stage };
    this._farm.plantedYear = null;
    this._farm.growth = 0;
    return { success: true, harvested: true };
  }

  // 状態永続化用 (Setは配列に変換)
  getState() {
    return {
      areaId: this._areaId,
      wood: this._wood,
      logs: this._logs,
      stage: this._stage,
      felledTrees: Array.from(this._felledTrees),
      mowedCells: Array.from(this._mowedCells),
      milledTotal: this._milledTotal,
      hasFarm: this._hasFarm,
      farm: this._farm ? { ...this._farm } : null,
      roadBuilt: this._roadBuilt,
      tools: { ...this._tools },
    };
  }

  restoreState(state = {}) {
    if (!state) return;
    this._wood = Number(state.wood ?? this._wood);
    this._logs = Number(state.logs ?? this._logs);
    this._stage = Number(state.stage ?? this._stage);
    this._felledTrees = new Set(Array.isArray(state.felledTrees) ? state.felledTrees : []);
    this._mowedCells = new Set(Array.isArray(state.mowedCells) ? state.mowedCells : []);
    this._milledTotal = Number(state.milledTotal ?? this._milledTotal);
    this._hasFarm = Boolean(state.hasFarm ?? this._hasFarm);
    if (state.farm) this._farm = { ...state.farm };
    else if (this._hasFarm && !this._farm) this._farm = { createdYear: 2026, plantedYear: null, growth: 0 };
    this._roadBuilt = Boolean(state.roadBuilt ?? this._stage >= 2);
    if (state.tools) {
      this._tools = { ...this._tools, ...state.tools };
    }
  }

  dispose() {
    super.dispose();
  }
}
