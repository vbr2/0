import { attachContracts } from '../../remote/operable-base.js';

/**
 * Three.js 正規描画アダプター（テクスチャ不使用・形と色分けのみ）。
 * 実行時に src/vendor/three/ の Three.js モジュールを attachThree(THREE, container) で注入する。
 */
export class ThreeAdapter {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._state = 'unattached'; // unattached | ready | disposed
    this._THREE = null;
    this._scene = null;
    this._camera = null;
    this._renderer = null;
    this._objects = new Map(); // modelId -> { group, meshes, materials, geometries }

    attachContracts(this, {
      stableId: 'modeling.ThreeAdapter',
      className: 'ThreeAdapter',
      systemId: 'modeling',
      contracts: [],
      operations: {
        listObjects: { params: [], handler: () => this.listObjects() },
        clearScene: { params: [], handler: () => this.clearScene() },
      },
      snapshot: () => ({
        state: this._state,
        attached: Boolean(this._THREE),
        objectCount: this._objects.size,
      }),
      onDispose: () => this._disposeAll(),
    });
  }

  attachThree(THREE, container = null) {
    if (!THREE) {
      throw new TypeError('THREE module is required');
    }
    this._THREE = THREE;
    this._scene = new THREE.Scene();
    if (THREE.PerspectiveCamera) {
      this._camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 500);
      this._camera.position.set(0, 3.2, 10);
      this._camera.lookAt?.(0, 2, -6);
    }
    if (container && THREE.WebGLRenderer) {
      this._renderer = new THREE.WebGLRenderer({ antialias: true });
      this._renderer.setSize?.(container.clientWidth || 800, container.clientHeight || 450);
      container.appendChild?.(this._renderer.domElement);
    }
    this._state = 'ready';
    return true;
  }

  async tryLoadVendoredThree(moduleUrl = '../../vendor/three/three.module.js', container = null) {
    try {
      const THREE = await import(moduleUrl);
      return this.attachThree(THREE, container);
    } catch (_err) {
      this._state = 'unattached';
      return false;
    }
  }

  isAttached() {
    return Boolean(this._THREE && this._scene);
  }

  _createGeometry(part, modelDef) {
    const T = this._THREE;
    const w = Number(modelDef.width || 1);
    const h = Number(modelDef.height || 1);
    const d = Number(modelDef.depth || 1);
    switch (part.geometry) {
      case 'cylinder':
        return new T.CylinderGeometry(w * 0.12, w * 0.16, h * 0.28, 10);
      case 'cone-stack':
        return new T.ConeGeometry(w * 0.55, h * 0.72, 12);
      case 'icosahedron':
        return new T.IcosahedronGeometry(w * 0.5, 0);
      case 'gable':
        return new T.ConeGeometry(w * 0.6, h * 0.35, 4);
      case 'box':
      default:
        return new T.BoxGeometry(w, h * 0.45, d);
    }
  }

  /**
   * モデル定義 JSON（parts[]）からテクスチャ不使用の Three.js Group を生成してシーンへ追加する。
   */
  addModel(modelDef) {
    if (!this.isAttached()) {
      return { ok: false, reason: 'THREE_NOT_ATTACHED' };
    }
    if (!modelDef || !modelDef.modelId) {
      return { ok: false, reason: 'INVALID_MODEL_DEF' };
    }
    if ('textureUrl' in modelDef) {
      return { ok: false, reason: 'TEXTURE_FORBIDDEN' };
    }

    this.removeModel(modelDef.modelId);
    const T = this._THREE;
    const group = new T.Group();
    group.name = modelDef.modelId;
    group.position.set(Number(modelDef.x || 0), 0, Number(modelDef.z || 0));

    const meshes = [];
    const materials = [];
    const geometries = [];

    for (const part of modelDef.parts || []) {
      const geo = this._createGeometry(part, modelDef);
      // テクスチャ不使用（map なし・色分けのみ）
      const mat = new T.MeshStandardMaterial({
        color: part.color || modelDef.color1 || '#888888',
        roughness: 0.75,
        metalness: 0.05,
        emissive: '#000000',
        emissiveIntensity: 0,
      });
      const mesh = new T.Mesh(geo, mat);
      mesh.name = `${modelDef.modelId}:${part.id || 'part'}`;
      if (part.geometry === 'cylinder') {
        mesh.position.set(0, Number(modelDef.height || 1) * 0.14, 0);
      } else if (part.geometry === 'cone-stack') {
        mesh.position.set(0, Number(modelDef.height || 1) * 0.62, 0);
      }
      group.add(mesh);
      meshes.push(mesh);
      materials.push(mat);
      geometries.push(geo);
    }

    this._scene.add(group);
    const entry = { group, meshes, materials, geometries };
    this._objects.set(modelDef.modelId, entry);
    return { ok: true, modelId: modelDef.modelId, meshCount: meshes.length };
  }

  getObjectEntry(modelId) {
    return this._objects.get(modelId) || null;
  }

  listObjects() {
    return Array.from(this._objects.keys());
  }

  removeModel(modelId) {
    const entry = this._objects.get(modelId);
    if (!entry) return false;
    this._scene?.remove?.(entry.group);
    for (const geo of entry.geometries) geo.dispose?.();
    for (const mat of entry.materials) mat.dispose?.();
    this._objects.delete(modelId);
    return true;
  }

  render() {
    if (this._renderer && this._scene && this._camera) {
      this._renderer.render(this._scene, this._camera);
      return true;
    }
    return false;
  }

  clearScene() {
    for (const id of Array.from(this._objects.keys())) {
      this.removeModel(id);
    }
  }

  _disposeAll() {
    this.clearScene();
    this._renderer?.dispose?.();
    this._renderer = null;
    this._scene = null;
    this._camera = null;
    this._THREE = null;
    this._state = 'disposed';
  }
}
