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
