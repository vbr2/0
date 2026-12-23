// KaitakuArea: 骨格。伐採・開拓・橋の本体は未実装。
import { BaseArea } from './base-area.js';

export class KaitakuArea extends BaseArea {
  constructor() {
    super({
      stableId: 'kaitaku.KaitakuArea', className: 'KaitakuArea', systemId: 'kaitaku',
      contracts: ['IdentityContract','OperationContract','SnapshotContract','EventSourceContract','StartStopContract','DisposableContract'],
      operations: {
        enter: { description: '入場する（骨格）', run: (a) => this.enter(a) },
        update: { description: '更新する（骨格）', run: (a) => this.update(a) },
        exit: { description: '退場する（骨格）', run: (a) => this.exit(a) },
        requestPlacement: { description: '配置を要求する（骨格）', run: (a) => this.requestPlacement(a) },
        harvestWood: { description: '木材を収穫する（骨格）', run: (a) => this.harvestWood(a) }
      },
    });

  }
  enter() { return { ok: false, error: 'not-implemented-skeleton' }; }
  update() { return { ok: false, error: 'not-implemented-skeleton' }; }
  exit() { return { ok: false, error: 'not-implemented-skeleton' }; }
  requestPlacement() { return { ok: false, error: 'not-implemented-skeleton' }; }
  harvestWood() { return { ok: false, error: 'not-implemented-skeleton' }; }
  start() { return { ok: true, skeleton: true }; }
  stop() { return { ok: true, skeleton: true }; }
  getSnapshot() { return { ...super.getSnapshot(), ...({}) }; }
}
