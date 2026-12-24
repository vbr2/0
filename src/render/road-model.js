/**
 * 道路（承認済みモデル定義 skate-road）の描画。
 * 仕様は src/assets/models/skate-road.json と同一内容を保持し、
 * テストで一致を確認する（ブラウザでJSON importに依存しないため）。
 * 生産はモデリングエンジンの部品リスト生成器＋ThreeAdapter経由。
 * 承認記録: 2026-12-24 Bacon承認（評点4.0・全区間歩道・存在開始年1960年）。
 * 両側歩道各3.0m＋緩衝帯（緑帯）各1.0m、全幅14.0m、歩行経路X=-42〜214。
 * 橋上歩道は橋モデル側（kaitaku-shimanami-bridge version 3、1999年）。
 * 時代投影: 1960年以前は道路を配置しない。1960〜1998年（橋なし時代）は
 * 西側平坦区間（X<=-14）のみ表示し、取付勾配・東側接続は配置しない
 * （西岸転回部・砂色徒歩路・飛び石は area-scenery 側で接続する）。
 * 1999年以降は全区間を表示する。エリアpublished状態は変更しない。
 */
import { generatePartList } from '../modeling/core/PartListGenerator.js';
import { ThreeAdapter } from '../modeling/core/ThreeAdapter.js';

export const SKATE_ROAD_CREATED_YEAR = 1960;
export const SKATE_ROAD = {
  centerlineZ: 24.0, pavementWidth: 6.0, carriagewayWidth: 5.0,
  bridgeCarriagewayWidth: 3.6, sidewalkWidth: 3.0, bufferWidth: 1.0,
  crossSectionWidth: 14.0, pedestrianRouteX: [-42, 214], vehicleRangeX: [-42, 196],
  westFlatMaxX: -14,
};

