export class ShopRenderer {
  constructor(threeAdapter, modelDef) {
    this._adapter = threeAdapter;
    this._modelDef = modelDef;
    this._floor = 1;
    this._built = false;
  }

  build() {
    if (!this._adapter?.isAttached?.()) return { ok: false, reason: 'THREE_NOT_ATTACHED' };
    const res = this._adapter.addModel(this._modelDef);
    this._built = Boolean(res.ok);
    return res;
  }

  setFloor(floor) {
    this._floor = Number(floor) === 2 ? 2 : 1;
    const entry = this._adapter?.getObjectEntry?.(this._modelDef.modelId);
    const floor2 = entry?.meshes?.find((m) => String(m.name).endsWith(':floor2'));
    if (floor2) {
      floor2.visible = this._floor === 2;
    }
    return this._floor;
  }

  dispose() {
    if (this._built) {
      this._adapter?.removeModel?.(this._modelDef.modelId);
      this._built = false;
    }
  }
}
