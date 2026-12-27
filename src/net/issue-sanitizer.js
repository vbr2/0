/**
 * ゲームエンジン要件定義書 第1章1.3節の初期確定値に基づく純粋サニタイザ。
 */
export const ISSUE_ALLOWED_FIELDS = [
  'schema_version',
  'occurred_at',
  'session_token',
  'area_id',
  'phase',
  'app_version',
  'device_class',
  'error_code',
  'message',
  'stack_summary',
  'context_summary',
];

export const ISSUE_FIELD_MAX_LENGTH = {
  schema_version: 8,
  occurred_at: 30,
  session_token: 64,
  area_id: 32,
  phase: 64,
  app_version: 64,
  device_class: 16,
  error_code: 64,
  message: 500,
  stack_summary: 500,
  context_summary: 500,
};

export const ISSUE_TOTAL_MAX_CHARS = 2000;
export const ISSUE_TRUNCATION_ORDER = ['stack_summary', 'context_summary', 'message'];
export const ISSUE_DEDUP_WINDOW_MS = 24 * 60 * 60 * 1000;
export const ISSUE_RATE_LIMIT_PER_MIN = 5;

const ALLOWED_DEVICE_CLASSES = new Set(['high', 'low', 'unknown']);
const CONTROL_CHAR_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;

export function stripControlChars(str) {
  return String(str).replace(CONTROL_CHAR_RE, '');
}

/**
 * 数式注入対策は値そのものを書き換えず（GAS側でRAW文字列書き込み）、
 * 危険な先頭記号かどうかを判定してメタデータ化する。
 */
export function isFormulaPrefix(value) {
  return /^\s*[=+\-@]/.test(String(value));
}

/**
 * 数式注入対策: 先頭が数式開始文字（= + - @、前置空白含む）の記録値は
 * アポストロフィを前置して文字列として無害化する。記録値そのものに
 * 数式先頭文字が残っていた問題の是正（GAS側RAW書込だけに頼らない）。
 */
export function neutralizeFormulaPrefix(value) {
  const str = String(value);
  return isFormulaPrefix(str) ? `'${str}` : str;
}

export function generateSessionToken() {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function sanitizeIssueRecord(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, reason: 'INVALID_INPUT' };
  }

  const out = {};
  for (const field of ISSUE_ALLOWED_FIELDS) {
    if (!(field in raw) || raw[field] === undefined || raw[field] === null) continue;
    const v = raw[field];
    if (typeof v === 'object') continue; // オブジェクト・配列は除去
    const rawStr = stripControlChars(String(v));
    // 形式が固定される項目（版・日時・トークン・エリア・端末区分）以外は
    // 数式先頭文字を無害化してから上限で切る
    const str = ['schema_version', 'occurred_at', 'session_token', 'area_id', 'device_class']
      .includes(field) ? rawStr : neutralizeFormulaPrefix(rawStr);
    const maxLen = ISSUE_FIELD_MAX_LENGTH[field];
    out[field] = str.length > maxLen ? str.slice(0, maxLen) : str;
  }

  if (!out.schema_version) out.schema_version = '1';
  if (!out.occurred_at || !out.session_token || !out.area_id) {
    return { ok: false, reason: 'MISSING_REQUIRED_FIELDS' };
  }
  if (!out.error_code && !out.message) {
    return { ok: false, reason: 'MISSING_ERROR_OR_MESSAGE' };
  }
  if (!/^[a-z0-9_-]{1,32}$/.test(out.area_id)) {
    out.area_id = 'unknown';
  }
  if (out.device_class && !ALLOWED_DEVICE_CLASSES.has(out.device_class)) {
    out.device_class = 'unknown';
  }

  let truncated = false;
  const totalLen = (obj) => Object.values(obj).reduce((sum, s) => sum + String(s).length, 0);

  for (const field of ISSUE_TRUNCATION_ORDER) {
    if (totalLen(out) <= ISSUE_TOTAL_MAX_CHARS) break;
    if (!out[field]) continue;
    const excess = totalLen(out) - ISSUE_TOTAL_MAX_CHARS;
    const current = out[field];
    out[field] = excess >= current.length ? '' : current.slice(0, current.length - excess);
    truncated = true;
  }

  const dedupKey = [
    out.error_code || '',
    out.area_id || '',
    out.phase || '',
    out.app_version || '',
    out.device_class || '',
    out.message || '',
  ].join('\u001F');

  return { ok: true, record: out, truncated, dedupKey };
}
