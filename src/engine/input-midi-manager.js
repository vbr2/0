// InputMidiManager: 骨格。Web MIDI/BLE接続は未実装。MIDIメッセージは直接購読専用でEventBusへ流さない。
import { OperableBase } from '../remote/identity-contract.js';

export class InputMidiManager extends OperableBase {
  constructor() {
    super({
      stableId: 'engine.InputMidiManager', className: 'InputMidiManager', systemId: 'engine',
      contracts: ['IdentityContract','OperationContract','SnapshotContract','EventSourceContract','InitializableContract','DisposableContract'],
      operations: {
        isPerformancePriorityActive: { description: '演奏優先状態を返す', run: (a) => this.isPerformancePriorityActive(a) }
      },
    });
    this._performancePriority=false;
  }
  isPerformancePriorityActive() { return this._performancePriority; }
  initialize() { return { ok: true, skeleton: true }; }
  getSnapshot() { return { ...super.getSnapshot(), ...({}) }; }
}
