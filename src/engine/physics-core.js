import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { INITIALIZABLE_CONTRACT } from '../remote/initializable-contract.js';
import { attachContracts } from '../remote/operable-base.js';
import { enqueueDeferred } from './boot-schedule.js';

export class PhysicsCore {
  constructor(eventBus = null, options = {}) {
    this._eventBus = eventBus;
    this._loader = options.loader || (() => import('../vendor/rapier/rapier.mjs'));
    this._timeoutMs = options.timeoutMs ?? 20000; // エンジン詳細第9章
    this._status = 'idle'; // idle | initializing | ready | fallback
    this._bodies = new Map();
    this._rapier = null;
    this._world = null;
    this._accumulator = 0;
    this._joints = [];
    this._fixedTimeStep = 1 / 60; // 固定刻み 1/60 秒

    attachContracts(this, {
      stableId: 'engine.PhysicsCore',
      className: 'PhysicsCore',
      systemId: 'engine',
      contracts: [EVENT_SOURCE_CONTRACT, INITIALIZABLE_CONTRACT],
      operations: {
        addRigidBody: {
          params: [{ name: 'definition', type: 'object', required: true }],
          handler: ({ definition }) => this.addRigidBody(definition),
        },
        removeRigidBody: {
          params: [{ name: 'id', type: 'string', required: true }],
          handler: ({ id }) => this.removeRigidBody(id),
        },
      },
      snapshot: () => ({
        status: this._status,
        bodyCount: this._bodies.size,
      }),
      onDispose: () => {
        this._bodies.clear();
        this._world = null;
        this._rapier = null;
        this._status = 'idle';
      },
    });
  }

  _normalizeVector(val, fallback) {
    if (!val) return fallback;
    if (Array.isArray(val)) {
      return [val[0] ?? fallback[0], val[1] ?? fallback[1], val[2] ?? fallback[2]];
    }
    if (typeof val === 'object') {
      return [val.x ?? fallback[0], val.y ?? fallback[1], val.z ?? fallback[2]];
    }
    return fallback;
  }

  async initialize(options = {}) {
    if (this._status === 'ready' || this._status === 'fallback') {
      return this._status;
    }
    if (this._initPromise) return this._initPromise;
    this._initPromise = this._initializeNow(options);
    return this._initPromise;
  }

  async _initializeNow(options = {}) {
    // Rapier同梱モジュールは大きいため、ブラウザではハブ操作可能後の
    // 静穏窓を確保してから遅延初期化キューで読み込む（TI-E23-01）。
    // 即時指定・非ブラウザでは即時。初期化完了まではフォールバック表示で
    // 操作を維持し、完了後に既存ボディを物理ワールドへ反映する。
    if (!options.immediate && typeof window !== 'undefined') {
      return enqueueDeferred('physics-rapier', 30, () => this._initializeNow({ immediate: true }));
    }
    this._status = 'initializing';

    try {
      const timeoutPromise = new Promise((_, reject) =>
        (() => { const t = setTimeout(() => reject(new Error('Physics initialization timeout')), this._timeoutMs); t.unref?.(); return t; })()
      );

      const initPromise = (async () => {
        const RAPIER = await this._loader();
        if (RAPIER && typeof RAPIER.init === 'function') {
          await RAPIER.init();
        }
        return RAPIER;
      })();

      const RAPIER = await Promise.race([initPromise, timeoutPromise]);

      if (!RAPIER || !RAPIER.World) {
        throw new Error('RAPIER module invalid or World not found');
      }

      this._rapier = RAPIER;
      // 重力 (0, -9.81, 0)
      const gravity = new this._rapier.Vector3(0, -9.81, 0);
      this._world = new this._rapier.World(gravity);
      this._status = 'ready';

      // 既存定義されたボディを物理ワールドへ反映
      for (const [id, def] of this._bodies.entries()) {
        this._createRapierBody(id, def);
      }

      const event = {
        type: 'engine.physics-ready',
        sourceId: 'engine.PhysicsCore',
      };
      this._emitDirectEvent(event);
      this._eventBus?.publish(event);

      return this._status;
    } catch (err) {
      this._status = 'fallback';
      const event = {
        type: 'engine.physics-fallback',
        sourceId: 'engine.PhysicsCore',
        reason: err?.message || 'RAPIER_INIT_FAILED',
      };
      this._emitDirectEvent(event);
      this._eventBus?.publish(event);

      return this._status;
    }
  }

  addGround({ id, halfExtents, position, friction } = {}) {
    const bodyId = id || `ground-${this._bodies.size + 1}`;
    // 摩擦係数既定: 0.02 (氷面用 / エンジン詳細第9章物理属性記法)
    const def = {
      type: 'ground',
      halfExtents: this._normalizeVector(halfExtents, [10, 0.5, 10]),
      position: this._normalizeVector(position, [0, 0, 0]),
      friction: friction !== undefined ? friction : 0.02,
    };

    this._bodies.set(bodyId, def);
    if (this._status === 'ready' && this._world && this._rapier) {
      this._createRapierBody(bodyId, def);
    }
    return bodyId;
  }

