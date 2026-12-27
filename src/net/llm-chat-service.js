import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { INITIALIZABLE_CONTRACT } from '../remote/initializable-contract.js';
import { attachContracts } from '../remote/operable-base.js';
import { judgeGameLlmMode, LocalRuntimeManager } from './local-runtime.js';

export const KNOWN_LLM_MODELS = ['gemini-3.5-flash-lite'];

// 茶道七則意図ID（2026-12-25 22:07 JST Bacon承認により本登録）。旧意図ID 7種はラベルから外しエイリアスなし、既定はguest_care。
const INTENT_RULES = [
  { intent: 'tea_serve', keywords: ['お茶', '一服', '点て', '茶碗', '飲みやすい', '服のよき'] },
  { intent: 'charcoal_place', keywords: ['炭', '湯', '沸く', '釜', '注ぐ'] },
  { intent: 'season_comfort', keywords: ['夏', '冬', '涼し', '暖か', 'うちわ', '火に当'] },
  { intent: 'flower_arrange', keywords: ['花', '野', '活け', '生け', '摘'] },
  { intent: 'early_ready', keywords: ['早め', '刻限', '時計', '急ぐ', '時間'] },
  { intent: 'umbrella_ready', keywords: ['雨', '傘', '降ら', '雨の用意'] },
  { intent: 'guest_care', keywords: ['相客', 'お客様', '皆様', 'こんにちは', 'よろしく', '申し訳', 'ありがとう', '感謝'] },
];

export function classifyIntentByRules(replyText) {
  const text = String(replyText || '');
  for (const rule of INTENT_RULES) {
    if (rule.keywords.some((kw) => text.includes(kw))) return rule.intent;
  }
  return 'guest_care';
}

export function simpleChatReply(prompt) {
  const p = String(prompt || '');
  if (/こんにちは|はじめまして|お辞儀/.test(p)) {
    return { reply: 'こんにちは！お辞儀いたします。今日も楽しく対話しましょう。', setupRequested: false, intent: 'guest_care' };
  }
  if (/ありがとう|サンキュー/.test(p)) {
    return { reply: 'どういたしまして！お役に立てて嬉しいです。', setupRequested: false, intent: 'guest_care' };
  }
  if (/さようなら|バイバイ/.test(p)) {
    return { reply: 'さようなら！またいつでもお声がけくださいね。', setupRequested: false, intent: 'guest_care' };
  }
  if (/ごめん|謝罪|すまない/.test(p)) {
    return { reply: 'いえいえ、気にしないでくださいね。', setupRequested: false, intent: 'guest_care' };
  }
  if (/セットアップ|LLM|AIを使|職人/.test(p)) {
    return { reply: 'セットアップで職人対話モデリングとタイムマシンが使えるようになります。下のセットアップ欄からどうぞ。', setupRequested: true, intent: 'early_ready' };
  }
  if (/助けて|使い方|ヘルプ/.test(p)) {
    return { reply: 'お手伝いですね。チャットで話しかけたり、MIDI演奏や2端末接続を試したりできます。', setupRequested: false, intent: 'guest_care' };
  }
  return { reply: p.trim() ? `なるほど、「${p.slice(0, 60)}」ですね。考えてみます。` : 'こんにちは。何か話しかけてください。', setupRequested: false, intent: 'guest_care' };
}

export function classifyApiFailure(status, { userModel } = {}) {
  if (status === 400 || status === 401) {
    return {
      wroteBack: true,
      reason: `API_HTTP_${status}`,
      notice: 'APIキーが無効です。設定画面から再入力してください。',
    };
  }
  if (status === 403) {
    return {
      wroteBack: true,
      reason: 'API_HTTP_403',
      notice: 'このキーでは利用できません。キー・モデル設定をご確認ください。',
    };
  }
  if (status === 404) {
    const wroteBack = Boolean(userModel);
    return {
      wroteBack,
      reason: 'API_HTTP_404',
      notice: wroteBack
        ? '指定されたモデルが利用できません。モデル名を確認してください（自動切替はしません）。'
        : '指定モデルが見つかりません。既定モデルのため設定更新をお待ちください。',
    };
  }
  if (status === 429) {
    return {
      wroteBack: false,
      reason: 'API_HTTP_429',
      notice: '利用上限（レート制限）に達しました。しばらく時間をおいてください。',
    };
  }
  if (status === 503 || (status >= 500 && status < 600)) {
    return {
      wroteBack: false,
      reason: `API_HTTP_${status}`,
      notice: '一時的にサーバーに応答できません。',
    };
  }
  return {
    wroteBack: false,
    reason: `API_HTTP_${status}`,
    notice: '応答の取得に失敗しました。',
  };
}

