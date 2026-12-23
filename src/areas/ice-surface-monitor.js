// IceSurfaceMonitor: DisplaySurface（§16.10）を実装する入口。氷面表示本体は未実装。APIキーは表示しない。
import { OperableBase } from '../remote/identity-contract.js';

export class IceSurfaceMonitor extends OperableBase {
  constructor() {
    super({
      stableId: 'skate.IceSurfaceMonitor', className: 'IceSurfaceMonitor', systemId: 'skate',
      contracts: ['IdentityContract','OperationContract','SnapshotContract','EventSourceContract','DisposableContract'],
      operations: {
        showSetupGuide: { description: 'LLMセットアップ案内を表示する（骨格）', run: (a) => this.showSetupGuide(a) },
        showCraftProgress: { description: '制作経過を表示する（骨格）', run: (a) => this.showCraftProgress(a) },
        showChoices: { description: '選択肢を表示する（骨格）', run: (a) => this.showChoices(a) },
        clear: { description: '表示を消去する（骨格）', run: (a) => this.clear(a) }
      },
    });

  }
  showSetupGuide() { return { ok: false, error: 'not-implemented-skeleton' }; }
  showCraftProgress() { return { ok: false, error: 'not-implemented-skeleton' }; }
  showChoices() { return { ok: false, error: 'not-implemented-skeleton' }; }
  clear() { return { ok: false, error: 'not-implemented-skeleton' }; }
  getSnapshot() { return { ...super.getSnapshot(), ...({}) }; }
}
