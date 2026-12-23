// LlmChatService: 骨格。初回はLLMなし（簡易チャット）で起動する（エンジン要件 第6章）。
// APIキーは端末側IndexedDBのみに保存し、srcファイルへ含めない。saveApiKey/sendPrompt は遠隔操作対象外。
import { OperableBase } from '../remote/identity-contract.js';
export class LlmChatService extends OperableBase {
  #mode='none';
  constructor() { super({stableId:'engine.LlmChatService',className:'LlmChatService',systemId:'engine',
    contracts:['IdentityContract','OperationContract','SnapshotContract','EventSourceContract','InitializableContract','DisposableContract'],
    operations:{ getCurrentMode:{description:'現在のLLMモードを返す',run:()=>this.getCurrentMode()},
                 setMode:{description:'LLMモードを設定する（骨格では未実装）',args:{mode:{type:'string',required:true}},run:(a)=>this.setMode(a.mode)} }}); }
  initialize() { return { ok:true, mode:this.#mode, skeleton:true }; }
  getCurrentMode() { return this.#mode; }
  setMode(mode) { return { ok:false, error:'not-implemented-skeleton', mode }; }
  getSnapshot() { return { ...super.getSnapshot(), mode:this.#mode }; }
}
