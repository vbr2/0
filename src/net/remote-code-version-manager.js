import { attachContracts } from '../remote/operable-base.js';

export class RemoteCodeVersionManager {
  constructor() {
    this._maxApplied = new Map(); // codeId -> { generation, version, digest }
    this._cache = new Map(); // codeId -> { generation, version, code }

    attachContracts(this, {
      stableId: 'engine.RemoteCodeVersionManager',
      className: 'RemoteCodeVersionManager',
      systemId: 'engine',
      contracts: [],
      operations: {
        judgeVersion: {
          params: [
            { name: 'codeId', type: 'string', required: true },
            { name: 'generation', type: 'number', required: true },
            { name: 'version', type: 'number', required: true },
            { name: 'digest', type: 'string', required: true },
          ],
          handler: ({ codeId, generation, version, digest }) =>
            this.judgeVersion(codeId, generation, version, digest),
        },
        getMaxAppliedVersion: {
          params: [{ name: 'codeId', type: 'string', required: true }],
          handler: ({ codeId }) => this.getMaxAppliedVersion(codeId),
        },
      },
      snapshot: () => ({
        trackedCodeIds: Array.from(this._maxApplied.keys()),
        cachedCount: this._cache.size,
      }),
    });
  }

  judgeVersion(codeId, generation, version, digest) {
    const current = this._maxApplied.get(codeId);
    if (!current) return { accepted: true, reason: 'INITIAL' };

    if (generation > current.generation) {
      return { accepted: true, reason: 'HIGHER_GENERATION' };
    }
    if (generation < current.generation) {
      return { accepted: false, reason: 'LOWER_GENERATION' };
    }
    if (version > current.version) {
      return { accepted: true, reason: 'HIGHER_VERSION' };
    }
    if (version < current.version) {
      return { accepted: false, reason: 'LOWER_VERSION' };
    }
    if (digest !== current.digest) {
      return { accepted: false, reason: 'SAME_VERSION_DIFFERENT_DIGEST' };
    }
    return { accepted: true, reason: 'SAME_VERSION_IDENTICAL' };
  }

  recordApplied(codeId, generation, version, digest) {
    this._maxApplied.set(codeId, { generation, version, digest });
  }

  cacheVerifiedCode(codeId, generation, version, code) {
    this._cache.set(codeId, { generation, version, code });
  }

  getCachedCode(codeId) {
    return this._cache.get(codeId) || null;
  }

  evictCachedCode(codeId) {
    this._cache.delete(codeId);
  }

  getMaxAppliedVersion(codeId) {
    return this._maxApplied.get(codeId) || null;
  }
}
