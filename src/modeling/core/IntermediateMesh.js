// 中間形式メッシュ。部品は頂点・面を持つ実形状とし、三角形数は
// 面数から実測する（自己申告 triangles フィールドに依存しない）。
export class IntermediateMesh {
  constructor(parts = []) {
    this.parts = Array.isArray(parts) ? parts : [];
  }

  getTriangleCount() {
    return this.parts.reduce((sum, p) => sum
      + (Array.isArray(p.faces) ? p.faces.length : Number(p.triangles || 0)), 0);
  }

  getBbox() {
    if (this.bbox) return this.bbox;
    let min = [Infinity, Infinity, Infinity];
    let max = [-Infinity, -Infinity, -Infinity];
    for (const p of this.parts) {
      for (const v of p.vertices || []) {
        for (let i = 0; i < 3; i += 1) {
          if (v[i] < min[i]) min[i] = v[i];
          if (v[i] > max[i]) max[i] = v[i];
        }
      }
    }
    if (!Number.isFinite(min[0])) { min = [0, 0, 0]; max = [0, 0, 0]; }
    return {
      min, max,
      width: max[0] - min[0], height: max[1] - min[1], depth: max[2] - min[2],
    };
  }

  // モデル定義JSON（モデル層のみ。配置先情報は含めない）へ変換する
  toModelJson(extra = {}) {
    const bbox = this.getBbox();
    return {
      modelId: this.modelId || extra.modelId || null,
      engine: this.engine || extra.engine || null,
      lod: this.lod || 'standard',
      specHash: this.specHash || null,
      hash: this.hash || null,
      triangles: this.getTriangleCount(),
      width: bbox.width, height: bbox.height, depth: bbox.depth,
      bbox,
      parts: this.parts.map((p) => ({
        id: p.id,
        geometry: p.geometry || 'mesh',
        color: p.color,
        material: p.material,
        roughness: p.roughness,
        metalness: p.metalness,
        ...(p.opacity !== undefined ? { opacity: p.opacity } : {}),
        ...(p.shader ? { shader: p.shader } : {}),
        vertices: p.vertices || [],
        faces: p.faces || [],
        triangles: Array.isArray(p.faces) ? p.faces.length : Number(p.triangles || 0),
        bbox: p.bbox || null,
      })),
      ...extra,
    };
  }
}
