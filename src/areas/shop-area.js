// ShopArea: 骨格。土間・回り舞台・座敷・庭園の本体は未実装。
import { BaseArea } from './base-area.js';

export class ShopArea extends BaseArea {
  constructor() {
    super({
      stableId: 'shop.ShopArea', className: 'ShopArea', systemId: 'shop',
      contracts: ['IdentityContract','OperationContract','SnapshotContract','EventSourceContract','StartStopContract','DisposableContract'],
      operations: {
        enter: { description: '入場する（骨格）', run: (a) => this.enter(a) },
        update: { description: '更新する（骨格）', run: (a) => this.update(a) },
        exit: { description: '退場する（骨格）', run: (a) => this.exit(a) },
        switchStage: { description: '回り舞台を切り替える（骨格）', run: (a) => this.switchStage(a) },
        exchangeInstrument: { description: '楽器を交換する（骨格）', run: (a) => this.exchangeInstrument(a) }
      },
    });

  }
  enter() { return { ok: false, error: 'not-implemented-skeleton' }; }
  update() { return { ok: false, error: 'not-implemented-skeleton' }; }
  exit() { return { ok: false, error: 'not-implemented-skeleton' }; }
  switchStage() { return { ok: false, error: 'not-implemented-skeleton' }; }
  exchangeInstrument() { return { ok: false, error: 'not-implemented-skeleton' }; }
  start() { return { ok: true, skeleton: true }; }
  stop() { return { ok: true, skeleton: true }; }
  getSnapshot() { return { ...super.getSnapshot(), ...({}) }; }
}
