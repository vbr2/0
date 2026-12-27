import {
  BaseEngine, boxGeometry, gridGeometry, transformGeometry, makePart,
  specSize, LOD_INDEX, normalizeLod, meshBbox,
} from '../core/engine-base.js';
import { PhysicsCore } from '../../engine/physics-core.js';

// 計算型: 独自の物理計算を持たず、共通物理コア（Rapier3D）へ委譲する
// 互換アダプタ。独自計算へのフォールバックは行わない。
export const CLOTH_GRID = { simple: 10, standard: 30, high: 80 };
export const LIQUID_PARTICLES = { simple: 0, standard: 1000, high: 10000 };

export class PhysicsEngine extends BaseEngine {
  constructor(options = {}) {
    super('physics', {
      kinds: ['rigid', 'cloth', 'liquid', 'collider'],
      params: ['mode', 'steps', 'grid', 'particleCount', 'friction', 'restitution'],
      defaultSize: { width: 1, height: 1, depth: 1 },
    });
    this._coreFactory = options.physicsCoreFactory || (() => new PhysicsCore(null));
  }

  buildParts(spec, lod) {
    if (Array.isArray(spec.parts) && spec.parts.length) return super.buildParts(spec, lod);
    const size = specSize(spec, this._defaultSize);
    if (spec.kind === 'cloth') {
      const grid = Math.min(CLOTH_GRID[lod], Number(spec.params?.grid) || CLOTH_GRID[lod]);
      const geom = transformGeometry(
        gridGeometry(size.width, size.height, grid, grid, () => 0),
        { offset: [0, size.height, 0], rotateX: Math.PI / 2 },
      );
      const part = makePart('cloth', geom, { color: '#b45309', material: 'fabric' });
      part.physics = { mode: 'cloth', grid };
      return [part];
    }
    const s = [1, 2, 4][LOD_INDEX[lod]];
    const part = makePart('collider', transformGeometry(
      boxGeometry(size.width, size.height, size.depth, s),
      { offset: [0, size.height / 2, 0] },
    ), { color: '#8f969e', material: 'stone' });
    part.physics = { mode: spec.kind || 'rigid', friction: 0.5, restitution: 0 };
    return [part];
  }

  estimate(spec = {}, lod = 'standard') {
    const level = normalizeLod(lod);
    const triangles = this.buildParts(spec, level).reduce((sum, p) => sum + p.faces.length, 0);
    return {
      engine: this.kind, lod: level,
      estimatedTriangles: triangles, estimatedMs: 1,
      budget: null, targetLimit: Number(spec.targetLimit) || null,
      limit: Number(spec.targetLimit) || null,
      withinLimit: !spec.targetLimit || triangles <= Number(spec.targetLimit),
      warning: spec.targetLimit && triangles > Number(spec.targetLimit)
        ? `TRIANGLE_LIMIT_EXCEEDED:${triangles}>${spec.targetLimit}` : null,
      clothGrid: CLOTH_GRID[level],
      liquidParticles: LIQUID_PARTICLES[level],
    };
  }

