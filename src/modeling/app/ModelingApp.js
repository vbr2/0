import { attachContracts } from '../../remote/operable-base.js';
import { EVENT_SOURCE_CONTRACT } from '../../remote/event-source-contract.js';
import { START_STOP_CONTRACT } from '../../remote/start-stop-contract.js';
import { ModelingManager } from './ModelingManager.js';

// 呼び出し形態は開発者モードとエリア内モジュール呼び出しの2形態。
// どちらも仕様JSONを正本とする同一生産経路とし、エリア内専用の
// 別生産経路は作らない。開発者モードはLLM解錠条件の対象外。
export class ModelingApp {
  constructor(eventBus = null, manager = null) {
    this._eventBus = eventBus;
    this._state = 'ready';
    this.appState = 'ready';
    this.callMode = 'area';
    this.currentResult = null;
    this.manager = manager || new ModelingManager(eventBus);
    attachContracts(this, {
      stableId: 'modeling.ModelingApp',
      className: 'ModelingApp',
      systemId: 'modeling',
      contracts: [EVENT_SOURCE_CONTRACT, START_STOP_CONTRACT],
      operations: {},
      snapshot: () => ({ state: this._state, callMode: this.callMode }),
    });
  }

  start() { this._state = 'running'; this.appState = 'running'; }
  stop() { this._state = 'stopped'; this.appState = 'stopped'; }

  setState(nextState) {
    this._state = nextState;
    this.appState = nextState;
    this._eventBus?.publish({ type: 'modeling.app-state-changed', sourceId: 'modeling.ModelingApp', state: nextState });
  }

  setCallMode(callMode) {
    this.callMode = callMode === 'developer' ? 'developer' : 'area';
    return this.callMode;
  }

  setLlmUnlocked(unlocked) { return this.manager.setLlmUnlocked(unlocked); }

  async produce(spec, options = {}) {
    const result = await this.manager.produce(spec, {
      ...options,
      callMode: options.callMode || this.callMode,
    });
    this.currentResult = result;
    // 氷面モニター向け表示用データ（APIキーは含めない）
    this.displayData = result.ok
      ? {
        lines: [
          `モデリング完了: ${result.model.localModelId}`,
          `三角形 ${result.mesh.getTriangleCount()} / 評点 ${result.verification.score.toFixed(1)}`,
          '仮出現中です。承認または差し戻しをしてください。',
        ],
        provisional: true,
        highlightTarget: result.provisional?.targetObjectId || null,
      }
      : { lines: [result.message || result.reason || '生産できませんでした'], provisional: false };
    return result;
  }

  // モデル側差分適用（カメラ固定、差分に無い値は変更しない）
  applyModelDiff(spec, diff) {
    return this.manager.verificationEngine.applyDiff(spec, diff);
  }

  getDisplayData() { return this.displayData || { lines: [], provisional: false }; }
}
