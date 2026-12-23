// §16.10 インターフェース9件の定義元。エンジン基盤と各エリアは具象クラスを直接参照せず、
// 本インターフェース／コールバック／イベント購読に依存する。配線は合成ルート（src/main.js）のみ。
// インターフェース自体はインスタンスを持たないためクラス登録簿の登録対象にしない。

function notImplemented(name) { throw new Error(`not-implemented: ${name}`); }

export class AreaFactory {
  registerArea(areaId, factory) { notImplemented('AreaFactory.registerArea'); }
  createArea(areaId) { notImplemented('AreaFactory.createArea'); }
}

export class ValidationGate {
  validateModelData(modelJson) { notImplemented('ValidationGate.validateModelData'); }
  canPlaceInArea(modelJson, currentUsage) { notImplemented('ValidationGate.canPlaceInArea'); }
  scoreGate(modelJson, gateId) { notImplemented('ValidationGate.scoreGate'); }
}

export class AgingEvaluator {
  evaluateAgingStage(createdDate, currentYear) { notImplemented('AgingEvaluator.evaluateAgingStage'); }
  applyAgingToInstances(instances, currentYear) { notImplemented('AgingEvaluator.applyAgingToInstances'); }
}

export class YearProvider {
  getCurrentYear() { notImplemented('YearProvider.getCurrentYear'); }
  onYearChange(listener) { notImplemented('YearProvider.onYearChange'); }
}

export class EraController {
  updateLocalVehicle(input) { notImplemented('EraController.updateLocalVehicle'); }
  setCurrentYear(year) { notImplemented('EraController.setCurrentYear'); }
}

export class CraftPresenter {
  startCrafting(request) { notImplemented('CraftPresenter.startCrafting'); }
  update(deltaTime) { notImplemented('CraftPresenter.update'); }
  onPerformanceStateChanged(isActive, reason) { notImplemented('CraftPresenter.onPerformanceStateChanged'); }
  completeCrafting(result) { notImplemented('CraftPresenter.completeCrafting'); }
}

export class DisplaySurface {
  showSetupGuide() { notImplemented('DisplaySurface.showSetupGuide'); }
  showCraftProgress(state) { notImplemented('DisplaySurface.showCraftProgress'); }
  showChoices(options) { notImplemented('DisplaySurface.showChoices'); }
  clear() { notImplemented('DisplaySurface.clear'); }
}

export class ModelGenerator {
  requestGeneration(spec) { notImplemented('ModelGenerator.requestGeneration'); }
  cancelJob(jobId) { notImplemented('ModelGenerator.cancelJob'); }
  onGenerationComplete(callback) { notImplemented('ModelGenerator.onGenerationComplete'); }
}

export class EncyclopediaRegistrar {
  loadDefinitions(data) { notImplemented('EncyclopediaRegistrar.loadDefinitions'); }
  registerEntry(entryId) { notImplemented('EncyclopediaRegistrar.registerEntry'); }
  getEntry(entryId) { notImplemented('EncyclopediaRegistrar.getEntry'); }
  listEntries(filter) { notImplemented('EncyclopediaRegistrar.listEntries'); }
}

export const INTERFACES = Object.freeze({
  AreaFactory, ValidationGate, AgingEvaluator, YearProvider, EraController,
  CraftPresenter, DisplaySurface, ModelGenerator, EncyclopediaRegistrar,
});

/** 実装側がインターフェースの操作をすべて持つかを確認する（骨格の配線検証用）。 */
export function assertImplements(instance, InterfaceClass) {
  const methods = Object.getOwnPropertyNames(InterfaceClass.prototype).filter((m) => m !== 'constructor');
  const missing = methods.filter((m) => typeof instance?.[m] !== 'function');
  return missing.length === 0 ? { ok: true } : { ok: false, missing };
}
