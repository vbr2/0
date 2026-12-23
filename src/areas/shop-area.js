import { BaseArea } from './base-area.js';
import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { START_STOP_CONTRACT } from '../remote/start-stop-contract.js';
import { attachContracts } from '../remote/operable-base.js';

export class ShopArea extends BaseArea {
  constructor(eventBus = null) {
    super('shop', 'area', {}, {});
    this._eventBus = eventBus;
    this._floor = 1;

    attachContracts(this, {
      stableId: 'shop.ShopArea',
      className: 'ShopArea',
      systemId: 'shop',
      contracts: [EVENT_SOURCE_CONTRACT, START_STOP_CONTRACT],
      operations: {
        switchStage: {
          params: [{ name: 'floor', type: 'number', required: true }],
          handler: ({ floor }) => this.switchStage(floor),
        },
      },
      snapshot: () => ({ areaId: this._areaId, floor: this._floor }),
      onDispose: () => super.dispose(),
    });
  }

  start() { this.enter(); }
  stop() { this.exit(); }

  enter(context = {}) {
    super.enter(context);
    const event = { type: 'shop.area-entered', sourceId: 'shop.ShopArea' };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }

  switchStage(floor) {
    this._floor = Number(floor);
    const event = {
      type: 'shop.stage-switched',
      sourceId: 'shop.ShopArea',
      floor: this._floor,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }

  exchangeInstrument(instrumentId) {
    const event = {
      type: 'shop.instrument-exchanged',
      sourceId: 'shop.ShopArea',
      instrumentId,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }

  dispose() {
    super.dispose();
  }
}
