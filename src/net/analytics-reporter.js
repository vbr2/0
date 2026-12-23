// AnalyticsReporter: §16.11。同意した場合のみ記録する。骨格では送信を行わない。
// 秘密情報・会話内容・個人情報・位置情報は収集しない。
import { OperableBase } from '../remote/identity-contract.js';
export class AnalyticsReporter extends OperableBase {
  #consent=false; #pending=0;
  constructor() { super({stableId:'engine.AnalyticsReporter',className:'AnalyticsReporter',systemId:'engine',
    contracts:['IdentityContract','OperationContract','SnapshotContract','EventSourceContract','DisposableContract'],
    operations:{ setConsent:{description:'同意状態を設定する',args:{granted:{type:'boolean',required:true}},run:(a)=>this.setConsent(a.granted)},
                 flush:{description:'送信する（骨格では送信しない）',run:()=>this.flush()} }}); }
  setConsent(granted) { this.#consent=!!granted; if (!this.#consent) this.#pending=0; return { ok:true, consent:this.#consent }; }
  record(eventType, fields={}) { if (!this.#consent) return { ok:false, error:'no-consent' }; this.#pending++; return { ok:true, queued:this.#pending }; }
  flush() { return { ok:false, error:'not-implemented-skeleton', pending:this.#pending }; }
  getSnapshot() { return { ...super.getSnapshot(), consent:this.#consent, pending:this.#pending }; }
}
