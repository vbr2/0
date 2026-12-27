// カーリングミニゲーム（段階4）: 氷の滑りと摩擦の物理で対戦する。
// [定義元: フィギュアスケートエリア要件定義書・同データベース設計書（minigame_states）]
// 勝敗・スコアは minigame_states に記録し、同じ西暦の端末同士でのみ同期する
// （異なる西暦とは同期しない）。演奏記録は同期・保存しない。
// 物理は共通物理コアの氷面摩擦（0.02）と同じ考え方で、ストーンは摩擦減速し
// 衝突で運動量を交換する（等質量弾性衝突の法線成分交換）。

export const CURLING = Object.freeze({
  houseCenter: Object.freeze({ x: 0, z: -12 }),
  houseRadii: Object.freeze([1.83, 1.22, 0.61, 0.15]), // ハウス同心円（m）
  stoneRadiusM: 0.145,
  iceFriction: 0.02, // 氷面摩擦（エンジン詳細第9章の氷面値）
  gravity: 9.81,
  stonesPerSide: 4,
  throwLineZ: 8,
});

export class CurlingGame {
  constructor(store = null, { year = 2026 } = {}) {
    this._store = store;
    this._year = year;
    this.reset();
  }

  reset() {
    this._stones = []; // {id, side:'player'|'cpu', x,z,vx,vz, moving}
    this._turn = 'player';
    this._thrown = { player: 0, cpu: 0 };
    this._finished = false;
    this._score = null;
    return this.getState();
  }

  setYear(year) { this._year = Number(year); }

  // ストーンを投げる。angleRad は -Z方向（ハウス向き）からの偏角。
  throwStone(side, { speed = 2.8, angleRad = 0, x = 0 } = {}) {
    if (this._finished) return { ok: false, reason: 'finished' };
    if (side !== this._turn) return { ok: false, reason: 'not_your_turn', turn: this._turn };
    if (this._thrown[side] >= CURLING.stonesPerSide) return { ok: false, reason: 'no_stones' };
    const stone = {
      id: `${side}-${this._thrown[side]}`,
      side,
      x, z: CURLING.throwLineZ,
      vx: Math.sin(angleRad) * speed,
      vz: -Math.cos(angleRad) * speed,
      moving: true,
    };
    this._stones.push(stone);
    this._thrown[side] += 1;
    return { ok: true, stoneId: stone.id };
  }

  // CPUの投球（決定的な狙い＋微小なずれ。乱数は使わず投球数で決める）
  cpuThrow() {
    const n = this._thrown.cpu;
    const angleRad = [0.004, -0.006, 0.002, -0.003][n % 4];
    const speed = [2.82, 2.76, 2.86, 2.8][n % 4];
    return this.throwStone('cpu', { speed, angleRad, x: [0.1, -0.1, 0.05, -0.05][n % 4] });
  }

