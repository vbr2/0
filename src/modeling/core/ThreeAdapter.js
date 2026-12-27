import { attachContracts } from '../../remote/operable-base.js';
import { renderMask, maskIoU } from './engine-base.js';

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
    const pos = Array.isArray(modelDef.position) ? modelDef.position : [modelDef.x || 0, 0, modelDef.z || 0];
    group.position.set(Number(pos[0] || 0), Number(pos[1] || 0), Number(pos[2] || 0));

    const meshes = [];
    const materials = [];
    const geometries = [];
    this._materialCache = new Map();

    for (const part of modelDef.parts || []) {
      // 部品リスト生成器の出力（mesh / layers / instances / star / params付きcylinder）
      if (part.mesh || part.layers || part.instances || part.geometry === 'star' || (part.geometry === 'cylinder' && part.params)) {
        this._addGeneratedPart(group, part, meshes, materials, geometries);
        continue;
      }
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


  _partMaterial(part, colorOverride = null) {
    const T = this._THREE;
    const opacity = part.opacity ?? 1;
    // 同一パラメータのマテリアルはモデル内で共有し、初回描画の
    // プログラム／ユニフォーム初期化を減らす（見た目は同一、TI-E23-01）。
    // emissiveIntensity を含む全パラメータがキーなので、点灯で個別に
    // 変更される部品（ツリー等）が他部品へ波及することはない。
    const cacheKey = [
      colorOverride || part.color || '#888888', part.roughness ?? 0.75,
      part.metalness ?? 0.05,
      part.emissive === 'instance-color' ? (colorOverride || '#000000') : (part.emissive || '#000000'),
      part.emissiveIntensity ?? 0, opacity, part.mesh ? 'double' : 'front',
      part.mesh?.faceColors ? 'vcolor' : '',
    ].join('|');
    if (this._materialCache?.has(cacheKey)) return this._materialCache.get(cacheKey);
    const material = new T.MeshStandardMaterial({
      color: colorOverride || part.color || '#888888',
      roughness: part.roughness ?? 0.75,
      metalness: part.metalness ?? 0.05,
      emissive: part.emissive === 'instance-color' ? (colorOverride || '#000000') : (part.emissive || '#000000'),
      emissiveIntensity: part.emissiveIntensity ?? 0,
      transparent: opacity < 1,
      opacity,
      // 透明ガラスは室内を隠さないよう深度書き込みを切る（描画順は呼び出し側で後段にする）
      depthWrite: opacity >= 1,
      side: (part.mesh || opacity < 1) ? T.DoubleSide : T.FrontSide,
    });
    if (part.mesh?.faceColors) { material.vertexColors = true; material.color = new T.Color('#ffffff'); }
    this._materialCache?.set(cacheKey, material);
    return material;
  }

  // 生成済みmesh（vertices/faces、任意でfaceColors）をBufferGeometryへ変換する。
  // 一体成形シェル・曲面パネル・ホイールアーチ・サイドミラー等の登録拡張に対応。
  _meshGeometry(part) {
    const T = this._THREE;
    const { vertices, faces, faceColors } = part.mesh;
    // 事前確保した型付き配列へ直接書き込む（値は従来と同一、TTI対策）
    const positions = new Float32Array(faces.length * 9);
    const colors = faceColors ? new Float32Array(faces.length * 9) : null;
    const tmpColor = faceColors ? new T.Color() : null;
    faces.forEach((face, fi) => {
      let o = fi * 9;
      for (const vi of face) {
        const v = vertices[vi];
        positions[o++] = v[0]; positions[o++] = v[1]; positions[o++] = v[2];
      }
      if (colors) {
        tmpColor.set(faceColors[fi] || part.color || '#888888');
        let co = fi * 9;
        for (let k = 0; k < 3; k++) { colors[co++] = tmpColor.r; colors[co++] = tmpColor.g; colors[co++] = tmpColor.b; }
      }
    });
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    if (colors) geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }

  // 屋根プリズム単位形状（2026-12-24）：底面長方形、棟はX方向。ridgeRatio=1切妻／<1寄棟／0四角錐
  _prismGeometry(ridgeRatio) {
    const T = this._THREE;
    const r = Math.min(1, Math.max(0, ridgeRatio)) / 2;
    const A = [-0.5, -0.5, -0.5], B = [0.5, -0.5, -0.5], C = [0.5, -0.5, 0.5], D = [-0.5, -0.5, 0.5];
    const E = [-r, 0.5, 0], F = [r, 0.5, 0];
    const tris = [
      D, C, F, D, F, E, // 前斜面
      B, A, E, B, E, F, // 後斜面
      A, D, E, // 左端
      C, B, F, // 右端
      A, B, C, A, C, D, // 底面
    ];
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(tris.flat(), 3));
    geo.computeVertexNormals();
    return geo;
  }

  _addGeneratedPart(group, part, meshes, materials, geometries) {
    const T = this._THREE;
    const add = (geo, mat, x = 0, y = 0, z = 0) => {
      const mesh = new T.Mesh(geo, mat);
      mesh.name = `${group.name}:${part.id || 'part'}`;
      mesh.position.set(x, y, z);
      group.add(mesh); meshes.push(mesh); materials.push(mat); geometries.push(geo);
      return mesh;
    };
    if (part.mesh) {
      const mat = this._partMaterial(part);
      const mesh = add(this._meshGeometry(part), mat);
      if ((part.opacity ?? 1) < 1) mesh.renderOrder = 10;
    } else if (part.layers) {
      for (const layer of part.layers) {
        add(new T.ConeGeometry(layer.radius, layer.height, layer.segments || 24), this._partMaterial(part), 0, layer.centerY, 0);
      }
    } else if (part.instances) {
      const byColor = new Map();
      for (const inst of part.instances) {
        // 円錐台は上面比ごとに単位形状が変わるため色＋上面比で束ねる
        const key = part.geometry === 'frustum-instances' ? `${inst.color}|${inst.topRatio}`
          : part.geometry === 'prism-instances' ? `${inst.color}|${inst.ridgeRatio ?? 1}` : inst.color;
        if (!byColor.has(key)) byColor.set(key, []);
        byColor.get(key).push(inst);
      }
      for (const [key, list] of byColor) {
        const color = list[0].color;
        // 橋／浅瀬拡張（2026-12-24）：単位形状＋compose。単位円柱・単位球のスケールは半径そのもの
        let geo;
        if (part.geometry === 'box-instances') geo = new T.BoxGeometry(1, 1, 1);
        else if (part.geometry === 'plane-instances') geo = new T.PlaneGeometry(1, 1);
        else if (part.geometry === 'cylinder-instances') geo = new T.CylinderGeometry(1, 1, 1, part.params?.segments || 10);
        else if (part.geometry === 'ellipsoid-instances') geo = new T.SphereGeometry(1, part.params?.ballSegments?.[0] || 24, part.params?.ballSegments?.[1] || 16);
        else if (part.geometry === 'frustum-instances') geo = new T.CylinderGeometry(list[0].topRatio ?? 0.65, 1, 1, part.params?.segments || 24);
        else if (part.geometry === 'cone-instances') geo = new T.ConeGeometry(1, 1, part.params?.segments || 10);
        else if (part.geometry === 'prism-instances') geo = this._prismGeometry(list[0].ridgeRatio ?? 1);
        else geo = new T.SphereGeometry(1, part.params?.ballSegments?.[0] || 8, part.params?.ballSegments?.[1] || 6);
        const mat = this._partMaterial(part, color);
        const instMesh = new T.InstancedMesh(geo, mat, list.length);
        instMesh.name = `${group.name}:${part.id || 'part'}`;
        const m = new T.Matrix4();
        const pos = new T.Vector3();
        const quat = new T.Quaternion();
        const scl = new T.Vector3();
        const eul = new T.Euler();
        list.forEach((inst, i) => {
          if (part.geometry === 'frustum-instances') scl.set(inst.size[0] / 2, inst.size[1], inst.size[2] / 2);
          else if (inst.size) scl.set(inst.size[0], inst.size[1], inst.size[2]);
          else if (inst.radii) scl.set(inst.radii[0], inst.radii[1], inst.radii[2]);
          else if (inst.height !== undefined) scl.set(inst.radius, inst.height, inst.radius);
          else scl.set(inst.radius, inst.radius, inst.radius);
          const rot = inst.rotation || [0, 0, 0];
          eul.set(rot[0], rot[1], rot[2]);
          quat.setFromEuler(eul);
          pos.set(inst.position[0], inst.position[1], inst.position[2]);
          m.compose(pos, quat, scl);
          instMesh.setMatrixAt(i, m);
        });
        instMesh.instanceMatrix.needsUpdate = true;
        group.add(instMesh); meshes.push(instMesh); materials.push(mat); geometries.push(geo);
      }
    } else if (part.geometry === 'star') {
      const p = part.params;
      const shape = new T.Shape();
      const n = p.points || 8;
      for (let i = 0; i < n * 2; i++) {
        const r = i % 2 === 0 ? p.outerRadius : p.outerRadius * (p.innerRatio || 0.45);
        const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2;
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
      }
      shape.closePath();
      const geo = new T.ExtrudeGeometry(shape, { depth: p.thickness, bevelEnabled: false });
      geo.translate(0, 0, -p.thickness / 2);
      add(geo, this._partMaterial(part), 0, p.centerY, 0);
    } else if (part.geometry === 'cylinder' && part.params) {
      const p = part.params;
      add(new T.CylinderGeometry(p.radius, p.radius, p.height, p.segments || 16), this._partMaterial(part), 0, p.centerY, 0);
    }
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

  // ソフトウェア2D投影と実測マスク生成（Node.js／ブラウザ共通、WebGL不要）。
  // 占有率・中心u・縦横比・IoUの実測に使う。カメラは固定し、
  // 合わせ込みはモデル側スケールで行う。
  renderMask2D(parts, options = {}) {
    return renderMask(parts || [], options);
  }

  maskIoU(maskA, maskB) {
    return maskIoU(maskA, maskB);
  }
}