export const SKATE_ROAD_SPEC = {
  "modelId": "skate-road",
  "name": "道路（全区間歩道・南側直線・取付勾配・歩行接続）",
  "version": "4",
  "published": true,
  "createdYear": 1960,
  "centerlineZ": 24,
  "pavementWidth": 6,
  "carriagewayWidth": 5,
  "laneWidth": 2.5,
  "shoulderWidth": 0.5,
  "bridgeCarriagewayWidth": 3.6,
  "sidewalkWidth": 3,
  "sidewalkZ": [
    17,
    20
  ],
  "sidewalkSouthZ": [
    28,
    31
  ],
  "crossSectionWidth": 14,
  "greenVergeWidth": 1,
  "rampGrade": 0.1,
  "vehicleRangeX": [
    -42,
    196
  ],
  "sidewalkSections": {
    "flat": [
      -42,
      -14
    ],
    "westRamp": [
      -14,
      16
    ],
    "bridge": [
      16,
      166
    ],
    "eastRamp": [
      166,
      196
    ],
    "eastLink": [
      196,
      214
    ]
  },
  "bridgeSidewalk": "橋モデル（kaitaku-shimanami-bridge version 3）へ追加。承認済み橋面6.0m・車道3.6mは不変、橋面外側へ緩衝帯1.0m＋歩道3.0mを両側張り出し。橋上歩道の存在開始年は1999年。",
  "craftsmen": {
    "road": "庭師",
    "fixtures": "からくり師"
  },
  "reference": "road1主参照・road3/road2副参照（候補提示_評価表_20261224.md）",
  "parts": [
    {
      "id": "asphalt",
      "geometry": "box-instances",
      "color": "#4B5563",
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -28,
              0.03,
              24
            ],
            "size": [
              28,
              0.06,
              6
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              1,
              1.41,
              24
            ],
            "size": [
              30.14962686336267,
              0.24,
              6
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              181,
              1.41,
              24
            ],
            "size": [
              30.14962686336267,
              0.24,
              6
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          }
        ]
      }
    },
    {
      "id": "turnarounds",
      "geometry": "cylinder-instances",
      "color": "#4B5563",
      "params": {
        "rule": "explicit",
        "segments": 12,
        "instances": [
          {
            "position": [
              -42,
              0.03,
              24
            ],
            "radius": 7.5,
            "height": 0.06,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              196,
              0.03,
              24
            ],
            "radius": 7.5,
            "height": 0.06,
            "rotation": [
              0,
              0,
              0
            ]
          }
        ]
      }
    },
    {
      "id": "embankment",
      "geometry": "box-instances",
      "color": "#5B7A4E",
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -9.5,
              0.068,
              24
            ],
            "size": [
              3,
              0.13500000000000004,
              16.8
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -9.5,
              0.18,
              24
            ],
            "size": [
              3,
              0.09000000000000001,
              15.6
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -9.5,
              0.263,
              24
            ],
            "size": [
              3,
              0.07500000000000001,
              14.4
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -6.5,
              0.135,
              24
            ],
            "size": [
              3,
              0.2700000000000001,
              16.8
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -6.5,
              0.36,
              24
            ],
            "size": [
              3,
              0.18000000000000002,
              15.6
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -6.5,
              0.525,
              24
            ],
            "size": [
              3,
              0.15000000000000002,
              14.4
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -3.5,
              0.202,
              24
            ],
            "size": [
              3,
              0.40499999999999997,
              16.8
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -3.5,
              0.54,
              24
            ],
            "size": [
              3,
              0.26999999999999996,
              15.6
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -3.5,
              0.787,
              24
            ],
            "size": [
              3,
              0.22499999999999998,
              14.4
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -0.5,
              0.27,
              24
            ],
            "size": [
              3,
              0.5400000000000001,
              16.8
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -0.5,
              0.72,
              24
            ],
            "size": [
              3,
              0.36000000000000004,
              15.6
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -0.5,
              1.05,
              24
            ],
            "size": [
              3,
              0.30000000000000004,
              14.4
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              2.5,
              0.338,
              24
            ],
            "size": [
              3,
              0.675,
              16.8
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              2.5,
              0.9,
              24
            ],
            "size": [
              3,
              0.44999999999999996,
              15.6
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              2.5,
              1.313,
              24
            ],
            "size": [
              3,
              0.375,
              14.4
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              5.5,
              0.405,
              24
            ],
            "size": [
              3,
              0.8099999999999999,
              16.8
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              5.5,
              1.08,
              24
            ],
            "size": [
              3,
              0.5399999999999999,
              15.6
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              5.5,
              1.575,
              24
            ],
            "size": [
              3,
              0.44999999999999996,
              14.4
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              8.5,
              0.472,
              24
            ],
            "size": [
              3,
              0.9449999999999998,
              16.8
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              8.5,
              1.26,
              24
            ],
            "size": [
              3,
              0.6299999999999999,
              15.6
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              8.5,
              1.837,
              24
            ],
            "size": [
              3,
              0.5249999999999999,
              14.4
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              11.5,
              0.54,
              24
            ],
            "size": [
              3,
              1.0800000000000003,
              16.8
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              11.5,
              1.44,
              24
            ],
            "size": [
              3,
              0.7200000000000001,
              15.6
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              11.5,
              2.1,
              24
            ],
            "size": [
              3,
              0.6000000000000001,
              14.4
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              14.5,
              0.608,
              24
            ],
            "size": [
              3,
              1.215,
              16.8
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              14.5,
              1.62,
              24
            ],
            "size": [
              3,
              0.81,
              15.6
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              14.5,
              2.363,
              24
            ],
            "size": [
              3,
              0.675,
              14.4
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              167.5,
              0.608,
              24
            ],
            "size": [
              3,
              1.215,
              16.8
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              167.5,
              1.62,
              24
            ],
            "size": [
              3,
              0.81,
              15.6
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              167.5,
              2.363,
              24
            ],
            "size": [
              3,
              0.675,
              14.4
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              170.5,
              0.54,
              24
            ],
            "size": [
              3,
              1.08,
              16.8
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              170.5,
              1.44,
              24
            ],
            "size": [
              3,
              0.72,
              15.6
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              170.5,
              2.1,
              24
            ],
            "size": [
              3,
              0.6,
              14.4
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              173.5,
              0.473,
              24
            ],
            "size": [
              3,
              0.9450000000000001,
              16.8
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              173.5,
              1.26,
              24
            ],
            "size": [
              3,
              0.63,
              15.6
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              173.5,
              1.838,
              24
            ],
            "size": [
              3,
              0.525,
              14.4
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              176.5,
              0.405,
              24
            ],
            "size": [
              3,
              0.8099999999999999,
              16.8
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              176.5,
              1.08,
              24
            ],
            "size": [
              3,
              0.5399999999999999,
              15.6
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              176.5,
              1.575,
              24
            ],
            "size": [
              3,
              0.44999999999999996,
              14.4
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              179.5,
              0.338,
              24
            ],
            "size": [
              3,
              0.675,
              16.8
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              179.5,
              0.9,
              24
            ],
            "size": [
              3,
              0.44999999999999996,
              15.6
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              179.5,
              1.313,
              24
            ],
            "size": [
              3,
              0.375,
              14.4
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              182.5,
              0.27,
              24
            ],
            "size": [
              3,
              0.5400000000000001,
              16.8
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              182.5,
              0.72,
              24
            ],
            "size": [
              3,
              0.36000000000000004,
              15.6
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              182.5,
              1.05,
              24
            ],
            "size": [
              3,
              0.30000000000000004,
              14.4
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              185.5,
              0.203,
              24
            ],
            "size": [
              3,
              0.4050000000000002,
              16.8
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              185.5,
              0.54,
              24
            ],
            "size": [
              3,
              0.2700000000000001,
              15.6
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              185.5,
              0.788,
              24
            ],
            "size": [
              3,
              0.2250000000000001,
              14.4
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              188.5,
              0.135,
              24
            ],
            "size": [
              3,
              0.26999999999999985,
              16.8
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              188.5,
              0.36,
              24
            ],
            "size": [
              3,
              0.17999999999999988,
              15.6
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              188.5,
              0.525,
              24
            ],
            "size": [
              3,
              0.1499999999999999,
              14.4
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              191.5,
              0.067,
              24
            ],
            "size": [
              3,
              0.13499999999999993,
              16.8
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              191.5,
              0.18,
              24
            ],
            "size": [
              3,
              0.08999999999999994,
              15.6
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              191.5,
              0.262,
              24
            ],
            "size": [
              3,
              0.07499999999999996,
              14.4
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              15,
              1.4,
              19
            ],
            "size": [
              2,
              2.8,
              4
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              15,
              1.4,
              29
            ],
            "size": [
              2,
              2.8,
              4
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              167,
              1.4,
              19
            ],
            "size": [
              2,
              2.8,
              4
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              167,
              1.4,
              29
            ],
            "size": [
              2,
              2.8,
              4
            ],
            "rotation": [
              0,
              0,
              0
            ]
          }
        ]
      }
    },
    {
      "id": "center-dashes",
      "geometry": "box-instances",
      "color": "#F8FAFC",
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -40.5,
              0.075,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -37.5,
              0.075,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -34.5,
              0.075,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -31.5,
              0.075,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -28.5,
              0.075,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -25.5,
              0.075,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -22.5,
              0.075,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -19.5,
              0.075,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -16.5,
              0.075,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -12.5,
              0.19,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              -9.5,
              0.49,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              -6.5,
              0.79,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              -3.5,
              1.09,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              -0.5,
              1.39,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              2.5,
              1.69,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              5.5,
              1.99,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              8.5,
              2.29,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              11.5,
              2.59,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              14.5,
              2.89,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              167.5,
              2.89,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              170.5,
              2.59,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              173.5,
              2.29,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              176.5,
              1.99,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              179.5,
              1.69,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              182.5,
              1.39,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              185.5,
              1.09,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              188.5,
              0.79,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              191.5,
              0.49,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              194.5,
              0.19,
              24
            ],
            "size": [
              1.5,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          }
        ]
      }
    },
    {
      "id": "edge-lines",
      "geometry": "box-instances",
      "color": "#F8FAFC",
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -28,
              0.075,
              21.5
            ],
            "size": [
              28,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -28,
              0.075,
              26.5
            ],
            "size": [
              28,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              1,
              1.54,
              21.5
            ],
            "size": [
              30.14962686336267,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              1,
              1.54,
              26.5
            ],
            "size": [
              30.14962686336267,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              181,
              1.54,
              21.5
            ],
            "size": [
              30.14962686336267,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              181,
              1.54,
              26.5
            ],
            "size": [
              30.14962686336267,
              0.03,
              0.15
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          }
        ]
      }
    },
    {
      "id": "crosswalk",
      "geometry": "box-instances",
      "color": "#F8FAFC",
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -27,
              0.08,
              21.4
            ],
            "size": [
              2,
              0.03,
              0.45
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -27,
              0.08,
              22.3
            ],
            "size": [
              2,
              0.03,
              0.45
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -27,
              0.08,
              23.2
            ],
            "size": [
              2,
              0.03,
              0.45
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -27,
              0.08,
              24.1
            ],
            "size": [
              2,
              0.03,
              0.45
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -27,
              0.08,
              25
            ],
            "size": [
              2,
              0.03,
              0.45
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -27,
              0.08,
              25.9
            ],
            "size": [
              2,
              0.03,
              0.45
            ],
            "rotation": [
              0,
              0,
              0
            ]
          }
        ]
      }
    },
    {
      "id": "sidewalk",
      "geometry": "box-instances",
      "color": "#9CA3AF",
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -28,
              0.05,
              18.5
            ],
            "size": [
              28,
              0.1,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -28,
              0.05,
              29.5
            ],
            "size": [
              28,
              0.1,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -27,
              0.05,
              20.5
            ],
            "size": [
              2,
              0.1,
              1
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -27,
              0.05,
              27.5
            ],
            "size": [
              2,
              0.1,
              1
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              205,
              0.05,
              18.5
            ],
            "size": [
              18,
              0.1,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              205,
              0.05,
              29.5
            ],
            "size": [
              18,
              0.1,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              1,
              1.51,
              18.5
            ],
            "size": [
              30.14962686336267,
              0.18,
              3
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              1,
              1.51,
              29.5
            ],
            "size": [
              30.14962686336267,
              0.18,
              3
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              181,
              1.51,
              18.5
            ],
            "size": [
              30.14962686336267,
              0.18,
              3
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              181,
              1.51,
              29.5
            ],
            "size": [
              30.14962686336267,
              0.18,
              3
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          }
        ]
      }
    },
    {
      "id": "green-verge",
      "geometry": "box-instances",
      "color": "#5B7A4E",
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -28,
              0.04,
              20.5
            ],
            "size": [
              28,
              0.08,
              1
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -28,
              0.04,
              27.5
            ],
            "size": [
              28,
              0.08,
              1
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              205,
              0.04,
              21.25
            ],
            "size": [
              18,
              0.08,
              2.5
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              205,
              0.04,
              26.75
            ],
            "size": [
              18,
              0.08,
              2.5
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              1,
              1.5,
              20.5
            ],
            "size": [
              30.14962686336267,
              0.16,
              1
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              1,
              1.5,
              27.5
            ],
            "size": [
              30.14962686336267,
              0.16,
              1
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              181,
              1.5,
              20.5
            ],
            "size": [
              30.14962686336267,
              0.16,
              1
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              181,
              1.5,
              27.5
            ],
            "size": [
              30.14962686336267,
              0.16,
              1
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          }
        ]
      }
    },
    {
      "id": "footpath",
      "geometry": "box-instances",
      "color": "#D9C9A3",
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -27,
              0.04,
              3.5
            ],
            "size": [
              2,
              0.08,
              27
            ],
            "rotation": [
              0,
              0,
              0
            ]
          }
        ]
      }
    },
    {
      "id": "gravel-link",
      "geometry": "box-instances",
      "color": "#B8A888",
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              205,
              0.04,
              24
            ],
            "size": [
              18,
              0.08,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          }
        ]
      }
    },
    {
      "id": "sidewalk-joints",
      "geometry": "box-instances",
      "color": "#6B7280",
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -40.25,
              0.105,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -40.25,
              0.105,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -36.75,
              0.105,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -36.75,
              0.105,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -33.25,
              0.105,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -33.25,
              0.105,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -29.75,
              0.105,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -29.75,
              0.105,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -26.25,
              0.105,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -26.25,
              0.105,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -22.75,
              0.105,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -22.75,
              0.105,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -19.25,
              0.105,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -19.25,
              0.105,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -15.75,
              0.105,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -15.75,
              0.105,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -10.5,
              0.455,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              -10.5,
              0.455,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              -7,
              0.805,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              -7,
              0.805,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              -3.5,
              1.155,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              -3.5,
              1.155,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              0,
              1.505,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              0,
              1.505,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              3.5,
              1.855,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              3.5,
              1.855,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              7,
              2.205,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              7,
              2.205,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              10.5,
              2.555,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              10.5,
              2.555,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              14,
              2.905,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              14,
              2.905,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              169.5,
              2.755,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              169.5,
              2.755,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              173,
              2.405,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              173,
              2.405,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              176.5,
              2.055,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              176.5,
              2.055,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              180,
              1.705,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              180,
              1.705,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              183.5,
              1.355,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              183.5,
              1.355,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              187,
              1.005,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              187,
              1.005,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              190.5,
              0.655,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              190.5,
              0.655,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              194,
              0.305,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              194,
              0.305,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              199.5,
              0.105,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              199.5,
              0.105,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              203,
              0.105,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              203,
              0.105,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              206.5,
              0.105,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              206.5,
              0.105,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              210,
              0.105,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              210,
              0.105,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              213.5,
              0.105,
              18.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              213.5,
              0.105,
              29.5
            ],
            "size": [
              0.08,
              0.02,
              3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          }
        ]
      }
    },
    {
      "id": "sidewalk-railing-posts",
      "geometry": "cylinder-instances",
      "color": "#CBD5E1",
      "params": {
        "rule": "explicit",
        "segments": 12,
        "instances": [
          {
            "position": [
              -14,
              0.65,
              17.15
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -11,
              0.95,
              17.15
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -8,
              1.25,
              17.15
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -5,
              1.55,
              17.15
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -2,
              1.85,
              17.15
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              1,
              2.15,
              17.15
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              4,
              2.45,
              17.15
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              7,
              2.75,
              17.15
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              10,
              3.05,
              17.15
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              13,
              3.35,
              17.15
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              16,
              3.65,
              17.15
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -14,
              0.65,
              30.85
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -11,
              0.95,
              30.85
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -8,
              1.25,
              30.85
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -5,
              1.55,
              30.85
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -2,
              1.85,
              30.85
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              1,
              2.15,
              30.85
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              4,
              2.45,
              30.85
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              7,
              2.75,
              30.85
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              10,
              3.05,
              30.85
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              13,
              3.35,
              30.85
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              16,
              3.65,
              30.85
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              166,
              3.65,
              17.15
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              169,
              3.35,
              17.15
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              172,
              3.05,
              17.15
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              175,
              2.75,
              17.15
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              178,
              2.45,
              17.15
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              181,
              2.15,
              17.15
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              184,
              1.85,
              17.15
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              187,
              1.55,
              17.15
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              190,
              1.25,
              17.15
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              193,
              0.95,
              17.15
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              196,
              0.65,
              17.15
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              166,
              3.65,
              30.85
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              169,
              3.35,
              30.85
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              172,
              3.05,
              30.85
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              175,
              2.75,
              30.85
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              178,
              2.45,
              30.85
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              181,
              2.15,
              30.85
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              184,
              1.85,
              30.85
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              187,
              1.55,
              30.85
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              190,
              1.25,
              30.85
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              193,
              0.95,
              30.85
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              196,
              0.65,
              30.85
            ],
            "radius": 0.04,
            "height": 1.1,
            "rotation": [
              0,
              0,
              0
            ]
          }
        ]
      }
    },
    {
      "id": "sidewalk-rails",
      "geometry": "box-instances",
      "color": "#CBD5E1",
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              1,
              2.15,
              17.15
            ],
            "size": [
              30.14962686336267,
              0.05,
              0.05
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              1,
              2.7,
              17.15
            ],
            "size": [
              30.14962686336267,
              0.05,
              0.05
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              1,
              2.15,
              30.85
            ],
            "size": [
              30.14962686336267,
              0.05,
              0.05
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              1,
              2.7,
              30.85
            ],
            "size": [
              30.14962686336267,
              0.05,
              0.05
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              181,
              2.15,
              17.15
            ],
            "size": [
              30.14962686336267,
              0.05,
              0.05
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              181,
              2.7,
              17.15
            ],
            "size": [
              30.14962686336267,
              0.05,
              0.05
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              181,
              2.15,
              30.85
            ],
            "size": [
              30.14962686336267,
              0.05,
              0.05
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              181,
              2.7,
              30.85
            ],
            "size": [
              30.14962686336267,
              0.05,
              0.05
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          }
        ]
      }
    },
    {
      "id": "lamp-poles",
      "geometry": "cylinder-instances",
      "color": "#334155",
      "params": {
        "rule": "explicit",
        "segments": 12,
        "instances": [
          {
            "position": [
              -39,
              2.25,
              20.6
            ],
            "radius": 0.07,
            "height": 4.5,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -24,
              2.25,
              27.4
            ],
            "radius": 0.07,
            "height": 4.5,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -9,
              2.75,
              20.6
            ],
            "radius": 0.07,
            "height": 4.5,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              6,
              4.25,
              27.4
            ],
            "radius": 0.07,
            "height": 4.5,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              171,
              4.75,
              20.6
            ],
            "radius": 0.07,
            "height": 4.5,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              186,
              3.25,
              27.4
            ],
            "radius": 0.07,
            "height": 4.5,
            "rotation": [
              0,
              0,
              0
            ]
          }
        ]
      }
    },
    {
      "id": "lamp-arms",
      "geometry": "box-instances",
      "color": "#334155",
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -39,
              4.45,
              21.2
            ],
            "size": [
              0.08,
              0.08,
              1.2
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -24,
              4.45,
              26.8
            ],
            "size": [
              0.08,
              0.08,
              1.2
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -9,
              4.95,
              21.2
            ],
            "size": [
              0.08,
              0.08,
              1.2
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              6,
              6.45,
              26.8
            ],
            "size": [
              0.08,
              0.08,
              1.2
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              171,
              6.95,
              21.2
            ],
            "size": [
              0.08,
              0.08,
              1.2
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              186,
              5.45,
              26.8
            ],
            "size": [
              0.08,
              0.08,
              1.2
            ],
            "rotation": [
              0,
              0,
              0
            ]
          }
        ]
      }
    },
    {
      "id": "lamp-heads",
      "geometry": "box-instances",
      "color": "#FFD27D",
      "emissive": "#FFD27D",
      "emissiveIntensity": 1.2,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -39,
              4.38,
              21.75
            ],
            "size": [
              0.55,
              0.12,
              0.28
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -24,
              4.38,
              26.25
            ],
            "size": [
              0.55,
              0.12,
              0.28
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -9,
              4.88,
              21.75
            ],
            "size": [
              0.55,
              0.12,
              0.28
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              6,
              6.38,
              26.25
            ],
            "size": [
              0.55,
              0.12,
              0.28
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              171,
              6.88,
              21.75
            ],
            "size": [
              0.55,
              0.12,
              0.28
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              186,
              5.38,
              26.25
            ],
            "size": [
              0.55,
              0.12,
              0.28
            ],
            "rotation": [
              0,
              0,
              0
            ]
          }
        ]
      }
    },
    {
      "id": "sign-poles",
      "geometry": "cylinder-instances",
      "color": "#334155",
      "params": {
        "rule": "explicit",
        "segments": 12,
        "instances": [
          {
            "position": [
              -16,
              1.1,
              20.4
            ],
            "radius": 0.05,
            "height": 2.2,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              196,
              1.1,
              15.8
            ],
            "radius": 0.05,
            "height": 2.2,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -42,
              1.1,
              15.8
            ],
            "radius": 0.05,
            "height": 2.2,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -25.2,
              1.1,
              20.3
            ],
            "radius": 0.05,
            "height": 2.2,
            "rotation": [
              0,
              0,
              0
            ]
          }
        ]
      }
    },
    {
      "id": "sign-boards",
      "geometry": "box-instances",
      "color": "#1D4ED8",
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -16,
              2.1,
              20.4
            ],
            "size": [
              0.9,
              0.7,
              0.06
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              196,
              2.1,
              15.8
            ],
            "size": [
              0.9,
              0.7,
              0.06
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -42,
              2.1,
              15.8
            ],
            "size": [
              0.9,
              0.7,
              0.06
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -25.2,
              2.1,
              20.3
            ],
            "size": [
              0.9,
              0.7,
              0.06
            ],
            "rotation": [
              0,
              0,
              0
            ]
          }
        ]
      }
    },
    {
      "id": "sign-faces",
      "geometry": "box-instances",
      "color": "#FFFFFF",
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -16,
              2.1,
              20.445
            ],
            "size": [
              0.7,
              0.5,
              0.03
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              196,
              2.1,
              15.845
            ],
            "size": [
              0.7,
              0.5,
              0.03
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -42,
              2.1,
              15.845
            ],
            "size": [
              0.7,
              0.5,
              0.03
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -25.2,
              2.1,
              20.345
            ],
            "size": [
              0.7,
              0.5,
              0.03
            ],
            "rotation": [
              0,
              0,
              0
            ]
          }
        ]
      }
    },
    {
      "id": "guardrail-posts",
      "geometry": "cylinder-instances",
      "color": "#CBD5E1",
      "params": {
        "rule": "explicit",
        "segments": 12,
        "instances": [
          {
            "position": [
              -14,
              0.3,
              20.8
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -11,
              0.6,
              20.8
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -8,
              0.9,
              20.8
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -5,
              1.2,
              20.8
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -2,
              1.5,
              20.8
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              1,
              1.8,
              20.8
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              4,
              2.1,
              20.8
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              7,
              2.4,
              20.8
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              10,
              2.7,
              20.8
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              13,
              3,
              20.8
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              16,
              3.3,
              20.8
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -14,
              0.3,
              27.2
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -11,
              0.6,
              27.2
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -8,
              0.9,
              27.2
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -5,
              1.2,
              27.2
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              -2,
              1.5,
              27.2
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              1,
              1.8,
              27.2
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              4,
              2.1,
              27.2
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              7,
              2.4,
              27.2
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              10,
              2.7,
              27.2
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              13,
              3,
              27.2
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              16,
              3.3,
              27.2
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              166,
              3.3,
              20.8
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              169,
              3,
              20.8
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              172,
              2.7,
              20.8
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              175,
              2.4,
              20.8
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              178,
              2.1,
              20.8
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              181,
              1.8,
              20.8
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              184,
              1.5,
              20.8
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              187,
              1.2,
              20.8
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              190,
              0.9,
              20.8
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              193,
              0.6,
              20.8
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              196,
              0.3,
              20.8
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              166,
              3.3,
              27.2
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              169,
              3,
              27.2
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              172,
              2.7,
              27.2
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              175,
              2.4,
              27.2
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              178,
              2.1,
              27.2
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              181,
              1.8,
              27.2
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              184,
              1.5,
              27.2
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              187,
              1.2,
              27.2
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              190,
              0.9,
              27.2
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              193,
              0.6,
              27.2
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              196,
              0.3,
              27.2
            ],
            "radius": 0.05,
            "height": 0.6,
            "rotation": [
              0,
              0,
              0
            ]
          }
        ]
      }
    },
    {
      "id": "guardrails",
      "geometry": "box-instances",
      "color": "#CBD5E1",
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              1,
              1.85,
              20.8
            ],
            "size": [
              30.14962686336267,
              0.09,
              0.05
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              1,
              2.1,
              20.8
            ],
            "size": [
              30.14962686336267,
              0.09,
              0.05
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              1,
              1.85,
              27.2
            ],
            "size": [
              30.14962686336267,
              0.09,
              0.05
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              1,
              2.1,
              27.2
            ],
            "size": [
              30.14962686336267,
              0.09,
              0.05
            ],
            "rotation": [
              0,
              0,
              0.0997
            ]
          },
          {
            "position": [
              181,
              1.85,
              20.8
            ],
            "size": [
              30.14962686336267,
              0.09,
              0.05
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              181,
              2.1,
              20.8
            ],
            "size": [
              30.14962686336267,
              0.09,
              0.05
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              181,
              1.85,
              27.2
            ],
            "size": [
              30.14962686336267,
              0.09,
              0.05
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          },
          {
            "position": [
              181,
              2.1,
              27.2
            ],
            "size": [
              30.14962686336267,
              0.09,
              0.05
            ],
            "rotation": [
              0,
              0,
              -0.0997
            ]
          }
        ]
      }
    }
  ],
  "type": "structure",
  "areaId": "skate",
  "position": [
    0,
    0,
    0
  ],
  "note": "2026-12-24 Bacon承認（評点4.0）。両側歩道各3.0m＋緩衝帯（緑帯）各1.0m、全幅14.0m、歩行経路X=-42〜214。橋上歩道は橋モデル側の張り出し（車道3.6m維持、存在開始年1999年）。道路は1960年以降のみ存在し、それ以前は舗装道路・歩道・街灯・標識を配置しない（砂利道代替は対象外）。橋なし時代（1960〜1998年）は取付勾配・東側接続を配置せず、西側平坦道路から西岸転回部・砂色徒歩路・飛び石へ接続する。エリアpublished状態は変更しない。",
  "era": {
    "createdYear": 1960,
    "note": "1960年以降のみ存在。橋上歩道は橋の1999年に従う"
  },
  "approval": {
    "date": "2026-12-24",
    "approver": "Bacon",
    "score": 4.0,
    "note": "全区間歩道で承認（橋モデル差し替え・存在開始年1960年案含む）"
  }
};
;

