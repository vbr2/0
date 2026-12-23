import { attachContracts } from '../remote/operable-base.js';

/**
 * 適用・フォールバック結果は呼び出し元 RemoteCodeLoader へ要約として返し、
 * 自ら EventBus へ engine.remote-code-applied / engine.remote-code-fallback を発行しない。
 */
export class RemoteCodeActivator {
  constructor(deps = {}) {
    this._deps = deps; // { classRegistry, eventBus, remoteCommandExecutor, issueTabReporter, analyticsReporter }
    this._mode = 'builtin'; // remote | builtin
    this._fallbackReason = null;

    attachContracts(this, {
      stableId: 'engine.RemoteCodeActivator',
      className: 'RemoteCodeActivator',
      systemId: 'engine',
      contracts: [],
      operations: {
        activateFallback: {
          params: [],
          handler: () => this.activateFallback('MANUAL'),
        },
        isFallback: {
          params: [],
          handler: () => this.isFallback(),
        },
      },
      snapshot: () => ({
        mode: this._mode,
        fallbackReason: this._fallbackReason,
      }),
    });
  }

  activate(code) {
    if (!code || typeof code !== 'object') {
      return this.activateFallback('INVALID_CODE_BUNDLE');
    }
    this._mode = 'remote';
    this._fallbackReason = null;
    return {
      ok: true,
      mode: this._mode,
      appliedVersion: code.version ?? null,
      fallbackReason: null,
    };
  }

  activateFallback(reason = 'UNSPECIFIED') {
    this._mode = 'builtin';
    this._fallbackReason = reason;
    return {
      ok: false,
      mode: this._mode,
      appliedVersion: null,
      fallbackReason: reason,
    };
  }

  isFallback() {
    return this._mode === 'builtin';
  }
}
