import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { attachContracts } from '../remote/operable-base.js';

export class AcousticZoneManager {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._zone = 'main';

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
      snapshot: () => ({ zone: this._zone }),
    });
  }

  setZone(zoneId) {
    this._zone = zoneId;
    const event = {
      type: 'shop.acoustic-zone-changed',
      sourceId: 'shop.AcousticZoneManager',
      zoneId,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }
}