/**
 * 承認済み道路のGroupを生成する。部品インスタンスを中心Xで
 * 西側平坦区間（west）と取付・東側区間（approach）に分けて描画し、
 * 時代投影で切り替えられるようにする（定義JSON自体は単一モデル）。
 * setEraState({ present, hasBridge }) で出現・消失を切り替える。
 */
function splitSpec(spec, keepWest) {
  const parts = [];
  for (const part of spec.parts) {
    const instances = part.params?.instances;
    if (!Array.isArray(instances)) { if (keepWest) parts.push(part); continue; }
    const kept = instances.filter((inst) => {
      const x = inst.position?.[0] ?? 0;
      return keepWest ? x <= SKATE_ROAD.westFlatMaxX : x > SKATE_ROAD.westFlatMaxX;
    });
    if (kept.length) parts.push({ ...part, params: { ...part.params, instances: kept } });
  }
  return { ...spec, modelId: `${spec.modelId}-${keepWest ? 'west' : 'approach'}`, parts };
}

export function buildSkateRoad(THREE) {
  const generated = generatePartList(SKATE_ROAD_SPEC);
  const adapter = new ThreeAdapter(null);
  adapter.attachThree(THREE);
  const group = new THREE.Group();
  group.name = 'skate-road';
  const entries = {};
  for (const [key, keepWest] of [['west', true], ['approach', false]]) {
    const sub = generatePartList(splitSpec(SKATE_ROAD_SPEC, keepWest));
    const res = adapter.addModel(sub);
    if (!res.ok) throw new Error(`skate road build failed: ${res.reason}`);
    const entry = adapter.getObjectEntry(sub.modelId);
    entries[key] = entry;
    group.add(entry.group);
  }
  let present = true;
  let hasBridge = true;
  function setEraState({ present: nextPresent = true, hasBridge: nextBridge = true } = {}) {
    present = Boolean(nextPresent);
    hasBridge = Boolean(nextBridge);
    entries.west.group.visible = present;
    entries.approach.group.visible = present && hasBridge;
    group.visible = present;
    return { present, hasBridge };
  }
  setEraState({ present: true, hasBridge: true });
  return {
    group,
    generated,
    setEraState,
    getState: () => ({
      present, hasBridge, visible: group.visible,
      westVisible: entries.west.group.visible,
      approachVisible: entries.approach.group.visible,
      triangles: generated.triangles,
    }),
    dispose() {
      for (const entry of Object.values(entries)) {
        for (const geo of entry.geometries) geo.dispose?.();
        for (const mat of entry.materials) mat.dispose?.();
      }
    },
  };
}
