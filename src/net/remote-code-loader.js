import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { START_STOP_CONTRACT } from '../remote/start-stop-contract.js';
import { attachContracts } from '../remote/operable-base.js';

/**
 * 調整役: Fetcher -> SignatureVerifier -> VersionManager -> Activator を順に呼び出し、
 * 結果確定後に engine.remote-code-applied または engine.remote-code-fallback を
 * EventBus へ1件だけ発行する唯一の発行元。
 */
export class RemoteCodeLoader {
  constructor(fetcher, verifier, versionManager, activator, eventBus) {
    this._fetcher = fetcher;
    this._verifier = verifier;
    this._versionManager = versionManager;
    this._activator = activator;
    this._eventBus = eventBus;
    this._appliedVersion = null;
    this._running = false;

    attachContracts(this, {
      stableId: 'engine.RemoteCodeLoader',
      className: 'RemoteCodeLoader',
      systemId: 'engine',
      contracts: [EVENT_SOURCE_CONTRACT, START_STOP_CONTRACT],
      operations: {
        loadOnStartup: {
          params: [],
          handler: () => this.loadOnStartup(),
        },
        getAppliedVersion: {
          params: [],
          handler: () => this.getAppliedVersion(),
        },
        isFallback: {
          params: [],
          handler: () => this.isFallback(),
        },
      },
      snapshot: () => ({
        appliedVersion: this._appliedVersion,
        isFallback: this.isFallback(),
        running: this._running,
      }),
    });
  }

  start() {
    this._running = true;
  }

  stop() {
    this._running = false;
  }

  getAppliedVersion() {
    return this._appliedVersion;
  }

  isFallback() {
    return this._activator.isFallback();
  }

  async loadOnStartup() {
    const fetchResult = await this._fetcher.fetchCode();
    if (!fetchResult.ok || fetchResult.payloads.length === 0) {
      const fb = this._activator.activateFallback(fetchResult.reason || 'EMPTY_PAYLOAD');
      this._appliedVersion = null;
      const event = {
        type: 'engine.remote-code-fallback',
        sourceId: 'engine.RemoteCodeLoader',
        reason: fb.fallbackReason,
      };
      this._emitDirectEvent(event);
      this._eventBus?.publish(event);
      return event;
    }

    const accepted = [];
    for (const payload of fetchResult.payloads) {
      const verifyResult = await this._verifier.verify(payload);
      if (!verifyResult.ok) {
        if (verifyResult.reason === 'KEY_REVOKED') {
          this._versionManager.evictCachedCode(payload.code_id);
        }
        const fb = this._activator.activateFallback(verifyResult.reason);
        this._appliedVersion = null;
        const event = {
          type: 'engine.remote-code-fallback',
          sourceId: 'engine.RemoteCodeLoader',
          reason: fb.fallbackReason,
        };
        this._emitDirectEvent(event);
        this._eventBus?.publish(event);
        return event;
      }

      const judgement = this._versionManager.judgeVersion(
        payload.code_id,
        verifyResult.generation,
        Number(payload.version),
        verifyResult.digest,
      );
      if (!judgement.accepted) {
        const fb = this._activator.activateFallback(judgement.reason);
        this._appliedVersion = null;
        const event = {
          type: 'engine.remote-code-fallback',
          sourceId: 'engine.RemoteCodeLoader',
          reason: fb.fallbackReason,
        };
        this._emitDirectEvent(event);
        this._eventBus?.publish(event);
        return event;
      }

      if (payload.disabled) {
        this._versionManager.evictCachedCode(payload.code_id);
        this._versionManager.recordApplied(
          payload.code_id,
          verifyResult.generation,
          Number(payload.version),
          verifyResult.digest,
        );
        const fb = this._activator.activateFallback('REMOTE_CODE_DISABLED');
        this._appliedVersion = Number(payload.version);
        const event = {
          type: 'engine.remote-code-fallback',
          sourceId: 'engine.RemoteCodeLoader',
          reason: fb.fallbackReason,
        };
        this._emitDirectEvent(event);
        this._eventBus?.publish(event);
        return event;
      }

      this._versionManager.recordApplied(
        payload.code_id,
        verifyResult.generation,
        Number(payload.version),
        verifyResult.digest,
      );
      this._versionManager.cacheVerifiedCode(
        payload.code_id,
        verifyResult.generation,
        Number(payload.version),
        payload.body,
      );
      accepted.push(payload);
    }

    const latestVersion = accepted[accepted.length - 1]?.version ?? 1;
    const summary = this._activator.activate({ version: latestVersion, items: accepted });
    this._appliedVersion = summary.appliedVersion;
    const event = {
      type: summary.ok ? 'engine.remote-code-applied' : 'engine.remote-code-fallback',
      sourceId: 'engine.RemoteCodeLoader',
      version: this._appliedVersion,
      reason: summary.fallbackReason,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
    return event;
  }
}
