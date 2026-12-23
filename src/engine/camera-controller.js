// CameraController: 骨格。3Dカメラ本体は未実装。
import { OperableBase } from '../remote/identity-contract.js';

export class CameraController extends OperableBase {
  constructor() {
    super({
      stableId: 'engine.CameraController', className: 'CameraController', systemId: 'engine',
      contracts: ['IdentityContract','OperationContract','SnapshotContract','EventSourceContract','DisposableContract'],
      operations: {
        setTarget: { description: '注視対象を設定する（骨格）', run: (a) => this.setTarget(a) },
        setMode: { description: 'カメラモードを設定する（骨格）', run: (a) => this.setMode(a) },
        applyAreaPreset: { description: 'エリア別プリセットを適用する（骨格）', run: (a) => this.applyAreaPreset(a) }
      },
    });

  }
  setTarget() { return { ok: false, error: 'not-implemented-skeleton' }; }
  setMode() { return { ok: false, error: 'not-implemented-skeleton' }; }
  applyAreaPreset() { return { ok: false, error: 'not-implemented-skeleton' }; }
  getSnapshot() { return { ...super.getSnapshot(), ...({}) }; }
}
