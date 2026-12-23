export class IntermediateMesh {
  constructor(parts = []) {
    this.parts = Array.isArray(parts) ? parts : [];
  }
  getTriangleCount() {
    return this.parts.reduce((sum, p) => sum + Number(p.triangles || 0), 0);
  }
}
