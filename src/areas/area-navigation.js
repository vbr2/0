// 純粋関数によるエリア入口・帰還判定モジュール（DOM / 画面非依存）

// [定義元: スケート/開拓/店舗詳細設計書 / 開発用暫定値]
export const ENTRANCES = {
  // 入口座標は設計書未決（スケート詳細第16章）のため開発用暫定値。
  // ハブ配置: 日本建築はリンク北西、しまなみ海道（海峡X26〜156・連続橋X16〜166・中心線Z=+24）はリンク東、道路は南側。
  skate: { id: 'skate', name: 'スケートハブ', position: { x: 0, y: 0, z: 0 }, buildingFromYear: null },
  kaitaku: {
    id: 'kaitaku', name: '開拓エリア（しまなみ海道／飛び石）',
    position: { x: 16, y: 0, z: 24 }, // 連続橋西端（2026-12-24承認モデル）。開拓西境界は東岸X=156
    buildingFromYear: null, // 1999年以降は橋、それ以前は飛び石＋島通過徒歩で全時代入場できる
  },
  shop: {
    id: 'shop', name: '店舗エリア（日本建築）',
    position: { x: -27, y: 0, z: -10 }, // 日本建築の土間入口前（承認モデル配置(-27,0,-14)・正面+Z側）
    // 日本建築の存在開始年1900年（2026-12-24 Bacon承認）
    buildingFromYear: 1900,
  },
};

/**
 * 入場判定を行う
 * @param {Object} param0
 * @param {string} param0.areaId - エリアID ('skate' | 'kaitaku' | 'shop')
 * @param {boolean} param0.published - エリアが公開状態かどうか
 * @param {boolean} param0.devEntry - 開発者入場経路がONかどうか
 * @param {number} param0.year - 現在の年（時代）
 * @returns {{ allowed: boolean, reason: string, message: string }}
 */
export function judgeEntrance({ areaId, published = false, devEntry = false, year = 2026 } = {}) {
  const entrance = ENTRANCES[areaId];
  if (!entrance) {
    return {
      allowed: false,
      reason: 'unknown_area',
      message: '指定されたエリアは存在しません。',
    };
  }

  // 1. 未公開状態の判定（開発者入場経路がOFFの場合に制限）
  // 要点指示書: 「入口判定（未公開優先・時代理由の文言分け）と入場・帰還が動作する。切替OFF時は設計どおり入場停止（『このエリアはまだ公開されていません』）」
  if (!published && !devEntry) {
    return {
      allowed: false,
      reason: 'not_published',
      message: 'このエリアはまだ公開されていません。',
    };
  }

  // 2. 時代理由の判定（建築存在年未満の場合）
  if (entrance.buildingFromYear != null && year < entrance.buildingFromYear) {
    return {
      allowed: false,
      reason: 'era_mismatch',
      message: 'この西暦には日本建築が無いため、店舗へ入場できません。', // スケート詳細12.1節の文言
    };
  }

  return {
    allowed: true,
    reason: 'ok',
    message: '入場を許可します。',
  };
}

/**
 * 帰還判定を行う
 * 要点指示書: 「帰還は公開状態で止めない。」
 * @param {Object} param0
 * @param {string} param0.areaId - 帰還元エリアID
 * @returns {{ allowed: boolean, reason: string, message: string }}
 */
export function judgeReturn({ areaId = 'skate' } = {}) {
  return {
    allowed: true,
    reason: 'ok',
    message: 'ハブ（スケートエリア）への帰還を許可します。',
  };
}
