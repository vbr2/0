/**
 * フィギュアスケートエリアのシンボルツリー（skate-tree.json）用 Three.js 描画制御。
 * ThreeAdapter 経由でメッシュ構築・点灯状態（emissive）・経年段階（色・表示）を制御する。
 */
const AGING_COLORS = {
  new: '#1f7a46',
  weathered: '#1f5f3b',
  aged: '#475548',
};

export class SkateTreeRenderer {
  constructor(threeAdapter, modelDef) {
    this._adapter = threeAdapter;
    this._modelDef = modelDef;
    this._lit = false;
    this._agingStage = 'weathered';
    this._built = false;
  }

  build() {
    if (!this._adapter?.isAttached?.()) {
      this._built = false;
      return { ok: false, reason: 'THREE_NOT_ATTACHED' };
    }
    const res = this._adapter.addModel(this._modelDef);
    this._built = Boolean(res.ok);
    if (this._built) {
      this.setAgingStage(this._agingStage);
      this.setLit(this._lit);
    }
    return res;
  }

  setLit(lit) {
    this._lit = Boolean(lit);
    const entry = this._adapter?.getObjectEntry?.(this._modelDef.modelId);
    if (!entry) return false;
    const foliageMesh = entry.meshes.find((m) => String(m.name).endsWith(':foliage'));
    if (foliageMesh?.material) {
      foliageMesh.material.emissive = this._lit ? (this._modelDef.color2 || '#f8e08e') : '#000000';
      foliageMesh.material.emissiveIntensity = this._lit ? 0.65 : 0;
    }
    return true;
  }

  setAgingStage(stage) {
    this._agingStage = stage || 'weathered';
    const entry = this._adapter?.getObjectEntry?.(this._modelDef.modelId);
    if (!entry) return false;
    const visible = this._agingStage !== 'unbuilt';
    entry.group.visible = visible;
    const foliageMesh = entry.meshes.find((m) => String(m.name).endsWith(':foliage'));
    if (foliageMesh?.material && AGING_COLORS[this._agingStage]) {
      foliageMesh.material.color = AGING_COLORS[this._agingStage];
    }
    return true;
  }

  dispose() {
    if (this._built) {
      this._adapter?.removeModel?.(this._modelDef.modelId);
      this._built = false;
    }
  }
}
