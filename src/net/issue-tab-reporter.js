// IssueTabReporter: 組み込み課題報告の骨格。骨格では課題タブへ送信しない。
import { OperableBase } from '../remote/identity-contract.js';
export class IssueTabReporter extends OperableBase {
  #debug=false;
  constructor() { super({stableId:'engine.IssueTabReporter',className:'IssueTabReporter',systemId:'engine',
    contracts:['IdentityContract','OperationContract','SnapshotContract','EventSourceContract','DisposableContract'],
    operations:{ setDebugEnabled:{description:'デバッグフラグを設定する',args:{enabled:{type:'boolean',required:true}},run:(a)=>this.setDebugEnabled(a.enabled)},
                 reportIssue:{description:'課題を報告する（骨格では送信しない）',run:(a)=>this.reportIssue(a)} }}); }
  setDebugEnabled(enabled) { this.#debug=!!enabled; return { ok:true, debug:this.#debug }; }
  reportIssue(issue) { return { ok:false, error:'not-implemented-skeleton' }; }
  getSnapshot() { return { ...super.getSnapshot(), debug:this.#debug }; }
}
