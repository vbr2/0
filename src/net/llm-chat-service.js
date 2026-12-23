import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { INITIALIZABLE_CONTRACT } from '../remote/initializable-contract.js';
import { attachContracts } from '../remote/operable-base.js';

export class LlmChatService {
  constructor(issueReporter = null, eventBus = null, fetchImpl = globalThis.fetch) {
    this._issueReporter = issueReporter;
    this._eventBus = eventBus;
    this._fetchImpl = fetchImpl;
    this._mode = 'none';
    this._apiKey = null;
    this._modelOverride = '';
    this._defaultModel = 'gemini-2.5-flash';
    this._fallbackHistory = [];
    this._consecutiveFailures = 0;

    attachContracts(this, {
      stableId: 'engine.LlmChatService',
      className: 'LlmChatService',
      systemId: 'engine',
      contracts: [EVENT_SOURCE_CONTRACT, INITIALIZABLE_CONTRACT],
      operations: {
        setMode: {
          params: [{ name: 'mode', type: 'string', required: true }],
          handler: ({ mode }) => this.setMode(mode),
        },
        getCurrentMode: { params: [], handler: () => this.getCurrentMode() },
      },
      snapshot: () => ({
        mode: this._mode,
        fallbackCount: this._fallbackHistory.length,
        hasApiKey: Boolean(this._apiKey),
      }),
      onDispose: () => { this._apiKey = null; },
    });
  }

  initialize() { this._mode = 'none'; }

  setMode(mode) {
    if (!['none', 'local', 'api'].includes(mode)) throw new Error(`Invalid LLM mode: ${mode}`);
    const prev = this._mode;
    this._mode = mode;
    const event = { type: 'engine.llm-mode-changed', sourceId: 'engine.LlmChatService', from: prev, to: mode };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }

  saveApiKey(key) {
    this._apiKey = typeof key === 'string' && key.trim() ? key.trim() : null;
  }

  setModelOverride(modelName) {
    this._modelOverride = typeof modelName === 'string' ? modelName.trim() : '';
  }

  _triggerFallback(reason) {
    this._fallbackHistory.push({ from: this._mode, reason, at: new Date().toISOString() });
    this._mode = 'none'; // APIキーとモデル名指定は消さない
    const event = { type: 'engine.llm-fallback', sourceId: 'engine.LlmChatService', reason };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return { mode: 'none', reply: `LLMフォールバック（${reason}）のため簡易チャットで継続します。` };
  }

  async sendPrompt(prompt) {
    if (this._mode === 'none') {
      return { mode: 'none', reply: `簡易チャット応答（LLMなし）: ${String(prompt ?? '').slice(0, 80)}` };
    }
    if (this._mode === 'api' && this._apiKey && typeof this._fetchImpl === 'function') {
      const model = this._modelOverride || this._defaultModel;
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(this._apiKey)}`;
      try {
        const res = await this._fetchImpl(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: String(prompt ?? '') }] }] }),
        });
        if (!res.ok) {
          this._consecutiveFailures += 1;
          return this._triggerFallback(`API_HTTP_${res.status}`);
        }
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        this._consecutiveFailures = 0;
        return { mode: 'api', reply: text };
      } catch (_err) {
        this._consecutiveFailures += 1;
        return this._triggerFallback('API_NETWORK_ERROR');
      }
    }
    this._consecutiveFailures += 1;
    return this._triggerFallback('RUNTIME_NOT_CONNECTED');
  }

  getCurrentMode() { return this._mode; }
}
