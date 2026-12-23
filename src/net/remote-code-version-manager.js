// RemoteCodeVersionManager: §16.11。版の単調増加判定のみ骨格実装（IndexedDBキャッシュは未実装）。
import { OperableBase } from '../remote/identity-contract.js';
export class RemoteCodeVersionManager extends OperableBase {
  #maxVersion=null; #digest=null;
  constructor() { super({stableId:'engine.RemoteCodeVersionManager',className:'RemoteCodeVersionManager',systemId:'engine',
    contracts:['IdentityContract','OperationContract','SnapshotContract','DisposableContract'],
    operations:{ judgeVersion:{description:'版判定を行う',args:{version:{type:'number',required:true}},run:(a)=>this.judgeVersion(a.version,a.digest)},
                 getMaxAppliedVersion:{description:'適用済み最大版を返す',run:()=>this.getMaxAppliedVersion()} }}); }
  judgeVersion(version, digest) {
    if (this.#maxVersion !== null && version < this.#maxVersion) return { ok:false, reason:'version-regression' };
    if (this.#maxVersion !== null && version === this.#maxVersion && digest !== this.#digest) return { ok:false, reason:'same-version-different-content' };
    return { ok:true };
  }
  recordApplied(version, digest) { this.#maxVersion=version; this.#digest=digest ?? null; return { ok:true }; }
  cacheVerifiedCode(version, code) { return { ok:false, error:'not-implemented-skeleton' }; }
  getCachedCode() { return null; }
  getMaxAppliedVersion() { return this.#maxVersion; }
  getSnapshot() { return { ...super.getSnapshot(), maxAppliedVersion:this.#maxVersion, hasCache:false }; }
}
