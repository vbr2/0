// RemoteCodeFetcher: §16.11。骨格では実取得を行わない（課題報告・アクセス解析の取得コードを含めない）。
import { OperableBase } from '../remote/identity-contract.js';
export class RemoteCodeFetcher extends OperableBase {
  #state='unfetched';
  constructor() { super({stableId:'engine.RemoteCodeFetcher',className:'RemoteCodeFetcher',systemId:'engine',
    contracts:['IdentityContract','OperationContract','SnapshotContract','DisposableContract'],
    operations:{ getFetchState:{description:'取得状態を返す',run:()=>this.getFetchState()},
                 fetchCode:{description:'コードを取得する（骨格では実取得しない）',run:()=>this.fetchCode()} }}); }
  fetchCode() { this.#state='failed'; return { ok:false, error:'not-implemented-skeleton' }; }
  getFetchState() { return this.#state; }
  getSnapshot() { return { ...super.getSnapshot(), fetchState:this.#state }; }
}
