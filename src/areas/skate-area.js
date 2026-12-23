// SkateArea（起動時ハブ）: 骨格。リンク・ツリー・演奏連動の本体は未実装。EraController/CraftPresenter への依存は合成ルートが注入する（次段階）。
import { BaseArea } from './base-area.js';

export class SkateArea extends BaseArea {
  constructor() {
    super({
      stableId: 'skate.SkateArea', className: 'SkateArea', systemId: 'skate',
      contracts: ['IdentityContract','OperationContract','SnapshotContract','EventSourceContract','StartStopContract','DisposableContract'],
      operations: {
        enter: { description: '入場する（骨格）', run: (a) => this.enter(a) },
        update: { description: '更新する（骨格）', run: (a) => this.update(a) },
        exit: { description: '退場する（骨格）', run: (a) => this.exit(a) },
        notifyIceSurfaceEvent: { description: '氷面イベントを通知する（骨格）', run: (a) => this.notifyIceSurfaceEvent(a) },
        requestAreaEntry: { description: '他エリアへの入場を要求する（骨格）', run: (a) => this.requestAreaEntry(a) }
      },
    });

  }
  enter() { return { ok: false, error: 'not-implemented-skeleton' }; }
  update() { return { ok: false, error: 'not-implemented-skeleton' }; }
  exit() { return { ok: false, error: 'not-implemented-skeleton' }; }
  notifyIceSurfaceEvent() { return { ok: false, error: 'not-implemented-skeleton' }; }
  requestAreaEntry() { return { ok: false, error: 'not-implemented-skeleton' }; }
  start() { return { ok: true, skeleton: true }; }
  stop() { return { ok: true, skeleton: true }; }
  getSnapshot() { return { ...super.getSnapshot(), ...({}) }; }
}