  // 共通物理コアへ委譲するシミュレーション。
  // 戻り値: フレーム列・接触ペア・collisionChecked・めり込み数。
  // 共通物理コアが使えない場合は失敗を返し、独自計算へ落とさない。
  async simulate(object3d, params = {}) {
    const lod = normalizeLod(params.lod || object3d?.lod || 'standard');
    const mode = params.mode || object3d?.parts?.[0]?.physics?.mode || 'rigid';
    const steps = Math.max(1, Math.floor(Number(params.steps) || 180));
    const core = this._coreFactory();
    const status = await core.initialize();
    if (status !== 'ready') {
      return {
        ok: false, mode, lod, collisionChecked: false,
        contactPairs: [], penetrationCount: 0, frames: [],
        reason: 'COMMON_PHYSICS_CORE_UNAVAILABLE',
      };
    }
    const groundY = Number(params.groundY ?? 0);
    core.addGround({
      id: 'ground', halfExtents: [50, 0.5, 50],
      position: [0, groundY - 0.5, 0], friction: params.groundFriction ?? 0.5,
    });
    const frames = [];
    const recordEvery = Math.max(1, Math.floor(steps / 6));
    const record = (step) => {
      frames.push({
        step, time: step / 60,
        bodies: core.getBodyStates().filter((b) => b.id !== 'ground'),
      });
    };

    if (mode === 'cloth') {
      const grid = Math.max(2, Math.min(
        Number(params.grid) || CLOTH_GRID[lod], CLOTH_GRID[lod],
      ));
      const size = params.size || { width: 1, height: 1 };
      const spacing = size.width / (grid - 1);
      const topY = groundY + size.height;
      for (let j = 0; j < grid; j += 1) {
        for (let i = 0; i < grid; i += 1) {
          core.addBall({
            id: `cloth-${i}-${j}`,
            radius: spacing * 0.35,
            position: [-size.width / 2 + i * spacing, topY - j * (size.height / (grid - 1)), 0],
            fixed: j === 0 && (params.pinTop !== false),
            friction: params.friction ?? 0.6,
            massKg: 0.05,
          });
        }
      }
      for (let j = 0; j < grid; j += 1) {
        for (let i = 0; i < grid; i += 1) {
          if (i + 1 < grid) core.addSpringJoint(`cloth-${i}-${j}`, `cloth-${i + 1}-${j}`, spacing, params.stiffness ?? 300, 3);
          if (j + 1 < grid) core.addSpringJoint(`cloth-${i}-${j}`, `cloth-${i}-${j + 1}`, size.height / (grid - 1), params.stiffness ?? 300, 3);
        }
      }
      record(0);
      for (let step = 1; step <= steps; step += 1) {
        core.stepFixed(1);
        if (step % recordEvery === 0 || step === steps) record(step);
      }
      const contact = core.getContactPairs();
      const finalBodies = core.getBodyStates().filter((b) => b.id !== 'ground');
      const minY = Math.min(...finalBodies.map((b) => b.position.y));
      return {
        ok: true, mode, lod, grid, steps, dt: 1 / 60,
        collisionChecked: contact.collisionChecked,
        contactPairs: contact.contactPairs,
        penetrationCount: contact.penetrationCount,
        frames, finalBodies, minY,
        drape: topY - minY,
      };
    }

    if (mode === 'liquid') {
      const count = Math.max(0, Math.min(
        Number(params.particleCount ?? LIQUID_PARTICLES[lod]), LIQUID_PARTICLES[lod] || 0,
      ));
      if (count === 0) {
        // 簡易段階は静止表現（粒子なし）
        return {
          ok: true, mode, lod, particleCount: 0, steps, dt: 1 / 60,
          collisionChecked: true, contactPairs: [], penetrationCount: 0,
          frames: [{ step: 0, time: 0, bodies: [] }], staticRepresentation: true,
        };
      }
      const cols = Math.ceil(Math.cbrt(count));
      const spacing = 0.09;
      let placed = 0;
      for (let y = 0; placed < count; y += 1) {
        for (let x = 0; x < cols && placed < count; x += 1) {
          for (let z = 0; z < cols && placed < count; z += 1) {
            core.addBall({
              id: `liquid-${placed}`, radius: spacing * 0.45,
              position: [(x - cols / 2) * spacing, groundY + 0.3 + y * spacing, (z - cols / 2) * spacing],
              friction: 0.05, restitution: 0, massKg: 0.02,
            });
            placed += 1;
          }
        }
      }
      record(0);
      for (let step = 1; step <= steps; step += 1) {
        core.stepFixed(1);
        if (step % recordEvery === 0 || step === steps) {
          const bodies = core.getBodyStates().filter((b) => b.id !== 'ground');
          const centroid = bodies.reduce((acc, b) => ({
            x: acc.x + b.position.x / bodies.length,
            y: acc.y + b.position.y / bodies.length,
            z: acc.z + b.position.z / bodies.length,
          }), { x: 0, y: 0, z: 0 });
          frames.push({ step, time: step / 60, centroid, bodyCount: bodies.length });
        }
      }
      const contact = core.getContactPairs();
      return {
        ok: true, mode, lod, particleCount: count, steps, dt: 1 / 60,
        collisionChecked: contact.collisionChecked,
        contactPairs: contact.contactPairs,
        penetrationCount: contact.penetrationCount,
        frames,
      };
    }

    // rigid: 部品バウンディングボックスを剛体として落下・接地検証
    // 既定はモデル全体を1剛体として接地検証する（同一モデルの部品同士を
    // 別剛体にすると内壁・外壁などがめり込みとして誤判定される）。
    // 部品単位で見たい場合は params.perPart=true。
    const wholeBbox = object3d?.parts?.length ? meshBbox(object3d.parts) : null;
    const bodies = Array.isArray(params.bodies) && params.bodies.length
      ? params.bodies
      : (!params.perPart && wholeBbox)
        ? [{
          id: object3d.modelId || 'model',
          halfExtents: [
            Math.max(0.01, wholeBbox.width / 2),
            Math.max(0.01, wholeBbox.height / 2),
            Math.max(0.01, wholeBbox.depth / 2),
          ],
          position: [
            (wholeBbox.min[0] + wholeBbox.max[0]) / 2,
            (wholeBbox.min[1] + wholeBbox.max[1]) / 2 + (params.dropHeight ?? 0.5),
            (wholeBbox.min[2] + wholeBbox.max[2]) / 2,
          ],
        }]
        : (object3d?.parts || []).map((part) => {
        const bbox = part.bbox || meshBbox([part]);
        return {
          id: part.id,
          halfExtents: [
            Math.max(0.01, bbox.width / 2),
            Math.max(0.01, bbox.height / 2),
            Math.max(0.01, bbox.depth / 2),
          ],
          position: [
            (bbox.min[0] + bbox.max[0]) / 2,
            (bbox.min[1] + bbox.max[1]) / 2 + (params.dropHeight ?? 0.5),
            (bbox.min[2] + bbox.max[2]) / 2,
          ],
        };
      });
    if (!bodies.length) {
      bodies.push({ id: 'body', halfExtents: [0.5, 0.5, 0.5], position: [0, groundY + 1.5, 0] });
    }
    for (const body of bodies) {
      core.addBox({
        id: body.id, halfExtents: body.halfExtents, position: body.position,
        friction: params.friction ?? 0.5,
        restitution: params.restitution ?? 0,
        massKg: params.massKg ?? 1,
      });
    }
    record(0);
    for (let step = 1; step <= steps; step += 1) {
      core.stepFixed(1);
      if (step % recordEvery === 0 || step === steps) record(step);
    }
    const contact = core.getContactPairs();
    const finalBodies = core.getBodyStates().filter((b) => b.id !== 'ground');
    const grounded = finalBodies.every((b, i) => {
      const halfY = bodies[i]?.halfExtents?.[1] ?? 0.5;
      return Math.abs((b.position.y - halfY) - groundY) < 0.05;
    });
    return {
      ok: true, mode, lod, steps, dt: 1 / 60,
      collisionChecked: contact.collisionChecked,
      contactPairs: contact.contactPairs,
      penetrationCount: contact.penetrationCount,
      frames, finalBodies, grounded,
    };
  }
}