  addBall({ id, radius, position, restitution, friction, massKg, fixed } = {}) {
    const bodyId = id || `ball-${this._bodies.size + 1}`;
    // restitution既定0.0, friction既定0.5, massKg既定1.0
    const def = {
      type: 'ball',
      radius: radius || 0.5,
      position: this._normalizeVector(position, [0, 5, 0]),
      restitution: restitution !== undefined ? restitution : 0.0,
      friction: friction !== undefined ? friction : 0.5,
      massKg: massKg !== undefined ? massKg : 1.0,
      fixed: Boolean(fixed),
    };

    this._bodies.set(bodyId, def);
    if (this._status === 'ready' && this._world && this._rapier) {
      this._createRapierBody(bodyId, def);
    }
    return bodyId;
  }

  addBox({ id, halfExtents, position, restitution, friction, massKg } = {}) {
    const bodyId = id || `box-${this._bodies.size + 1}`;
    // restitution既定0.0, friction既定0.5, massKg既定1.0
    const def = {
      type: 'box',
      halfExtents: this._normalizeVector(halfExtents, [0.5, 0.5, 0.5]),
      position: this._normalizeVector(position, [0, 5, 0]),
      restitution: restitution !== undefined ? restitution : 0.0,
      friction: friction !== undefined ? friction : 0.5,
      massKg: massKg !== undefined ? massKg : 1.0,
    };

    this._bodies.set(bodyId, def);
    if (this._status === 'ready' && this._world && this._rapier) {
      this._createRapierBody(bodyId, def);
    }
    return bodyId;
  }

  addRigidBody(definition) {
    if (!definition) return null;
    // 未知項目・未知形状は黙ってboxへ変換せず拒否する（段階5）
    const allowed = new Set(['id','type','halfExtents','position','restitution','friction','massKg','fixed','radius','halfHeight','points','kinematic']);
    const unknown = Object.keys(definition).filter((k) => !allowed.has(k));
    if (unknown.length) throw new Error(`UNKNOWN_PHYSICS_FIELD:${unknown.join(',')}`);
    const type = definition.type || 'box';
    if (type === 'ground') return this.addGround(definition);
    if (type === 'ball') return this.addBall(definition);
    if (type === 'box') return this.addBox(definition);
    if (type === 'capsule' || type === 'convexHull') {
      const bodyId = definition.id || `${type}-${this._bodies.size + 1}`;
      const def = {
        type,
        radius: definition.radius || 0.5,
        halfHeight: definition.halfHeight ?? 0.5,
        points: definition.points || null,
        position: this._normalizeVector(definition.position, [0, 5, 0]),
        restitution: definition.restitution ?? 0.0,
        friction: definition.friction ?? 0.5,
        massKg: definition.massKg ?? 1.0,
        fixed: Boolean(definition.fixed),
        kinematic: Boolean(definition.kinematic),
      };
      if (type === 'convexHull' && (!Array.isArray(def.points) || def.points.length < 4)) {
        throw new Error('CONVEX_HULL_POINTS_REQUIRED');
      }
      this._bodies.set(bodyId, def);
      if (this._status === 'ready' && this._world && this._rapier) this._createRapierBody(bodyId, def);
      return bodyId;
    }
    throw new Error(`UNKNOWN_PHYSICS_SHAPE:${type}`);
  }

  removeRigidBody(id) {
    const bodyData = this._bodies.get(id);
    if (bodyData && bodyData._rapierBody && this._world) {
      this._world.removeRigidBody(bodyData._rapierBody);
    }
    return this._bodies.delete(id);
  }

  step(deltaTime) {
    if (this._status !== 'ready' || !this._world) {
      return; // fallback時や準備未完了時は無操作
    }

    const dt = Math.min(Number(deltaTime) || 0, 0.1);
    this._accumulator += dt;

    while (this._accumulator >= this._fixedTimeStep) {
      this._world.step();
      this._accumulator -= this._fixedTimeStep;
    }
  }

  getBodyStates() {
    const states = [];
    for (const [id, def] of this._bodies.entries()) {
      if (def._rapierBody && this._status === 'ready') {
        const pos = def._rapierBody.translation();
        const rot = def._rapierBody.rotation();
        states.push({
          id,
          position: { x: pos.x, y: pos.y, z: pos.z },
          rotation: { x: rot.x, y: rot.y, z: rot.z, w: rot.w },
        });
      } else {
        // fallback時、またはRapier未紐付け時は初期配置を静止配置として返す
        const p = this._normalizeVector(def.position, [0, 0, 0]);
        states.push({
          id,
          position: { x: p[0], y: p[1], z: p[2] },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        });
      }
    }
    return states;
  }

  resetBodies() {
    for (const [id, def] of this._bodies.entries()) {
      if (def._rapierBody && this._status === 'ready') {
        const p = this._normalizeVector(def.position, [0, 0, 0]);
        def._rapierBody.setTranslation(new this._rapier.Vector3(p[0], p[1], p[2]), true);
        def._rapierBody.setLinvel(new this._rapier.Vector3(0, 0, 0), true);
        def._rapierBody.setAngvel(new this._rapier.Vector3(0, 0, 0), true);
        def._rapierBody.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
      }
    }
  }

