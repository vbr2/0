// RemoteCodeSignatureVerifier: §16.11。署名方式はECDSA（P-256、SHA-256）が初期確定値。
// 公開鍵の埋め込みと鍵運用手順は未決のため、骨格では鍵素材を捏造せず検証を常に失敗させる。
import { OperableBase } from '../remote/identity-contract.js';
export class RemoteCodeSignatureVerifier extends OperableBase {
  constructor() { super({stableId:'engine.RemoteCodeSignatureVerifier',className:'RemoteCodeSignatureVerifier',systemId:'engine',
    contracts:['IdentityContract','OperationContract','SnapshotContract','DisposableContract'],
    operations:{ verify:{description:'署名を検証する（骨格では公開鍵未埋め込みのため失敗）',run:(a)=>this.verify(a)} }}); }
  verify(payload) { return { ok:false, reason:'public-key-not-embedded-skeleton' }; }
  getSnapshot() { return { ...super.getSnapshot(), lastResult:'not-verified-skeleton' }; }
}
