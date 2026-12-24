import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { INITIALIZABLE_CONTRACT } from '../remote/initializable-contract.js';
import { START_STOP_CONTRACT } from '../remote/start-stop-contract.js';
import { attachContracts } from '../remote/operable-base.js';
import {
  clampYear, yearRateForSpeed, classifySpeedBand, judgeEraChange,
  PRESENT_YEAR, TRANSITION_FADE_SEC,
} from './time-travel-rules.js';
import { VehicleController } from './vehicle-controller.js';

// タイムマシン系統のサービス（独立エリアではなく BaseArea を継承しない）。
// 現在西暦の保持・変更通知、車両状態のローカル管理、時代遷移を担う。
// 速度・西暦進行の数値はタイムマシン詳細設計書が定義元
// （time-travel-rules.js）。同期対象は現在西暦のみで、車両位置・速度は
// 同期対象外。時代変更はハブのスポーツカー速度でのみ行い、
// LLMセットアップ完了で解錠される（開発者確認モードは確認用の解錠扱い）。
export class TimeMachineService {
  constructor(eventBus = null, initialYear = PRESENT_YEAR) {
    this._eventBus = eventBus;
    this._exactYear = clampYear(initialYear);
    this._currentYear = Math.trunc(this._exactYear);
    this._yearListeners = new Set();
    this._running = false;
    this._vehicle = new VehicleController();
    this._vehicle.setBridgeAvailable(this._currentYear >= 1999); // しまなみ連続橋の存在開始年
    this._llmReady = false;
    this._devMode = false;
    this._targetYear = null;
    this._fadeRemainingSec = 0;
    this._lastMessage = '';

    attachContracts(this, {
      stableId: 'timemachine.TimeMachineService',
      className: 'TimeMachineService',
      systemId: 'timemachine',
      contracts: [EVENT_SOURCE_CONTRACT, INITIALIZABLE_CONTRACT, START_STOP_CONTRACT],
      operations: {
        getCurrentYear: { params: [], handler: () => this.getCurrentYear() },
        setCurrentYear: {
          params: [{ name: 'year', type: 'number', required: true }],
          handler: ({ year }) => this.setCurrentYear(year),
        },
        updateLocalVehicle: {
          params: [{ name: 'input', type: 'object', required: false }],
          handler: ({ input } = {}) => this.updateLocalVehicle(input),
        },
      },
      // 車両位置・速度の生値は同期対象外のため snapshot に含めない
      snapshot: () => ({
        currentYear: this._currentYear,
        running: this._running,
        unlocked: this._llmReady,
        devMode: this._devMode,
        targetYear: this._targetYear,
      }),
      onDispose: () => this._yearListeners.clear(),
    });
  }

  initialize() {}
  start() { this._running = true; }
  stop() { this._running = false; this._vehicle.stop(); }

  getCurrentYear() { return this._currentYear; }

  onYearChange(listener) {
    if (typeof listener !== 'function') return () => {};
    this._yearListeners.add(listener);
    return () => this._yearListeners.delete(listener);
  }

  setUnlockState({ llmReady = false, devMode = false } = {}) {
    this._llmReady = Boolean(llmReady);
    this._devMode = Boolean(devMode);
    return this.getUnlockState();
  }

  getUnlockState(targetYear = null) {
    return judgeEraChange({
      llmReady: this._llmReady,
      devMode: this._devMode,
      currentYear: this._currentYear,
      targetYear,
    });
  }

  // 目標年指定。自動制御で走って到達し、到着時に減速停止して
  // 0.6秒フェードで時代パラメータセットを差し替える（詳細設計書）。
  setTargetYear(year) {
    const target = Math.trunc(clampYear(year));
    const verdict = this.getUnlockState(target);
    if (!verdict.allowed) {
      this._lastMessage = verdict.message;
      return { ok: false, reason: verdict.reason, message: verdict.message };
    }
    this._targetYear = target;
    this._lastMessage = '';
    return { ok: true, targetYear: target };
  }

  returnToPresent() {
    // 現在への帰還は解錠状態によらず止めない
    this._targetYear = PRESENT_YEAR;
    return { ok: true, targetYear: PRESENT_YEAR };
  }

