import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { attachContracts } from '../remote/operable-base.js';

export class AreaManager {
  constructor(areaFactory, placementManager, validationGate, eventBus = null) {
    this._areaFactory = areaFactory;
    this._placementManager = placementManager;
    this._validationGate = validationGate;
    this._eventBus = eventBus;
    this._currentArea = null;
    this._currentAreaId = null;
    this._loadedAreas = new Map();
    this._transitioning = false;

    attachContracts(this, {
      stableId: 'engine.AreaManager',
      className: 'AreaManager',
      systemId: 'engine',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {
        loadArea: {
          params: [{ name: 'areaId', type: 'string', required: true }],
          handler: ({ areaId }) => this.loadArea(areaId),
        },
        unloadCurrentArea: {
          params: [],
          handler: () => this.unloadCurrentArea(),
        },
        getCurrentArea: {
          params: [],
          handler: () => this._currentAreaId,
        },
      },
      snapshot: () => ({
        currentAreaId: this._currentAreaId,
        loadedAreaIds: Array.from(this._loadedAreas.keys()),
        transitioning: this._transitioning,
      }),
      onDispose: () => {
        this.unloadCurrentArea();
        for (const area of this._loadedAreas.values()) area.dispose?.();
        this._loadedAreas.clear();
      },
    });
  }

  loadArea(areaId, context = {}) {
    this._transitioning = true;
    try {
      this.unloadCurrentArea();
      let area = this._loadedAreas.get(areaId);
      if (!area) {
        area = this._areaFactory.createArea(areaId);
        if (!area) return { ok: false, reason: `UNREGISTERED_AREA:${areaId}` };
        this._loadedAreas.set(areaId, area);
      }
      this._currentArea = area;
      this._currentAreaId = areaId;
      area.enter?.(context);
      const event = {
        type: 'engine.area-entered',
        sourceId: 'engine.AreaManager',
        areaId,
      };
      this._emitDirectEvent(event);
      this._eventBus?.publish(event);
      return { ok: true, areaId };
    } finally {
      this._transitioning = false;
    }
  }

  unloadCurrentArea() {
    if (!this._currentArea) return false;
    const prevId = this._currentAreaId;
    this._currentArea.exit?.();
    this._placementManager?.clearArea?.();
    this._currentArea = null;
    this._currentAreaId = null;
    const event = {
      type: 'engine.area-exited',
      sourceId: 'engine.AreaManager',
      areaId: prevId,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return true;
  }

  getCurrentArea() {
    return this._currentArea;
  }

  update(deltaTime) {
    this._currentArea?.update?.(deltaTime);
  }
}
