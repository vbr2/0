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
    this._wood = 0;
    this._stage = 1;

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
      },
      snapshot: () => ({ areaId: this._areaId, wood: this._wood, stage: this._stage }),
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

  advanceStage() {
    this._stage += 1;
    const event = {
      type: 'kaitaku.stage-advanced',
      sourceId: 'kaitaku.KaitakuArea',
      stage: this._stage,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return this._stage;
  }

  dispose() {
    super.dispose();
  }
}
