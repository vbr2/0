// P2pSyncManager: 骨格。WebRTC同期本体は未実装。同期対象は現在西暦のみ。
import { OperableBase } from '../remote/identity-contract.js';

export class P2pSyncManager extends OperableBase {
  constructor() {
    super({
      stableId: 'engine.P2pSyncManager', className: 'P2pSyncManager', systemId: 'engine',
      contracts: ['IdentityContract','OperationContract','SnapshotContract','EventSourceContract','StartStopContract','DisposableContract'],
      operations: {
        createOfferQrPayload: { description: '招待QRペイロードを作る（骨格）', run: (a) => this.createOfferQrPayload(a) },
        acceptAnswerQrPayload: { description: '応答QRを受け付ける（骨格）', run: (a) => this.acceptAnswerQrPayload(a) },
        broadcastState: { description: '状態を同期する（骨格）', run: (a) => this.broadcastState(a) },
        disconnect: { description: '切断する（骨格）', run: (a) => this.disconnect(a) }
      },
    });

  }
  createOfferQrPayload() { return { ok: false, error: 'not-implemented-skeleton' }; }
  acceptAnswerQrPayload() { return { ok: false, error: 'not-implemented-skeleton' }; }
  broadcastState() { return { ok: false, error: 'not-implemented-skeleton' }; }
  disconnect() { return { ok: false, error: 'not-implemented-skeleton' }; }
  start() { return { ok: true, skeleton: true }; }
  stop() { return { ok: true, skeleton: true }; }
  getSnapshot() { return { ...super.getSnapshot(), ...({}) }; }
}
