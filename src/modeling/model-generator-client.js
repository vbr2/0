import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { attachContracts } from '../remote/operable-base.js';

// 生成の仲介。ModelingManager の同一生産経路へ接続し、
// 依頼はキューで管理して状態（受付・生成中・完了・失敗・中止）を取得できる。
export class ModelGeneratorClient {
  constructor(eventBus = null, manager = null) {
    this._eventBus = eventBus;
    this._manager = manager;
    this._state = 'idle';
    this._seq = 0;
    this._jobs = new Map();
    this._callbacks = new Set();
    this._queue = Promise.resolve();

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

  attachManager(manager) { this._manager = manager; }

  requestGeneration(spec, options = {}) {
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
    const job = {
      jobId, spec, status: 'accepted',
      callMode: options.callMode || 'area',
      craftType: options.craftType || null,
      designDocRefs: options.designDocRefs || [],
      approvalState: 'draft',
      progress: 0,
    };
    this._jobs.set(jobId, job);
    this._state = 'generating';
    // キューで直列実行し、進捗・完了をコールバックで通知する
    this._queue = this._queue.then(async () => {
      if (job.status === 'cancelled') return;
      job.status = 'generating';
      job.progress = 0.5;
      let result;
      if (this._manager) {
        result = await this._manager.produce(spec, options);
      } else {
        result = { ok: false, reason: 'MANAGER_NOT_ATTACHED' };
      }
      if (job.status === 'cancelled') return;
      job.result = result;
      job.status = result.ok ? 'completed' : 'failed';
      job.progress = 1;
      job.approvalState = result.ok ? 'provisional' : 'draft';
      this._state = 'idle';
      for (const cb of this._callbacks) cb(job);
      this._eventBus?.publish({
        type: result.ok ? 'modeling.generation-completed' : 'modeling.generation-failed',
        sourceId: 'modeling.ModelGeneratorClient',
        jobId,
        reason: result.ok ? null : result.reason,
      });
    }).catch((err) => {
      job.status = 'failed';
      job.reason = err?.message || 'GENERATION_ERROR';
      this._state = 'idle';
    });
    return jobId;
  }

  async waitJob(jobId) {
    await this._queue;
    return this._jobs.get(jobId) || null;
  }

  getJobStatus(jobId) {
    return this._jobs.get(jobId)?.status || null;
  }

  getJob(jobId) {
    const job = this._jobs.get(jobId);
    return job ? { ...job } : null;
  }

  cancelJob(jobId) {
    const job = this._jobs.get(jobId);
    if (!job || job.status === 'completed' || job.status === 'failed') return false;
    job.status = 'cancelled';
    return true;
  }

  onGenerationComplete(cb) {
    if (typeof cb !== 'function') return () => {};
    this._callbacks.add(cb);
    return () => this._callbacks.delete(cb);
  }
}
