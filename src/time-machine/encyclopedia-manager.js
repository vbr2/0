// EncyclopediaManager: EncyclopediaRegistrar（§16.10）を実装する入口。
// 骨格では登録済みIDの保持のみ。図鑑定義の定義元はタイムマシン データベース設計書のみ。
import { OperableBase } from '../remote/identity-contract.js';
export class EncyclopediaManager extends OperableBase {
  #entries=new Set();
  constructor() {
    super({ stableId:'timemachine.EncyclopediaManager', className:'EncyclopediaManager', systemId:'timemachine',
      contracts:['IdentityContract','OperationContract','SnapshotContract','EventSourceContract','DisposableContract'],
      operations:{
        registerEntry:{description:'エントリを登録する',args:{entryId:{type:'string',required:true}},run:(a)=>this.registerEntry(a.entryId)},
        getEntry:{description:'登録済みエントリを返す',args:{entryId:{type:'string',required:true}},run:(a)=>this.getEntry(a.entryId)},
        listEntries:{description:'エントリ一覧を返す',run:(a)=>this.listEntries(a)},
      }});
  }
  loadDefinitions(data) { return { ok:false, error:'not-implemented-skeleton' }; }
  registerEntry(entryId) { this.#entries.add(entryId); return { ok:true, entryId }; }
  getEntry(entryId) { return this.#entries.has(entryId) ? { entryId } : null; }
  listEntries(filter={}) { return [...this.#entries].map((entryId)=>({entryId})); }
  getSnapshot() { return { ...super.getSnapshot(), entryCount:this.#entries.size }; }
}
