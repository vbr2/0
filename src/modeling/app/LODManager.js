import { attachContracts } from '../../remote/operable-base.js';
import { getQualityPreset } from './Presets.js';

export class LODManager {
  constructor(eventBus = null, profile = 'low') {
    this._eventBus = eventBus;
    this._profile = profile;
    this._state = 'ready';
    attachContracts(this, {
      stableId: 'modeling.LODManager',
      className: 'LODManager',
      systemId: 'modeling',
      contracts: [],
      operations: {
        selectLevel: {
          params: [{ name: 'distance', type: 'number', required: true }],
          handler: ({ distance }) => this.selectLevel(distance),
        },
      },
      snapshot: () => ({ state: this._state, profile: this._profile }),
    });
  }

  selectLevel(distance) {
    const [d0, d1, d2] = getQualityPreset(this._profile).lodDistances;
    const d = Number(distance || 0);
    if (d <= d0) return 0;
    if (d <= d1) return 1;
    if (d <= d2) return 2;
    return -1; // 距離間引き（非表示）
  }
}
