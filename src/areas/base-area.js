/**
 * 抽象基底 BaseArea（唯一のドメイン継承基底）。
 * 継承対象は SkateArea / KaitakuArea / ShopArea の3クラスのみ。
 * ClassRegistry への登録対象外。
 */
export class BaseArea {
  constructor(areaId, areaType, config = {}, deps = {}) {
    if (new.target === BaseArea) {
      throw new TypeError('BaseArea is abstract and cannot be instantiated directly');
    }
    this._areaId = areaId;
    this._areaType = areaType;
    this._config = config;
    this._deps = deps;
    this._active = false;
  }

  getAreaId() {
    return this._areaId;
  }

  enter(_context = {}) {
    this._active = true;
  }

  update(_deltaTime) {}

  exit() {
    this._active = false;
  }

  dispose() {
    this._active = false;
  }
}
