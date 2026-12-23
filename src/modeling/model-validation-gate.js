// ModelValidationGate: ValidationGate（§16.10）を実装する入口。
// 骨格では検証を行わず未達として返す。9ゲート（全通過で5点満点）の基準・閾値を緩めない。
// エリア上限の数値の定義元はモデリングエンジン データベース設計書のみで、ここでは複写しない。
import { OperableBase } from '../remote/identity-contract.js';
export class ModelValidationGate extends OperableBase {
  constructor() {
    super({ stableId:'modeling.ModelValidationGate', className:'ModelValidationGate', systemId:'modeling',
      contracts:['IdentityContract','OperationContract','SnapshotContract','DisposableContract'],
      operations:{
        validateModelData:{description:'モデル定義JSONを検証する（骨格では未達）',run:(a)=>this.validateModelData(a)},
        canPlaceInArea:{description:'配置可否を返す（骨格では不可）',run:(a)=>this.canPlaceInArea(a)},
        scoreGate:{description:'ゲート評点を返す（骨格では未判定）',run:(a)=>this.scoreGate(a)},
      }});
  }
  validateModelData(modelJson) { return { ok:false, reason:'not-implemented-skeleton' }; }
  canPlaceInArea(modelJson, currentUsage) { return false; }
  scoreGate(modelJson, gateId) { return null; }
}
