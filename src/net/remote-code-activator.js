// RemoteCodeActivator: §16.11。骨格では取得コードを実行せず、組み込みフォールバックのみ。
// 適用／フォールバック結果は RemoteCodeLoader へ返し、自ら EventBus へ発行しない。
import { OperableBase } from '../remote/identity-contract.js';
export class RemoteCodeActivator extends OperableBase {
  #fallback=false; #reason=null;
  constructor() { super({stableId:'engine.RemoteCodeActivator',className:'RemoteCodeActivator',systemId:'engine',
    contracts:['IdentityContract','OperationContract','SnapshotContract','DisposableContract'],
    operations:{ activateFallback:{description:'組み込み課題報告コードで継続する',run:()=>this.activateFallback()},
                 isFallback:{description:'フォールバック状態を返す',run:()=>this.isFallback()} }}); }
  activate(code) { return { ok:false, error:'not-implemented-skeleton' }; }
  activateFallback(reason='skeleton') { this.#fallback=true; this.#reason=reason; return { ok:true, mode:'builtin-fallback', reason }; }
  isFallback() { return this.#fallback; }
  getSnapshot() { return { ...super.getSnapshot(), mode:this.#fallback?'builtin-fallback':'not-activated', fallbackReason:this.#reason }; }
}
