import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { attachContracts } from '../remote/operable-base.js';

export class AvatarController {
  constructor(tendonMatrix, motionPlayer, eventBus = null, role = 'player') {
    this._tendonMatrix = tendonMatrix;
    this._motionPlayer = motionPlayer;
    this._eventBus = eventBus;
    this._role = role;
    this._position = { x: 0, y: 0, z: 0 };
    this._rotation = { x: 0, y: 0, z: 0 };
    this._lastMotion = null;

    attachContracts(this, {
      stableId: 'engine.AvatarController',
      className: 'AvatarController',
      systemId: 'engine',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {
        triggerMotion: {
          params: [{ name: 'intentOrPoseId', type: 'string', required: true }],
          handler: ({ intentOrPoseId }) => this.triggerMotion(intentOrPoseId),
        },
        setTransform: {
          params: [
            { name: 'position', type: 'object', required: true },
            { name: 'rotation', type: 'object', required: false },
          ],
          handler: ({ position, rotation }) => this.setTransform(position, rotation),
        },
      },
      snapshot: () => ({
        role: this._role,
        position: { ...this._position },
        rotation: { ...this._rotation },
        lastMotion: this._lastMotion,
      }),
    });
  }

  update(_deltaTime) {}

  applyTendonFrame(values) {
    this._tendonMatrix.setMatrix(values);
  }

  triggerMotion(intentOrPoseId) {
    const ok =
      this._motionPlayer.playByIntent(intentOrPoseId) ||
      this._motionPlayer.playByPoseName(intentOrPoseId);
    if (ok) {
      this._lastMotion = intentOrPoseId;
      const event = {
        type: 'engine.motion-triggered',
        sourceId: 'engine.AvatarController',
        motionId: intentOrPoseId,
      };
      this._emitDirectEvent(event);
      this._eventBus?.publish(event);
    }
    return ok;
  }

  setTransform(position, rotation) {
    if (position) this._position = { ...this._position, ...position };
    if (rotation) this._rotation = { ...this._rotation, ...rotation };
  }
}
