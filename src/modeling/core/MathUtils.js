export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * clamp(t, 0, 1);
}

export function distance3(a, b) {
  const dx = Number(a.x || 0) - Number(b.x || 0);
  const dy = Number(a.y || 0) - Number(b.y || 0);
  const dz = Number(a.z || 0) - Number(b.z || 0);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

export function computeBoundingBox(modelDef) {
  const x = Number(modelDef?.x || 0);
  const z = Number(modelDef?.z || 0);
  const w = Math.max(0, Number(modelDef?.width || 0));
  const h = Math.max(0, Number(modelDef?.height || 0));
  const d = Math.max(0, Number(modelDef?.depth || 0));
  return {
    min: { x: x - w / 2, y: 0, z: z - d / 2 },
    max: { x: x + w / 2, y: h, z: z + d / 2 },
  };
}