  // 物理ステップ: 摩擦減速・衝突（法線成分交換）・停止判定・手番交代。
  step(dtSec) {
    const dt = Math.min(0.05, Math.max(0, Number(dtSec) || 0));
    const decel = CURLING.iceFriction * CURLING.gravity;
    let anyMoving = false;
    for (const s of this._stones) {
      if (!s.moving) continue;
      const speed = Math.hypot(s.vx, s.vz);
      if (speed <= decel * dt) { s.vx = 0; s.vz = 0; s.moving = false; continue; }
      const k = (speed - decel * dt) / speed;
      s.vx *= k; s.vz *= k;
      s.x += s.vx * dt;
      s.z += s.vz * dt;
      anyMoving = true;
    }
    // 衝突: 等質量弾性衝突として法線方向の速度成分を交換する
    for (let i = 0; i < this._stones.length; i++) {
      for (let j = i + 1; j < this._stones.length; j++) {
        const a = this._stones[i], b = this._stones[j];
        const dx = b.x - a.x, dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        const minDist = CURLING.stoneRadiusM * 2;
        if (dist > 0 && dist < minDist) {
          const nx = dx / dist, nz = dz / dist;
          const va = a.vx * nx + a.vz * nz;
          const vb = b.vx * nx + b.vz * nz;
          if (va - vb > 0) {
            a.vx += (vb - va) * nx; a.vz += (vb - va) * nz;
            b.vx += (va - vb) * nx; b.vz += (va - vb) * nz;
            a.moving = Math.hypot(a.vx, a.vz) > 0;
            b.moving = Math.hypot(b.vx, b.vz) > 0;
            anyMoving = true;
          }
          const push = (minDist - dist) / 2;
          a.x -= nx * push; a.z -= nz * push;
          b.x += nx * push; b.z += nz * push;
        }
      }
    }
    if (!anyMoving && this._stones.some((s) => !s.moving)) {
      // 全停止で手番交代／終了判定
      const totalThrown = this._thrown.player + this._thrown.cpu;
      if (totalThrown >= CURLING.stonesPerSide * 2) {
        if (!this._finished) { this._finished = true; this._score = this.computeScore(); }
      } else if (this._stones.length === totalThrown && totalThrown > 0) {
        this._turn = this._thrown.player <= this._thrown.cpu ? 'player' : 'cpu';
        if (this._thrown[this._turn] >= CURLING.stonesPerSide) {
          this._turn = this._turn === 'player' ? 'cpu' : 'player';
        }
      }
    }
    return this.getState();
  }

  runUntilStop(maxSec = 60) {
    let t = 0;
    while (this._stones.some((s) => s.moving) && t < maxSec) { this.step(0.02); t += 0.02; }
    return this.getState();
  }

  // ハウス中心に最も近い側が、相手の最接近ストーンより内側の数だけ得点。
  computeScore() {
    const { x: hx, z: hz } = CURLING.houseCenter;
    const ranked = this._stones
      .map((s) => ({ ...s, dist: Math.hypot(s.x - hx, s.z - hz) }))
      .filter((s) => s.dist <= CURLING.houseRadii[0] + CURLING.stoneRadiusM)
      .sort((a, b) => a.dist - b.dist);
    if (!ranked.length) return { player: 0, cpu: 0, winner: 'draw' };
    const winner = ranked[0].side;
    let points = 0;
    for (const s of ranked) {
      if (s.side !== winner) break;
      points += 1;
    }
    return {
      player: winner === 'player' ? points : 0,
      cpu: winner === 'cpu' ? points : 0,
      winner,
    };
  }

  async saveState() {
    const record = {
      game: 'curling',
      year: this._year,
      stones: this._stones.map(({ id, side, x, z }) => ({ id, side, x, z })),
      thrown: { ...this._thrown },
      finished: this._finished,
      score: this._score,
      savedAt: new Date().toISOString(),
    };
    if (this._store) {
      await this._store.set('minigame_states', 'curling', record).catch(() => {});
    }
    return record;
  }

  // 同じ西暦の端末同士でのみ同期する。異なる西暦の状態は受け付けない。
  syncPayload() {
    return {
      type: 'minigame-state', game: 'curling', year: this._year,
      stones: this._stones.map(({ id, side, x, z }) => ({ id, side, x, z })),
      thrown: { ...this._thrown }, finished: this._finished, score: this._score,
    };
  }

  applySync(payload) {
    if (!payload || payload.game !== 'curling') return { ok: false, reason: 'not_curling' };
    if (Number(payload.year) !== this._year) return { ok: false, reason: 'different_year' };
    this._stones = (payload.stones || []).map((s) => ({ ...s, vx: 0, vz: 0, moving: false }));
    this._thrown = { ...payload.thrown };
    this._finished = Boolean(payload.finished);
    this._score = payload.score || null;
    return { ok: true };
  }

  getState() {
    return {
      turn: this._turn,
      thrown: { ...this._thrown },
      stones: this._stones.map((s) => ({ ...s })),
      finished: this._finished,
      score: this._score,
      year: this._year,
      houseCenter: { ...CURLING.houseCenter },
    };
  }
}
