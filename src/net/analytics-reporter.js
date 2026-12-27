import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { attachContracts } from '../remote/operable-base.js';

export const ANALYTICS_MAX_BATCH_ROWS = 20;

export class AnalyticsReporter {
  constructor(eventBus = null, sessionToken = null, consentVersion = '1') {
    this._eventBus = eventBus;
    this._sessionToken = sessionToken || '';
    this._consentVersion = consentVersion;
    this._consentGranted = false;
    this._queue = [];

    attachContracts(this, {
      stableId: 'engine.AnalyticsReporter',
      className: 'AnalyticsReporter',
      systemId: 'engine',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {
        setConsent: {
          params: [{ name: 'granted', type: 'boolean', required: true }],
          handler: ({ granted }) => this.setConsent(granted),
        },
        record: {
          params: [
            { name: 'eventType', type: 'string', required: true },
            { name: 'fields', type: 'object', required: false },
          ],
          handler: ({ eventType, fields }) => this.record(eventType, fields),
        },
        flush: {
          params: [],
          handler: () => this.flush(),
        },
      },
      snapshot: () => ({
        consentGranted: this._consentGranted,
        pendingCount: this._queue.length,
      }),
      onDispose: () => {
        this._queue.length = 0;
      },
    });
  }

  setConsent(granted) {
    this._consentGranted = Boolean(granted);
    if (!this._consentGranted) {
      this._queue.length = 0;
    }
    const event = {
      type: 'engine.analytics-consent-changed',
      sourceId: 'engine.AnalyticsReporter',
      granted: this._consentGranted,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }

  record(eventType, fields = {}) {
    if (!this._consentGranted) return false;
    const now = new Date().toISOString();
    this._queue.push({
      schema_version: '1',
      session_token: this._sessionToken,
      consent_version: this._consentVersion,
      device_class: fields.device_class || 'unknown',
      event_type: eventType,
      area_id: fields.area_id || '',
      feature_id: fields.feature_id || '',
      error_code: fields.error_code || '',
      count: Math.max(1, Number(fields.count || 1)),
      metric_name: fields.metric_name || '',
      metric_value: fields.metric_value ?? '',
      period_start: fields.period_start || now,
      period_end: fields.period_end || now,
    });
    return true;
  }

  setSender(sender) { this._sender = sender; }
  async flushAndSend() {
    const { flushed, batch } = this.flush();
    if (!flushed) return { flushed: 0, sent: false };
    if (!this._sender) return { flushed, sent: false, reason: 'NO_SENDER', batch };
    const res = await this._sender('access', batch);
    return { flushed, sent: Boolean(res?.ok), ...res };
  }
  flush() {
    if (!this._consentGranted || this._queue.length === 0) {
      return { flushed: 0, batch: [] };
    }
    const batch = this._queue.splice(0, ANALYTICS_MAX_BATCH_ROWS);
    return { flushed: batch.length, batch };
  }
}
