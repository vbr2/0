/**
 * 段階5: P2Pグループ（20人上限）・紹介メッシュ・持ち主/客権限・
 * 3層/出所送受信・受信時検証UI状態・上限通知・同西暦のみ共有同期。
 * 実2端末接続は実施不可要素として残るが、グループ管理・権限・
 * 同期境界・検証の配線はここで完結させる。
 */
import { validateReceived, judgeAreaLimit } from '../modeling/three-layer.js';

export const GROUP_MAX_MEMBERS = 20;
export const GUEST_FORBIDDEN = ['artisan-dialogue', 'era-change', 'world-change', 'llm-setup'];

export class P2pGroup {
  constructor({ selfId = 'self', role = 'owner', year = 2026 } = {}) {
    this.selfId = selfId;
    this.role = role; // owner | guest
    this.year = year;
    this._members = new Map([[selfId, { id: selfId, role, introducedBy: null }]]);
    this._shared = new Map(); // key -> {value, year, ts, seq, deviceId}
    this._seq = 0;
    this._preJoinYear = year;
    this._receiveUi = { lastResult: null, notice: null };
    this._limitNotice = null;
  }

  get memberCount() { return this._members.size; }
  get members() { return [...this._members.values()]; }
  getReceiveUiState() { return { ...this._receiveUi, limitNotice: this._limitNotice }; }

  /** 紹介メッシュ: 接続済み端末からの紹介でのみ参加できる。20人上限。 */
  introduce(memberId, introducedBy, role = 'guest') {
    if (!memberId) return { ok: false, reason: 'INVALID_MEMBER' };
    if (this._members.has(memberId)) return { ok: true, already: true, memberCount: this.memberCount };
    if (introducedBy !== this.selfId && !this._members.has(introducedBy)) {
      return { ok: false, reason: 'INTRODUCER_NOT_CONNECTED', message: '接続済み端末からの紹介が必要です。' };
    }
    if (this._members.size >= GROUP_MAX_MEMBERS) {
      this._limitNotice = `グループ上限${GROUP_MAX_MEMBERS}人に達しているため参加できません。`;
      return { ok: false, reason: 'GROUP_FULL', message: this._limitNotice, memberCount: this.memberCount };
    }
    this._members.set(memberId, { id: memberId, role, introducedBy });
    return { ok: true, memberCount: this.memberCount };
  }

  leave(memberId) { return this._members.delete(memberId); }

  /** 客権限: 職人対話・時代変更・ワールド変更・LLMセットアップ不可。入場はLLM不要。 */
  canPerform(action, role = this.role) {
    if (role === 'guest' && GUEST_FORBIDDEN.includes(action)) {
      return { ok: false, reason: 'GUEST_FORBIDDEN', message: '客はこの操作を行えません（持ち主のみ）。' };
    }
    return { ok: true };
  }
  guestEntryNeedsLlm() { return false; }

  /** 合流: 客は持ち主の西暦へ合わせ、切断時は自ワールド（合流前西暦）へ復帰。 */
  joinAsGuest(hostYear) {
    this._preJoinYear = this.year;
    this.role = 'guest';
    this.year = Number(hostYear);
    return { ok: true, role: this.role, year: this.year };
  }
  disconnect() {
    const restored = this._preJoinYear;
    this.year = restored;
    this.role = 'owner';
    this._members = new Map([[this.selfId, { id: this.selfId, role: 'owner', introducedBy: null }]]);
    return { ok: true, restoredYear: restored, message: '切断したため自分のワールドへ戻りました。' };
  }

  /**
   * 共有状態同期。同じ西暦でのみ土地・アバター・道具・群舞・
   * ミニゲームを同期し、異なる西暦とは同期しない。車両・MIDI・
   * 演奏記録は同期対象外。
   */
  syncShared(key, value, { year = this.year, ts = Date.now(), deviceId = this.selfId } = {}) {
    if (['vehicle', 'midi', 'performance-record'].includes(key)) {
      return { ok: false, reason: 'NOT_SYNC_TARGET' };
    }
    if (Number(year) !== Number(this.year)) {
      return { ok: false, reason: 'DIFFERENT_YEAR', message: '異なる西暦とは同期しません。' };
    }
    const prev = this._shared.get(key);
    const entry = { value, year: Number(year), ts, seq: ++this._seq, deviceId };
    if (prev && (prev.ts > ts || (prev.ts === ts && prev.seq > entry.seq))) {
      return { ok: false, reason: 'STALE_LWW' };
    }
    this._shared.set(key, entry);
    return { ok: true, key, entry };
  }
  getShared(key) { return this._shared.get(key)?.value ?? null; }

  /** 3層/出所送受信: 受信時は検証し、不合格は破棄してUIへ理由提示。 */
  receiveEnvelope(envelope, options = {}) {
    const result = validateReceived(envelope, options);
    this._receiveUi = { lastResult: result.ok ? 'accepted' : 'discarded', notice: result.notice };
    if (result.limitNotice) this._limitNotice = result.limitNotice;
    return result;
  }

  /** 上限開始前判定と通知（吹き出し＋チャット同文面）。 */
  checkLimitBeforeStart(options = {}) {
    const judged = judgeAreaLimit(options);
    if (!judged.ok) this._limitNotice = judged.notice;
    return { ...judged, bubble: judged.notice, chat: judged.notice };
  }
}
