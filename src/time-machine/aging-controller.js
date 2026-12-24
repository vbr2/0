import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { attachContracts } from '../remote/operable-base.js';

export class AgingController {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._lastYear = 2026;

    attachContracts(this, {
      stableId: 'timemachine.AgingController',
      className: 'AgingController',
      systemId: 'timemachine',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {
        evaluateAgingStage: {
          params: [
            { name: 'createdYear', type: 'number', required: true },
            { name: 'currentYear', type: 'number', required: true },
          ],
          handler: ({ createdYear, currentYear }) => this.evaluateAgingStage(createdYear, currentYear),
        },
      },
      snapshot: () => ({ lastYear: this._lastYear }),
    });
  }

  evaluateAgingStage(createdDate, currentYear) {
    const created = Number(typeof createdDate === 'object' ? createdDate?.year : createdDate);
    const age = Number(currentYear) - created;
    if (age < 0) return 'unbuilt';
    if (age < 10) return 'new';
    if (age < 50) return 'weathered';
    return 'aged';
  }

  // 経年変化の見た目パラメータ骨格。[定義元: タイムマシン データベース設計書]
  // 作成前・消滅以降は配置せず、色あせは色の補間、木は苗から大木へ変える。
  // 段階表の具体値は設計書未決のため開発用暫定値。
  evaluateVisualAging({ createdYear, disappearedYear = null, kind = 'building' } = {}, currentYear = 2026) {
    const year = Number(currentYear);
    const created = Number(createdYear);
    const visible = Number.isFinite(created) && year >= created
      && (disappearedYear == null || year < Number(disappearedYear));
    if (!visible) {
      return { visible: false, stage: 'unbuilt', ageYears: year - created, colorFade: 0, scaleFactor: 0 };
    }
    const age = year - created;
    const stage = this.evaluateAgingStage(created, year);
    // 色あせ: 100年で最大0.6まで線形に進む（開発用暫定値）
    const colorFade = Math.min(0.6, age / 100 * 0.6);
    // 大きさ: 木は苗（0.3倍）から50年で大木（1倍）へ。建物等は不変。
    const scaleFactor = kind === 'tree'
      ? Math.min(1, 0.3 + age / 50 * 0.7)
      : 1;
    return { visible: true, stage, ageYears: age, colorFade, scaleFactor };
  }

  applyAgingToInstances(instances = [], currentYear = 2026) {
    this._lastYear = Number(currentYear);
    const result = instances.map((inst) => ({
      instanceId: inst.instanceId,
      stage: this.evaluateAgingStage(inst.createdYear ?? currentYear, currentYear),
    }));
    const event = {
      type: 'timemachine.aging-applied',
      sourceId: 'timemachine.AgingController',
      currentYear: this._lastYear,
      count: result.length,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return result;
  }
}