  // 車両入力と時間経過で西暦を進行させる。
  // input: { throttle, brake } または旧形式 { speed }（直接速度指定）。
  updateLocalVehicle(input = {}, dtSec = 0.1) {
    const dt = Math.min(0.25, Math.max(0, Number(dtSec) || 0));
    let throttle = Number(input.throttle) || 0;
    let brake = Boolean(input.brake);

    if (this._targetYear != null) {
      const diff = this._targetYear - this._exactYear;
      if (Math.abs(diff) < 0.5) {
        this._exactYear = this._targetYear;
        this._targetYear = null;
        this._vehicle.stop();
        this._fadeRemainingSec = TRANSITION_FADE_SEC;
        this._commitYear(true);
      } else {
        const desiredRate = Math.max(1, Math.min(50, Math.abs(diff) / 2));
        const desiredSpeed = desiredRate <= 1 ? 2 : 5 + (desiredRate - 1) / 49 * 10;
        const dir = Math.sign(diff);
        throttle = this._vehicle.speed * dir < desiredSpeed ? dir : 0;
        brake = this._vehicle.speed * dir > desiredSpeed + 2;
      }
    }

    if (input.speed != null && this._targetYear == null) {
      this._vehicle.speed = Number(input.speed) || 0;
      if (dt > 0) this._vehicle.updateDoors(dt);
    } else if (dt > 0) {
      this._vehicle.update(dt, { throttle, brake, steer: input.steer });
    }

    const speed = this._vehicle.speed;
    const rate = yearRateForSpeed(speed);
    if (rate !== 0 && dt > 0) {
      const nextExact = clampYear(this._exactYear + rate * dt);
      const verdict = this.getUnlockState(Math.trunc(nextExact));
      const movingHome = Math.abs(nextExact - PRESENT_YEAR) < Math.abs(this._exactYear - PRESENT_YEAR);
      if (verdict.allowed || movingHome) {
        this._exactYear = nextExact;
        this._commitYear(false);
      } else {
        this._lastMessage = verdict.message;
        this._vehicle.stop();
      }
    }
    if (this._fadeRemainingSec > 0) {
      this._fadeRemainingSec = Math.max(0, this._fadeRemainingSec - dt);
    }
    return this.getVehicleState();
  }

  update(deltaTime) { return this.updateLocalVehicle({}, deltaTime); }

  // バタフライドア開閉（停車時のみ開く。発進時は自動閉鎖後に発進）。
  toggleDoors() {
    const res = this._vehicle.toggleDoors();
    this._lastMessage = res.ok ? '' : res.message;
    return res;
  }

  setDoorTarget(open, side = 'both') {
    const res = this._vehicle.setDoorTarget(open, side);
    this._lastMessage = res.ok ? '' : res.message;
    return res;
  }

  _commitYear(force) {
    const nextYear = Math.trunc(clampYear(this._exactYear));
    const prevYear = this._currentYear;
    this._currentYear = nextYear;
    this._vehicle.setBridgeAvailable(nextYear >= 1999);
    if (nextYear === prevYear && !force) return;
    for (const l of this._yearListeners) l(nextYear, prevYear);
    const e1 = {
      type: 'timemachine.year-changed',
      sourceId: 'timemachine.TimeMachineService',
      prevYear,
      year: nextYear,
    };
    this._emitDirectEvent(e1);
    this._eventBus?.publish(e1);
    if (force) {
      this._eventBus?.publish({
        type: 'timemachine.era-transition-completed',
        sourceId: 'timemachine.TimeMachineService',
        year: nextYear,
      });
    }
  }

  setCurrentYear(year) {
    this._exactYear = clampYear(year);
    this._commitYear(true);
    return this._currentYear;
  }

  getVehicleState() {
    const v = this._vehicle.getState();
    return {
      ...v,
      speedBand: classifySpeedBand(v.speedMps),
      yearRate: yearRateForSpeed(v.speedMps),
      currentYear: this._currentYear,
      exactYear: this._exactYear,
      targetYear: this._targetYear,
      fadeRemainingSec: this._fadeRemainingSec,
      fadeSec: TRANSITION_FADE_SEC,
      unlock: this.getUnlockState(this._targetYear),
      message: this._lastMessage,
    };
  }

  // P2P同期は現在西暦のみ（車両位置・速度・年表・図鑑は含めない）
  getSyncState() { return { currentYear: this._currentYear }; }

  applySyncState(state = {}) {
    if (state.currentYear == null) return false;
    this.setCurrentYear(state.currentYear);
    return true;
  }
}
