import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { attachContracts } from '../remote/operable-base.js';
import { judgeAcousticZone, getZoneParams } from '../audio/acoustic-zones.js';

export class AcousticZoneManager {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._zone = 'skate';
    this._prevZone = null;

    attachContracts(this, {
      stableId: 'shop.AcousticZoneManager',
      className: 'AcousticZoneManager',
      systemId: 'shop',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {
        setZone: {
          params: [{ name: 'zoneId', type: 'string', required: true }],
          handler: ({ zoneId }) => this.setZone(zoneId),
        },
      },
      snapshot: () => ({
        zone: this._zone,
        prevZone: this._prevZone,
      }),
    });
  }

  setZone(zoneId) {
    if (this._zone === zoneId) return;
    this._zone = zoneId;
    const event = {
      type: 'shop.acoustic-zone-changed',
      sourceId: 'shop.AcousticZoneManager',
      zoneId,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }

  updateListenerZone({ areaId, position, year } = {}) {
    const targetZone = judgeAcousticZone({ areaId, position, year });
    if (targetZone !== this._zone) {
      this.setZone(targetZone);
    }
    return targetZone;
  }

  getZoneParams(zoneId) {
    const targetId = zoneId || this._zone;
    return getZoneParams(targetId);
  }

  getCurrentZone() {
    return this._zone;
  }

  applyZone(zoneId) {
    if (this._zone !== zoneId) {
      this._prevZone = this._zone;
      this.setZone(zoneId);
    }
  }

  restorePrevZone() {
    if (this._prevZone) {
      const target = this._prevZone;
      this._prevZone = null; // エンジン詳細第10章: 復元時は退避上書きなし、復元後 prevZone = null
      this.setZone(target);
    }
  }
}
