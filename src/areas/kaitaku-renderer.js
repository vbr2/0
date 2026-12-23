export class KaitakuRenderer {
  constructor(threeAdapter, modelDef) {
    this._adapter = threeAdapter;
    this._modelDef = modelDef;
    this._built = false;
  }

  build() {
    if (!this._adapter?.isAttached?.()) return { ok: false, reason: 'THREE_NOT_ATTACHED' };
    const res = this._adapter.addModel(this._modelDef);
    this._built = Boolean(res.ok);
    return res;
  }

  pulseNote(intensity = 0.8) {
    const entry = this._adapter?.getObjectEntry?.(this._modelDef.modelId);
    const mesh = entry?.meshes?.[0];
    if (!mesh?.material) return false;
    mesh.material.emissive = this._modelDef.color2 || '#f472b6';
    mesh.material.emissiveIntensity = Math.min(1, Math.max(0, Number(intensity)));
    return true;
  }

  dispose() {
    if (this._built) {
      this._adapter?.removeModel?.(this._modelDef.modelId);
      this._built = false;
    }
  }
}
