export const QUALITY_PRESETS = {
  high: {
    profile: 'high',
    maxObjectsPerArea: 500,
    maxTrianglesPerArea: 250000,
    lodDistances: [20, 60, 120],
  },
  low: {
    profile: 'low', // iPhone SE 3 / Fire HD 10
    maxObjectsPerArea: 180,
    maxTrianglesPerArea: 80000,
    lodDistances: [12, 35, 70],
  },
};

export function getQualityPreset(profile = 'low') {
  return { ...(QUALITY_PRESETS[profile] || QUALITY_PRESETS.low) };
}
