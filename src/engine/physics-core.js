import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { INITIALIZABLE_CONTRACT } from '../remote/initializable-contract.js';
import { attachContracts } from '../remote/operable-base.js';

export class PhysicsCore {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._status = 'fallback'; // ready | fallback
    this._bodies = new Map();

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
      snapshot: () => ({ status: this._status, bodyCount: this._bodies.size }),
      onDispose: () => this._bodies.clear(),
    });
  }

  initialize() {
    // Rapier WASM 未同梱環境では静止配置フォールバックへ移行し通知する
    this._status = 'fallback';
    const event = {
      type: 'engine.physics-fallback',
      sourceId: 'engine.PhysicsCore',
      reason: 'RAPIER_NOT_BUNDLED',
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }

  step(_deltaTime) {}

  addRigidBody(definition) {
    const id = definition?.id || `body-${this._bodies.size + 1}`;
    this._bodies.set(id, definition);
    return id;
  }

  removeRigidBody(id) {
    return this._bodies.delete(id);
  }
}
