// 速度・西暦進行の純粋関数モジュール（DOM / 描画非依存）
// [定義元: タイムマシン詳細設計書「速度しきい値と西暦進行の連続対応」初期確定値]
// 滞留判定しきい値 abs(v) < 0.5 m/s は西暦を進行させない。
// 緩速進行帯 0.5 <= abs(v) < 5.0 m/s は 1年/秒（前進で加算・後退で減算）。
// 高速進行帯 abs(v) >= 5.0 m/s は速度超過量に応じて連続増速し上限 50年/秒。
// 到達可能西暦範囲は紀元前3000年〜西暦3000年（[-3000, 3000] クランプ）。
// 目標年指定の遷移フェードは 0.6秒。
export const SPEED_DWELL_MAX_MPS = 0.5; // abs(v) < 0.5 は滞留
export const SPEED_SLOW_MAX_MPS = 5.0; // 0.5 <= abs(v) < 5.0 は緩速帯
export const SLOW_RATE_YEARS_PER_SEC = 1;
export const MAX_RATE_YEARS_PER_SEC = 50;
export const MIN_YEAR = -3000;
export const MAX_YEAR = 3000;
export const PRESENT_YEAR = 2026;
export const TRANSITION_FADE_SEC = 0.6;
// 高速帯で上限50年/秒へ飽和する速度は設計書未決のため開発用暫定値。
export const HIGH_SPEED_SATURATION_MPS = 15.0;

export function clampYear(year) {
  const y = Number(year);
  if (!Number.isFinite(y)) return PRESENT_YEAR;
  return Math.min(MAX_YEAR, Math.max(MIN_YEAR, y));
}

export function classifySpeedBand(speedMps) {
  const absV = Math.abs(Number(speedMps) || 0);
  if (absV < SPEED_DWELL_MAX_MPS) return 'dwell';
  if (absV < SPEED_SLOW_MAX_MPS) return 'slow';
  return 'high';
}

// 車両速度（前進が正・後退が負）から西暦進行率（年/秒）を求める。
export function yearRateForSpeed(speedMps) {
  const v = Number(speedMps) || 0;
  const absV = Math.abs(v);
  if (absV < SPEED_DWELL_MAX_MPS) return 0;
  const sign = v >= 0 ? 1 : -1;
  if (absV < SPEED_SLOW_MAX_MPS) return sign * SLOW_RATE_YEARS_PER_SEC;
  // 高速帯: 5.0m/s の 1年/秒から連続増速し 50年/秒で飽和（境界で不連続にしない）
  const ratio = Math.min(1, (absV - SPEED_SLOW_MAX_MPS)
    / (HIGH_SPEED_SATURATION_MPS - SPEED_SLOW_MAX_MPS));
  return sign * (SLOW_RATE_YEARS_PER_SEC
    + ratio * (MAX_RATE_YEARS_PER_SEC - SLOW_RATE_YEARS_PER_SEC));
}

// 西暦の表示（紀元前・西暦）。年0は紀元前1年として扱う簡易表記。
export function formatYear(year) {
  const y = Math.trunc(clampYear(year));
  if (y < 0) return `紀元前${-y}年`;
  if (y === 0) return '紀元前1年';
  return `西暦${y}年`;
}

// 解錠判定。[定義元: タイムマシン詳細設計書 / スケート詳細12.2節]
// LLMセットアップ完了（llmReady）で解錠。開発者確認モード（devMode）は
// 確認用に解錠扱いとし画面で明示する。現在（2026年）への帰還は
// 解錠状態によらず止めない。過去滞在中にLLMを失っても滞在は継続できる。
export function judgeEraChange({ llmReady = false, devMode = false, currentYear = PRESENT_YEAR, targetYear = null } = {}) {
  const unlocked = Boolean(llmReady);
  const devUnlocked = Boolean(devMode);
  const returningHome = targetYear != null
    && Math.trunc(clampYear(targetYear)) === PRESENT_YEAR
    && Math.trunc(clampYear(currentYear)) !== PRESENT_YEAR;
  const allowed = unlocked || devUnlocked || returningHome;
  return {
    unlocked,
    devUnlocked,
    returningHome,
    allowed,
    reason: allowed ? 'ok' : 'locked',
    message: allowed
      ? (devUnlocked && !unlocked ? '開発者確認モードで解錠扱いです（未公開・確認用）。' : 'タイムマシンは解錠されています。')
      : 'タイムマシンはLLMセットアップ完了で解錠されます。チャットからセットアップしてください（現在への帰還は止めません）。',
  };
}