export class LlmChatService {
  constructor(issueReporter = null, eventBus = null, fetchImpl = globalThis.fetch, options = {}) {
    this._issueReporter = issueReporter;
    this._eventBus = eventBus;
    this._fetchImpl = fetchImpl;
    this._store = options.store || null;
    this._settings = options.settings || {
      endpoint: 'https://generativelanguage.googleapis.com',
      defaultModel: 'gemini-3.5-flash-lite',
    };
    this._intentClassifier = options.intentClassifier || null;
    this._gameId = options.gameId || 'skate';
    this._localRuntime = options.localRuntime || new LocalRuntimeManager();
    this._knownModels = options.knownModels || KNOWN_LLM_MODELS;

    this._mode = 'none';
    this._apiKey = null;
    this._modelOverride = '';
    this._unlocked = false;
    this._consecutiveFailures = 0;
    this._initialized = false;
    this._initPromise = null;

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
        hasApiKey: Boolean(this._apiKey),
        model: this.getEffectiveModel(),
        modelOverride: this._modelOverride,
        consecutiveFailures: this._consecutiveFailures,
        unlocked: this._unlocked,
        localBundled: false,
      }),
      onDispose: () => {
        this._apiKey = null;
      },
    });

    this._initPromise = this.initialize().catch(() => {});
  }

  async initialize() {
    if (this._initialized) return;
    if (this._initPromise && this._initializing) return this._initPromise;
    this._initializing = true;
    try {
      if (this._store) {
        const prevCrash = await this._store.get('startup_meta', 'llmCrashFlag').catch(() => null);
        this._crashDetected = prevCrash === 'running';
        if (this._crashDetected) { this._mode = 'none'; this._unlocked = false; }
        await this._store.set('startup_meta', 'llmCrashFlag', 'running').catch(() => {});
      }
      if (this._store && typeof this._store.open === 'function') {
        await this._store.open();
      }
      if (this._store) {
        const savedMode = await this._store.get('startup_meta', 'llmMode');
        const savedKey = await this._store.get('system_auth', 'llmApiKey');
        const savedModel = await this._store.get('system_auth', 'llmModelOverride');

        if (typeof savedKey === 'string' && savedKey.trim()) {
          this._apiKey = savedKey.trim();
        }
        if (typeof savedModel === 'string') {
          this._modelOverride = savedModel.trim();
        }

        if (savedMode === 'api' && this._apiKey) {
          this._mode = 'api';
          this._unlocked = true;
        } else if (savedMode === 'local') {
          // local保存は次回local復元を試み、未同梱ならLLMなしへ
          // フォールバックして理由を保持する（配布未決定・判断事項）。
          const act = await this._localRuntime.activate('wllama');
          this._mode = act.ok ? 'local' : 'none';
          this._unlocked = act.ok;
          this._localFallbackNotice = act.ok ? null : act.notice;
        } else {
          this._mode = 'none';
          this._unlocked = false;
        }
      }
    } catch (_err) {
      this._mode = 'none';
      this._unlocked = false;
    } finally {
      await this._store?.set('startup_meta', 'llmCrashFlag', 'clean').catch(() => {});
      this._initialized = true;
      this._initializing = false;
    }
  }

  getEffectiveModel() {
    return this._modelOverride || this._settings.defaultModel || 'gemini-3.5-flash-lite';
  }

  getCurrentMode() {
    return this._mode;
  }

  getState() {
    return {
      mode: this._mode,
      hasApiKey: Boolean(this._apiKey),
      model: this.getEffectiveModel(),
      modelOverride: this._modelOverride,
      consecutiveFailures: this._consecutiveFailures,
      unlocked: this._unlocked,
      localBundled: this._localRuntime.isBundled('wllama'),
      localFallbackNotice: this._localFallbackNotice || null,
      crashDetected: Boolean(this._crashDetected),
    };
  }

  async setMode(mode, gameId = this._gameId) {
    if (!['none', 'local', 'api'].includes(mode)) {
      // 不正値は例外にせずLLMなしへ正規化する
      mode = 'none';
    }
    const restriction = judgeGameLlmMode(gameId, mode);
    if (!restriction.ok) return { ok: false, error: restriction.message, reason: restriction.reason, allowed: restriction.allowed };
    await this._initPromise;

    if (mode === 'api' && !this._apiKey) {
      return { ok: false, error: 'APIキー未設定' };
    }

    if (mode === 'local') {
      const act = await this._localRuntime.activate('wllama');
      if (act.ok) {
        this._mode = 'local'; this._unlocked = true;
        await this._store?.set('startup_meta', 'llmMode', 'local').catch(() => {});
        return { ok: true, mode: 'local' };
      }
      this._localFallbackNotice = act.notice;
      this._mode = 'none';
      this._unlocked = false;
      if (this._store) {
        await this._store.set('startup_meta', 'llmMode', 'none').catch(() => {});
      }
      const prev = this._mode;
      const event = { type: 'engine.llm-mode-changed', sourceId: 'engine.LlmChatService', from: prev, to: 'none' };
      this._emitDirectEvent(event);
      this._eventBus?.publish(event);
      return { ok: true, mode: 'none', notice: 'wllama未同梱のためローカル方式は使用できません。LLMなしで継続します。' };
    }

    const prev = this._mode;
    this._mode = mode;
    this._unlocked = mode === 'api';

    if (this._store) {
      await this._store.set('startup_meta', 'llmMode', mode).catch(() => {});
    }

    const event = { type: 'engine.llm-mode-changed', sourceId: 'engine.LlmChatService', from: prev, to: mode };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);

    return { ok: true, mode };
  }

  async saveApiKey(key) {
    const trimmed = typeof key === 'string' ? key.trim() : '';
    if (!trimmed) return { ok: false, error: 'APIキーが空です（削除は明示操作のみ）' };
    this._apiKey = trimmed;
    if (this._store) {
      await this._store.set('system_auth', 'llmApiKey', this._apiKey).catch(() => {});
    }
    return { ok: true };
  }

  async deleteApiKey() {
    this._apiKey = null;
    if (this._store) {
      await this._store.delete('system_auth', 'llmApiKey').catch(() => {});
    }
  }

  async setModelOverride(name) {
    const trimmed = typeof name === 'string' ? name.trim() : '';
    if (trimmed && !/^[a-zA-Z0-9_\-\.]+$/.test(trimmed)) {
      return { ok: false };
    }
    if (trimmed && !this._knownModels.includes(trimmed)) {
      return { ok: false, error: '存在しないモデル名のため保存できません。', reason: 'UNKNOWN_MODEL' };
    }
    this._modelOverride = trimmed;
    if (this._store) {
      if (this._modelOverride) {
        await this._store.set('system_auth', 'llmModelOverride', this._modelOverride).catch(() => {});
      } else {
        await this._store.delete('system_auth', 'llmModelOverride').catch(() => {});
      }
    }
    return { ok: true };
  }

  async validateApiKey() {
    if (!this._apiKey || typeof this._fetchImpl !== 'function') {
      return { ok: false, status: 0 };
    }
    const endpoint = this._settings.endpoint || 'https://generativelanguage.googleapis.com';
    const model = this.getEffectiveModel();
    const url = `${endpoint}/v1beta/models/${encodeURIComponent(model)}`;
    try {
      const res = await this._fetchImpl(url, {
        method: 'GET',
        headers: { 'x-goog-api-key': this._apiKey },
      });
      if (res.ok) {
        this._unlocked = true;
        return { ok: true, status: res.status };
      }
      return { ok: false, status: res.status };
    } catch (_err) {
      return { ok: false, status: 0 };
    }
  }

  async _triggerFallback(reason, wroteBack, notice, prompt = '') {
    if (wroteBack) {
      this._mode = 'none';
      this._unlocked = false;
      if (this._store) {
        await this._store.set('startup_meta', 'llmMode', 'none').catch(() => {});
      }
    }
    const event = { type: 'engine.llm-fallback', sourceId: 'engine.LlmChatService', reason, wroteBack };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);

    const basic = simpleChatReply(prompt);
    return {
      mode: 'none',
      reply: basic.reply,
      intent: classifyIntentByRules(basic.reply),
      notice: notice || `LLMフォールバック（${reason}）のため簡易チャットで継続します。`,
      setupRequested: basic.setupRequested,
    };
  }

  async _classifyIntent(replyText) {
    if (!this._intentClassifier || typeof this._intentClassifier.classify !== 'function') {
      return classifyIntentByRules(replyText);
    }
    try {
      // tfjs初回読み込み・学習で応答を待たせない（学習は背景で継続）
      const classified = await Promise.race([
        this._intentClassifier.classify(replyText),
        new Promise((resolve) => setTimeout(() => resolve(null), 600)),
      ]);
      return classified || classifyIntentByRules(replyText);
    } catch (_err) {
      return classifyIntentByRules(replyText);
    }
  }

  /** メモリエラー・起動クラッシュ時はLLMなしへ移行して継続する。 */
  async handleMemoryError() {
    return this._triggerFallback('MEMORY_ERROR', true, 'メモリエラーのためLLMなしへ移行し、簡易チャットで継続します。', '');
  }

  async sendPrompt(prompt) {
    await this._initPromise;

    if (this._mode === 'none') {
      const basic = simpleChatReply(prompt);
      const intent = await this._classifyIntent(basic.reply);
      return {
        mode: 'none',
        reply: basic.reply,
        intent,
        setupRequested: basic.setupRequested,
      };
    }

    if (this._mode === 'local') {
      await this.setMode('none');
      return {
        mode: 'none',
        reply: 'wllama未同梱のためローカル方式は使用できません。LLMなしで継続します。',
        notice: 'ローカルLLMは利用できません。',
        setupRequested: false,
        intent: 'guest_care',
      };
    }

    if (this._mode === 'api' && this._apiKey && typeof this._fetchImpl === 'function') {
      const endpoint = this._settings.endpoint || 'https://generativelanguage.googleapis.com';
      const model = this.getEffectiveModel();
      const url = `${endpoint}/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      try {
        const res = await this._fetchImpl(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': this._apiKey,
          },
          body: JSON.stringify({ contents: [{ parts: [{ text: String(prompt ?? '') }] }] }),
        });

        if (!res.ok) {
          this._consecutiveFailures += 1;
          const failureInfo = classifyApiFailure(res.status, { userModel: Boolean(this._modelOverride) });
          if (failureInfo.reason.startsWith('API_HTTP_5')) {
            if (this._consecutiveFailures >= 3) {
              return await this._triggerFallback(failureInfo.reason, true, failureInfo.notice, prompt);
            }
          }
          if (failureInfo.wroteBack) {
            return await this._triggerFallback(failureInfo.reason, true, failureInfo.notice, prompt);
          }
          const basic = simpleChatReply(prompt);
          return {
            mode: 'none',
            reply: basic.reply,
            intent: classifyIntentByRules(basic.reply),
            notice: failureInfo.notice,
            setupRequested: basic.setupRequested,
          };
        }

        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        this._consecutiveFailures = 0;
        this._unlocked = true;

        const intent = await this._classifyIntent(text);

        return {
          mode: 'api',
          reply: text,
          intent,
          setupRequested: false,
        };
      } catch (_err) {
        // 通信例外時はLLMなしへ自動移行し、永続モードも書き戻す
        // （従来は簡易応答だけ返して mode・保存モードが api のまま残った）。
        // HTTP 429・503単発・404既定モデルは分類表どおり書き戻さない。
        this._consecutiveFailures += 1;
        return await this._triggerFallback(
          'API_NETWORK_ERROR', true,
          'オフラインまたは通信例外のためLLMなしへ移行し、簡易チャットで応答します。',
          prompt,
        );
      }
    }

    const basic = simpleChatReply(prompt);
    return {
      mode: 'none',
      reply: basic.reply,
      intent: classifyIntentByRules(basic.reply),
      setupRequested: basic.setupRequested,
    };
  }
}