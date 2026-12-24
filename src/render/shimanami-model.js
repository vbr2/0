/**
 * しまなみ海道モデル（承認済みモデル定義 kaitaku-shimanami-bridge /
 * kaitaku-shimanami-strait）の描画。
 * 仕様は src/assets/models/kaitaku-shimanami-*.json と同一内容を保持し、
 * テストで一致を確認する（ブラウザでJSON importに依存しないため）。
 * 生産はモデリングエンジンの部品リスト生成器＋ThreeAdapter経由。
 * 承認記録: 2026-12-24 Bacon承認（評点4.0・存在開始年1999年）。
 * 2026-12-24 全区間歩道承認により橋上歩道（両側張り出し・緩衝帯各1.0m＋歩道各3.0m、
 * 全幅14.0m、車道3.6m維持）を追加し version 3 へ差し替え。橋上歩道も1999年に従う。
 * 海峡・島は常時存在。橋は1999年以降のみ、それ以前は飛び石68個＋
 * 島通過の徒歩のみ（車は渡れない）。
 */
import { generatePartList } from '../modeling/core/PartListGenerator.js';
import { ThreeAdapter } from '../modeling/core/ThreeAdapter.js';

export const SHIMANAMI_BRIDGE_CREATED_YEAR = 1999;
export const SHIMANAMI_STRAIT = { width: 130.0, xMin: 26, xMax: 156, islandsX: [46, 76, 106, 136] };
// 海面ボックス（中心(91,0,+24)、130×140、上面Y=-0.05）の平面範囲。
// 地面平面がこの範囲と同一高さで重なると z-fighting で海面がちらつくため、
// 地面はこの矩形を避けて分割する（skate-stage.js）。
export const SHIMANAMI_SEA_RECT = { xMin: 26, xMax: 156, zMin: -46, zMax: 94, surfaceY: -0.05 };
export const KAITAKU_WEST_BOUNDARY_X = 156;
export const SHIMANAMI_BRIDGE = { xMin: 16, xMax: 166, length: 150.0, deckWidth: 6.0, carriagewayWidth: 3.6, centerZ: 24.0, deckY: 3.0 };
// 取付勾配: 橋面Y=3.00mと地面道路Y=0の段差3.00mを30.0mで緩和（勾配10%）。
// 西側X=-14〜16、東側X=166〜196。設計書01 AC-S03「30.0m以上で緩和（勾配10%以下）」。
export const WEST_APPROACH_RAMP = { xMin: -14, xMax: 16, yMin: 0, yMax: 3.0, centerZ: 24.0, width: 6.0 };
export const EAST_APPROACH_ROAD = { xMin: 166, xMax: 196, centerZ: 24.0, width: 6.0, yMin: 3.0, yMax: 0 };

