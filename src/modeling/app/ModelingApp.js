// ModelingApp: モデリングエンジンの入口。app/core/engines/craft 配下の本体モジュールは次段階で追加する（空スタブは置かない）。
import { OperableBase } from '../../remote/identity-contract.js';

export class ModelingApp extends OperableBase {
  constructor() {
    super({
      stableId: 'modeling.ModelingApp', className: 'ModelingApp', systemId: 'modeling',
      contracts: ['IdentityContract','OperationContract','SnapshotContract','EventSourceContract','StartStopContract','DisposableContract'],
      operations: {
        switchCallMode: { description: '呼び出し形態を切り替える（骨格）', run: (a) => this.switchCallMode(a) },
        mount: { description: '動的マウントする（骨格）', run: (a) => this.mount(a) },
        applyModelDiff: { description: 'パラメータ差分を適用する（骨格）', run: (a) => this.applyModelDiff(a) },
        getDisplayData: { description: '表示用データを返す（骨格）', run: (a) => this.getDisplayData(a) }
      },
    });

  }
  switchCallMode() { return { ok: false, error: 'not-implemented-skeleton' }; }
  mount() { return { ok: false, error: 'not-implemented-skeleton' }; }
  applyModelDiff() { return { ok: false, error: 'not-implemented-skeleton' }; }
  getDisplayData() { return { ok: false, error: 'not-implemented-skeleton' }; }
  start() { return { ok: true, skeleton: true }; }
  stop() { return { ok: true, skeleton: true }; }
  getSnapshot() { return { ...super.getSnapshot(), ...({}) }; }
}
