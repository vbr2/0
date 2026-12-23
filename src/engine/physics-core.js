// PhysicsCore: 骨格。Rapier物理本体は未実装。
import { OperableBase } from '../remote/identity-contract.js';

export class PhysicsCore extends OperableBase {
  constructor() {
    super({
      stableId: 'engine.PhysicsCore', className: 'PhysicsCore', systemId: 'engine',
      contracts: ['IdentityContract','OperationContract','SnapshotContract','EventSourceContract','InitializableContract','DisposableContract'],
      operations: {
        addRigidBody: { description: '剛体を追加する（骨格）', run: (a) => this.addRigidBody(a) },
        removeRigidBody: { description: '剛体を除去する（骨格）', run: (a) => this.removeRigidBody(a) }
      },
    });
    this._state='fallback'; // Rapier読み込み方式・版は未決（DB設計書 §3.4）のため骨格ではfallback
  }
  addRigidBody() { return { ok: false, error: 'not-implemented-skeleton' }; }
  removeRigidBody() { return { ok: false, error: 'not-implemented-skeleton' }; }
  initialize() { this._state = 'fallback'; return { ok: true, physicsState: this._state }; }
  getSnapshot() { return { ...super.getSnapshot(), ...({physicsState:this._state}) }; }
}
