import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { attachContracts } from '../remote/operable-base.js';

export class CirculationWalker {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._topicTarget = null;

    attachContracts(this, {
      stableId: 'shop.CirculationWalker',
      className: 'CirculationWalker',
      systemId: 'shop',
      contracts: [EVENT_SOURCE_CONTRACT],
      operations: {
        setTopicTarget: {
          params: [{ name: 'targetId', type: 'string', required: true }],
          handler: ({ targetId }) => this.setTopicTarget(targetId),
        },
      },
      snapshot: () => ({ topicTarget: this._topicTarget }),
    });
  }

  setTopicTarget(targetId) {
    this._topicTarget = targetId;
    const event = {
      type: 'shop.topic-target-changed',
      sourceId: 'shop.CirculationWalker',
      targetId,
    };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }
}
