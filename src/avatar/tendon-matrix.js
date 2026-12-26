import { attachContracts } from '../remote/operable-base.js';
import { clampTendonValue, NEUTRAL_CENTER } from './tendon-math.js';

export const EXPRESSION_ROWS = 12;
export const EYE_LOOK_ROWS = 4;

export class TendonMatrix {
  constructor(skeletalRows = 92) {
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

  // 全108行（腱92＋表情12＋眼球4）を一括設定する
  setRows(rows = []) {
    this.setMatrix(rows.slice(0, this._skeletal.length));
    this.setExpression(rows.slice(this._skeletal.length, this._skeletal.length + EXPRESSION_ROWS));
    this.setEyeLook(rows.slice(this._skeletal.length + EXPRESSION_ROWS,
      this._skeletal.length + EXPRESSION_ROWS + EYE_LOOK_ROWS));
  }

  getMatrix() {
    return {
      skeletal: this._skeletal.slice(),
      expressions: this._expressions.slice(),
      eyeLook: this._eyeLook.slice(),
      rows: [...this._skeletal, ...this._expressions, ...this._eyeLook],
    };
  }

  resetToNeutral() {
    this._skeletal.fill(0);
    this._expressions.fill(0);
    this._eyeLook.fill(NEUTRAL_CENTER);
  }
}
