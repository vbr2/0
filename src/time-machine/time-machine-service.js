import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { INITIALIZABLE_CONTRACT } from '../remote/initializable-contract.js';
import { START_STOP_CONTRACT } from '../remote/start-stop-contract.js';
import { attachContracts } from '../remote/operable-base.js';

export class TimeMachineService {
  constructor(eventBus = null, initialYear = 2026) {
    this._eventBus = eventBus;
    this._currentYear = Number(initialYear);
    this._yearListeners = new Set();
    this._running = false;

    attachContracts(this, {
      stableId: 'timemachine.TimeMachineService',
      className: 'TimeMachineService',
      systemId: 'timemachine',
      contracts: [EVENT_SOURCE_CONTRACT, INITIALIZABLE_CONTRACT, START_STOP_CONTRACT],
      operations: {
        getCurrentYear: { params: [], handler: () => this.getCurrentYear() },
        setCurrentYear: {
          params: [{ name: 'year', type: 'number', required: true }],
          handler: ({ year }) => this.setCurrentYear(year),
        },
      },
      snapshot: () => ({ currentYear: this._currentYear, running: this._running }),
      onDispose: () => this._yearListeners.clear(),
    });
  }

  initialize() {}
  start() { this._running = true; }
  stop() { this._running = false; }

  getCurrentYear() {
    return this._currentYear;
  }

  onYearChange(listener) {
    if (typeof listener !== 'function') return () => {};
    this._yearListeners.add(listener);
    return () => this._yearListeners.delete(listener);
  }

  updateLocalVehicle(input = {}) {
    const speed = Number(input.speed || 0);
    if (Math.abs(speed) >= 100) {
      const deltaYears = Math.sign(speed) * Math.floor(Math.abs(speed) / 100);
      this.setCurrentYear(this._currentYear + deltaYears);
    }
  }

  setCurrentYear(year) {
    const nextYear = Number(year);
    if (nextYear === this._currentYear) return;
    const prevYear = this._currentYear;
    this._currentYear = nextYear;
    for (const l of this._yearListeners) l(nextYear, prevYear);
    const e1 = {
      type: 'timemachine.year-changed',
      sourceId: 'timemachine.TimeMachineService',
      prevYear,
      year: nextYear,
    };
    const e2 = {
      type: 'timemachine.era-transition-completed',
      sourceId: 'timemachine.TimeMachineService',
      year: nextYear,
    };
    this._emitDirectEvent(e1);
    this._eventBus?.publish(e1);
    this._eventBus?.publish(e2);
  }
}
