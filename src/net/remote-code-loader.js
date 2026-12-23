// RemoteCodeLoader（調整役）: §16.11。Fetcher→Verifier→VersionManager→Activator の順に進め、
// 失敗時はフォールバックして起動を止めない。結果イベントの唯一の発行元。
// 骨格では実取得を行わないため、常に組み込みフォールバックになる。
import { OperableBase } from '../remote/identity-contract.js';
export class RemoteCodeLoader extends OperableBase {
  #fetcher; #verifier; #versionManager; #activator; #eventBus; #appliedVersion=null;
  constructor({ fetcher, verifier, versionManager, activator, eventBus=null }) {
    super({stableId:'engine.RemoteCodeLoader',className:'RemoteCodeLoader',systemId:'engine',
      contracts:['IdentityContract','OperationContract','SnapshotContract','EventSourceContract','StartStopContract','DisposableContract'],
      operations:{ loadOnStartup:{description:'起動時取得を調整する（骨格ではフォールバック）',run:()=>this.loadOnStartup()},
                   getAppliedVersion:{description:'適用中の版を返す',run:()=>this.getAppliedVersion()},
                   isFallback:{description:'フォールバック状態を返す',run:()=>this.isFallback()} }});
    this.#fetcher=fetcher; this.#verifier=verifier; this.#versionManager=versionManager; this.#activator=activator; this.#eventBus=eventBus;
  }
  start() { return this.loadOnStartup(); }
  stop() { return { ok:true }; }
  loadOnStartup() {
    const fetched=this.#fetcher.fetchCode();
    if (!fetched.ok) {
      const result=this.#activator.activateFallback(fetched.error ?? 'fetch-failed');
      this.#eventBus?.publish({type:'engine.remote-code-fallback',sourceStableId:this.getStableId(),payload:{reason:result.reason}});
      return result;
    }
    // 骨格ではここへ到達しない。検証・版判定・適用の本体は次段階。
    const result=this.#activator.activateFallback('not-implemented-skeleton');
    this.#eventBus?.publish({type:'engine.remote-code-fallback',sourceStableId:this.getStableId(),payload:{reason:result.reason}});
    return result;
  }
  getAppliedVersion() { return this.#appliedVersion; }
  isFallback() { return this.#activator.isFallback(); }
  getSnapshot() { return { ...super.getSnapshot(), appliedVersion:this.#appliedVersion, fallback:this.isFallback() }; }
}
