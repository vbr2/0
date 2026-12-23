// AcousticZoneManager: 骨格。空間音響本体は未実装。
import { OperableBase } from '../remote/identity-contract.js';

export class AcousticZoneManager extends OperableBase {
  constructor() {
    super({
      stableId: 'shop.AcousticZoneManager', className: 'AcousticZoneManager', systemId: 'shop',
      contracts: ['IdentityContract','OperationContract','SnapshotContract','EventSourceContract','DisposableContract'],
      operations: {
        updateListenerZone: { description: 'リスナーのゾーンを更新する（骨格）', run: (a) => this.updateListenerZone(a) },
        getZoneParams: { description: 'ゾーンの音響パラメータを返す（骨格）', run: (a) => this.getZoneParams(a) }
      },
    });

  }
  updateListenerZone() { return { ok: false, error: 'not-implemented-skeleton' }; }
  getZoneParams() { return { ok: false, error: 'not-implemented-skeleton' }; }
  getSnapshot() { return { ...super.getSnapshot(), ...({}) }; }
}
