// カーリング対戦（スケート系統の正式な遊び。入口はメニューエリアのハウス）。
// 2人対戦とAI対戦、各チーム3〜5個。物理反発はRapier（同梱）が担当し、
// 衝突時に両ストーンの音符が鳴る（音量は相対速度に比例）。
// 得点判定・再戦・メニュー復帰を備え、対戦中はストーンの文字を消す。
// 表示枠はOS層、ルールはスケート系統が所有する。

export const CURLING_MATCH = Object.freeze({
  houseCenter: Object.freeze({ x: 0, z: -4.0 }),
  houseRadii: Object.freeze([1.83, 1.22, 0.61, 0.15]),
  stoneRadiusM: 0.45,
  throwLineZ: 5.5,
  rinkHalfWidthM: 4.5,
  rinkHalfLengthM: 7.5,
  minStonesPerTeam: 3,
  maxStonesPerTeam: 5,
  iceFriction: 0.02,
  restitution: 0.92,
  linearDamping: 0.25,
  stopSpeedMps: 0.045,
});

export function computeCurlingScore(stones) {
  const { x: hx, z: hz } = CURLING_MATCH.houseCenter;
  const ranked = stones
    .map((s) => ({ team: s.team, dist: Math.hypot(s.x - hx, s.z - hz) }))
    .filter((s) => s.dist <= CURLING_MATCH.houseRadii[0] + CURLING_MATCH.stoneRadiusM)
    .sort((a, b) => a.dist - b.dist);
  if (!ranked.length) return { red: 0, blue: 0, winner: 'draw' };
  const winner = ranked[0].team;
  let points = 0;
  for (const s of ranked) {
    if (s.team !== winner) break;
    points += 1;
  }
  return { red: winner === 'red' ? points : 0,
    blue: winner === 'blue' ? points : 0, winner };
}

export class CurlingMatch {
  constructor({ notes = [], onCollisionNote = null, rapierLoader = null } = {}) {
    this._notes = notes.length ? notes : ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5'];
    this._onCollisionNote = onCollisionNote;
    this._rapierLoader = rapierLoader
      || (() => import('../vendor/rapier/rapier.mjs'));
    this._rapier = null;
    this._world = null;
    this._queue = null;
    this._collisionLog = [];
    this._lastHitAt = new Map();
    this.reset();
  }

  reset() {
    this._mode = null; // '2p' | 'ai'
    this._perTeam = 4;
    this._turn = 'red';
    this._thrown = { red: 0, blue: 0 };
    this._stones = []; // {team, note, body, colliderHandle, thrown}
    this._current = null;
    this._moving = false;
    this._over = false;
    this._score = null;
    this._seq = 0;
    this._collisionLog = [];
    return this.getState();
  }

  get labelsVisible() { return !this._mode || this._over; }

  async _ensureRapier() {
    if (this._rapier) return this._rapier;
    const rapier = await this._rapierLoader();
    if (typeof rapier.init === 'function') await rapier.init();
    this._rapier = rapier;
    return rapier;
  }

  async start(mode = 'ai', perTeam = 4) {
    if (!['2p', 'ai'].includes(mode)) return { ok: false, reason: 'unknown_mode' };
    const count = Math.trunc(Number(perTeam) || 0);
    if (count < CURLING_MATCH.minStonesPerTeam || count > CURLING_MATCH.maxStonesPerTeam) {
      return { ok: false, reason: 'stones_per_team_out_of_range',
        min: CURLING_MATCH.minStonesPerTeam, max: CURLING_MATCH.maxStonesPerTeam };
    }
    const R = await this._ensureRapier();
    this.reset();
    this._mode = mode;
    this._perTeam = count;
    this._world = new R.World({ x: 0, y: -9.81, z: 0 });
    this._queue = new R.EventQueue(true);
    const floor = this._world.createRigidBody(
      R.RigidBodyDesc.fixed().setTranslation(0, -0.3, 0));
    this._world.createCollider(
      R.ColliderDesc.cuboid(CURLING_MATCH.rinkHalfWidthM + 0.5, 0.3,
        CURLING_MATCH.rinkHalfLengthM + 0.5).setFriction(CURLING_MATCH.iceFriction),
      floor);
    const hw = CURLING_MATCH.rinkHalfWidthM;
    const hl = CURLING_MATCH.rinkHalfLengthM;
    for (const [x, z, a, b] of [[0, -hl - 0.25, hw + 0.5, 0.25],
      [0, hl + 0.25, hw + 0.5, 0.25], [-hw - 0.25, 0, 0.25, hl + 0.5],
      [hw + 0.25, 0, 0.25, hl + 0.5]]) {
      const bd = this._world.createRigidBody(
        R.RigidBodyDesc.fixed().setTranslation(x, 0, z));
      this._world.createCollider(
        R.ColliderDesc.cuboid(a, 0.5, b).setRestitution(0.7), bd);
    }
    this._spawnStone();
    return { ok: true, state: this.getState() };
  }

