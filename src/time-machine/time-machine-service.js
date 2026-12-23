// TimeMachineService: YearProvider と EraController（§16.10）を実装する入口。
// 骨格では現在西暦の保持と変更通知のみ。車両速度による時代変更・経年投影は未実装。
// 同期対象は現在西暦のみ（車両位置・速度は同期対象外）。
import { OperableBase } from '../remote/identity-contract.js';
export class TimeMachineService extends OperableBase {
  #year; #listeners=new Set(); #eventBus;
  constructor({ initialYear=null, eventBus=null }={}) {
    super({ stableId:'timemachine.TimeMachineService', className:'TimeMachineService', systemId:'timemachine',
      contracts:['IdentityContract','OperationContract','SnapshotContract','EventSourceContract','InitializableContract','StartStopContract','DisposableContract'],
      operations:{
        getCurrentYear:{description:'現在西暦を返す',run:()=>this.getCurrentYear()},
        setCurrentYear:{description:'現在西暦を設定し変更通知を発する',args:{year:{type:'number',required:true}},run:(a)=>this.setCurrentYear(a.year)},
        updateLocalVehicle:{description:'車両状態を更新する（骨格では未実装）',run:(a)=>this.updateLocalVehicle(a)},
      }});
    this.#year=initialYear; this.#eventBus=eventBus;
  }
  initialize() { return { ok:true, skeleton:true }; }
  start() { return { ok:true }; }
  stop() { return { ok:true }; }
  getCurrentYear() { return this.#year; }
  onYearChange(listener) { this.#listeners.add(listener); return () => this.#listeners.delete(listener); }
  setCurrentYear(year) {
    this.#year=year;
    for (const l of [...this.#listeners]) l(year);
    this.#eventBus?.publish({type:'timemachine.year-changed',sourceStableId:this.getStableId(),payload:{year}});
    return { ok:true, year };
  }
  updateLocalVehicle(input) { return { ok:false, error:'not-implemented-skeleton' }; }
  update() { return { ok:false, error:'not-implemented-skeleton' }; }
  getSnapshot() { return { ...super.getSnapshot(), currentYear:this.#year }; }
  dispose() { this.#listeners.clear(); super.dispose(); }
}