export const SHIMANAMI_BRIDGE_SPEC = {
  "modelId": "kaitaku-shimanami-bridge",
  "name": "しまなみ海道モデル 連続橋（全区間歩道・橋上張り出し）",
  "type": "structure",
  "areaId": "skate",
  "width": 150,
  "height": 10,
  "depth": 14,
  "position": [
    91,
    0,
    24
  ],
  "published": true,
  "version": "3",
  "reference": {
    "main": "A 来島海峡型（連続橋・塔比率）",
    "sub": "B 多々羅型斜張橋／C 大三島型アーチ橋／D 島景観"
  },
  "strait": {
    "width": 130,
    "xMin": 26,
    "xMax": 156,
    "islandsX": [
      46,
      76,
      106,
      136
    ]
  },
  "bridgeTypes": [
    "cable-stayed",
    "suspension",
    "cable-stayed",
    "arch",
    "suspension"
  ],
  "vehicle": {
    "width": 1.9,
    "length": 4.5,
    "height": 1.25,
    "carriagewayWidth": 3.6,
    "deckGradePercent": 0,
    "approachRunMin": 30
  },
  "era": {
    "createdYear": 1999,
    "note": "1999年以降のみ存在。それ以前は飛び石68個＋島通過の徒歩のみ。橋上歩道も1999年に従う"
  },
  "parts": [
    {
      "id": "deck",
      "geometry": "box-instances",
      "color": "#3c4147",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              0,
              2.875,
              0
            ],
            "size": [
              150,
              0.25,
              6
            ]
          }
        ]
      },
      "roughness": 0.9
    },
    {
      "id": "center-marking",
      "geometry": "box-instances",
      "color": "#e8e8e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "deck-markings",
        "xMin": -74.5,
        "xMax": 74.5,
        "y": 3.01,
        "z": 0,
        "dash": 2,
        "gap": 2,
        "width": 0.15
      }
    },
    {
      "id": "edge-markings",
      "geometry": "box-instances",
      "color": "#e8e8e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              0,
              3.01,
              -1.8
            ],
            "size": [
              150,
              0.02,
              0.15
            ]
          },
          {
            "position": [
              0,
              3.01,
              1.8
            ],
            "size": [
              150,
              0.02,
              0.15
            ]
          }
        ]
      }
    },
    {
      "id": "girder",
      "geometry": "box-instances",
      "color": "#9db3a8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              0,
              2.25,
              -2.9
            ],
            "size": [
              150,
              0.9,
              0.22
            ]
          },
          {
            "position": [
              0,
              2.25,
              2.9
            ],
            "size": [
              150,
              0.9,
              0.22
            ]
          }
        ]
      }
    },
    {
      "id": "girder-diagonals-left",
      "geometry": "box-instances",
      "color": "#9db3a8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "truss-diagonals",
        "xMin": -75,
        "xMax": 75,
        "panel": 3,
        "yBottom": 1.85,
        "yTop": 2.65,
        "z": -2.9,
        "thickness": 0.1
      }
    },
    {
      "id": "girder-diagonals-right",
      "geometry": "box-instances",
      "color": "#9db3a8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "truss-diagonals",
        "xMin": -75,
        "xMax": 75,
        "panel": 3,
        "yBottom": 1.85,
        "yTop": 2.65,
        "z": 2.9,
        "thickness": 0.1
      }
    },
    {
      "id": "piers",
      "geometry": "box-instances",
      "color": "#8a8d90",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -59.5,
              0.9,
              0
            ],
            "size": [
              1.2,
              1.8,
              5.6
            ]
          },
          {
            "position": [
              -45,
              0.9,
              0
            ],
            "size": [
              1.2,
              1.8,
              5.6
            ]
          },
          {
            "position": [
              -30,
              0.9,
              0
            ],
            "size": [
              1.2,
              1.8,
              5.6
            ]
          },
          {
            "position": [
              -15,
              0.9,
              0
            ],
            "size": [
              1.2,
              1.8,
              5.6
            ]
          },
          {
            "position": [
              0,
              0.9,
              0
            ],
            "size": [
              1.2,
              1.8,
              5.6
            ]
          },
          {
            "position": [
              15,
              0.9,
              0
            ],
            "size": [
              1.2,
              1.8,
              5.6
            ]
          },
          {
            "position": [
              30,
              0.9,
              0
            ],
            "size": [
              1.2,
              1.8,
              5.6
            ]
          },
          {
            "position": [
              45,
              0.9,
              0
            ],
            "size": [
              1.2,
              1.8,
              5.6
            ]
          },
          {
            "position": [
              59.5,
              0.9,
              0
            ],
            "size": [
              1.2,
              1.8,
              5.6
            ]
          }
        ]
      }
    },
    {
      "id": "abutments",
      "geometry": "box-instances",
      "color": "#8a8d90",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -75,
              1.5,
              0
            ],
            "size": [
              2,
              3,
              6.4
            ]
          },
          {
            "position": [
              75,
              1.5,
              0
            ],
            "size": [
              2,
              3,
              6.4
            ]
          }
        ]
      }
    },
    {
      "id": "tower-legs",
      "geometry": "box-instances",
      "color": "#e8ecec",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -45,
              5,
              -3.2
            ],
            "size": [
              0.4,
              10,
              0.4
            ]
          },
          {
            "position": [
              -45,
              5,
              3.2
            ],
            "size": [
              0.4,
              10,
              0.4
            ]
          },
          {
            "position": [
              -36,
              2.95,
              -3.2
            ],
            "size": [
              0.4,
              5.9,
              0.4
            ]
          },
          {
            "position": [
              -36,
              2.95,
              3.2
            ],
            "size": [
              0.4,
              5.9,
              0.4
            ]
          },
          {
            "position": [
              -24,
              2.95,
              -3.2
            ],
            "size": [
              0.4,
              5.9,
              0.4
            ]
          },
          {
            "position": [
              -24,
              2.95,
              3.2
            ],
            "size": [
              0.4,
              5.9,
              0.4
            ]
          },
          {
            "position": [
              -6,
              3.75,
              -3.2
            ],
            "size": [
              0.4,
              7.5,
              0.4
            ]
          },
          {
            "position": [
              -6,
              3.75,
              3.2
            ],
            "size": [
              0.4,
              7.5,
              0.4
            ]
          },
          {
            "position": [
              6,
              3.75,
              -3.2
            ],
            "size": [
              0.4,
              7.5,
              0.4
            ]
          },
          {
            "position": [
              6,
              3.75,
              3.2
            ],
            "size": [
              0.4,
              7.5,
              0.4
            ]
          },
          {
            "position": [
              54,
              2.95,
              -3.2
            ],
            "size": [
              0.4,
              5.9,
              0.4
            ]
          },
          {
            "position": [
              54,
              2.95,
              3.2
            ],
            "size": [
              0.4,
              5.9,
              0.4
            ]
          },
          {
            "position": [
              65,
              2.95,
              -3.2
            ],
            "size": [
              0.4,
              5.9,
              0.4
            ]
          },
          {
            "position": [
              65,
              2.95,
              3.2
            ],
            "size": [
              0.4,
              5.9,
              0.4
            ]
          }
        ]
      }
    },
    {
      "id": "tower-beams",
      "geometry": "box-instances",
      "color": "#e8ecec",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -45,
              3.6,
              0
            ],
            "size": [
              0.35,
              0.45,
              6.8
            ]
          },
          {
            "position": [
              -45,
              9.3,
              0
            ],
            "size": [
              0.35,
              0.45,
              6.8
            ]
          },
          {
            "position": [
              -36,
              3.6,
              0
            ],
            "size": [
              0.35,
              0.45,
              6.8
            ]
          },
          {
            "position": [
              -36,
              5.2,
              0
            ],
            "size": [
              0.35,
              0.45,
              6.8
            ]
          },
          {
            "position": [
              -24,
              3.6,
              0
            ],
            "size": [
              0.35,
              0.45,
              6.8
            ]
          },
          {
            "position": [
              -24,
              5.2,
              0
            ],
            "size": [
              0.35,
              0.45,
              6.8
            ]
          },
          {
            "position": [
              -6,
              3.6,
              0
            ],
            "size": [
              0.35,
              0.45,
              6.8
            ]
          },
          {
            "position": [
              -6,
              6.8,
              0
            ],
            "size": [
              0.35,
              0.45,
              6.8
            ]
          },
          {
            "position": [
              6,
              3.6,
              0
            ],
            "size": [
              0.35,
              0.45,
              6.8
            ]
          },
          {
            "position": [
              6,
              6.8,
              0
            ],
            "size": [
              0.35,
              0.45,
              6.8
            ]
          },
          {
            "position": [
              54,
              3.6,
              0
            ],
            "size": [
              0.35,
              0.45,
              6.8
            ]
          },
          {
            "position": [
              54,
              5.2,
              0
            ],
            "size": [
              0.35,
              0.45,
              6.8
            ]
          },
          {
            "position": [
              65,
              3.6,
              0
            ],
            "size": [
              0.35,
              0.45,
              6.8
            ]
          },
          {
            "position": [
              65,
              5.2,
              0
            ],
            "size": [
              0.35,
              0.45,
              6.8
            ]
          }
        ]
      }
    },
    {
      "id": "tower-foundations",
      "geometry": "box-instances",
      "color": "#8a8d90",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -45,
              0.7,
              0
            ],
            "size": [
              2,
              1.4,
              7.8
            ]
          },
          {
            "position": [
              -36,
              0.7,
              0
            ],
            "size": [
              2,
              1.4,
              7.8
            ]
          },
          {
            "position": [
              -24,
              0.7,
              0
            ],
            "size": [
              2,
              1.4,
              7.8
            ]
          },
          {
            "position": [
              -6,
              0.7,
              0
            ],
            "size": [
              2,
              1.4,
              7.8
            ]
          },
          {
            "position": [
              6,
              0.7,
              0
            ],
            "size": [
              2,
              1.4,
              7.8
            ]
          },
          {
            "position": [
              54,
              0.7,
              0
            ],
            "size": [
              2,
              1.4,
              7.8
            ]
          },
          {
            "position": [
              65,
              0.7,
              0
            ],
            "size": [
              2,
              1.4,
              7.8
            ]
          }
        ]
      }
    },
    {
      "id": "stays-1-west-left",
      "geometry": "cylinder-instances",
      "color": "#dfe6e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "stay-cables",
        "towerX": -45,
        "towerY0": 6,
        "towerY1": 9.6,
        "deckX0": -57,
        "deckX1": -48,
        "deckY": 3,
        "count": 7,
        "z": -3.2,
        "radius": 0.05,
        "segments": 6
      }
    },
    {
      "id": "stays-1-east-left",
      "geometry": "cylinder-instances",
      "color": "#dfe6e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "stay-cables",
        "towerX": -45,
        "towerY0": 6,
        "towerY1": 9.6,
        "deckX0": -33,
        "deckX1": -42,
        "deckY": 3,
        "count": 7,
        "z": -3.2,
        "radius": 0.05,
        "segments": 6
      }
    },
    {
      "id": "main-cable-2-left",
      "geometry": "cylinder-instances",
      "color": "#dfe6e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "cable-parabola-span",
        "x0": -36,
        "x1": -24,
        "yTop": 5.9,
        "yCenter": 4.2,
        "z": -3.2,
        "radius": 0.1,
        "segmentsCount": 24,
        "segments": 8
      }
    },
    {
      "id": "side-cable-2-west-left",
      "geometry": "cylinder-instances",
      "color": "#dfe6e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "cable-line",
        "from": [
          -40,
          3
        ],
        "to": [
          -36,
          5.9
        ],
        "z": -3.2,
        "radius": 0.1,
        "segments": 8
      }
    },
    {
      "id": "side-cable-2-east-left",
      "geometry": "cylinder-instances",
      "color": "#dfe6e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "cable-line",
        "from": [
          -24,
          5.9
        ],
        "to": [
          -20,
          3
        ],
        "z": -3.2,
        "radius": 0.1,
        "segments": 8
      }
    },
    {
      "id": "hangers-2-left",
      "geometry": "cylinder-instances",
      "color": "#c8d2d6",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "hangers-span",
        "x0": -36,
        "x1": -24,
        "yTop": 5.9,
        "yCenter": 4.2,
        "deckY": 3,
        "spacing": 1.5,
        "z": -3.2,
        "radius": 0.04,
        "segments": 6
      }
    },
    {
      "id": "stays-3-west-left",
      "geometry": "cylinder-instances",
      "color": "#dfe6e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "stay-cables",
        "towerX": -6,
        "towerY0": 4.8,
        "towerY1": 7.2,
        "deckX0": -15,
        "deckX1": -8,
        "deckY": 3,
        "count": 6,
        "z": -3.2,
        "radius": 0.05,
        "segments": 6
      }
    },
    {
      "id": "stays-3-mid-west-left",
      "geometry": "cylinder-instances",
      "color": "#dfe6e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "stay-cables",
        "towerX": -6,
        "towerY0": 4.8,
        "towerY1": 7.2,
        "deckX0": 2,
        "deckX1": -4,
        "deckY": 3,
        "count": 6,
        "z": -3.2,
        "radius": 0.05,
        "segments": 6
      }
    },
    {
      "id": "stays-3-mid-east-left",
      "geometry": "cylinder-instances",
      "color": "#dfe6e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "stay-cables",
        "towerX": 6,
        "towerY0": 4.8,
        "towerY1": 7.2,
        "deckX0": -2,
        "deckX1": 4,
        "deckY": 3,
        "count": 6,
        "z": -3.2,
        "radius": 0.05,
        "segments": 6
      }
    },
    {
      "id": "stays-3-east-left",
      "geometry": "cylinder-instances",
      "color": "#dfe6e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "stay-cables",
        "towerX": 6,
        "towerY0": 4.8,
        "towerY1": 7.2,
        "deckX0": 15,
        "deckX1": 8,
        "deckY": 3,
        "count": 6,
        "z": -3.2,
        "radius": 0.05,
        "segments": 6
      }
    },
    {
      "id": "arch-rib-left",
      "geometry": "cylinder-instances",
      "color": "#e8ecec",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "arch-rib",
        "x0": 24,
        "x1": 36,
        "yTop": 5.8,
        "yEnd": 3,
        "deckY": 3,
        "spacing": 1.5,
        "z": -3.2,
        "radius": 0.14,
        "hangerRadius": 0.04,
        "segmentsCount": 24,
        "segments": 8
      }
    },
    {
      "id": "main-cable-5-left",
      "geometry": "cylinder-instances",
      "color": "#dfe6e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "cable-parabola-span",
        "x0": 54,
        "x1": 65,
        "yTop": 5.9,
        "yCenter": 4.2,
        "z": -3.2,
        "radius": 0.1,
        "segmentsCount": 22,
        "segments": 8
      }
    },
    {
      "id": "side-cable-5-west-left",
      "geometry": "cylinder-instances",
      "color": "#dfe6e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "cable-line",
        "from": [
          50,
          3
        ],
        "to": [
          54,
          5.9
        ],
        "z": -3.2,
        "radius": 0.1,
        "segments": 8
      }
    },
    {
      "id": "side-cable-5-east-left",
      "geometry": "cylinder-instances",
      "color": "#dfe6e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "cable-line",
        "from": [
          65,
          5.9
        ],
        "to": [
          69,
          3
        ],
        "z": -3.2,
        "radius": 0.1,
        "segments": 8
      }
    },
    {
      "id": "hangers-5-left",
      "geometry": "cylinder-instances",
      "color": "#c8d2d6",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "hangers-span",
        "x0": 54,
        "x1": 65,
        "yTop": 5.9,
        "yCenter": 4.2,
        "deckY": 3,
        "spacing": 1.5,
        "z": -3.2,
        "radius": 0.04,
        "segments": 6
      }
    },
    {
      "id": "railing-left",
      "geometry": "cylinder-instances",
      "color": "#b8bec2",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "straight-railing",
        "xMin": -75,
        "xMax": 75,
        "postSpacing": 3,
        "deckY": 3,
        "height": 1.1,
        "postRadius": 0.05,
        "railRadius": 0.05,
        "railHeights": [
          0.55,
          1.1
        ],
        "z": -2.85,
        "segments": 6
      }
    },
    {
      "id": "stays-1-west-right",
      "geometry": "cylinder-instances",
      "color": "#dfe6e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "stay-cables",
        "towerX": -45,
        "towerY0": 6,
        "towerY1": 9.6,
        "deckX0": -57,
        "deckX1": -48,
        "deckY": 3,
        "count": 7,
        "z": 3.2,
        "radius": 0.05,
        "segments": 6
      }
    },
    {
      "id": "stays-1-east-right",
      "geometry": "cylinder-instances",
      "color": "#dfe6e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "stay-cables",
        "towerX": -45,
        "towerY0": 6,
        "towerY1": 9.6,
        "deckX0": -33,
        "deckX1": -42,
        "deckY": 3,
        "count": 7,
        "z": 3.2,
        "radius": 0.05,
        "segments": 6
      }
    },
    {
      "id": "main-cable-2-right",
      "geometry": "cylinder-instances",
      "color": "#dfe6e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "cable-parabola-span",
        "x0": -36,
        "x1": -24,
        "yTop": 5.9,
        "yCenter": 4.2,
        "z": 3.2,
        "radius": 0.1,
        "segmentsCount": 24,
        "segments": 8
      }
    },
    {
      "id": "side-cable-2-west-right",
      "geometry": "cylinder-instances",
      "color": "#dfe6e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "cable-line",
        "from": [
          -40,
          3
        ],
        "to": [
          -36,
          5.9
        ],
        "z": 3.2,
        "radius": 0.1,
        "segments": 8
      }
    },
    {
      "id": "side-cable-2-east-right",
      "geometry": "cylinder-instances",
      "color": "#dfe6e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "cable-line",
        "from": [
          -24,
          5.9
        ],
        "to": [
          -20,
          3
        ],
        "z": 3.2,
        "radius": 0.1,
        "segments": 8
      }
    },
    {
      "id": "hangers-2-right",
      "geometry": "cylinder-instances",
      "color": "#c8d2d6",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "hangers-span",
        "x0": -36,
        "x1": -24,
        "yTop": 5.9,
        "yCenter": 4.2,
        "deckY": 3,
        "spacing": 1.5,
        "z": 3.2,
        "radius": 0.04,
        "segments": 6
      }
    },
    {
      "id": "stays-3-west-right",
      "geometry": "cylinder-instances",
      "color": "#dfe6e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "stay-cables",
        "towerX": -6,
        "towerY0": 4.8,
        "towerY1": 7.2,
        "deckX0": -15,
        "deckX1": -8,
        "deckY": 3,
        "count": 6,
        "z": 3.2,
        "radius": 0.05,
        "segments": 6
      }
    },
    {
      "id": "stays-3-mid-west-right",
      "geometry": "cylinder-instances",
      "color": "#dfe6e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "stay-cables",
        "towerX": -6,
        "towerY0": 4.8,
        "towerY1": 7.2,
        "deckX0": 2,
        "deckX1": -4,
        "deckY": 3,
        "count": 6,
        "z": 3.2,
        "radius": 0.05,
        "segments": 6
      }
    },
    {
      "id": "stays-3-mid-east-right",
      "geometry": "cylinder-instances",
      "color": "#dfe6e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "stay-cables",
        "towerX": 6,
        "towerY0": 4.8,
        "towerY1": 7.2,
        "deckX0": -2,
        "deckX1": 4,
        "deckY": 3,
        "count": 6,
        "z": 3.2,
        "radius": 0.05,
        "segments": 6
      }
    },
    {
      "id": "stays-3-east-right",
      "geometry": "cylinder-instances",
      "color": "#dfe6e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "stay-cables",
        "towerX": 6,
        "towerY0": 4.8,
        "towerY1": 7.2,
        "deckX0": 15,
        "deckX1": 8,
        "deckY": 3,
        "count": 6,
        "z": 3.2,
        "radius": 0.05,
        "segments": 6
      }
    },
    {
      "id": "arch-rib-right",
      "geometry": "cylinder-instances",
      "color": "#e8ecec",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "arch-rib",
        "x0": 24,
        "x1": 36,
        "yTop": 5.8,
        "yEnd": 3,
        "deckY": 3,
        "spacing": 1.5,
        "z": 3.2,
        "radius": 0.14,
        "hangerRadius": 0.04,
        "segmentsCount": 24,
        "segments": 8
      }
    },
    {
      "id": "main-cable-5-right",
      "geometry": "cylinder-instances",
      "color": "#dfe6e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "cable-parabola-span",
        "x0": 54,
        "x1": 65,
        "yTop": 5.9,
        "yCenter": 4.2,
        "z": 3.2,
        "radius": 0.1,
        "segmentsCount": 22,
        "segments": 8
      }
    },
    {
      "id": "side-cable-5-west-right",
      "geometry": "cylinder-instances",
      "color": "#dfe6e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "cable-line",
        "from": [
          50,
          3
        ],
        "to": [
          54,
          5.9
        ],
        "z": 3.2,
        "radius": 0.1,
        "segments": 8
      }
    },
    {
      "id": "side-cable-5-east-right",
      "geometry": "cylinder-instances",
      "color": "#dfe6e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "cable-line",
        "from": [
          65,
          5.9
        ],
        "to": [
          69,
          3
        ],
        "z": 3.2,
        "radius": 0.1,
        "segments": 8
      }
    },
    {
      "id": "hangers-5-right",
      "geometry": "cylinder-instances",
      "color": "#c8d2d6",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "hangers-span",
        "x0": 54,
        "x1": 65,
        "yTop": 5.9,
        "yCenter": 4.2,
        "deckY": 3,
        "spacing": 1.5,
        "z": 3.2,
        "radius": 0.04,
        "segments": 6
      }
    },
    {
      "id": "railing-right",
      "geometry": "cylinder-instances",
      "color": "#b8bec2",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "straight-railing",
        "xMin": -75,
        "xMax": 75,
        "postSpacing": 3,
        "deckY": 3,
        "height": 1.1,
        "postRadius": 0.05,
        "railRadius": 0.05,
        "railHeights": [
          0.55,
          1.1
        ],
        "z": 2.85,
        "segments": 6
      }
    },
    {
      "id": "lamp-posts",
      "geometry": "cylinder-instances",
      "color": "#b8bec2",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -72,
              4.5,
              -2.7
            ],
            "radius": 0.06,
            "height": 3
          },
          {
            "position": [
              -72,
              4.5,
              2.7
            ],
            "radius": 0.06,
            "height": 3
          },
          {
            "position": [
              -60,
              4.5,
              -2.7
            ],
            "radius": 0.06,
            "height": 3
          },
          {
            "position": [
              -60,
              4.5,
              2.7
            ],
            "radius": 0.06,
            "height": 3
          },
          {
            "position": [
              -48,
              4.5,
              -2.7
            ],
            "radius": 0.06,
            "height": 3
          },
          {
            "position": [
              -48,
              4.5,
              2.7
            ],
            "radius": 0.06,
            "height": 3
          },
          {
            "position": [
              -36,
              4.5,
              -2.7
            ],
            "radius": 0.06,
            "height": 3
          },
          {
            "position": [
              -36,
              4.5,
              2.7
            ],
            "radius": 0.06,
            "height": 3
          },
          {
            "position": [
              -24,
              4.5,
              -2.7
            ],
            "radius": 0.06,
            "height": 3
          },
          {
            "position": [
              -24,
              4.5,
              2.7
            ],
            "radius": 0.06,
            "height": 3
          },
          {
            "position": [
              -12,
              4.5,
              -2.7
            ],
            "radius": 0.06,
            "height": 3
          },
          {
            "position": [
              -12,
              4.5,
              2.7
            ],
            "radius": 0.06,
            "height": 3
          },
          {
            "position": [
              0,
              4.5,
              -2.7
            ],
            "radius": 0.06,
            "height": 3
          },
          {
            "position": [
              0,
              4.5,
              2.7
            ],
            "radius": 0.06,
            "height": 3
          },
          {
            "position": [
              12,
              4.5,
              -2.7
            ],
            "radius": 0.06,
            "height": 3
          },
          {
            "position": [
              12,
              4.5,
              2.7
            ],
            "radius": 0.06,
            "height": 3
          },
          {
            "position": [
              24,
              4.5,
              -2.7
            ],
            "radius": 0.06,
            "height": 3
          },
          {
            "position": [
              24,
              4.5,
              2.7
            ],
            "radius": 0.06,
            "height": 3
          },
          {
            "position": [
              36,
              4.5,
              -2.7
            ],
            "radius": 0.06,
            "height": 3
          },
          {
            "position": [
              36,
              4.5,
              2.7
            ],
            "radius": 0.06,
            "height": 3
          },
          {
            "position": [
              48,
              4.5,
              -2.7
            ],
            "radius": 0.06,
            "height": 3
          },
          {
            "position": [
              48,
              4.5,
              2.7
            ],
            "radius": 0.06,
            "height": 3
          },
          {
            "position": [
              60,
              4.5,
              -2.7
            ],
            "radius": 0.06,
            "height": 3
          },
          {
            "position": [
              60,
              4.5,
              2.7
            ],
            "radius": 0.06,
            "height": 3
          },
          {
            "position": [
              72,
              4.5,
              -2.7
            ],
            "radius": 0.06,
            "height": 3
          },
          {
            "position": [
              72,
              4.5,
              2.7
            ],
            "radius": 0.06,
            "height": 3
          }
        ],
        "segments": 6
      }
    },
    {
      "id": "lamp-heads",
      "geometry": "box-instances",
      "color": "#e8e8e8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -72,
              6.05,
              -2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          },
          {
            "position": [
              -72,
              6.05,
              2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          },
          {
            "position": [
              -60,
              6.05,
              -2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          },
          {
            "position": [
              -60,
              6.05,
              2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          },
          {
            "position": [
              -48,
              6.05,
              -2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          },
          {
            "position": [
              -48,
              6.05,
              2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          },
          {
            "position": [
              -36,
              6.05,
              -2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          },
          {
            "position": [
              -36,
              6.05,
              2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          },
          {
            "position": [
              -24,
              6.05,
              -2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          },
          {
            "position": [
              -24,
              6.05,
              2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          },
          {
            "position": [
              -12,
              6.05,
              -2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          },
          {
            "position": [
              -12,
              6.05,
              2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          },
          {
            "position": [
              0,
              6.05,
              -2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          },
          {
            "position": [
              0,
              6.05,
              2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          },
          {
            "position": [
              12,
              6.05,
              -2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          },
          {
            "position": [
              12,
              6.05,
              2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          },
          {
            "position": [
              24,
              6.05,
              -2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          },
          {
            "position": [
              24,
              6.05,
              2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          },
          {
            "position": [
              36,
              6.05,
              -2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          },
          {
            "position": [
              36,
              6.05,
              2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          },
          {
            "position": [
              48,
              6.05,
              -2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          },
          {
            "position": [
              48,
              6.05,
              2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          },
          {
            "position": [
              60,
              6.05,
              -2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          },
          {
            "position": [
              60,
              6.05,
              2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          },
          {
            "position": [
              72,
              6.05,
              -2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          },
          {
            "position": [
              72,
              6.05,
              2.4840000000000004
            ],
            "size": [
              0.5,
              0.12,
              0.25
            ]
          }
        ]
      }
    },
    {
      "id": "bridge-sidewalk",
      "geometry": "box-instances",
      "color": "#9CA3AF",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "roughness": 0.9,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              0,
              3.01,
              -5.5
            ],
            "size": [
              150,
              0.18,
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
              0,
              3.01,
              5.5
            ],
            "size": [
              150,
              0.18,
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
      "id": "bridge-buffer",
      "geometry": "box-instances",
      "color": "#5B7A4E",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "roughness": 0.9,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              0,
              2.99,
              -3.5
            ],
            "size": [
              150,
              0.18,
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
              0,
              2.99,
              3.5
            ],
            "size": [
              150,
              0.18,
              1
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
      "id": "bridge-sidewalk-joints",
      "geometry": "box-instances",
      "color": "#6B7280",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "roughness": 0.9,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -72.25,
              3.105,
              -5.5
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
              -72.25,
              3.105,
              5.5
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
              -68.75,
              3.105,
              -5.5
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
              -68.75,
              3.105,
              5.5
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
              -65.25,
              3.105,
              -5.5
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
              -65.25,
              3.105,
              5.5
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
              -61.75,
              3.105,
              -5.5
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
              -61.75,
              3.105,
              5.5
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
              -58.25,
              3.105,
              -5.5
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
              -58.25,
              3.105,
              5.5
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
              -54.75,
              3.105,
              -5.5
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
              -54.75,
              3.105,
              5.5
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
              -51.25,
              3.105,
              -5.5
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
              -51.25,
              3.105,
              5.5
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
              -47.75,
              3.105,
              -5.5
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
              -47.75,
              3.105,
              5.5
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
              -44.25,
              3.105,
              -5.5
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
              -44.25,
              3.105,
              5.5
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
              -40.75,
              3.105,
              -5.5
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
              -40.75,
              3.105,
              5.5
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
              -37.25,
              3.105,
              -5.5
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
              -37.25,
              3.105,
              5.5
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
              -33.75,
              3.105,
              -5.5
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
              -33.75,
              3.105,
              5.5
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
              -30.25,
              3.105,
              -5.5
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
              -30.25,
              3.105,
              5.5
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
              -26.75,
              3.105,
              -5.5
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
              -26.75,
              3.105,
              5.5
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
              -23.25,
              3.105,
              -5.5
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
              -23.25,
              3.105,
              5.5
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
              -19.75,
              3.105,
              -5.5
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
              -19.75,
              3.105,
              5.5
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
              -16.25,
              3.105,
              -5.5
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
              -16.25,
              3.105,
              5.5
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
              -12.75,
              3.105,
              -5.5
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
              -12.75,
              3.105,
              5.5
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
              -9.25,
              3.105,
              -5.5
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
              -9.25,
              3.105,
              5.5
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
              -5.75,
              3.105,
              -5.5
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
              -5.75,
              3.105,
              5.5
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
              -2.25,
              3.105,
              -5.5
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
              -2.25,
              3.105,
              5.5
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
              1.25,
              3.105,
              -5.5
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
              1.25,
              3.105,
              5.5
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
              4.75,
              3.105,
              -5.5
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
              4.75,
              3.105,
              5.5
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
              8.25,
              3.105,
              -5.5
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
              8.25,
              3.105,
              5.5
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
              11.75,
              3.105,
              -5.5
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
              11.75,
              3.105,
              5.5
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
              15.25,
              3.105,
              -5.5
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
              15.25,
              3.105,
              5.5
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
              18.75,
              3.105,
              -5.5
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
              18.75,
              3.105,
              5.5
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
              22.25,
              3.105,
              -5.5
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
              22.25,
              3.105,
              5.5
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
              25.75,
              3.105,
              -5.5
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
              25.75,
              3.105,
              5.5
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
              29.25,
              3.105,
              -5.5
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
              29.25,
              3.105,
              5.5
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
              32.75,
              3.105,
              -5.5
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
              32.75,
              3.105,
              5.5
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
              36.25,
              3.105,
              -5.5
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
              36.25,
              3.105,
              5.5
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
              39.75,
              3.105,
              -5.5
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
              39.75,
              3.105,
              5.5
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
              43.25,
              3.105,
              -5.5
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
              43.25,
              3.105,
              5.5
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
              46.75,
              3.105,
              -5.5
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
              46.75,
              3.105,
              5.5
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
              50.25,
              3.105,
              -5.5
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
              50.25,
              3.105,
              5.5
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
              53.75,
              3.105,
              -5.5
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
              53.75,
              3.105,
              5.5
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
              57.25,
              3.105,
              -5.5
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
              57.25,
              3.105,
              5.5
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
              60.75,
              3.105,
              -5.5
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
              60.75,
              3.105,
              5.5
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
              64.25,
              3.105,
              -5.5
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
              64.25,
              3.105,
              5.5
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
              67.75,
              3.105,
              -5.5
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
              67.75,
              3.105,
              5.5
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
              71.25,
              3.105,
              -5.5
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
              71.25,
              3.105,
              5.5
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
              74.75,
              3.105,
              -5.5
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
              74.75,
              3.105,
              5.5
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
      "id": "bridge-sidewalk-edge-beams",
      "geometry": "box-instances",
      "color": "#9db3a8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "roughness": 0.9,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              0,
              2.8,
              -6.85
            ],
            "size": [
              150,
              0.5,
              0.3
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              0,
              2.8,
              6.85
            ],
            "size": [
              150,
              0.5,
              0.3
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
      "id": "bridge-cantilever-brackets",
      "geometry": "box-instances",
      "color": "#9db3a8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "roughness": 0.9,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -72,
              2.55,
              -4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              -72,
              2.55,
              4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              -0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              -66,
              2.55,
              -4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              -66,
              2.55,
              4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              -0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              -60,
              2.55,
              -4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              -60,
              2.55,
              4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              -0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              -54,
              2.55,
              -4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              -54,
              2.55,
              4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              -0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              -48,
              2.55,
              -4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              -48,
              2.55,
              4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              -0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              -42,
              2.55,
              -4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              -42,
              2.55,
              4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              -0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              -36,
              2.55,
              -4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              -36,
              2.55,
              4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              -0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              -30,
              2.55,
              -4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              -30,
              2.55,
              4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              -0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              -24,
              2.55,
              -4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              -24,
              2.55,
              4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              -0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              -18,
              2.55,
              -4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              -18,
              2.55,
              4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              -0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              -12,
              2.55,
              -4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              -12,
              2.55,
              4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              -0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              -6,
              2.55,
              -4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              -6,
              2.55,
              4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              -0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              0,
              2.55,
              -4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              0,
              2.55,
              4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              -0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              6,
              2.55,
              -4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              6,
              2.55,
              4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              -0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              12,
              2.55,
              -4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              12,
              2.55,
              4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              -0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              18,
              2.55,
              -4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              18,
              2.55,
              4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              -0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              24,
              2.55,
              -4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              24,
              2.55,
              4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              -0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              30,
              2.55,
              -4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              30,
              2.55,
              4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              -0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              36,
              2.55,
              -4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              36,
              2.55,
              4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              -0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              42,
              2.55,
              -4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              42,
              2.55,
              4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              -0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              48,
              2.55,
              -4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              48,
              2.55,
              4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              -0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              54,
              2.55,
              -4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              54,
              2.55,
              4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              -0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              60,
              2.55,
              -4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              60,
              2.55,
              4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              -0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              66,
              2.55,
              -4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              66,
              2.55,
              4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              -0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              72,
              2.55,
              -4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              0.1566,
              0,
              0
            ]
          },
          {
            "position": [
              72,
              2.55,
              4.8
            ],
            "size": [
              0.18,
              0.18,
              3.847076812334269
            ],
            "rotation": [
              -0.1566,
              0,
              0
            ]
          }
        ]
      }
    },
    {
      "id": "bridge-sidewalk-railing-posts",
      "geometry": "cylinder-instances",
      "color": "#b8bec2",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "roughness": 0.9,
      "params": {
        "rule": "explicit",
        "segments": 12,
        "instances": [
          {
            "position": [
              -75,
              3.65,
              -6.85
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
              -75,
              3.65,
              6.85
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
              -72,
              3.65,
              -6.85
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
              -72,
              3.65,
              6.85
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
              -69,
              3.65,
              -6.85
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
              -69,
              3.65,
              6.85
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
              -66,
              3.65,
              -6.85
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
              -66,
              3.65,
              6.85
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
              -63,
              3.65,
              -6.85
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
              -63,
              3.65,
              6.85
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
              -60,
              3.65,
              -6.85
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
              -60,
              3.65,
              6.85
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
              -57,
              3.65,
              -6.85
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
              -57,
              3.65,
              6.85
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
              -54,
              3.65,
              -6.85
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
              -54,
              3.65,
              6.85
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
              -51,
              3.65,
              -6.85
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
              -51,
              3.65,
              6.85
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
              -48,
              3.65,
              -6.85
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
              -48,
              3.65,
              6.85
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
              -45,
              3.65,
              -6.85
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
              -45,
              3.65,
              6.85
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
              -42,
              3.65,
              -6.85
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
              -42,
              3.65,
              6.85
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
              -39,
              3.65,
              -6.85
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
              -39,
              3.65,
              6.85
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
              -36,
              3.65,
              -6.85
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
              -36,
              3.65,
              6.85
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
              -33,
              3.65,
              -6.85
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
              -33,
              3.65,
              6.85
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
              -30,
              3.65,
              -6.85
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
              -30,
              3.65,
              6.85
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
              -27,
              3.65,
              -6.85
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
              -27,
              3.65,
              6.85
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
              -24,
              3.65,
              -6.85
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
              -24,
              3.65,
              6.85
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
              -21,
              3.65,
              -6.85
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
              -21,
              3.65,
              6.85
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
              -18,
              3.65,
              -6.85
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
              -18,
              3.65,
              6.85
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
              -15,
              3.65,
              -6.85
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
              -15,
              3.65,
              6.85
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
              -12,
              3.65,
              -6.85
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
              -12,
              3.65,
              6.85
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
              -9,
              3.65,
              -6.85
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
              -9,
              3.65,
              6.85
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
              -6,
              3.65,
              -6.85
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
              -6,
              3.65,
              6.85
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
              -3,
              3.65,
              -6.85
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
              -3,
              3.65,
              6.85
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
              0,
              3.65,
              -6.85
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
              0,
              3.65,
              6.85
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
              3,
              3.65,
              -6.85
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
              3,
              3.65,
              6.85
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
              6,
              3.65,
              -6.85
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
              6,
              3.65,
              6.85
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
              9,
              3.65,
              -6.85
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
              9,
              3.65,
              6.85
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
              12,
              3.65,
              -6.85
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
              12,
              3.65,
              6.85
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
              15,
              3.65,
              -6.85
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
              15,
              3.65,
              6.85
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
              18,
              3.65,
              -6.85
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
              18,
              3.65,
              6.85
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
              21,
              3.65,
              -6.85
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
              21,
              3.65,
              6.85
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
              24,
              3.65,
              -6.85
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
              24,
              3.65,
              6.85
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
              27,
              3.65,
              -6.85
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
              27,
              3.65,
              6.85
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
              30,
              3.65,
              -6.85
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
              30,
              3.65,
              6.85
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
              33,
              3.65,
              -6.85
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
              33,
              3.65,
              6.85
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
              36,
              3.65,
              -6.85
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
              36,
              3.65,
              6.85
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
              39,
              3.65,
              -6.85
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
              39,
              3.65,
              6.85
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
              42,
              3.65,
              -6.85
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
              42,
              3.65,
              6.85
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
              45,
              3.65,
              -6.85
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
              45,
              3.65,
              6.85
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
              48,
              3.65,
              -6.85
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
              48,
              3.65,
              6.85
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
              51,
              3.65,
              -6.85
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
              51,
              3.65,
              6.85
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
              54,
              3.65,
              -6.85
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
              54,
              3.65,
              6.85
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
              57,
              3.65,
              -6.85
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
              57,
              3.65,
              6.85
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
              60,
              3.65,
              -6.85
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
              60,
              3.65,
              6.85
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
              63,
              3.65,
              -6.85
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
              63,
              3.65,
              6.85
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
              66,
              3.65,
              -6.85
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
              66,
              3.65,
              6.85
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
              69,
              3.65,
              -6.85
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
              69,
              3.65,
              6.85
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
              72,
              3.65,
              -6.85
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
              72,
              3.65,
              6.85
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
              75,
              3.65,
              -6.85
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
              75,
              3.65,
              6.85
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
      "id": "bridge-sidewalk-rails",
      "geometry": "box-instances",
      "color": "#b8bec2",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "roughness": 0.9,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              0,
              3.65,
              -6.85
            ],
            "size": [
              150,
              0.05,
              0.05
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              0,
              4.2,
              -6.85
            ],
            "size": [
              150,
              0.05,
              0.05
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              0,
              3.65,
              6.85
            ],
            "size": [
              150,
              0.05,
              0.05
            ],
            "rotation": [
              0,
              0,
              0
            ]
          },
          {
            "position": [
              0,
              4.2,
              6.85
            ],
            "size": [
              150,
              0.05,
              0.05
            ],
            "rotation": [
              0,
              0,
              0
            ]
          }
        ]
      }
    }
  ],
  "createdYear": 1999,
  "approval": {
    "date": "2026-12-24",
    "approver": "Bacon",
    "score": 4.0,
    "note": "全区間歩道で承認（橋モデル差し替え・存在開始年1960年案含む）"
  },
  "sidewalk": {
    "method": "橋面外側への張り出し（両側）。橋面幅6.0m・車道3.6mは不変",
    "bufferWidth": 1,
    "sidewalkWidth": 3,
    "totalWidth": 14,
    "worldSidewalkZ": [
      [
        17,
        20
      ],
      [
        28,
        31
      ]
    ],
    "worldBufferZ": [
      [
        20,
        21
      ],
      [
        27,
        28
      ]
    ],
    "towerCablePlaneWorldZ": [
      20.8,
      27.2
    ],
    "note": "塔・ケーブル・ハンガー・拱肋面（local z=±3.2）は緩衝帯内に入り歩道（local |z|=4..7）を塞がない。既存部品は無変更、追加部品のみ。",
    "approved": true
  }
};
export const SHIMANAMI_STRAIT_SPEC = {
  "modelId": "kaitaku-shimanami-strait",
  "name": "しまなみ海道モデル 海峡・島・集落・飛び石",
  "type": "terrain",
  "areaId": "skate",
  "width": 130,
  "height": 5,
  "depth": 140,
  "position": [
    91,
    0,
    24
  ],
  "published": true,
  "version": "2",
  "reference": {
    "main": "D 島の緑・集落・海岸",
    "sub": "A 来島海峡型"
  },
  "strait": {
    "width": 130,
    "xMin": 26,
    "xMax": 156,
    "islandsX": [
      46,
      76,
      106,
      136
    ]
  },
  "era": {
    "bridgeCreatedYear": 1999,
    "note": "海峡・島は常時存在。飛び石は橋なし時代（1999年以前）のみ表示"
  },
  "parts": [
    {
      "id": "sea",
      "geometry": "box-instances",
      "color": "#1b6ca8",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              0,
              -0.1,
              0
            ],
            "size": [
              130,
              0.1,
              140
            ]
          }
        ]
      },
      "roughness": 0.35
    },
    {
      "id": "island-sand",
      "geometry": "frustum-instances",
      "color": "#d9c9a3",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -45,
              0.05,
              0
            ],
            "size": [
              20.4,
              0.5,
              28.4
            ],
            "topRatio": 0.92
          },
          {
            "position": [
              -15,
              0.05,
              0
            ],
            "size": [
              20.4,
              0.5,
              28.4
            ],
            "topRatio": 0.92
          },
          {
            "position": [
              15,
              0.05,
              0
            ],
            "size": [
              20.4,
              0.5,
              28.4
            ],
            "topRatio": 0.92
          },
          {
            "position": [
              45,
              0.05,
              0
            ],
            "size": [
              20.4,
              0.5,
              28.4
            ],
            "topRatio": 0.92
          },
          {
            "position": [
              -30,
              0.05,
              -28
            ],
            "size": [
              11.4,
              0.5,
              9.4
            ],
            "topRatio": 0.92
          },
          {
            "position": [
              30,
              0.05,
              28
            ],
            "size": [
              10.4,
              0.5,
              8.4
            ],
            "topRatio": 0.92
          }
        ],
        "segments": 32
      }
    },
    {
      "id": "island-rock",
      "geometry": "frustum-instances",
      "color": "#7a7d78",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -45,
              0.6,
              0
            ],
            "size": [
              18,
              1.8,
              26
            ],
            "topRatio": 0.62
          },
          {
            "position": [
              -15,
              0.6,
              0
            ],
            "size": [
              18,
              1.8,
              26
            ],
            "topRatio": 0.62
          },
          {
            "position": [
              15,
              0.6,
              0
            ],
            "size": [
              18,
              1.8,
              26
            ],
            "topRatio": 0.62
          },
          {
            "position": [
              45,
              0.6,
              0
            ],
            "size": [
              18,
              1.8,
              26
            ],
            "topRatio": 0.62
          },
          {
            "position": [
              -30,
              0.5499999999999999,
              -28
            ],
            "size": [
              9,
              1.7,
              7
            ],
            "topRatio": 0.62
          },
          {
            "position": [
              30,
              0.44999999999999996,
              28
            ],
            "size": [
              8,
              1.5,
              6
            ],
            "topRatio": 0.62
          }
        ],
        "segments": 32
      }
    },
    {
      "id": "island-green",
      "geometry": "ellipsoid-instances",
      "color": "#3e7d3a",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -45,
              1.55,
              0
            ],
            "radii": [
              6.4799999999999995,
              0.7,
              9.36
            ]
          },
          {
            "position": [
              -15,
              1.55,
              0
            ],
            "radii": [
              6.4799999999999995,
              0.7,
              9.36
            ]
          },
          {
            "position": [
              15,
              1.55,
              0
            ],
            "radii": [
              6.4799999999999995,
              0.7,
              9.36
            ]
          },
          {
            "position": [
              45,
              1.55,
              0
            ],
            "radii": [
              6.4799999999999995,
              0.7,
              9.36
            ]
          },
          {
            "position": [
              -30,
              1.45,
              -28
            ],
            "radii": [
              3.2399999999999998,
              0.7,
              2.52
            ]
          },
          {
            "position": [
              30,
              1.25,
              28
            ],
            "radii": [
              2.88,
              0.7,
              2.16
            ]
          }
        ],
        "ballTriangles": 160
      }
    },
    {
      "id": "island-hills",
      "geometry": "ellipsoid-instances",
      "color": "#35703a",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -45,
              3,
              -7.5
            ],
            "radii": [
              5.2,
              3,
              3.1
            ],
            "color": "#35703a"
          },
          {
            "position": [
              -45,
              3,
              7.5
            ],
            "radii": [
              5.2,
              3,
              3.1
            ],
            "color": "#35703a"
          },
          {
            "position": [
              -49,
              2.2,
              10
            ],
            "radii": [
              4.5,
              1.6,
              3
            ],
            "color": "#3e7d3a"
          },
          {
            "position": [
              -15,
              3,
              -7.5
            ],
            "radii": [
              5.2,
              3,
              3.1
            ],
            "color": "#35703a"
          },
          {
            "position": [
              -15,
              3,
              7.5
            ],
            "radii": [
              5.2,
              3,
              3.1
            ],
            "color": "#35703a"
          },
          {
            "position": [
              -19,
              2.2,
              -10
            ],
            "radii": [
              4.5,
              1.6,
              3
            ],
            "color": "#3e7d3a"
          },
          {
            "position": [
              15,
              3,
              -7.5
            ],
            "radii": [
              5.2,
              3,
              3.1
            ],
            "color": "#35703a"
          },
          {
            "position": [
              15,
              3,
              7.5
            ],
            "radii": [
              5.2,
              3,
              3.1
            ],
            "color": "#35703a"
          },
          {
            "position": [
              11,
              2.2,
              10
            ],
            "radii": [
              4.5,
              1.6,
              3
            ],
            "color": "#3e7d3a"
          },
          {
            "position": [
              45,
              3,
              -7.5
            ],
            "radii": [
              5.2,
              3,
              3.1
            ],
            "color": "#35703a"
          },
          {
            "position": [
              45,
              3,
              7.5
            ],
            "radii": [
              5.2,
              3,
              3.1
            ],
            "color": "#35703a"
          },
          {
            "position": [
              41,
              2.2,
              -10
            ],
            "radii": [
              4.5,
              1.6,
              3
            ],
            "color": "#3e7d3a"
          },
          {
            "position": [
              -30,
              2.2,
              -28
            ],
            "radii": [
              2.79,
              1.5,
              2.17
            ],
            "color": "#35703a"
          },
          {
            "position": [
              30,
              2,
              28
            ],
            "radii": [
              2.48,
              1.5,
              1.8599999999999999
            ],
            "color": "#35703a"
          }
        ],
        "ballTriangles": 160
      }
    },
    {
      "id": "settlement-walls",
      "geometry": "box-instances",
      "color": "#f2ede2",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -51,
              2.15,
              10.2
            ],
            "size": [
              1.6,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              -48.5,
              2.15,
              11.2
            ],
            "size": [
              1.9500000000000002,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              -46,
              2.15,
              10.4
            ],
            "size": [
              2.3,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              -43,
              2.15,
              11.4
            ],
            "size": [
              1.6,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              -40,
              2.15,
              10.3
            ],
            "size": [
              1.9500000000000002,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              -50,
              2.15,
              -10.6
            ],
            "size": [
              2.3,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              -47,
              2.15,
              -11.4
            ],
            "size": [
              1.6,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              -43.5,
              2.15,
              -10.4
            ],
            "size": [
              1.9500000000000002,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              -40.5,
              2.15,
              -11.2
            ],
            "size": [
              2.3,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              -21,
              2.15,
              10.2
            ],
            "size": [
              1.9500000000000002,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              -18.5,
              2.15,
              11.2
            ],
            "size": [
              2.3,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              -16,
              2.15,
              10.4
            ],
            "size": [
              1.6,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              -13,
              2.15,
              11.4
            ],
            "size": [
              1.9500000000000002,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              -10,
              2.15,
              10.3
            ],
            "size": [
              2.3,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              -20,
              2.15,
              -10.6
            ],
            "size": [
              1.6,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              -17,
              2.15,
              -11.4
            ],
            "size": [
              1.9500000000000002,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              -13.5,
              2.15,
              -10.4
            ],
            "size": [
              2.3,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              -10.5,
              2.15,
              -11.2
            ],
            "size": [
              1.6,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              9,
              2.15,
              10.2
            ],
            "size": [
              2.3,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              11.5,
              2.15,
              11.2
            ],
            "size": [
              1.6,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              14,
              2.15,
              10.4
            ],
            "size": [
              1.9500000000000002,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              17,
              2.15,
              11.4
            ],
            "size": [
              2.3,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              20,
              2.15,
              10.3
            ],
            "size": [
              1.6,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              10,
              2.15,
              -10.6
            ],
            "size": [
              1.9500000000000002,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              13,
              2.15,
              -11.4
            ],
            "size": [
              2.3,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              16.5,
              2.15,
              -10.4
            ],
            "size": [
              1.6,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              19.5,
              2.15,
              -11.2
            ],
            "size": [
              1.9500000000000002,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              39,
              2.15,
              10.2
            ],
            "size": [
              1.6,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              41.5,
              2.15,
              11.2
            ],
            "size": [
              1.9500000000000002,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              44,
              2.15,
              10.4
            ],
            "size": [
              2.3,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              47,
              2.15,
              11.4
            ],
            "size": [
              1.6,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              50,
              2.15,
              10.3
            ],
            "size": [
              1.9500000000000002,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              40,
              2.15,
              -10.6
            ],
            "size": [
              2.3,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              43,
              2.15,
              -11.4
            ],
            "size": [
              1.6,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              46.5,
              2.15,
              -10.4
            ],
            "size": [
              1.9500000000000002,
              1.3,
              1.5
            ]
          },
          {
            "position": [
              49.5,
              2.15,
              -11.2
            ],
            "size": [
              2.3,
              1.3,
              1.5
            ]
          }
        ]
      }
    },
    {
      "id": "settlement-roofs",
      "geometry": "box-instances",
      "color": "#6b6f72",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -51,
              2.98,
              10.2
            ],
            "size": [
              1.9000000000000001,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              -48.5,
              2.98,
              11.2
            ],
            "size": [
              2.25,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              -46,
              2.98,
              10.4
            ],
            "size": [
              2.5999999999999996,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              -43,
              2.98,
              11.4
            ],
            "size": [
              1.9000000000000001,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              -40,
              2.98,
              10.3
            ],
            "size": [
              2.25,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              -50,
              2.98,
              -10.6
            ],
            "size": [
              2.5999999999999996,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              -47,
              2.98,
              -11.4
            ],
            "size": [
              1.9000000000000001,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              -43.5,
              2.98,
              -10.4
            ],
            "size": [
              2.25,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              -40.5,
              2.98,
              -11.2
            ],
            "size": [
              2.5999999999999996,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              -21,
              2.98,
              10.2
            ],
            "size": [
              2.25,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              -18.5,
              2.98,
              11.2
            ],
            "size": [
              2.5999999999999996,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              -16,
              2.98,
              10.4
            ],
            "size": [
              1.9000000000000001,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              -13,
              2.98,
              11.4
            ],
            "size": [
              2.25,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              -10,
              2.98,
              10.3
            ],
            "size": [
              2.5999999999999996,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              -20,
              2.98,
              -10.6
            ],
            "size": [
              1.9000000000000001,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              -17,
              2.98,
              -11.4
            ],
            "size": [
              2.25,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              -13.5,
              2.98,
              -10.4
            ],
            "size": [
              2.5999999999999996,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              -10.5,
              2.98,
              -11.2
            ],
            "size": [
              1.9000000000000001,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              9,
              2.98,
              10.2
            ],
            "size": [
              2.5999999999999996,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              11.5,
              2.98,
              11.2
            ],
            "size": [
              1.9000000000000001,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              14,
              2.98,
              10.4
            ],
            "size": [
              2.25,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              17,
              2.98,
              11.4
            ],
            "size": [
              2.5999999999999996,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              20,
              2.98,
              10.3
            ],
            "size": [
              1.9000000000000001,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              10,
              2.98,
              -10.6
            ],
            "size": [
              2.25,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              13,
              2.98,
              -11.4
            ],
            "size": [
              2.5999999999999996,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              16.5,
              2.98,
              -10.4
            ],
            "size": [
              1.9000000000000001,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              19.5,
              2.98,
              -11.2
            ],
            "size": [
              2.25,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              39,
              2.98,
              10.2
            ],
            "size": [
              1.9000000000000001,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              41.5,
              2.98,
              11.2
            ],
            "size": [
              2.25,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              44,
              2.98,
              10.4
            ],
            "size": [
              2.5999999999999996,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              47,
              2.98,
              11.4
            ],
            "size": [
              1.9000000000000001,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              50,
              2.98,
              10.3
            ],
            "size": [
              2.25,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              40,
              2.98,
              -10.6
            ],
            "size": [
              2.5999999999999996,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              43,
              2.98,
              -11.4
            ],
            "size": [
              1.9000000000000001,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              46.5,
              2.98,
              -10.4
            ],
            "size": [
              2.25,
              0.36,
              1.8
            ]
          },
          {
            "position": [
              49.5,
              2.98,
              -11.2
            ],
            "size": [
              2.5999999999999996,
              0.36,
              1.8
            ]
          }
        ]
      }
    },
    {
      "id": "island-trees",
      "geometry": "cone-instances",
      "color": "#3e7d3a",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -50,
              3.5,
              8
            ],
            "radius": 0.95,
            "height": 2.4,
            "color": "#3e7d3a"
          },
          {
            "position": [
              -45,
              3.8499999999999996,
              9.5
            ],
            "radius": 0.95,
            "height": 3.0999999999999996,
            "color": "#2f6530"
          },
          {
            "position": [
              -40,
              3.6999999999999997,
              8
            ],
            "radius": 0.95,
            "height": 2.8,
            "color": "#3e7d3a"
          },
          {
            "position": [
              -50,
              3.55,
              -8
            ],
            "radius": 0.95,
            "height": 2.5,
            "color": "#2f6530"
          },
          {
            "position": [
              -45,
              3.9,
              -9.5
            ],
            "radius": 0.95,
            "height": 3.2,
            "color": "#3e7d3a"
          },
          {
            "position": [
              -40,
              3.75,
              -8
            ],
            "radius": 0.95,
            "height": 2.9,
            "color": "#2f6530"
          },
          {
            "position": [
              -52,
              3.5999999999999996,
              3
            ],
            "radius": 0.95,
            "height": 2.6,
            "color": "#3e7d3a"
          },
          {
            "position": [
              -38,
              3.9499999999999997,
              -3
            ],
            "radius": 0.95,
            "height": 3.3,
            "color": "#2f6530"
          },
          {
            "position": [
              -48,
              3.8,
              6
            ],
            "radius": 0.95,
            "height": 3,
            "color": "#3e7d3a"
          },
          {
            "position": [
              -42,
              3.6499999999999995,
              -6
            ],
            "radius": 0.95,
            "height": 2.6999999999999997,
            "color": "#2f6530"
          },
          {
            "position": [
              -20,
              3.55,
              8
            ],
            "radius": 0.95,
            "height": 2.5,
            "color": "#3e7d3a"
          },
          {
            "position": [
              -15,
              3.9,
              9.5
            ],
            "radius": 0.95,
            "height": 3.2,
            "color": "#2f6530"
          },
          {
            "position": [
              -10,
              3.75,
              8
            ],
            "radius": 0.95,
            "height": 2.9,
            "color": "#3e7d3a"
          },
          {
            "position": [
              -20,
              3.5999999999999996,
              -8
            ],
            "radius": 0.95,
            "height": 2.6,
            "color": "#2f6530"
          },
          {
            "position": [
              -15,
              3.9499999999999997,
              -9.5
            ],
            "radius": 0.95,
            "height": 3.3,
            "color": "#3e7d3a"
          },
          {
            "position": [
              -10,
              3.8,
              -8
            ],
            "radius": 0.95,
            "height": 3,
            "color": "#2f6530"
          },
          {
            "position": [
              -22,
              3.6499999999999995,
              3
            ],
            "radius": 0.95,
            "height": 2.6999999999999997,
            "color": "#3e7d3a"
          },
          {
            "position": [
              -8,
              3.5,
              -3
            ],
            "radius": 0.95,
            "height": 2.4,
            "color": "#2f6530"
          },
          {
            "position": [
              -18,
              3.8499999999999996,
              6
            ],
            "radius": 0.95,
            "height": 3.0999999999999996,
            "color": "#3e7d3a"
          },
          {
            "position": [
              -12,
              3.6999999999999997,
              -6
            ],
            "radius": 0.95,
            "height": 2.8,
            "color": "#2f6530"
          },
          {
            "position": [
              10,
              3.5999999999999996,
              8
            ],
            "radius": 0.95,
            "height": 2.6,
            "color": "#3e7d3a"
          },
          {
            "position": [
              15,
              3.9499999999999997,
              9.5
            ],
            "radius": 0.95,
            "height": 3.3,
            "color": "#2f6530"
          },
          {
            "position": [
              20,
              3.8,
              8
            ],
            "radius": 0.95,
            "height": 3,
            "color": "#3e7d3a"
          },
          {
            "position": [
              10,
              3.6499999999999995,
              -8
            ],
            "radius": 0.95,
            "height": 2.6999999999999997,
            "color": "#2f6530"
          },
          {
            "position": [
              15,
              3.5,
              -9.5
            ],
            "radius": 0.95,
            "height": 2.4,
            "color": "#3e7d3a"
          },
          {
            "position": [
              20,
              3.8499999999999996,
              -8
            ],
            "radius": 0.95,
            "height": 3.0999999999999996,
            "color": "#2f6530"
          },
          {
            "position": [
              8,
              3.6999999999999997,
              3
            ],
            "radius": 0.95,
            "height": 2.8,
            "color": "#3e7d3a"
          },
          {
            "position": [
              22,
              3.55,
              -3
            ],
            "radius": 0.95,
            "height": 2.5,
            "color": "#2f6530"
          },
          {
            "position": [
              12,
              3.9,
              6
            ],
            "radius": 0.95,
            "height": 3.2,
            "color": "#3e7d3a"
          },
          {
            "position": [
              18,
              3.75,
              -6
            ],
            "radius": 0.95,
            "height": 2.9,
            "color": "#2f6530"
          },
          {
            "position": [
              40,
              3.6499999999999995,
              8
            ],
            "radius": 0.95,
            "height": 2.6999999999999997,
            "color": "#3e7d3a"
          },
          {
            "position": [
              45,
              3.5,
              9.5
            ],
            "radius": 0.95,
            "height": 2.4,
            "color": "#2f6530"
          },
          {
            "position": [
              50,
              3.8499999999999996,
              8
            ],
            "radius": 0.95,
            "height": 3.0999999999999996,
            "color": "#3e7d3a"
          },
          {
            "position": [
              40,
              3.6999999999999997,
              -8
            ],
            "radius": 0.95,
            "height": 2.8,
            "color": "#2f6530"
          },
          {
            "position": [
              45,
              3.55,
              -9.5
            ],
            "radius": 0.95,
            "height": 2.5,
            "color": "#3e7d3a"
          },
          {
            "position": [
              50,
              3.9,
              -8
            ],
            "radius": 0.95,
            "height": 3.2,
            "color": "#2f6530"
          },
          {
            "position": [
              38,
              3.75,
              3
            ],
            "radius": 0.95,
            "height": 2.9,
            "color": "#3e7d3a"
          },
          {
            "position": [
              52,
              3.5999999999999996,
              -3
            ],
            "radius": 0.95,
            "height": 2.6,
            "color": "#2f6530"
          },
          {
            "position": [
              42,
              3.9499999999999997,
              6
            ],
            "radius": 0.95,
            "height": 3.3,
            "color": "#3e7d3a"
          },
          {
            "position": [
              48,
              3.8,
              -6
            ],
            "radius": 0.95,
            "height": 3,
            "color": "#2f6530"
          },
          {
            "position": [
              -32.75,
              3.6,
              -25.2
            ],
            "radius": 0.95,
            "height": 2.8,
            "color": "#3e7d3a"
          },
          {
            "position": [
              -30,
              3.45,
              -24.675
            ],
            "radius": 0.95,
            "height": 2.5,
            "color": "#2f6530"
          },
          {
            "position": [
              -27.25,
              3.8000000000000003,
              -25.2
            ],
            "radius": 0.95,
            "height": 3.2,
            "color": "#3e7d3a"
          },
          {
            "position": [
              -32.75,
              3.6500000000000004,
              -30.8
            ],
            "radius": 0.95,
            "height": 2.9,
            "color": "#2f6530"
          },
          {
            "position": [
              27.25,
              3.45,
              30.8
            ],
            "radius": 0.95,
            "height": 2.9,
            "color": "#3e7d3a"
          },
          {
            "position": [
              30,
              3.3,
              31.325
            ],
            "radius": 0.95,
            "height": 2.6,
            "color": "#2f6530"
          },
          {
            "position": [
              32.75,
              3.65,
              30.8
            ],
            "radius": 0.95,
            "height": 3.3,
            "color": "#3e7d3a"
          },
          {
            "position": [
              27.25,
              3.5,
              25.2
            ],
            "radius": 0.95,
            "height": 3,
            "color": "#2f6530"
          }
        ],
        "segments": 10
      }
    },
    {
      "id": "island-trunks",
      "geometry": "cylinder-instances",
      "color": "#5c3a21",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -50,
              2,
              8
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              -45,
              2,
              9.5
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              -40,
              2,
              8
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              -50,
              2,
              -8
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              -45,
              2,
              -9.5
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              -40,
              2,
              -8
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              -52,
              2,
              3
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              -38,
              2,
              -3
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              -48,
              2,
              6
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              -42,
              2,
              -6
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              -20,
              2,
              8
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              -15,
              2,
              9.5
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              -10,
              2,
              8
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              -20,
              2,
              -8
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              -15,
              2,
              -9.5
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              -10,
              2,
              -8
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              -22,
              2,
              3
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              -8,
              2,
              -3
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              -18,
              2,
              6
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              -12,
              2,
              -6
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              10,
              2,
              8
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              15,
              2,
              9.5
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              20,
              2,
              8
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              10,
              2,
              -8
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              15,
              2,
              -9.5
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              20,
              2,
              -8
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              8,
              2,
              3
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              22,
              2,
              -3
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              12,
              2,
              6
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              18,
              2,
              -6
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              40,
              2,
              8
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              45,
              2,
              9.5
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              50,
              2,
              8
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              40,
              2,
              -8
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              45,
              2,
              -9.5
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              50,
              2,
              -8
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              38,
              2,
              3
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              52,
              2,
              -3
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              42,
              2,
              6
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              48,
              2,
              -6
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              -32.75,
              1.9,
              -25.2
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              -30,
              1.9,
              -24.675
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              -27.25,
              1.9,
              -25.2
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              -32.75,
              1.9,
              -30.8
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              27.25,
              1.7,
              30.8
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              30,
              1.7,
              31.325
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              32.75,
              1.7,
              30.8
            ],
            "radius": 0.09,
            "height": 0.8
          },
          {
            "position": [
              27.25,
              1.7,
              25.2
            ],
            "radius": 0.09,
            "height": 0.8
          }
        ],
        "segments": 6
      }
    },
    {
      "id": "island-shrubs",
      "geometry": "ellipsoid-instances",
      "color": "#2f6530",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -42.16326126038426,
              1.75,
              -6.637047491366123
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#4c8a44"
          },
          {
            "position": [
              -42.465773883003614,
              1.75,
              6.887697889842267
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#2f6530"
          },
          {
            "position": [
              -50.39552710629744,
              1.75,
              -0.3174074073289459
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#4c8a44"
          },
          {
            "position": [
              -42.086404433241995,
              1.75,
              -6.567214103519977
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#2f6530"
          },
          {
            "position": [
              -42.546307638216945,
              1.75,
              6.948272323799519
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#4c8a44"
          },
          {
            "position": [
              -50.39106962822321,
              1.75,
              -0.44840232921841156
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#2f6530"
          },
          {
            "position": [
              -19.102314729437634,
              1.75,
              -5.07224515322551
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#4c8a44"
          },
          {
            "position": [
              -9.897755793936753,
              1.75,
              -2.554300625274006
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#2f6530"
          },
          {
            "position": [
              -16.049381494858807,
              1.75,
              7.651302594518635
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#4c8a44"
          },
          {
            "position": [
              -19.042691886225953,
              1.75,
              -5.171159994641029
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#2f6530"
          },
          {
            "position": [
              -9.868744003423942,
              1.75,
              -2.430022635404347
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#4c8a44"
          },
          {
            "position": [
              -16.13829731692621,
              1.75,
              7.624734917787756
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#2f6530"
          },
          {
            "position": [
              10.897685270562366,
              1.75,
              5.07224515322551
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#4c8a44"
          },
          {
            "position": [
              14.039831015935176,
              1.75,
              -7.675707039636818
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#2f6530"
          },
          {
            "position": [
              20.0717898721631,
              1.75,
              2.677856444795184
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#4c8a44"
          },
          {
            "position": [
              10.839222263443729,
              1.75,
              4.971896249971864
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#2f6530"
          },
          {
            "position": [
              14.12931499264938,
              1.75,
              -7.6979413533410606
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#4c8a44"
          },
          {
            "position": [
              20.03990160514518,
              1.75,
              2.8006551613729123
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#2f6530"
          },
          {
            "position": [
              47.83673873961574,
              1.75,
              6.637047491366123
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#4c8a44"
          },
          {
            "position": [
              39.60154087807857,
              1.75,
              0.1863227457213631
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#2f6530"
          },
          {
            "position": [
              47.61404337747147,
              1.75,
              -6.825176116117684
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#4c8a44"
          },
          {
            "position": [
              47.7590798891784,
              1.75,
              6.70500440513862
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#2f6530"
          },
          {
            "position": [
              39.600135153865516,
              1.75,
              0.05518540559946131
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#4c8a44"
          },
          {
            "position": [
              47.69312157669502,
              1.75,
              -6.760724679233921
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#2f6530"
          },
          {
            "position": [
              -29.583521085303524,
              1.65,
              -25.92513358940499
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#4c8a44"
          },
          {
            "position": [
              -32.51302876938058,
              1.65,
              -28.767870502593503
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#2f6530"
          },
          {
            "position": [
              -27.879093344758154,
              1.65,
              -29.29955354645208
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#4c8a44"
          },
          {
            "position": [
              -29.628434156856937,
              1.65,
              -25.91998040611597
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#2f6530"
          },
          {
            "position": [
              -32.49607379226813,
              1.65,
              -28.800626032475375
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#4c8a44"
          },
          {
            "position": [
              -27.851299581502353,
              1.65,
              -29.271633726411164
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#2f6530"
          },
          {
            "position": [
              30.3702034797302,
              1.45,
              26.221543076632848
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#4c8a44"
          },
          {
            "position": [
              31.86001178125831,
              1.45,
              29.137519383412393
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#2f6530"
          },
          {
            "position": [
              27.751757115713595,
              1.45,
              28.629912464121993
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#4c8a44"
          },
          {
            "position": [
              30.410021543394357,
              1.45,
              26.226462909085832
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#2f6530"
          },
          {
            "position": [
              31.834247326317072,
              1.45,
              29.16081411930076
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#4c8a44"
          },
          {
            "position": [
              27.73795322147788,
              1.45,
              28.601472118327155
            ],
            "radii": [
              0.6,
              0.4,
              0.6
            ],
            "color": "#2f6530"
          }
        ],
        "ballTriangles": 80
      }
    },
    {
      "id": "stepping-stones",
      "geometry": "ellipsoid-instances",
      "color": "#8a8d90",
      "emissive": "#000000",
      "emissiveIntensity": 0,
      "params": {
        "rule": "stepping-stones-ranges",
        "ranges": [
          [
            -65,
            -54
          ],
          [
            -36,
            -24
          ],
          [
            -6,
            6
          ],
          [
            24,
            36
          ],
          [
            54,
            65
          ]
        ],
        "spacing": 0.9,
        "topY": 0.22,
        "zigzag": 0.35,
        "z": 0,
        "radii": [
          [
            0.42,
            0.3,
            0.36
          ],
          [
            0.36,
            0.26,
            0.42
          ],
          [
            0.45,
            0.32,
            0.38
          ]
        ],
        "ballTriangles": 80
      },
      "colors": [
        "#8a8d90",
        "#7a7d78",
        "#9a9da0"
      ]
    }
  ],
  "approval": {
    "date": "2026-12-24",
    "approver": "Bacon",
    "score": 4.0,
    "note": "しまなみ海道モデルで承認（存在開始年1999年案含む）"
  }
};


/**
 * 本物しまなみモデル（海峡・島＋連続橋）のGroupを生成する。
 * 配置は仕様の position [91, 0, 24]（海峡X26〜156・橋X16〜166・中心線Z=+24）。
 * setEraState({ hasBridge }) で橋と飛び石を切り替える。
 */
export function buildShimanami(THREE) {
  const bridgeGenerated = generatePartList(SHIMANAMI_BRIDGE_SPEC);
  const straitGenerated = generatePartList(SHIMANAMI_STRAIT_SPEC);
  const adapter = new ThreeAdapter(null);
  adapter.attachThree(THREE);
  for (const generated of [straitGenerated, bridgeGenerated]) {
    const res = adapter.addModel(generated);
    if (!res.ok) throw new Error(`shimanami build failed: ${res.reason}`);
  }
  const straitEntry = adapter.getObjectEntry(SHIMANAMI_STRAIT_SPEC.modelId);
  const bridgeEntry = adapter.getObjectEntry(SHIMANAMI_BRIDGE_SPEC.modelId);
  const group = new THREE.Group();
  group.name = 'shimanami';
  group.add(straitEntry.group);
  group.add(bridgeEntry.group);
  const steppingStoneMeshes = straitEntry.meshes.filter((m) => String(m.name).endsWith(':stepping-stones'));
  let hasBridge = true;
  function setEraState({ hasBridge: next = true } = {}) {
    hasBridge = Boolean(next);
    bridgeEntry.group.visible = hasBridge;
    for (const mesh of steppingStoneMeshes) mesh.visible = !hasBridge;
    return hasBridge;
  }
  setEraState({ hasBridge: true });
  return {
    group,
    bridgeGroup: bridgeEntry.group,
    straitGroup: straitEntry.group,
    bridgeGenerated,
    straitGenerated,
    steppingStoneCount: straitGenerated.parts.find((p) => p.id === 'stepping-stones')?.instances.length ?? 0,
    setEraState,
    getState: () => ({ hasBridge, bridgeVisible: bridgeEntry.group.visible, steppingStonesVisible: steppingStoneMeshes.some((m) => m.visible) }),
    dispose() {
      for (const entry of [straitEntry, bridgeEntry]) {
        for (const geo of entry.geometries) geo.dispose?.();
        for (const mat of entry.materials) mat.dispose?.();
      }
    },
  };
}
