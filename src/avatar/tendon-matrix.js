import { attachContracts } from '../remote/operable-base.js';
import { clampTendonValue, NEUTRAL_CENTER } from './tendon-math.js';

export const EXPRESSION_ROWS = 12;
export const EYE_LOOK_ROWS = 4;

export class TendonMatrix {
  constructor(skeletalRows = 16) {
    this._skeletal = new Array(skeletalRows).fill(0);
    this._expressions = new Array(EXPRESSION_ROWS).fill(0);
    this._eyeLook = new Array(EYE_LOOK_ROWS).fill(NEUTRAL_CENTER);

    attachContracts(this, {
      stableId: 'engine.TendonMatrix',
      className: 'TendonMatrix',
      systemId: 'engine',
      contracts: [],
      operations: {
        setRow: {
          params: [
            { name: 'index', type: 'number', required: true },
            { name: 'value', type: 'number', required: true },
          ],
          handler: ({ index, value }) => this.setRow(index, value),
        },
        resetToNeutral: {
          params: [],
          handler: () => this.resetToNeutral(),
        },
        getMatrix: {
          params: [],
          handler: () => this.getMatrix(),
        },
      },
      snapshot: () => ({
        skeletalRows: this._skeletal.length,
        expressionRows: this._expressions.length,
        eyeLookRows: this._eyeLook.length,
        range: [0, 1],
      }),
    });
  }

  setRow(index, value) {
    if (index >= 0 && index < this._skeletal.length) {
      this._skeletal[index] = clampTendonValue(value);
    }
  }

  setMatrix(values = []) {
    for (let i = 0; i < Math.min(values.length, this._skeletal.length); i += 1) {
      this._skeletal[i] = clampTendonValue(values[i]);
    }
  }

  setExpression(values = []) {
    for (let i = 0; i < Math.min(values.length, EXPRESSION_ROWS); i += 1) {
      this._expressions[i] = clampTendonValue(values[i]);
    }
  }

  setEyeLook(values = []) {
    for (let i = 0; i < Math.min(values.length, EYE_LOOK_ROWS); i += 1) {
      this._eyeLook[i] = clampTendonValue(values[i]);
    }
  }

  getMatrix() {
    return {
      skeletal: this._skeletal.slice(),
      expressions: this._expressions.slice(),
      eyeLook: this._eyeLook.slice(),
    };
  }

  resetToNeutral() {
    this._skeletal.fill(0);
    this._expressions.fill(0);
    this._eyeLook.fill(NEUTRAL_CENTER);
  }
}
