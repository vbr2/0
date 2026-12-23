// GameEngine（engine.GameEngine）: 骨格。3D表示・エリア遷移の本体は未実装。
import { OperableBase } from '../remote/identity-contract.js';
export class GameEngine extends OperableBase {
  #eventBus; #running=false; #currentArea=null;
  constructor({ eventBus=null }={}) {
    super({ stableId:'engine.GameEngine', className:'GameEngine', systemId:'engine',
      contracts:['IdentityContract','OperationContract','SnapshotContract','EventSourceContract','InitializableContract','StartStopContract','DisposableContract'],
      operations:{
        getSystemStatus:{description:'稼働状態・現在エリアを返す',run:()=>this.getSystemStatus()},
        switchArea:{description:'エリア切替（骨格では未実装）',args:{areaId:{type:'string',required:true}},run:(a)=>this.switchArea(a.areaId)},
      } });
    this.#eventBus=eventBus;
  }
  initialize() { return { ok:true, skeleton:true }; }
  start() { this.#running=true; return { ok:true }; }
  stop() { this.#running=false; return { ok:true }; }
  switchArea(areaId) { return { ok:false, error:'not-implemented-skeleton', areaId }; }
  getSystemStatus() { return { running:this.#running, currentArea:this.#currentArea, skeleton:true }; }
  getSnapshot() { return { ...super.getSnapshot(), ...this.getSystemStatus() }; }
}
