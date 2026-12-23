import { BaseArea } from './base-area.js';
import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { START_STOP_CONTRACT } from '../remote/start-stop-contract.js';
import { attachContracts } from '../remote/operable-base.js';

export class SkateArea extends BaseArea {
  constructor(eraController = null, craftPresenter = null, eventBus = null) {
    super('skate', 'hub', {}, {});
    this._eraController = eraController;
    this._craftPresenter = craftPresenter;
    this._eventBus = eventBus;
    this._treeLit = false;

    attachContracts(this, {
      stableId: 'skate.SkateArea',
      className: 'SkateArea',
      systemId: 'skate',
      contracts: [EVENT_SOURCE_CONTRACT, START_STOP_CONTRACT],
      operations: {
        requestEraChange: {
          params: [{ name: 'year', type: 'number', required: true }],
          handler: ({ year }) => this.requestEraChange(year),
        },
        setTreeLit: {
          params: [{ name: 'lit', type: 'boolean', required: true }],
          handler: ({ lit }) => this.setTreeLit(lit),
        },
      },
      snapshot: () => ({ areaId: this._areaId, active: this._active, treeLit: this._treeLit }),
      onDispose: () => { this._treeLit = false; this._treeRenderer?.dispose?.(); super.dispose(); },
    });
  }

  start() { this.enter(); }
  stop() { this.exit(); }

  enter(context = {}) {
    super.enter(context);
    const event = { type: 'skate.area-entered', sourceId: 'skate.SkateArea' };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }

  attachTreeRenderer(treeRenderer) {
    this._treeRenderer = treeRenderer;
    this._treeRenderer?.setLit?.(this._treeLit);
  }

  setTreeLit(lit) {
    this._treeLit = Boolean(lit);
    this._treeRenderer?.setLit?.(this._treeLit);
    const event = {
      type: this._treeLit ? 'skate.tree-lit' : 'skate.tree-unlit',
      sourceId: 'skate.SkateArea',
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }

  requestEraChange(year) {
    const event = {
      type: 'skate.era-change-requested',
      sourceId: 'skate.SkateArea',
      year: Number(year),
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    this._eraController?.setCurrentYear?.(Number(year));
  }

  dispose() {
    this._treeLit = false;
    this._treeRenderer?.dispose?.();
    super.dispose();
  }
}
