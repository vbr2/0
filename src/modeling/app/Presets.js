// 上限数値の定義元はモデリングエンジン データベース設計書 area_limits（2026-12-24照合・是正）。
export const QUALITY_PRESETS = {
  high: {
    profile: 'high',
    maxObjectsPerArea: 800,
    maxTrianglesPerArea: 1200000,
    lodDistances: [20, 60, 120],
  },
  low: {
    profile: 'low', // iPhone SE 3 / Fire HD 10
    maxObjectsPerArea: 400,
    maxTrianglesPerArea: 500000,
    lodDistances: [12, 35, 70],
  },
};

export function getQualityPreset(profile = 'low') {
  return { ...(QUALITY_PRESETS[profile] || QUALITY_PRESETS.low) };
}
