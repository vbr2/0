// 純粋関数による音響ゾーン定義・判定・パラメータ取得モジュール（DOM / WebAudio不使用）

export const ACOUSTIC_ZONE_IDS = [
  'nokisaki',
  'doma',
  'stage',
  'zashiki',
  'engawa_garden',
  'kaitaku',
  'skate',
  'shop_past'
];

// エンジン詳細第10章手順1に基づく既定パラメータ
export const DEFAULT_ZONE_PARAMS = {
  dry: 1.0,
  wet: 0.0,
  lpHz: 18000,
  hpHz: 20,
  rt60: 0.8,
  delayMs: 0,
  delayFb: 0.0,
};

// 8ゾーン分の特性値
export const ZONE_PARAMS = {
  nokisaki: {
    dry: 0.9,
    wet: 0.15,
    lpHz: 16000,
    hpHz: 40,
    rt60: 0.6,
    delayMs: 20,
    delayFb: 0.1,
  },
  doma: {
    dry: 0.8,
    wet: 0.35,
    lpHz: 12000,
    hpHz: 30,
    rt60: 1.2,
    delayMs: 40,
    delayFb: 0.2,
  },
  stage: {
    dry: 0.7,
    wet: 0.5,
    lpHz: 14000,
    hpHz: 50,
    rt60: 1.8,
    delayMs: 60,
    delayFb: 0.3,
  },
  zashiki: {
    dry: 0.85,
    wet: 0.2,
    lpHz: 8000, // 吸音性が高く高域が減衰
    hpHz: 40,
    rt60: 0.5,
    delayMs: 15,
    delayFb: 0.05,
  },
  engawa_garden: {
    dry: 0.95,
    wet: 0.05,
    lpHz: 20000,
    hpHz: 20,
    rt60: 0.4,
    delayMs: 10,
    delayFb: 0.0,
  },
  kaitaku: {
    dry: 0.9,
    wet: 0.1,
    lpHz: 18000,
    hpHz: 30,
    rt60: 0.7,
    delayMs: 25,
    delayFb: 0.1,
  },
  skate: {
    ...DEFAULT_ZONE_PARAMS, // スケート詳細：ニュートラル
  },
  shop_past: {
    dry: 0.8,
    wet: 0.3,
    lpHz: 10000,
    hpHz: 60,
    rt60: 1.0,
    delayMs: 35,
    delayFb: 0.15,
  },
};

export function judgeAcousticZone({ areaId, position = { x: 0, y: 0, z: 0 }, year = 2026 } = {}) {
  if (areaId === 'skate') {
    return 'skate';
  }
  if (areaId === 'kaitaku') {
    return 'kaitaku';
  }

  if (areaId === 'shop') {
    // 過去の店舗の最小判定 (year < 1900 の場合は shop_past)
    if (year < 1900) {
      return 'shop_past';
    }

    // [店舗詳細第6章に是正]
    // 1階・2階共用なので y 座標は使わず z 座標帯で判定
    // nokisaki: z >= 0.9
    // doma: -2.0 <= z < 0.9
    // stage: -4.5 <= z < -2.0
    // zashiki: -7.2 <= z < -4.5
    // engawa_garden: z < -7.2
    const z = position?.z ?? 0;
    if (z >= 0.9) {
      return 'nokisaki';
    } else if (z >= -2.0) {
      return 'doma';
    } else if (z >= -4.5) {
      return 'stage';
    } else if (z >= -7.2) {
      return 'zashiki';
    } else {
      return 'engawa_garden';
    }
  }

  // 不明な areaId は 'skate' にフォールバック
  return 'skate';
}

export function getZoneParams(zoneId) {
  const params = ZONE_PARAMS[zoneId] || DEFAULT_ZONE_PARAMS;
  return { ...params };
}
