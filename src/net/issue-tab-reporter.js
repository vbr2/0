import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { attachContracts } from '../remote/operable-base.js';
import {
  ISSUE_DEDUP_WINDOW_MS,
  ISSUE_RATE_LIMIT_PER_MIN,
  generateSessionToken,
  sanitizeIssueRecord,
} from './issue-sanitizer.js';

export class IssueTabReporter {
  constructor(eventBus = null, sessionToken = null) {
    this._eventBus = eventBus;
    this._sessionToken = sessionToken || generateSessionToken();
    this._debugEnabled = false;
    this._dedupMap = new Map(); // dedupKey -> timestampMs
    this._sentTimestamps = [];

    attachContracts(this, {
      stableId: 'engine.IssueTabReporter',
      className: 'IssueTabReporter',
      systemId: 'engine',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {
        setDebugEnabled: {
          params: [{ name: 'enabled', type: 'boolean', required: true }],
          handler: ({ enabled }) => this.setDebugEnabled(enabled),
        },
        reportIssue: {
          params: [{ name: 'fixedFields', type: 'object', required: true }],
          handler: ({ fixedFields }) => this.reportIssue(fixedFields),
        },
      },
      snapshot: () => ({
        debugEnabled: this._debugEnabled,
        recentSentCount: this._sentTimestamps.length,
        dedupCacheSize: this._dedupMap.size,
      }),
      onDispose: () => {
        this._dedupMap.clear();
        this._sentTimestamps.length = 0;
      },
    });
  }

  setSender(sender) { this._sender = sender; }
  async reportAndSend(fixedFields = {}) {
    const res = this.reportIssue(fixedFields);
    if (!res.sent) return res;
    if (!this._sender) return { ...res, delivered: false, reason: 'NO_SENDER' };
    const sent = await this._sender('issue', [res.record]);
    return { ...res, delivered: Boolean(sent?.ok), sendResult: sent };
  }
  getSessionToken() {
    return this._sessionToken;
  }

  setDebugEnabled(enabled) {
    this._debugEnabled = Boolean(enabled);
  }

  reportIssue(fixedFields = {}) {
    const now = Date.now();
    const enriched = {
      schema_version: '1',
      occurred_at: new Date(now).toISOString(),
      session_token: this._sessionToken,
      ...fixedFields,
    };
    const sanitized = sanitizeIssueRecord(enriched);
    if (!sanitized.ok) {
      return { sent: false, reason: sanitized.reason };
    }

    // 24時間重複抑制
    const prev = this._dedupMap.get(sanitized.dedupKey);
    if (prev && now - prev < ISSUE_DEDUP_WINDOW_MS) {
      return { sent: false, reason: 'SUPPRESSED_DUPLICATE' };
    }

    // 1分あたり5件のレート制限
    this._sentTimestamps = this._sentTimestamps.filter((ts) => now - ts < 60000);
    if (this._sentTimestamps.length >= ISSUE_RATE_LIMIT_PER_MIN) {
      return { sent: false, reason: 'SUPPRESSED_RATE_LIMIT' };
    }

    this._dedupMap.set(sanitized.dedupKey, now);
    this._sentTimestamps.push(now);
    const event = {
      type: 'engine.issue-reported',
      sourceId: 'engine.IssueTabReporter',
      areaId: sanitized.record.area_id,
      errorCode: sanitized.record.error_code || null,
      truncated: sanitized.truncated,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return { sent: true, truncated: sanitized.truncated, record: sanitized.record };
  }
}
