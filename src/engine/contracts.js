/**
 * ゲームエンジン詳細設計書 §16.10 の9インターフェース契約定義。
 * エンジン基盤は下位系統の具象クラスを直接参照せず、本契約へ依存する。
 */
export function assertContractMethods(impl, contractName, methods) {
  for (const m of methods) {
    if (typeof impl?.[m] !== 'function') {
      throw new TypeError(`${contractName} requires method: ${m}`);
    }
  }
}

export class AreaFactory {
  constructor() {
    this._factories = new Map();
  }
  registerArea(areaId, factory) {
    this._factories.set(areaId, factory);
  }
  createArea(areaId) {
    const factory = this._factories.get(areaId);
    return factory ? factory() : null;
  }
}

export const VALIDATION_GATE_METHODS = ['validateModelData', 'canPlaceInArea', 'scoreGate'];
export const AGING_EVALUATOR_METHODS = ['evaluateAgingStage', 'applyAgingToInstances'];
export const YEAR_PROVIDER_METHODS = ['getCurrentYear', 'onYearChange'];
export const ERA_CONTROLLER_METHODS = ['updateLocalVehicle', 'setCurrentYear'];
export const CRAFT_PRESENTER_METHODS = ['startCrafting', 'update', 'onPerformanceStateChanged', 'completeCrafting'];
export const DISPLAY_SURFACE_METHODS = ['showSetupGuide', 'showCraftProgress', 'showChoices', 'clear'];
export const MODEL_GENERATOR_METHODS = ['requestGeneration', 'cancelJob', 'onGenerationComplete'];
export const ENCYCLOPEDIA_REGISTRAR_METHODS = ['loadDefinitions', 'registerEntry', 'getEntry', 'listEntries'];