  _spawnStone() {
    const R = this._rapier;
    const team = this._turn;
    const body = this._world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(0, CURLING_MATCH.stoneRadiusM * 0.36, CURLING_MATCH.throwLineZ)
        .setLinearDamping(CURLING_MATCH.linearDamping)
        .setAngularDamping(0.6).setCcdEnabled(true)
        .enabledTranslations(true, false, true)
        .enabledRotations(false, true, false));
    const collider = this._world.createCollider(
      R.ColliderDesc.cylinder(CURLING_MATCH.stoneRadiusM * 0.36, CURLING_MATCH.stoneRadiusM)
        .setRestitution(CURLING_MATCH.restitution)
        .setFriction(CURLING_MATCH.iceFriction).setDensity(1)
        .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS), body);
    const stone = { team, note: this._notes[this._seq++ % this._notes.length],
      body, colliderHandle: collider.handle, thrown: false };
    this._stones.push(stone);
    this._current = stone;
    return stone;
  }

  throwCurrent(vx, vz) {
    if (!this._mode || this._over) return { ok: false, reason: 'not_playing' };
    if (!this._current || this._current.thrown || this._moving) {
      return { ok: false, reason: 'not_ready' };
    }
    const stone = this._current;
    stone.thrown = true;
    this._moving = true;
    this._thrown[stone.team] += 1;
    stone.body.setLinvel({ x: Number(vx) || 0, y: 0, z: Number(vz) || 0 }, true);
    return { ok: true, team: stone.team, note: stone.note };
  }

  // AI投球：ハウス中心（相手の最良ストーンがハウス内にあればそこ）を狙う。
  aiThrow() {
    if (this._mode !== 'ai' || this._turn !== 'blue') {
      return { ok: false, reason: 'not_ai_turn' };
    }
    const { x: hx, z: hz } = CURLING_MATCH.houseCenter;
    let tx = hx; let tz = hz;
    const opp = this._stones.filter((s) => s.thrown && s.team === 'red')
      .map((s) => { const p = s.body.translation();
        return { x: p.x, z: p.z, d: Math.hypot(p.x - hx, p.z - hz) }; })
      .sort((a, b) => a.d - b.d)[0];
    if (opp && opp.d <= CURLING_MATCH.houseRadii[0]) { tx = opp.x; tz = opp.z; }
    const pos = this._current.body.translation();
    const dx = tx - pos.x; const dz = tz - pos.z;
    const dist = Math.hypot(dx, dz);
    // 減衰に見合う初速（決定的な微小ずれを投球数で決める）。
    const wobble = [1.0, 0.97, 1.03, 0.99, 1.01][this._thrown.blue % 5];
    const speed = dist * CURLING_MATCH.linearDamping * 1.02 * wobble;
    const angle = Math.atan2(dz, dx) + [0, 0.01, -0.01, 0.005, -0.005][this._thrown.blue % 5];
    return this.throwCurrent(Math.cos(angle) * speed, Math.sin(angle) * speed);
  }

  _allStopped() {
    return this._stones.every((s) => {
      const v = s.body.linvel();
      return Math.hypot(v.x, v.z) < CURLING_MATCH.stopSpeedMps;
    });
  }

  step(dtSec = 1 / 60) {
    if (!this._world) return this.getState();
    const dt = Math.min(1 / 30, Math.max(0.001, Number(dtSec) || 1 / 60));
    this._world.timestep = dt;
    this._world.step(this._queue);
    this._queue.drainCollisionEvents((h1, h2, started) => {
      if (!started) return;
      const a = this._stones.find((s) => s.colliderHandle === h1);
      const b = this._stones.find((s) => s.colliderHandle === h2);
      if (!a || !b || a === b) return;
      const key = [this._stones.indexOf(a), this._stones.indexOf(b)].sort().join('-');
      const now = Date.now();
      if (now - (this._lastHitAt.get(key) || 0) < 180) return;
      this._lastHitAt.set(key, now);
      const va = a.body.linvel(); const vb = b.body.linvel();
      const relSpeed = Math.hypot(va.x - vb.x, va.z - vb.z);
      if (relSpeed < 0.1) return;
      // 衝突時に両ストーンの音符が鳴る。音量は相対速度に比例する。
      const gain = Math.min(0.6, 0.08 + relSpeed * 0.12);
      const event = { notes: [a.note, b.note], teams: [a.team, b.team],
        relSpeed, gain };
      this._collisionLog.push(event);
      this._onCollisionNote?.(a.note, gain, event);
      this._onCollisionNote?.(b.note, gain, event);
    });
    if (this._moving && this._allStopped()) this._afterSettled();
    return this.getState();
  }

  _afterSettled() {
    this._moving = false;
    const done = this._thrown.red >= this._perTeam
      && this._thrown.blue >= this._perTeam;
    if (done) {
      this._over = true;
      this._current = null;
      this._score = computeCurlingScore(this._stonePositions());
      return;
    }
    this._turn = this._turn === 'red' ? 'blue' : 'red';
    this._spawnStone();
  }

  // 全停止まで物理を進める（テスト・AI完走用）。
  runUntilSettled(maxSteps = 3600) {
    let steps = 0;
    while (this._moving && steps < maxSteps) { this.step(1 / 60); steps += 1; }
    return this.getState();
  }

  _stonePositions() {
    return this._stones.map((s) => {
      const p = s.body.translation();
      const v = s.body.linvel();
      return { team: s.team, note: s.note, x: p.x, z: p.z,
        vx: v.x, vz: v.z, thrown: s.thrown,
        isCurrent: s === this._current && !s.thrown };
    });
  }

  async rematch() {
    if (!this._mode) return { ok: false, reason: 'not_playing' };
    return this.start(this._mode, this._perTeam);
  }

  // メニュー復帰：対戦を終えてストーンの文字を戻す。
  endToMenu() {
    const score = this._score;
    this.reset();
    this._world = null;
    return { ok: true, cameraId: 'menu-top', labelsVisible: true, score };
  }

  getState() {
    return {
      mode: this._mode, perTeam: this._perTeam, turn: this._turn,
      thrown: { ...this._thrown }, moving: this._moving, over: this._over,
      score: this._score, labelsVisible: this.labelsVisible,
      stones: this._world ? this._stonePositions() : [],
      houseCenter: { ...CURLING_MATCH.houseCenter },
      houseRadii: [...CURLING_MATCH.houseRadii],
      collisions: [...this._collisionLog],
    };
  }
}
