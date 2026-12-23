// AgingController: AgingEvaluator（§16.10）を実装する入口。経年段階表の定義元はタイムマシン データベース設計書のみで、骨格では複写しない。
import { OperableBase } from '../remote/identity-contract.js';

export class AgingController extends OperableBase {
  constructor() {
    super({
      stableId: 'timemachine.AgingController', className: 'AgingController', systemId: 'timemachine',
      contracts: ['IdentityContract','OperationContract','SnapshotContract','EventSourceContract','DisposableContract'],
      operations: {
        evaluateAgingStage: { description: '経年変化段階を評価する（骨格）', run: (a) => this.evaluateAgingStage(a) },
        applyAgingToInstances: { description: '配置インスタンスへ経年段階を割り当てる（骨格）', run: (a) => this.applyAgingToInstances(a) }
      },
    });

  }
  evaluateAgingStage() { return { ok: false, error: 'not-implemented-skeleton' }; }
  applyAgingToInstances() { return { ok: false, error: 'not-implemented-skeleton' }; }
  getSnapshot() { return { ...super.getSnapshot(), ...({}) }; }
}
