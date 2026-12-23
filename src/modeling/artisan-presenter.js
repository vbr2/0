// ArtisanPresenter: CraftPresenter（§16.10）を実装する入口。職人表示・演奏優先制御の本体は未実装。
import { OperableBase } from '../remote/identity-contract.js';

export class ArtisanPresenter extends OperableBase {
  constructor() {
    super({
      stableId: 'modeling.ArtisanPresenter', className: 'ArtisanPresenter', systemId: 'modeling',
      contracts: ['IdentityContract','OperationContract','SnapshotContract','EventSourceContract','StartStopContract','DisposableContract'],
      operations: {
        startCrafting: { description: '制作依頼を開始する（骨格）', run: (a) => this.startCrafting(a) },
        update: { description: '進行状態を更新する（骨格）', run: (a) => this.update(a) },
        completeCrafting: { description: '制作完了を処理する（骨格）', run: (a) => this.completeCrafting(a) }
      },
    });

  }
  startCrafting() { return { ok: false, error: 'not-implemented-skeleton' }; }
  update() { return { ok: false, error: 'not-implemented-skeleton' }; }
  completeCrafting() { return { ok: false, error: 'not-implemented-skeleton' }; }
  start() { return { ok: true, skeleton: true }; }
  stop() { return { ok: true, skeleton: true }; }
  onPerformanceStateChanged(isActive, reason) { return { ok: false, error: 'not-implemented-skeleton' }; }
  getSnapshot() { return { ...super.getSnapshot(), ...({}) }; }
}
