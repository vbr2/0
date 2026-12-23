// BaseArea: 抽象基底。SkateArea/KaitakuArea/ShopArea の3クラスが継承する（§16.10）。
// 抽象基底はインスタンスを持たないためクラス登録簿の登録対象にしない。
import { OperableBase } from '../remote/identity-contract.js';
export class BaseArea extends OperableBase {
  enter() { return { ok:false, error:'not-implemented-skeleton' }; }
  update(deltaTime) { return { ok:false, error:'not-implemented-skeleton' }; }
  exit() { return { ok:false, error:'not-implemented-skeleton' }; }
  start() { return this.enter(); }
  stop() { return this.exit(); }
}
