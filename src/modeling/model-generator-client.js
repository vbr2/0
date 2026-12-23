// ModelGeneratorClient: ModelGenerator（§16.10）を実装する入口。生成エンジン11種の読み込み・生産は未実装。
import { OperableBase } from '../remote/identity-contract.js';

export class ModelGeneratorClient extends OperableBase {
  constructor() {
    super({
      stableId: 'modeling.ModelGeneratorClient', className: 'ModelGeneratorClient', systemId: 'modeling',
      contracts: ['IdentityContract','OperationContract','SnapshotContract','EventSourceContract','DisposableContract'],
      operations: {
        requestGeneration: { description: '生成依頼を受け付ける（骨格）', run: (a) => this.requestGeneration(a) },
        cancelJob: { description: '生成ジョブを中止する（骨格）', run: (a) => this.cancelJob(a) }
      },
    });

  }
  requestGeneration() { return { ok: false, error: 'not-implemented-skeleton' }; }
  cancelJob() { return { ok: false, error: 'not-implemented-skeleton' }; }
  onGenerationComplete(callback) { return () => {}; }
  getSnapshot() { return { ...super.getSnapshot(), ...({}) }; }
}