  getStatus() {
    return this._status;
  }

  // 布格子などのバネ拘束（共通物理コアへ委譲。独自計算はしない）
  addSpringJoint(idA, idB, restLength, stiffness = 200, damping = 2) {
    if (this._status !== 'ready' || !this._world || !this._rapier) return false;
    const a = this._bodies.get(idA)?._rapierBody;
    const b = this._bodies.get(idB)?._rapierBody;
    if (!a || !b) return false;
    const params = this._rapier.JointData.spring(
      restLength, stiffness, damping, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 },
    );
    const joint = this._world.createImpulseJoint(params, a, b, true);
    this._joints.push(joint);
    return true;
  }

  // 固定刻み dt=1/60 で指定ステップだけ進める（生産時・実行時共通）
  stepFixed(steps = 1) {
    if (this._status !== 'ready' || !this._world) return false;
    const n = Math.max(0, Math.floor(Number(steps) || 0));
    for (let i = 0; i < n; i += 1) this._world.step();
    return true;
  }

  // 接触ペアとめり込みを共通物理コア（Rapier）から取得する。
  // 段階3: Physics Engine simulate / 検証の collisionChecked の根拠。
  getContactPairs() {
    if (this._status !== 'ready' || !this._world) {
      return { collisionChecked: false, contactPairs: [], penetrationCount: 0 };
    }
    const byHandle = new Map();
    for (const [id, def] of this._bodies.entries()) {
      if (def._rapierCollider) byHandle.set(def._rapierCollider.handle, id);
    }
    const pairs = [];
    const seen = new Set();
    let penetrationCount = 0;
    for (const [id, def] of this._bodies.entries()) {
      const collider = def._rapierCollider;
      if (!collider) continue;
      this._world.contactPairsWith(collider, (other) => {
        const otherId = byHandle.get(other.handle);
        if (!otherId || otherId === id) return;
        const key = [id, otherId].sort().join('|');
        if (seen.has(key)) return;
        seen.add(key);
        let contacts = 0;
        let minDist = Infinity;
        this._world.contactPair(collider, other, (manifold) => {
          contacts = manifold.numContacts();
          for (let i = 0; i < contacts; i += 1) {
            minDist = Math.min(minDist, manifold.contactDist(i));
          }
        });
        const penetration = Number.isFinite(minDist) && minDist < -0.001;
        if (penetration) penetrationCount += 1;
        pairs.push({
          a: id, b: otherId, contacts,
          minContactDist: Number.isFinite(minDist) ? minDist : null,
          penetration,
        });
      });
    }
    return { collisionChecked: true, contactPairs: pairs, penetrationCount };
  }

  _createRapierBody(id, def) {
    if (!this._world || !this._rapier) return;

    let rigidBodyDesc;
    const p = this._normalizeVector(def.position, [0, 0, 0]);
    const isFixed = def.type === 'ground' || def.fixed === true;

    if (isFixed) {
      rigidBodyDesc = this._rapier.RigidBodyDesc.fixed().setTranslation(p[0], p[1], p[2]);
    } else if (def.kinematic) {
      rigidBodyDesc = this._rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(p[0], p[1], p[2]);
    } else {
      const mass = def.massKg !== undefined ? def.massKg : 1.0;
      rigidBodyDesc = this._rapier.RigidBodyDesc.dynamic()
        .setTranslation(p[0], p[1], p[2])
        .setAdditionalMass(mass);
    }

    const body = this._world.createRigidBody(rigidBodyDesc);

    let colliderDesc;
    const friction = def.friction !== undefined ? def.friction : (isFixed ? 0.02 : 0.5);
    const restitution = def.restitution !== undefined ? def.restitution : 0.0;

    if (def.type === 'ground') {
      const he = this._normalizeVector(def.halfExtents, [10, 0.5, 10]);
      colliderDesc = this._rapier.ColliderDesc.cuboid(he[0], he[1], he[2]);
    } else if (def.type === 'ball') {
      const radius = def.radius || 0.5;
      colliderDesc = this._rapier.ColliderDesc.ball(radius);
    } else if (def.type === 'capsule') {
      colliderDesc = this._rapier.ColliderDesc.capsule(def.halfHeight ?? 0.5, def.radius || 0.5);
    } else if (def.type === 'convexHull') {
      const flat = new Float32Array((def.points || []).flatMap((pt) => this._normalizeVector(pt, [0, 0, 0])));
      colliderDesc = this._rapier.ColliderDesc.convexHull(flat)
        || this._rapier.ColliderDesc.ball(def.radius || 0.5);
    } else {
      const he = this._normalizeVector(def.halfExtents, [0.5, 0.5, 0.5]);
      colliderDesc = this._rapier.ColliderDesc.cuboid(he[0], he[1], he[2]);
    }

    colliderDesc.setFriction(friction);
    colliderDesc.setRestitution(restitution);

    def._rapierCollider = this._world.createCollider(colliderDesc, body);
    def._rapierBody = body;
  }
}
