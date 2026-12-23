// AreaManager（engine.AreaManager）: AreaFactory（§16.10）を実装する。
// 未公開エリア（area-registry.json の published=false）は読み込まず入場不可（DB設計書 第4章）。
import { OperableBase } from '../remote/identity-contract.js';
export class AreaManager extends OperableBase {
  #factories=new Map(); #current=null; #currentAreaId=null; #published; #eventBus;
  constructor({ publishedAreaIds=[], eventBus=null }={}) {
    super({ stableId:'engine.AreaManager', className:'AreaManager', systemId:'engine',
      contracts:['IdentityContract','OperationContract','SnapshotContract','EventSourceContract','DisposableContract'],
      operations:{
        getCurrentArea:{description:'現在エリアIDを返す',run:()=>this.getCurrentArea()},
        loadArea:{description:'エリアを読み込む（未公開は拒否）',args:{areaId:{type:'string',required:true}},run:(a)=>this.loadArea(a.areaId)},
        unloadCurrentArea:{description:'現在エリアを破棄する',run:()=>this.unloadCurrentArea()},
      }});
    this.#published=new Set(publishedAreaIds); this.#eventBus=eventBus;
  }
  registerArea(areaId, factory) { this.#factories.set(areaId, factory); }
  createArea(areaId) { const f=this.#factories.get(areaId); return f ? f() : null; }
  loadArea(areaId) {
    if (!this.#published.has(areaId)) return { ok:false, error:`area-not-published: ${areaId}` };
    const area=this.createArea(areaId);
    if (!area) return { ok:false, error:`area-not-registered: ${areaId}` };
    this.#current=area; this.#currentAreaId=areaId;
    this.#eventBus?.publish({type:'engine.area-entered',sourceStableId:this.getStableId(),payload:{areaId}});
    return { ok:true, areaId, skeleton:true };
  }
  unloadCurrentArea() {
    const areaId=this.#currentAreaId;
    this.#current?.dispose?.(); this.#current=null; this.#currentAreaId=null;
    if (areaId) this.#eventBus?.publish({type:'engine.area-exited',sourceStableId:this.getStableId(),payload:{areaId}});
    return { ok:true };
  }
  getCurrentArea() { return { areaId:this.#currentAreaId }; }
  getSnapshot() { return { ...super.getSnapshot(), currentAreaId:this.#currentAreaId, registeredAreas:[...this.#factories.keys()], publishedAreaIds:[...this.#published] }; }
}
