import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { attachContracts } from '../remote/operable-base.js';

export class ModelGeneratorClient {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._state = 'idle';
    this._seq = 0;
    this._jobs = new Map();
    this._callbacks = new Set();

    attachContracts(this, {
      stableId: 'modeling.ModelGeneratorClient',
      className: 'ModelGeneratorClient',
      systemId: 'modeling',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {
        requestGeneration: {
          params: [{ name: 'spec', type: 'object', required: true }],
          handler: ({ spec }) => this.requestGeneration(spec),
        },
        cancelJob: {
          params: [{ name: 'jobId', type: 'string', required: true }],
          handler: ({ jobId }) => this.cancelJob(jobId),
        },
      },
      snapshot: () => ({ state: this._state, jobCount: this._jobs.size }),
      onDispose: () => {
        this._jobs.clear();
        this._callbacks.clear();
      },
    });
  }

  requestGeneration(spec) {
    if (!spec || typeof spec !== 'object') {
      this._eventBus?.publish({
        type: 'modeling.generation-failed',
        sourceId: 'modeling.ModelGeneratorClient',
        reason: 'INVALID_SPEC',
      });
      return null;
    }
    this._seq += 1;
    const jobId = `job-${this._seq}`;
    const job = { jobId, spec, status: 'completed' };
    this._jobs.set(jobId, job);
    this._state = 'idle';
    for (const cb of this._callbacks) cb(job);
    this._eventBus?.publish({
      type: 'modeling.generation-completed',
      sourceId: 'modeling.ModelGeneratorClient',
      jobId,
      spec,
    });
    return jobId;
  }

  getJobStatus(jobId) {
    return this._jobs.get(jobId)?.status || null;
  }

  cancelJob(jobId) {
    const job = this._jobs.get(jobId);
    if (!job) return false;
    job.status = 'cancelled';
    return true;
  }

  onGenerationComplete(cb) {
    if (typeof cb !== 'function') return () => {};
    this._callbacks.add(cb);
    return () => this._callbacks.delete(cb);
  }
}
