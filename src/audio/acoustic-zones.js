// 純粋関数による音響ゾーン定義・判定・パラメータ取得モジュール（DOM / WebAudio不使用）

export const ACOUSTIC_ZONE_IDS = [
  'nokisaki',
  'doma',
  'stage',
  'zashiki',
  'engawa_garden',
  'courtyard',
  'balcony',
  'kaitaku',
  'skate',
  'shop_past'
];


// ゾーン表示名（店舗データベース設計書: 各ゾーンに label を保持する）
export const ZONE_LABELS = {
  nokisaki: '軒先', doma: '土間', stage: '舞台', zashiki: '座敷',
  engawa_garden: '縁側・日本庭園', courtyard: '中庭', balcony: 'ベランダ',
  kaitaku: '開拓', skate: 'スケートリンク', shop_past: '過去の店舗',
};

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

// 10ゾーン分の特性値（店舗7・計10。courtyard・balconyは店舗内部要件定義書第4章・第20章の初期確定値、2026-12-25承認）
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
  courtyard: {
    // 中庭: 板塀と壁に囲まれた半屋外。反射は残るが屋根がなく高域は抜ける
    dry: 0.9,
    wet: 0.2,
    lpHz: 16000,
    hpHz: 30,
    rt60: 0.7,
    delayMs: 25,
    delayFb: 0.1,
  },
  balcony: {
    // ベランダ: 屋根なし開放で日本庭園へ開く。ほぼドライ
    dry: 0.95,
    wet: 0.08,
    lpHz: 19000,
    hpHz: 25,
    rt60: 0.45,
    delayMs: 12,
    delayFb: 0.02,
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

    // [定義元: 店舗内部要件定義書第4章・第20章（承認平面、X・Z・Y領域判定、1階・2階共用）]
    // balcony: Y>=2.0 かつ Z<-17.70（ベランダ床Y=+3.35）
    // courtyard: |X|>3.60 かつ -11.00<=Z<-5.00（左右中庭）
    // nokisaki: Z>=+0.90 / stage: X>+1.20（平面図左側、第13章左右反転） かつ -5.00<=Z<-0.80 かつ Y<2.0
    // doma: Z>=-5.00 / zashiki: -17.70<=Z<-5.00 / engawa_garden: Z<-17.70（後廊下1階・庭園側）
    const x = position?.x ?? 0;
    const y = position?.y ?? 0;
    const z = position?.z ?? 0;
    if (y >= 2.0 && z < -17.70) {
      return 'balcony';
    } else if (Math.abs(x) > 3.60 && z >= -11.00 && z < -5.00) {
      return 'courtyard';
    } else if (z >= 0.90) {
      return 'nokisaki';
    } else if (x > 1.20 && z >= -5.00 && z < -0.80 && y < 2.0) {
      return 'stage';
    } else if (z >= -5.00) {
      return 'doma';
    } else if (z >= -17.70) {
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
  return { label: ZONE_LABELS[zoneId] || zoneId, ...params };
}
