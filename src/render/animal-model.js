// 絶滅動物の承認待ち仮出現描画（段階4）。
// 段階3のAnimalEngine生成能力で形状を生成し描画するが、本登録（マニフェスト登録・
// 公開）はしない。サンプル承認後に登録・公開する。テクスチャ不使用、1体10,000三角形上限。
import { AnimalEngine } from '../modeling/engines/AnimalEngine.js';
import { EXTINCT_ANIMALS } from '../time-machine/animal-encounter.js';

const engine = new AnimalEngine();

export function generateAnimalMesh(animalId, lod = 'standard') {
  const animal = EXTINCT_ANIMALS.find((a) => a.id === animalId);
  if (!animal) return null;
  const mesh = engine.generate(
    { kind: animal.species, params: { species: animal.species }, size: animal.size },
    lod,
  );
  return { animal, mesh, triangles: mesh.getTriangleCount(), parts: mesh.parts };
}

export function buildAnimalGroup(THREE, animalId, lod = 'standard') {
  const generated = generateAnimalMesh(animalId, lod);
  const group = new THREE.Group();
  if (!generated) return { group, triangles: 0, animal: null };
  for (const part of generated.parts) {
    const positions = [];
    for (const face of part.faces) {
      for (const idx of face) {
        const v = part.vertices[idx];
        if (v) positions.push(v[0], v[1], v[2]);
      }
    }
    if (!positions.length) continue;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color(part.color || '#8a97a5'),
      roughness: 0.85, metalness: 0.0, side: THREE.DoubleSide,
      emissive: new THREE.Color(0x221a08), // 承認待ち仮出現であることを弱く示す
    });
    group.add(new THREE.Mesh(geometry, material));
  }
  group.position.set(generated.animal.position.x, 0, generated.animal.position.z);
  group.visible = false;
  return { group, triangles: generated.triangles, animal: generated.animal };
}
