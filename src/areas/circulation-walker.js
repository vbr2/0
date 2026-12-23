// CirculationWalker: 骨格。回遊移動本体は未実装。
import { OperableBase } from '../remote/identity-contract.js';

export class CirculationWalker extends OperableBase {
  constructor() {
    super({
      stableId: 'shop.CirculationWalker', className: 'CirculationWalker', systemId: 'shop',
      contracts: ['IdentityContract','OperationContract','SnapshotContract','EventSourceContract','DisposableContract'],
      operations: {
        update: { description: '回遊位置を更新する（骨格）', run: (a) => this.update(a) },
        setTopicTarget: { description: '話題連動の目標を設定する（骨格）', run: (a) => this.setTopicTarget(a) }
      },
    });

  }
  update() { return { ok: false, error: 'not-implemented-skeleton' }; }
  setTopicTarget() { return { ok: false, error: 'not-implemented-skeleton' }; }
  getSnapshot() { return { ...super.getSnapshot(), ...({}) }; }
}
