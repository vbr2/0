// 自前中継（GitHub Pages＋GAS＋スプレッドシート）接続部。
// 外部APIは直接接続を行わず自前中継のみ。LLM APIも中継経由・一括受信。
// APIキーはスプレッドシート専用タブに保管し、ブラウザへキー値を返さず
// ブラウザ側にも保存しない。GASへの全アクセスはログイン必須とし、
// 未ログインでは何も返さず処理も実行しない。
// GAS認証実測（IDトークン検証・CORS・リダイレクト3条件）は許可後の別工程であり、
// 本接続部はログイン必須前提の形までを実装し、実接続はしない。

export const RELAY_KINDS = Object.freeze([
  'llm', 'external-api', 'remote-code', 'issue', 'access', 'health',
]);

export class RelayClient {
  constructor({ endpoint = '', fetchImpl = null, idTokenProvider = null } = {}) {
    this._endpoint = endpoint; // GAS入口URL（キーではない）
    this._fetchImpl = fetchImpl;
    this._idTokenProvider = idTokenProvider; // Google Identity Services等
  }

  get configured() { return Boolean(this._endpoint); }

  async hasLogin() { return Boolean(await this._idToken()); }

  async _idToken() {
    if (typeof this._idTokenProvider !== 'function') return null;
    try { return await this._idTokenProvider(); } catch { return null; }
  }

  // 中継リクエストの組み立て。APIキー項目は決して含めない。
  buildRequest(kind, payload = {}, idToken = null) {
    if (!RELAY_KINDS.includes(kind)) throw new Error(`UNKNOWN_RELAY_KIND:${kind}`);
    const body = { kind, payload };
    // キーらしい項目が混入していたら送らずに落とす（秘密送信禁止）。
    const scrub = (obj) => {
      if (!obj || typeof obj !== 'object') return obj;
      for (const key of Object.keys(obj)) {
        if (/api[-_]?key|secret|password/i.test(key)) delete obj[key];
        else scrub(obj[key]);
      }
      return obj;
    };
    scrub(body.payload);
    return {
      url: this._endpoint, method: 'POST',
      headers: { 'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}) },
      body: JSON.stringify(body),
    };
  }

  // 未ログインでは何も送らず何も返さない。実接続は認証実測後の別工程のため、
  // 接続先未設定・トークンなしでは送信しない。
  async send(kind, payload = {}) {
    if (!this._endpoint) {
      return { ok: false, reason: 'relay_not_configured', sent: false,
        message: '自前中継が未設定です。直接接続は行いません。' };
    }
    const idToken = await this._idToken();
    if (!idToken) {
      return { ok: false, reason: 'login_required', sent: false,
        message: 'GASへのアクセスはログイン必須です。未ログインでは何も返しません。' };
    }
    if (typeof this._fetchImpl !== 'function') {
      return { ok: false, reason: 'relay_unavailable', sent: false };
    }
    const request = this.buildRequest(kind, payload, idToken);
    const res = await this._fetchImpl(request.url, {
      method: request.method, headers: request.headers, body: request.body,
    });
    if (!res.ok) return { ok: false, reason: `RELAY_HTTP_${res.status}`, sent: true, status: res.status };
    const data = await res.json().catch(() => null);
    return { ok: true, sent: true, data };
  }

  getState() {
    return { configured: this.configured, loginRequired: true,
      directConnection: false, apiKeyInBrowser: false, kinds: [...RELAY_KINDS] };
  }
}
