/**
 * 日本建築・店舗内部の共有部品定義（TI-S-I15 二重定義整理、2026-12-27）。
 * 建物（shop-building）と内部（shop-interior）で完全一致していた17部品の
 * 単一定義。両描画モジュールはここを参照して解決し、部品を二重に持たない。
 * 仕様JSON側の単一定義は src/assets/models/shop-shared-parts.json で、
 * 本モジュールと一致することをテストで確認する。所有は店舗（shop）。
 */
export const SHOP_SHARED_PARTS = [
  {
    "id": "glow-panels",
    "geometry": "box-instances",
    "color": "#ffd9a0",
    "emissive": "#ffb703",
    "emissiveIntensity": 0.85,
    "params": {
      "rule": "explicit",
      "instances": [
        {
          "position": [
            4.2,
            1.7,
            0.86
          ],
          "size": [
            1.2,
            1.5,
            0.05
          ],
          "color": "#ffd9a0"
        },
        {
          "position": [
            1.8,
            1.7,
            0.86
          ],
          "size": [
            1.2,
            1.5,
            0.05
          ],
          "color": "#ffd9a0"
        },
        {
          "position": [
            -1.8,
            1.7,
            0.86
          ],
          "size": [
            1.2,
            1.5,
            0.05
          ],
          "color": "#ffd9a0"
        },
        {
          "position": [
            -4.2,
            1.7,
            0.86
          ],
          "size": [
            1.2,
            1.5,
            0.05
          ],
          "color": "#ffd9a0"
        },
        {
          "position": [
            5.41,
            1.9,
            -0.8
          ],
          "size": [
            0.05,
            0.9,
            1.2
          ],
          "color": "#ffd9a0"
        },
        {
          "position": [
            5.41,
            1.9,
            -3.2
          ],
          "size": [
            0.05,
            0.9,
            1.2
          ],
          "color": "#ffd9a0"
        },
        {
          "position": [
            -5.41,
            1.9,
            -0.8
          ],
          "size": [
            0.05,
            0.9,
            1.2
          ],
          "color": "#ffd9a0"
        },
        {
          "position": [
            -5.41,
            1.9,
            -3.2
          ],
          "size": [
            0.05,
            0.9,
            1.2
          ],
          "color": "#ffd9a0"
        },
        {
          "position": [
            3.61,
            1.9,
            -13
          ],
          "size": [
            0.05,
            0.9,
            1.2
          ],
          "color": "#ffd9a0"
        },
        {
          "position": [
            3.61,
            1.9,
            -16
          ],
          "size": [
            0.05,
            0.9,
            1.2
          ],
          "color": "#ffd9a0"
        },
        {
          "position": [
            3.61,
            4.6,
            -13
          ],
          "size": [
            0.05,
            0.9,
            1.2
          ],
          "color": "#ffd9a0"
        },
        {
          "position": [
            3.61,
            4.6,
            -16
          ],
          "size": [
            0.05,
            0.9,
            1.2
          ],
          "color": "#ffd9a0"
        },
        {
          "position": [
            2.71,
            4.6,
            -3.95
          ],
          "size": [
            0.05,
            0.9,
            1.2
          ],
          "color": "#ffd9a0"
        },
        {
          "position": [
            3.61,
            4.6,
            -3.5
          ],
          "size": [
            0.05,
            0.9,
            1.2
          ],
          "color": "#ffd9a0"
        },
        {
          "position": [
            -3.61,
            4.6,
            -3.5
          ],
          "size": [
            0.05,
            0.9,
            1.2
          ],
          "color": "#ffd9a0"
        },
        {
          "position": [
            4,
            0.82,
            -7.4
          ],
          "size": [
            0.2,
            0.16,
            0.36
          ],
          "color": "#ffd9a0"
        },
        {
          "position": [
            -3.66,
            1.9,
            -13
          ],
          "size": [
            0.05,
            0.9,
            1.2
          ],
          "color": "#ffd9a0"
        },
        {
          "position": [
            -3.66,
            1.9,
            -16
          ],
          "size": [
            0.05,
            0.9,
            1.2
          ],
          "color": "#ffd9a0"
        },
        {
          "position": [
            -3.66,
            4.6,
            -13
          ],
          "size": [
            0.05,
            0.9,
            1.2
          ],
          "color": "#ffd9a0"
        },
        {
          "position": [
            -3.66,
            4.6,
            -16
          ],
          "size": [
            0.05,
            0.9,
            1.2
          ],
          "color": "#ffd9a0"
        },
        {
          "position": [
            -4,
            0.82,
            -7.4
          ],
          "size": [
            0.2,
            0.16,
            0.36
          ],
          "color": "#ffd9a0"
        },
        {
          "position": [
            3.15,
            4.7,
            -1.92
          ],
          "size": [
            0.6,
            0.8,
            0.05
          ],
          "color": "#ffd9a0"
        },
        {
          "position": [
            -5.41,
            4.45,
            -2.6
          ],
          "size": [
            0.05,
            0.8,
            1
          ],
          "color": "#ffd9a0"
        },
        {
          "position": [
            -5.41,
            4.45,
            -4
          ],
          "size": [
            0.05,
            0.8,
            1
          ],
          "color": "#ffd9a0"
        },
        {
          "position": [
            -4.5,
            4.7,
            -1.92
          ],
          "size": [
            0.9,
            0.8,
            0.05
          ],
          "color": "#ffd9a0"
        }
      ]
    }
  },
  {
    "id": "railing",
    "geometry": "box-instances",
    "color": "#3d2314",
    "params": {
      "rule": "explicit",
      "instances": [
        {
          "position": [
            0,
            4.3,
            -1.82
          ],
          "size": [
            3.1,
            0.08,
            0.08
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            0,
            3.55,
            -1.82
          ],
          "size": [
            3.1,
            0.06,
            0.06
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            1.54,
            3.92,
            -1.82
          ],
          "size": [
            0.05,
            0.8,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            1.1,
            3.92,
            -1.82
          ],
          "size": [
            0.05,
            0.8,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            0.66,
            3.92,
            -1.82
          ],
          "size": [
            0.05,
            0.8,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            0.21999999999999997,
            3.92,
            -1.82
          ],
          "size": [
            0.05,
            0.8,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -0.21999999999999997,
            3.92,
            -1.82
          ],
          "size": [
            0.05,
            0.8,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -0.6600000000000001,
            3.92,
            -1.82
          ],
          "size": [
            0.05,
            0.8,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -1.1,
            3.92,
            -1.82
          ],
          "size": [
            0.05,
            0.8,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -1.54,
            3.92,
            -1.82
          ],
          "size": [
            0.05,
            0.8,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -4.05,
            4.2,
            -2.86
          ],
          "size": [
            0.9,
            0.08,
            0.08
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            -3.72,
            3.78,
            -2.86
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -4.05,
            3.78,
            -2.86
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -4.38,
            3.78,
            -2.86
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -4.95,
            2.82,
            -4.14
          ],
          "size": [
            0.9,
            0.08,
            0.08
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            -4.62,
            2.4,
            -4.14
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -4.95,
            2.4,
            -4.14
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -5.28,
            2.4,
            -4.14
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -1.02,
            1.45,
            -4.16
          ],
          "size": [
            4.44,
            0.08,
            0.08
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            1.05,
            1.02,
            -4.16
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            0.6300000000000001,
            1.02,
            -4.16
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            0.21000000000000008,
            1.02,
            -4.16
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -0.20999999999999996,
            1.02,
            -4.16
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -0.6299999999999999,
            1.02,
            -4.16
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -1.05,
            1.02,
            -4.16
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -1.47,
            1.02,
            -4.16
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -1.89,
            1.02,
            -4.16
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -2.3099999999999996,
            1.02,
            -4.16
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -2.7299999999999995,
            1.02,
            -4.16
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -3.1500000000000004,
            1.02,
            -4.16
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        }
      ]
    }
  },
  {
    "id": "courtyard",
    "geometry": "box-instances",
    "color": "#e8e0cc",
    "params": {
      "rule": "explicit",
      "instances": [
        {
          "position": [
            4.5,
            0.03,
            -8
          ],
          "size": [
            1.8,
            0.06,
            6
          ],
          "color": "#e8e0cc"
        },
        {
          "position": [
            5.05,
            0.07,
            -8
          ],
          "size": [
            0.7,
            0.08,
            6
          ],
          "color": "#4a7a3a"
        },
        {
          "position": [
            4.5,
            0.07,
            -5.35
          ],
          "size": [
            1.8,
            0.08,
            0.7
          ],
          "color": "#4a7a3a"
        },
        {
          "position": [
            -4.5,
            0.03,
            -8
          ],
          "size": [
            1.8,
            0.06,
            6
          ],
          "color": "#e8e0cc"
        },
        {
          "position": [
            -5.05,
            0.07,
            -8
          ],
          "size": [
            0.7,
            0.08,
            6
          ],
          "color": "#4a7a3a"
        },
        {
          "position": [
            -4.5,
            0.07,
            -5.35
          ],
          "size": [
            1.8,
            0.08,
            0.7
          ],
          "color": "#4a7a3a"
        }
      ]
    }
  },
  {
    "id": "courtyard-stones",
    "geometry": "ellipsoid-instances",
    "color": "#8d9395",
    "params": {
      "rule": "explicit",
      "instances": [
        {
          "position": [
            4.15,
            0.08,
            -5.6
          ],
          "radii": [
            0.32,
            0.07,
            0.26
          ],
          "color": "#8d9395"
        },
        {
          "position": [
            4.5,
            0.08,
            -6.55
          ],
          "radii": [
            0.32,
            0.07,
            0.26
          ],
          "color": "#8d9395"
        },
        {
          "position": [
            4.15,
            0.08,
            -7.5
          ],
          "radii": [
            0.32,
            0.07,
            0.26
          ],
          "color": "#8d9395"
        },
        {
          "position": [
            4.5,
            0.08,
            -8.45
          ],
          "radii": [
            0.32,
            0.07,
            0.26
          ],
          "color": "#8d9395"
        },
        {
          "position": [
            4.15,
            0.08,
            -9.399999999999999
          ],
          "radii": [
            0.32,
            0.07,
            0.26
          ],
          "color": "#8d9395"
        },
        {
          "position": [
            4.5,
            0.08,
            -10.35
          ],
          "radii": [
            0.32,
            0.07,
            0.26
          ],
          "color": "#8d9395"
        },
        {
          "position": [
            4.15,
            0.14,
            -9.2
          ],
          "radii": [
            0.28,
            0.16,
            0.24
          ],
          "color": "#6f7478"
        },
        {
          "position": [
            5.05,
            0.12,
            -10.5
          ],
          "radii": [
            0.24,
            0.13,
            0.2
          ],
          "color": "#6f7478"
        },
        {
          "position": [
            -4.15,
            0.08,
            -5.6
          ],
          "radii": [
            0.32,
            0.07,
            0.26
          ],
          "color": "#8d9395"
        },
        {
          "position": [
            -4.5,
            0.08,
            -6.55
          ],
          "radii": [
            0.32,
            0.07,
            0.26
          ],
          "color": "#8d9395"
        },
        {
          "position": [
            -4.15,
            0.08,
            -7.5
          ],
          "radii": [
            0.32,
            0.07,
            0.26
          ],
          "color": "#8d9395"
        },
        {
          "position": [
            -4.5,
            0.08,
            -8.45
          ],
          "radii": [
            0.32,
            0.07,
            0.26
          ],
          "color": "#8d9395"
        },
        {
          "position": [
            -4.15,
            0.08,
            -9.399999999999999
          ],
          "radii": [
            0.32,
            0.07,
            0.26
          ],
          "color": "#8d9395"
        },
        {
          "position": [
            -4.5,
            0.08,
            -10.35
          ],
          "radii": [
            0.32,
            0.07,
            0.26
          ],
          "color": "#8d9395"
        },
        {
          "position": [
            -4.15,
            0.14,
            -9.2
          ],
          "radii": [
            0.28,
            0.16,
            0.24
          ],
          "color": "#6f7478"
        },
        {
          "position": [
            -5.05,
            0.12,
            -10.5
          ],
          "radii": [
            0.24,
            0.13,
            0.2
          ],
          "color": "#6f7478"
        }
      ]
    }
  },
  {
    "id": "courtyard-pond",
    "geometry": "ellipsoid-instances",
    "color": "#2e6b8a",
    "params": {
      "rule": "explicit",
      "instances": [
        {
          "position": [
            4.65,
            0.07,
            -9.9
          ],
          "radii": [
            0.55,
            0.05,
            0.85
          ],
          "color": "#2e6b8a"
        },
        {
          "position": [
            -4.65,
            0.07,
            -9.9
          ],
          "radii": [
            0.55,
            0.05,
            0.85
          ],
          "color": "#2e6b8a"
        }
      ]
    }
  },
  {
    "id": "courtyard-pine-trunk",
    "geometry": "cylinder-instances",
    "color": "#5c3a21",
    "params": {
      "rule": "explicit",
      "instances": [
        {
          "position": [
            4.8,
            0.75,
            -6.3
          ],
          "radius": 0.09,
          "height": 1.5,
          "color": "#5c3a21"
        },
        {
          "position": [
            -4.8,
            0.75,
            -6.3
          ],
          "radius": 0.09,
          "height": 1.5,
          "color": "#5c3a21"
        }
      ]
    }
  },
  {
    "id": "courtyard-pine-foliage",
    "geometry": "ellipsoid-instances",
    "color": "#2f6530",
    "params": {
      "rule": "explicit",
      "instances": [
        {
          "position": [
            4.8,
            1.85,
            -6.3
          ],
          "radii": [
            0.58,
            0.42,
            0.7
          ],
          "color": "#2f6530"
        },
        {
          "position": [
            4.55,
            2.25,
            -6.55
          ],
          "radii": [
            0.48,
            0.34,
            0.5
          ],
          "color": "#2f6530"
        },
        {
          "position": [
            5,
            1.5,
            -6
          ],
          "radii": [
            0.38,
            0.3,
            0.42
          ],
          "color": "#2f6530"
        },
        {
          "position": [
            -4.8,
            1.85,
            -6.3
          ],
          "radii": [
            0.58,
            0.42,
            0.7
          ],
          "color": "#2f6530"
        },
        {
          "position": [
            -4.55,
            2.25,
            -6.55
          ],
          "radii": [
            0.48,
            0.34,
            0.5
          ],
          "color": "#2f6530"
        },
        {
          "position": [
            -5,
            1.5,
            -6
          ],
          "radii": [
            0.38,
            0.3,
            0.42
          ],
          "color": "#2f6530"
        }
      ]
    }
  },
  {
    "id": "courtyard-lantern",
    "geometry": "cylinder-instances",
    "color": "#8d9395",
    "params": {
      "rule": "explicit",
      "instances": [
        {
          "position": [
            4,
            0.35,
            -7.4
          ],
          "radius": 0.09,
          "height": 0.7,
          "color": "#8d9395"
        },
        {
          "position": [
            4,
            0.82,
            -7.4
          ],
          "size": [
            0.34,
            0.26,
            0.34
          ],
          "color": "#8d9395"
        },
        {
          "position": [
            -4,
            0.35,
            -7.4
          ],
          "radius": 0.09,
          "height": 0.7,
          "color": "#8d9395"
        },
        {
          "position": [
            -4,
            0.82,
            -7.4
          ],
          "size": [
            0.34,
            0.26,
            0.34
          ],
          "color": "#8d9395"
        }
      ]
    }
  },
  {
    "id": "courtyard-lantern-roof",
    "geometry": "prism-instances",
    "color": "#6f7478",
    "params": {
      "rule": "explicit",
      "instances": [
        {
          "position": [
            4,
            1.08,
            -7.4
          ],
          "size": [
            0.55,
            0.26,
            0.55
          ],
          "ridgeRatio": 0,
          "color": "#6f7478"
        },
        {
          "position": [
            -4,
            1.08,
            -7.4
          ],
          "size": [
            0.55,
            0.26,
            0.55
          ],
          "ridgeRatio": 0,
          "color": "#6f7478"
        }
      ]
    }
  },
  {
    "id": "courtyard-fence",
    "geometry": "box-instances",
    "color": "#6b4a2f",
    "params": {
      "rule": "explicit",
      "instances": [
        {
          "position": [
            5.35,
            0.8,
            -8
          ],
          "size": [
            0.1,
            1.6,
            6
          ],
          "color": "#6b4a2f"
        },
        {
          "position": [
            5.28,
            0.8,
            -10.85
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            5.28,
            0.8,
            -10.375
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            5.28,
            0.8,
            -9.9
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            5.28,
            0.8,
            -9.425
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            5.28,
            0.8,
            -8.95
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            5.28,
            0.8,
            -8.475
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            5.28,
            0.8,
            -8
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            5.28,
            0.8,
            -7.525
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            5.28,
            0.8,
            -7.05
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            5.28,
            0.8,
            -6.575
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            5.28,
            0.8,
            -6.1
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            5.28,
            0.8,
            -5.625
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            5.28,
            0.8,
            -5.15
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            5.35,
            1.64,
            -8
          ],
          "size": [
            0.14,
            0.08,
            6.1
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            4.5,
            0.8,
            -5
          ],
          "size": [
            1.8,
            1.6,
            0.1
          ],
          "color": "#6b4a2f"
        },
        {
          "position": [
            4.5,
            1.64,
            -5
          ],
          "size": [
            1.9,
            0.08,
            0.14
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            4.5,
            0.8,
            -11
          ],
          "size": [
            1.8,
            1.6,
            0.1
          ],
          "color": "#6b4a2f"
        },
        {
          "position": [
            4.5,
            1.64,
            -11
          ],
          "size": [
            1.9,
            0.08,
            0.14
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            -5.35,
            0.8,
            -8
          ],
          "size": [
            0.1,
            1.6,
            6
          ],
          "color": "#6b4a2f"
        },
        {
          "position": [
            -5.28,
            0.8,
            -10.85
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -5.28,
            0.8,
            -10.375
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -5.28,
            0.8,
            -9.9
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -5.28,
            0.8,
            -9.425
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -5.28,
            0.8,
            -8.95
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -5.28,
            0.8,
            -8.475
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -5.28,
            0.8,
            -8
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -5.28,
            0.8,
            -7.525
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -5.28,
            0.8,
            -7.05
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -5.28,
            0.8,
            -6.575
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -5.28,
            0.8,
            -6.1
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -5.28,
            0.8,
            -5.625
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -5.28,
            0.8,
            -5.15
          ],
          "size": [
            0.04,
            1.6,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -5.35,
            1.64,
            -8
          ],
          "size": [
            0.14,
            0.08,
            6.1
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            -4.5,
            0.8,
            -5
          ],
          "size": [
            1.8,
            1.6,
            0.1
          ],
          "color": "#6b4a2f"
        },
        {
          "position": [
            -4.5,
            1.64,
            -5
          ],
          "size": [
            1.9,
            0.08,
            0.14
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            -4.5,
            0.8,
            -11
          ],
          "size": [
            1.8,
            1.6,
            0.1
          ],
          "color": "#6b4a2f"
        },
        {
          "position": [
            -4.5,
            1.64,
            -11
          ],
          "size": [
            1.9,
            0.08,
            0.14
          ],
          "color": "#3d2314"
        }
      ]
    }
  },
  {
    "id": "stage-turntable",
    "geometry": "ellipsoid-instances",
    "color": "#5c3a21",
    "params": {
      "rule": "explicit",
      "instances": [
        {
          "position": [
            3.3,
            0.625,
            -2.9
          ],
          "radii": [
            1.86,
            0.025,
            1.86
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            3.3,
            0.63,
            -2.9
          ],
          "radii": [
            1.8,
            0.03,
            1.8
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            1.6199999999999999,
            0.67,
            -2.9
          ],
          "size": [
            0.2,
            0.03,
            0.2
          ],
          "color": "#1b365d"
        },
        {
          "position": [
            2.4599999999999995,
            0.67,
            -1.445077321642143
          ],
          "size": [
            0.2,
            0.03,
            0.2
          ],
          "color": "#c2a267"
        },
        {
          "position": [
            4.14,
            0.67,
            -1.4450773216421429
          ],
          "size": [
            0.2,
            0.03,
            0.2
          ],
          "color": "#f2f0e8"
        },
        {
          "position": [
            4.9799999999999995,
            0.67,
            -2.9
          ],
          "size": [
            0.2,
            0.03,
            0.2
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            4.140000000000001,
            0.67,
            -4.354922678357856
          ],
          "size": [
            0.2,
            0.03,
            0.2
          ],
          "color": "#b03a2e"
        },
        {
          "position": [
            2.4599999999999995,
            0.67,
            -4.354922678357857
          ],
          "size": [
            0.2,
            0.03,
            0.2
          ],
          "color": "#2b2b2b"
        }
      ]
    }
  },
  {
    "id": "stage-panel",
    "geometry": "box-instances",
    "color": "#f2f0e8",
    "params": {
      "rule": "explicit",
      "instances": [
        {
          "position": [
            3.3,
            1.56,
            -2.9
          ],
          "size": [
            0.04,
            1.8,
            3.6
          ],
          "color": "#f2f0e8"
        },
        {
          "position": [
            3.27,
            1.56,
            -1.7
          ],
          "size": [
            0.03,
            1.7,
            1.16
          ],
          "color": "#1b365d"
        },
        {
          "position": [
            3.33,
            1.56,
            -1.7
          ],
          "size": [
            0.03,
            1.7,
            1.16
          ],
          "color": "#c2a267"
        },
        {
          "position": [
            3.24,
            2.1,
            -1.7
          ],
          "size": [
            0.02,
            0.3,
            0.5
          ],
          "color": "#f2f0e8"
        },
        {
          "position": [
            3.36,
            2.1,
            -1.7
          ],
          "size": [
            0.02,
            0.3,
            0.5
          ],
          "color": "#f2f0e8"
        },
        {
          "position": [
            3.27,
            1.56,
            -2.9
          ],
          "size": [
            0.03,
            1.7,
            1.16
          ],
          "color": "#f2f0e8"
        },
        {
          "position": [
            3.33,
            1.56,
            -2.9
          ],
          "size": [
            0.03,
            1.7,
            1.16
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            3.24,
            2.1,
            -2.9
          ],
          "size": [
            0.02,
            0.3,
            0.5
          ],
          "color": "#f2f0e8"
        },
        {
          "position": [
            3.36,
            2.1,
            -2.9
          ],
          "size": [
            0.02,
            0.3,
            0.5
          ],
          "color": "#f2f0e8"
        },
        {
          "position": [
            3.27,
            1.56,
            -4.1
          ],
          "size": [
            0.03,
            1.7,
            1.16
          ],
          "color": "#b03a2e"
        },
        {
          "position": [
            3.33,
            1.56,
            -4.1
          ],
          "size": [
            0.03,
            1.7,
            1.16
          ],
          "color": "#2b2b2b"
        },
        {
          "position": [
            3.24,
            2.1,
            -4.1
          ],
          "size": [
            0.02,
            0.3,
            0.5
          ],
          "color": "#f2f0e8"
        },
        {
          "position": [
            3.36,
            2.1,
            -4.1
          ],
          "size": [
            0.02,
            0.3,
            0.5
          ],
          "color": "#f2f0e8"
        },
        {
          "position": [
            3.3,
            1.56,
            -4.65
          ],
          "size": [
            0.1,
            1.8,
            0.1
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            3.3,
            1.56,
            -2.9
          ],
          "size": [
            0.1,
            1.8,
            0.1
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            3.3,
            1.56,
            -1.15
          ],
          "size": [
            0.1,
            1.8,
            0.1
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            3.3,
            2.48,
            -2.9
          ],
          "size": [
            0.1,
            0.08,
            3.7
          ],
          "color": "#3d2314"
        }
      ]
    }
  },
  {
    "id": "stage-curtain",
    "geometry": "box-instances",
    "color": "#3d2314",
    "params": {
      "rule": "explicit",
      "instances": [
        {
          "position": [
            1.14,
            1.5,
            -0.86
          ],
          "size": [
            0.12,
            3,
            0.12
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            1.14,
            1.5,
            -4.94
          ],
          "size": [
            0.12,
            3,
            0.12
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            1.14,
            2.95,
            -2.9
          ],
          "size": [
            0.1,
            0.12,
            4.3
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            1.14,
            2.62,
            -4.65
          ],
          "size": [
            0.04,
            0.55,
            0.64
          ],
          "color": "#1b365d"
        },
        {
          "position": [
            1.14,
            2.62,
            -3.95
          ],
          "size": [
            0.04,
            0.55,
            0.64
          ],
          "color": "#1b365d"
        },
        {
          "position": [
            1.14,
            2.62,
            -3.2500000000000004
          ],
          "size": [
            0.04,
            0.55,
            0.64
          ],
          "color": "#1b365d"
        },
        {
          "position": [
            1.14,
            2.62,
            -2.5500000000000007
          ],
          "size": [
            0.04,
            0.55,
            0.64
          ],
          "color": "#1b365d"
        },
        {
          "position": [
            1.14,
            2.62,
            -1.8500000000000005
          ],
          "size": [
            0.04,
            0.55,
            0.64
          ],
          "color": "#1b365d"
        },
        {
          "position": [
            1.14,
            2.62,
            -1.1500000000000004
          ],
          "size": [
            0.04,
            0.55,
            0.64
          ],
          "color": "#1b365d"
        }
      ]
    }
  },
  {
    "id": "stairs-doma",
    "geometry": "box-instances",
    "color": "#5c3a21",
    "params": {
      "rule": "explicit",
      "instances": [
        {
          "position": [
            -4.92,
            1.5767857142857142,
            -2.945
          ],
          "size": [
            0.84,
            3.1535714285714285,
            0.23
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -4.92,
            3.1335714285714285,
            -2.945
          ],
          "size": [
            0.88,
            0.04,
            0.25
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -4.92,
            1.4785714285714286,
            -3.155
          ],
          "size": [
            0.84,
            2.9571428571428573,
            0.23
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -4.92,
            2.9371428571428573,
            -3.155
          ],
          "size": [
            0.88,
            0.04,
            0.25
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -4.92,
            1.3803571428571428,
            -3.3649999999999998
          ],
          "size": [
            0.84,
            2.7607142857142857,
            0.23
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -4.92,
            2.7407142857142857,
            -3.3649999999999998
          ],
          "size": [
            0.88,
            0.04,
            0.25
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -4.92,
            1.2821428571428573,
            -3.5749999999999997
          ],
          "size": [
            0.84,
            2.5642857142857145,
            0.23
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -4.92,
            2.5442857142857145,
            -3.5749999999999997
          ],
          "size": [
            0.88,
            0.04,
            0.25
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -4.92,
            1.1839285714285714,
            -3.7849999999999997
          ],
          "size": [
            0.84,
            2.367857142857143,
            0.23
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -4.92,
            2.347857142857143,
            -3.7849999999999997
          ],
          "size": [
            0.88,
            0.04,
            0.25
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -4.92,
            1.0857142857142859,
            -3.995
          ],
          "size": [
            0.84,
            2.1714285714285717,
            0.23
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -4.92,
            2.1514285714285717,
            -3.995
          ],
          "size": [
            0.88,
            0.04,
            0.25
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -4.95,
            0.9875,
            -4.55
          ],
          "size": [
            0.9,
            1.975,
            0.9
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -4.95,
            1.955,
            -4.55
          ],
          "size": [
            0.94,
            0.04,
            0.94
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -4.395,
            0.8892857142857143,
            -4.55
          ],
          "size": [
            0.23,
            1.7785714285714287,
            0.84
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -4.395,
            1.7585714285714287,
            -4.55
          ],
          "size": [
            0.25,
            0.04,
            0.88
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -4.185,
            0.7910714285714286,
            -4.55
          ],
          "size": [
            0.23,
            1.5821428571428573,
            0.84
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -4.185,
            1.5621428571428573,
            -4.55
          ],
          "size": [
            0.25,
            0.04,
            0.88
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -3.9749999999999996,
            0.6928571428571428,
            -4.55
          ],
          "size": [
            0.23,
            1.3857142857142857,
            0.84
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -3.9749999999999996,
            1.3657142857142857,
            -4.55
          ],
          "size": [
            0.25,
            0.04,
            0.88
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -3.7649999999999997,
            0.5946428571428573,
            -4.55
          ],
          "size": [
            0.23,
            1.1892857142857145,
            0.84
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -3.7649999999999997,
            1.1692857142857145,
            -4.55
          ],
          "size": [
            0.25,
            0.04,
            0.88
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -3.5549999999999997,
            0.4964285714285715,
            -4.55
          ],
          "size": [
            0.23,
            0.992857142857143,
            0.84
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -3.5549999999999997,
            0.972857142857143,
            -4.55
          ],
          "size": [
            0.25,
            0.04,
            0.88
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -3.3449999999999998,
            0.39821428571428574,
            -4.55
          ],
          "size": [
            0.23,
            0.7964285714285715,
            0.84
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -3.3449999999999998,
            0.7764285714285715,
            -4.55
          ],
          "size": [
            0.25,
            0.04,
            0.88
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -4.53,
            3.5125,
            -3.47
          ],
          "size": [
            0.06,
            0.08,
            1.8650000000000002
          ],
          "rotation": [
            0.8290137491695718,
            0,
            0
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            -3.87,
            2.1375,
            -4.16
          ],
          "size": [
            1.8650000000000002,
            0.08,
            0.06
          ],
          "rotation": [
            0,
            0,
            -0.8290137491695718
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            -4.53,
            3.77,
            -2.84
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -4.5,
            2.395,
            -4.16
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -4.53,
            3.3116666666666665,
            -3.26
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -4.08,
            1.9366666666666668,
            -4.16
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -4.53,
            2.8533333333333335,
            -3.6799999999999997
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -3.66,
            1.4783333333333335,
            -4.16
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -4.53,
            2.395,
            -4.1
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -3.24,
            1.02,
            -4.16
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        }
      ]
    }
  },
  {
    "id": "balcony-floor",
    "geometry": "box-instances",
    "color": "#7a5230",
    "params": {
      "rule": "explicit",
      "instances": [
        {
          "position": [
            0,
            3.3,
            -18.3
          ],
          "size": [
            7.2,
            0.1,
            1.2
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            3.2,
            3.355,
            -18.3
          ],
          "size": [
            0.04,
            0.01,
            1.2
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            2.4000000000000004,
            3.355,
            -18.3
          ],
          "size": [
            0.04,
            0.01,
            1.2
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            1.6,
            3.355,
            -18.3
          ],
          "size": [
            0.04,
            0.01,
            1.2
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            0.7999999999999998,
            3.355,
            -18.3
          ],
          "size": [
            0.04,
            0.01,
            1.2
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            0,
            3.355,
            -18.3
          ],
          "size": [
            0.04,
            0.01,
            1.2
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -0.7999999999999998,
            3.355,
            -18.3
          ],
          "size": [
            0.04,
            0.01,
            1.2
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -1.6000000000000005,
            3.355,
            -18.3
          ],
          "size": [
            0.04,
            0.01,
            1.2
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -2.4000000000000004,
            3.355,
            -18.3
          ],
          "size": [
            0.04,
            0.01,
            1.2
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -3.2,
            3.355,
            -18.3
          ],
          "size": [
            0.04,
            0.01,
            1.2
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            0,
            3.18,
            -18.88
          ],
          "size": [
            7.24,
            0.16,
            0.06
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            3.58,
            3.18,
            -18.3
          ],
          "size": [
            0.06,
            0.16,
            1.2
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -3.58,
            3.18,
            -18.3
          ],
          "size": [
            0.06,
            0.16,
            1.2
          ],
          "color": "#5c3a21"
        }
      ]
    }
  },
  {
    "id": "balcony-railing",
    "geometry": "box-instances",
    "color": "#3d2314",
    "params": {
      "rule": "explicit",
      "instances": [
        {
          "position": [
            0,
            4.45,
            -18.86
          ],
          "size": [
            7.2,
            0.08,
            0.08
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            0,
            3.5,
            -18.86
          ],
          "size": [
            7.2,
            0.06,
            0.06
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            3.52,
            3.9,
            -18.86
          ],
          "size": [
            0.05,
            1.1,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            3.08,
            3.9,
            -18.86
          ],
          "size": [
            0.05,
            1.1,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            2.64,
            3.9,
            -18.86
          ],
          "size": [
            0.05,
            1.1,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            2.2,
            3.9,
            -18.86
          ],
          "size": [
            0.05,
            1.1,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            1.76,
            3.9,
            -18.86
          ],
          "size": [
            0.05,
            1.1,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            1.3199999999999998,
            3.9,
            -18.86
          ],
          "size": [
            0.05,
            1.1,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            0.8799999999999999,
            3.9,
            -18.86
          ],
          "size": [
            0.05,
            1.1,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            0.43999999999999995,
            3.9,
            -18.86
          ],
          "size": [
            0.05,
            1.1,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            0,
            3.9,
            -18.86
          ],
          "size": [
            0.05,
            1.1,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -0.43999999999999995,
            3.9,
            -18.86
          ],
          "size": [
            0.05,
            1.1,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -0.8800000000000003,
            3.9,
            -18.86
          ],
          "size": [
            0.05,
            1.1,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -1.3199999999999998,
            3.9,
            -18.86
          ],
          "size": [
            0.05,
            1.1,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -1.7600000000000002,
            3.9,
            -18.86
          ],
          "size": [
            0.05,
            1.1,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -2.1999999999999997,
            3.9,
            -18.86
          ],
          "size": [
            0.05,
            1.1,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -2.64,
            3.9,
            -18.86
          ],
          "size": [
            0.05,
            1.1,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -3.0799999999999996,
            3.9,
            -18.86
          ],
          "size": [
            0.05,
            1.1,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -3.52,
            3.9,
            -18.86
          ],
          "size": [
            0.05,
            1.1,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            3.56,
            4.45,
            -18.3
          ],
          "size": [
            0.08,
            0.08,
            1.2
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            3.56,
            3.5,
            -18.3
          ],
          "size": [
            0.06,
            0.06,
            1.2
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            3.56,
            3.9,
            -18.72
          ],
          "size": [
            0.05,
            1.1,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            3.56,
            3.9,
            -18.299999999999997
          ],
          "size": [
            0.05,
            1.1,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            3.56,
            3.9,
            -17.88
          ],
          "size": [
            0.05,
            1.1,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            3.56,
            3.9,
            -18.86
          ],
          "size": [
            0.1,
            1.18,
            0.1
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            -3.56,
            4.45,
            -18.3
          ],
          "size": [
            0.08,
            0.08,
            1.2
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            -3.56,
            3.5,
            -18.3
          ],
          "size": [
            0.06,
            0.06,
            1.2
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            -3.56,
            3.9,
            -18.72
          ],
          "size": [
            0.05,
            1.1,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -3.56,
            3.9,
            -18.299999999999997
          ],
          "size": [
            0.05,
            1.1,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -3.56,
            3.9,
            -17.88
          ],
          "size": [
            0.05,
            1.1,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -3.56,
            3.9,
            -18.86
          ],
          "size": [
            0.1,
            1.18,
            0.1
          ],
          "color": "#3d2314"
        }
      ]
    }
  },
  {
    "id": "stairs-rear",
    "geometry": "box-instances",
    "color": "#7a5230",
    "params": {
      "rule": "explicit",
      "instances": [
        {
          "position": [
            -2.58,
            0.51,
            -17.25
          ],
          "size": [
            0.26,
            0.08,
            0.9
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -2.69,
            0.45000000000000007,
            -17.25
          ],
          "size": [
            0.04,
            0.2,
            0.9
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -2.34,
            0.71,
            -17.25
          ],
          "size": [
            0.26,
            0.08,
            0.9
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -2.4499999999999997,
            0.65,
            -17.25
          ],
          "size": [
            0.04,
            0.2,
            0.9
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -2.1,
            0.91,
            -17.25
          ],
          "size": [
            0.26,
            0.08,
            0.9
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -2.21,
            0.8500000000000001,
            -17.25
          ],
          "size": [
            0.04,
            0.2,
            0.9
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -1.86,
            1.1099999999999999,
            -17.25
          ],
          "size": [
            0.26,
            0.08,
            0.9
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -1.9700000000000002,
            1.0499999999999998,
            -17.25
          ],
          "size": [
            0.04,
            0.2,
            0.9
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -1.62,
            1.31,
            -17.25
          ],
          "size": [
            0.26,
            0.08,
            0.9
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -1.7300000000000002,
            1.25,
            -17.25
          ],
          "size": [
            0.04,
            0.2,
            0.9
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -1.3800000000000001,
            1.5100000000000002,
            -17.25
          ],
          "size": [
            0.26,
            0.08,
            0.9
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -1.4900000000000002,
            1.4500000000000002,
            -17.25
          ],
          "size": [
            0.04,
            0.2,
            0.9
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -1.1400000000000001,
            1.71,
            -17.25
          ],
          "size": [
            0.26,
            0.08,
            0.9
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -1.2500000000000002,
            1.65,
            -17.25
          ],
          "size": [
            0.04,
            0.2,
            0.9
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -0.9000000000000001,
            1.9100000000000001,
            -17.25
          ],
          "size": [
            0.26,
            0.08,
            0.9
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -1.0100000000000002,
            1.85,
            -17.25
          ],
          "size": [
            0.04,
            0.2,
            0.9
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -0.6600000000000001,
            2.11,
            -17.25
          ],
          "size": [
            0.26,
            0.08,
            0.9
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -0.7700000000000001,
            2.05,
            -17.25
          ],
          "size": [
            0.04,
            0.2,
            0.9
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -0.41999999999999993,
            2.31,
            -17.25
          ],
          "size": [
            0.26,
            0.08,
            0.9
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -0.5299999999999999,
            2.25,
            -17.25
          ],
          "size": [
            0.04,
            0.2,
            0.9
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -0.18000000000000016,
            2.5100000000000002,
            -17.25
          ],
          "size": [
            0.26,
            0.08,
            0.9
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -0.29000000000000015,
            2.45,
            -17.25
          ],
          "size": [
            0.04,
            0.2,
            0.9
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            0.05999999999999961,
            2.7100000000000004,
            -17.25
          ],
          "size": [
            0.26,
            0.08,
            0.9
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -0.05000000000000039,
            2.6500000000000004,
            -17.25
          ],
          "size": [
            0.04,
            0.2,
            0.9
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            0.2999999999999998,
            2.91,
            -17.25
          ],
          "size": [
            0.26,
            0.08,
            0.9
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            0.18999999999999984,
            2.85,
            -17.25
          ],
          "size": [
            0.04,
            0.2,
            0.9
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            0.54,
            3.1100000000000003,
            -17.25
          ],
          "size": [
            0.26,
            0.08,
            0.9
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            0.43000000000000005,
            3.0500000000000003,
            -17.25
          ],
          "size": [
            0.04,
            0.2,
            0.9
          ],
          "color": "#5c3a21"
        },
        {
          "position": [
            -1.02,
            2.7,
            -16.85
          ],
          "size": [
            4.50439785098963,
            0.08,
            0.06
          ],
          "rotation": [
            0,
            0,
            0.7288547264526309
          ],
          "color": "#3d2314"
        },
        {
          "position": [
            -2.7,
            0.77,
            -16.85
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -1.8600000000000003,
            1.52,
            -16.85
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -1.0200000000000002,
            2.27,
            -16.85
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            -0.18000000000000016,
            3.02,
            -16.85
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        },
        {
          "position": [
            0.6599999999999997,
            3.77,
            -16.85
          ],
          "size": [
            0.05,
            0.85,
            0.05
          ],
          "color": "#7a5230"
        }
      ]
    }
  }
];

const SHARED_BY_ID = new Map(SHOP_SHARED_PARTS.map((p) => [p.id, p]));

// {id, ref: 'shop-shared-parts'} 形式の部品参照を共有定義へ解決する。
// 解決後の部品列（順序・形状・寸法・色）は整理前と完全一致する。
export function resolveSharedParts(parts) {
  return (parts || []).map((part) => {
    if (part && part.ref === 'shop-shared-parts') {
      const shared = SHARED_BY_ID.get(part.id);
      if (!shared) throw new Error(`SHOP_SHARED_PART_MISSING:${part.id}`);
      return structuredClone(shared);
    }
    return part;
  });
}
