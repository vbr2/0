import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { INITIALIZABLE_CONTRACT } from '../remote/initializable-contract.js';
import { attachContracts } from '../remote/operable-base.js';
import { judgeGameLlmMode, LocalRuntimeManager } from './local-runtime.js';
import { LocalAssetLoader } from './local-asset-loader.js';
import { LocalModelStore } from './local-model-store.js';
import { createWllamaRuntime } from './wllama-runtime.js';

export const KNOWN_LLM_MODELS = ['gemini-3.5-flash-lite'];

// ローカルLLMモデル定義。実測bytes／SHA-256は資産マニフェスト
// （src/config/local-runtime-assets.json）と一致させる（テストで照合）。
export const LOCAL_LLM_MODELS = [
  { id: 'qwen2.5-0.5b-instruct-q4_k_m', rank: 'high', repo: 'Qwen/Qwen2.5-0.5B-Instruct-GGUF',
    file: 'qwen2.5-0.5b-instruct-q4_k_m.gguf', revision: '9217f5db79a29953eb74d5343926648285ec7e67',
    bytes: 491400032, sha256: '74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db',
    license: 'Apache-2.0', displayName: 'Qwen2.5-0.5B-Instruct (Q4_K_M)' },
  { id: 'smollm2-360m-instruct-q8_0', rank: 'mid', repo: 'HuggingFaceTB/SmolLM2-360M-Instruct-GGUF',
    file: 'smollm2-360m-instruct-q8_0.gguf', revision: '593b5a2e04c8f3e4ee880263f93e0bd2901ad47f',
    bytes: 386404992, sha256: '48ab3034d0dd401fbc721eb1df3217902fee7dab9078992d66431f09b7750201',
    license: 'Apache-2.0', displayName: 'SmolLM2-360M-Instruct (Q8_0)' },
];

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
    this._localModels = options.localModels || LOCAL_LLM_MODELS;
    this._localModelId = options.localModelId || this._localModels[0].id;
    this._localModelStore = options.localModelStore || new LocalModelStore();
    this._assetLoader = options.assetLoader || new LocalAssetLoader();
    this._wllamaFactory = options.wllamaFactory || createWllamaRuntime;
    this._localModelAcquired = false;
    this._localWorkerTerminated = false;
    if (!this._localRuntime.hasLoader('wllama')) {
      this._localRuntime.setLoader('wllama', async () => {
        const model = this.getLocalModel();
        const modelFile = await this._localModelStore.verifiedModelFile(model);
        return this._wllamaFactory({ assetLoader: this._assetLoader, modelFile });
      });
    }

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
        localBundled: this._localRuntime.isBundled('wllama'),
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
          // 次回引き継ぎ: 保存済みlocalはキャッシュ再照合が成功した場合のみ
          // localで開始する。未取得・照合失敗時は外部取得せずLLMなし＋案内とし、
          // 保存モードは書き戻さない（再セットアップで復帰できる）。
          const savedModelId = await this._store.get('startup_meta', 'localModelId').catch(() => null);
          if (savedModelId && this._localModels.some((m) => m.id === savedModelId)) {
            this._localModelId = savedModelId;
          }
          const act = await this._localRuntime.activate('wllama');
          this._mode = act.ok ? 'local' : 'none';
          this._unlocked = act.ok;
          this._localModelAcquired = act.ok;
          this._localFallbackNotice = act.ok ? null
            : (act.notice || '保存済みローカルモデルを利用できません。セットアップから再取得してください。LLMなしで継続します。');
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
      localModelId: this._localModelId,
      localModelAcquired: this._localModelAcquired,
      localWorkerTerminated: this._localWorkerTerminated,
      localFallbackNotice: this._localFallbackNotice || null,
      crashDetected: Boolean(this._crashDetected),
    };
  }

  getLocalModel(modelId = this._localModelId) {
    return this._localModels.find((m) => m.id === modelId) || this._localModels[0];
  }

  /** セットアップ画面向けのローカルモデル情報（同意表示用）。 */
  async getLocalModelInfo() {
    const model = this.getLocalModel();
    const cached = await this._localModelStore.cachedModel().catch(() => null);
    return {
      model,
      acquired: cached?.modelId === model.id,
      cachedModelId: cached?.modelId || null,
      workerTerminated: this._localWorkerTerminated,
    };
  }

  /**
   * ローカルLLMセットアップ（ステップ3完了相当）。
   * 同意・容量確認・SHA-256検証を経てモデルを確保し、完了後は
   * Workerを終了して「取得済み」状態にする。保存方式は次回起動へ反映する。
   */
  async prepareLocal({ consent = false, confirmDelete = false, onProgress = null, modelId = null } = {}) {
    if (modelId && this._localModels.some((m) => m.id === modelId)) this._localModelId = modelId;
    const model = this.getLocalModel();
    try {
      const ensured = await this._localModelStore.ensureModel(model, { consent, confirmDelete, onProgress });
      // セットアップ完了後はWorkerを終了する（生成時に改めて遅延ロード）
      await this._localRuntime.release('wllama');
      this._localModelAcquired = true;
      this._localWorkerTerminated = true;
      this._localFallbackNotice = null;
      this._mode = 'local';
      this._unlocked = true;
      await this._store?.set('startup_meta', 'llmMode', 'local').catch(() => {});
      await this._store?.set('startup_meta', 'localModelId', model.id).catch(() => {});
      const event = { type: 'engine.llm-mode-changed', sourceId: 'engine.LlmChatService', from: 'none', to: 'local' };
      this._emitDirectEvent(event);
      this._eventBus?.publish(event);
      return { ok: true, mode: 'local', acquired: true, source: ensured.source, workerTerminated: true,
        notice: `ローカルLLMモデル「${model.displayName}」を取得済みです。` };
    } catch (err) {
      this._localFallbackNotice = err?.notice || 'ローカルLLMのセットアップに失敗しました。LLMなしで継続します。';
      return { ok: false, mode: this._mode, reason: err?.reason || 'LOCAL_SETUP_FAILED',
        error: this._localFallbackNotice, notice: this._localFallbackNotice };
    }
  }

  async deleteLocalModel() {
    await this._localRuntime.release('wllama');
    const result = await this._localModelStore.deleteCached();
    this._localModelAcquired = false;
    if (this._mode === 'local') {
      this._mode = 'none';
      this._unlocked = false;
      await this._store?.set('startup_meta', 'llmMode', 'none').catch(() => {});
    }
    return result;
  }

  async setMode(mode, gameId = this._gameId, options = {}) {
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
      if (options.consent) {
        const prepared = await this.prepareLocal(options);
        if (!prepared.ok) return prepared;
      }
      const act = await this._localRuntime.activate('wllama');
      if (act.ok) {
        const prev = this._mode;
        this._mode = 'local'; this._unlocked = true;
        this._localModelAcquired = true;
        this._localWorkerTerminated = false;
        this._localFallbackNotice = null;
        await this._store?.set('startup_meta', 'llmMode', 'local').catch(() => {});
        await this._store?.set('startup_meta', 'localModelId', this._localModelId).catch(() => {});
        const event = { type: 'engine.llm-mode-changed', sourceId: 'engine.LlmChatService', from: prev, to: 'local' };
        this._emitDirectEvent(event);
        this._eventBus?.publish(event);
        return { ok: true, mode: 'local' };
      }
      // 同意なし未取得・容量不足・検証失敗などはLLMなしで継続し案内する。
      // 保存モードの書き戻しは恒常的失敗（検証失敗・初期化失敗）の場合のみ。
      this._localFallbackNotice = act.notice;
      this._mode = 'none';
      this._unlocked = false;
      const permanent = ['HASH_MISMATCH', 'SIZE_MISMATCH', 'CACHE_HASH_MISMATCH', 'WLLAMA_LOAD_FAILED', 'ASSET_VERIFICATION_FAILED'].includes(act.reason);
      if (permanent && this._store) {
        await this._store.set('startup_meta', 'llmMode', 'none').catch(() => {});
      }
      return { ok: false, mode: 'none', reason: act.reason, error: act.notice, notice: act.notice };
    }

    // local以外へ切り替える場合はwllama／MediaPipeを解放する（同時ロード禁止）
    await this._localRuntime.release('wllama');
    await this._localRuntime.release('mediapipe');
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

  async _sendLocalPrompt(prompt) {
    // 遅延検知時は次回送信前にWorkerソフト再初期化する（TI-S-I04）
    await this._localRuntime.consumePendingSoftReinit().catch(() => {});
    if (!this._localRuntime.isActive('wllama')) {
      const act = await this._localRuntime.activate('wllama');
      if (!act.ok) {
        return this._triggerFallback(act.reason || 'LOCAL_UNAVAILABLE', true,
          act.notice || 'ローカルLLMを利用できません。LLMなしで継続します。', prompt);
      }
      this._localWorkerTerminated = false;
    }
    const handle = this._localRuntime.handle;
    try {
      const generated = await handle.generate([
        { role: 'system', content: 'あなたは店舗の案内役です。日本語で短く丁寧に答えてください。' },
        { role: 'user', content: String(prompt ?? '') },
      ], { onToken: () => this._localRuntime.noteToken() });
      const judged = this._localRuntime.noteGeneration({
        ttftMs: generated.ttftMs, totalMs: generated.totalMs,
      });
      const reply = (generated.text || '').trim()
        || 'すみません、うまく答えられませんでした。もう一度話しかけてください。';
      const intent = await this._classifyIntent(reply);
      return {
        mode: 'local',
        reply,
        intent,
        setupRequested: false,
        latency: { ttftMs: generated.ttftMs, totalMs: generated.totalMs, stalled: judged.stalled },
        notice: judged.stalled ? '応答が遅いため、次回送信前にローカルLLMを再初期化します。' : undefined,
      };
    } catch (_err) {
      // 生成失敗・メモリエラーはLLMなしへ移行し保存モードを書き戻す（設計書5.5節）
      await this._localRuntime.release('wllama').catch(() => {});
      return this._triggerFallback('LOCAL_GENERATION_FAILED', true,
        'ローカルLLMの生成に失敗したためLLMなしへ移行し、簡易チャットで継続します。', prompt);
    }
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
      return this._sendLocalPrompt(prompt);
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