/**
 * 開拓エリア景観（登録モデル kaitaku-scenery）の描画。TI-K03-01。
 * 仕様は src/assets/models/kaitaku-scenery.json と同一内容を保持し、
 * テストで一致を確認する（ブラウザでJSON importに依存しないため）。
 * 生産パイプライン: 仕様JSON → layout展開 → 生成（モデリングエンジンの
 * 部品リスト生成器）→ 9ゲート検証 → 登録（models-manifest）→ ThreeAdapter描画。
 * 寸法・位置・色は従来の手組み景観と完全一致する見た目不変の移行。
 * 状態連動は role / dynamicId 単位の表示切替として維持する。
 */
import { generatePartList } from '../modeling/core/PartListGenerator.js';
import { ThreeAdapter } from '../modeling/core/ThreeAdapter.js';

export const KAITAKU_SCENERY_SPEC = {
  "modelId": "kaitaku-scenery",
  "name": "開拓エリア景観（生産パイプライン登録）",
  "type": "terrain",
  "width": 80,
  "height": 6,
  "depth": 80,
  "version": "1",
  "published": true,
  "createdYear": null,
  "note": "TI-K03-01（2026-12-27）: 手組みだった開拓景観を仕様JSON化し、生成（PartListGenerator）→9ゲート検証→登録（models-manifest）の生産パイプラインを通した。寸法・位置・色は現行表示と完全一致する見た目不変の移行であり、新規サンプル承認の対象ではない。状態連動（伐採・草刈り・段階・時代・筐体）はrole/dynamicId単位の表示切替で維持する。ミュージックボール筐体の球は登録モデルkaitaku-music-ballの色・寸法を描画に使う。",
  "parts": [
    {
      "id": "ground",
      "geometry": "plane-instances",
      "color": "#228B22",
      "role": "ground",
      "roughness": 1,
      "metalness": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              0,
              0,
              0
            ],
            "size": [
              80,
              80
            ],
            "color": "#228B22"
          }
        ]
      }
    },
    {
      "id": "spawn-marker",
      "geometry": "plane-instances",
      "color": "#F59E0B",
      "role": "ground",
      "roughness": 1,
      "metalness": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              0,
              0.035,
              24
            ],
            "size": [
              2,
              2
            ],
            "color": "#F59E0B"
          }
        ]
      }
    },
    {
      "id": "river",
      "geometry": "plane-instances",
      "color": "#3B82F6",
      "role": "ground",
      "roughness": 1,
      "metalness": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              0,
              0.045,
              28
            ],
            "size": [
              80,
              4
            ],
            "color": "#3B82F6"
          }
        ]
      }
    },
    {
      "id": "bridge-deck",
      "geometry": "box-instances",
      "color": "#8B5A2B",
      "role": "wooden-bridge",
      "roughness": 1,
      "metalness": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              0,
              0.2,
              28
            ],
            "size": [
              3,
              0.3,
              4.5
            ],
            "color": "#8B5A2B"
          }
        ]
      }
    },
    {
      "id": "bridge-posts",
      "geometry": "cylinder-instances",
      "color": "#5C4033",
      "role": "wooden-bridge",
      "roughness": 1,
      "metalness": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -1.4,
              0.7,
              26
            ],
            "radius": 0.08,
            "height": 1.0,
            "color": "#5C4033"
          },
          {
            "position": [
              -1.4,
              0.7,
              30
            ],
            "radius": 0.08,
            "height": 1.0,
            "color": "#5C4033"
          },
          {
            "position": [
              1.4,
              0.7,
              26
            ],
            "radius": 0.08,
            "height": 1.0,
            "color": "#5C4033"
          },
          {
            "position": [
              1.4,
              0.7,
              30
            ],
            "radius": 0.08,
            "height": 1.0,
            "color": "#5C4033"
          }
        ],
        "segments": 16
      }
    },
    {
      "id": "sawmill-wall",
      "geometry": "box-instances",
      "color": "#8B5A2B",
      "role": "sawmill",
      "roughness": 1,
      "metalness": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              8,
              1.5,
              14
            ],
            "size": [
              4,
              3,
              4
            ],
            "color": "#8B5A2B"
          }
        ]
      }
    },
    {
      "id": "sawmill-roof",
      "geometry": "box-instances",
      "color": "#333333",
      "role": "sawmill",
      "roughness": 1,
      "metalness": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              8,
              3.15,
              14
            ],
            "size": [
              4.6,
              0.3,
              4.6
            ],
            "color": "#333333"
          }
        ]
      }
    },
    {
      "id": "campfire-stones",
      "geometry": "box-instances",
      "color": "#6B7280",
      "role": "campfire",
      "roughness": 1,
      "metalness": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              -5.2,
              0.15,
              16.0
            ],
            "size": [
              0.4,
              0.3,
              0.4
            ],
            "color": "#6B7280"
          },
          {
            "position": [
              -5.6,
              0.15,
              16.69282032302755
            ],
            "size": [
              0.4,
              0.3,
              0.4
            ],
            "color": "#6B7280"
          },
          {
            "position": [
              -6.3999999999999995,
              0.15,
              16.69282032302755
            ],
            "size": [
              0.4,
              0.3,
              0.4
            ],
            "color": "#6B7280"
          },
          {
            "position": [
              -6.8,
              0.15,
              16.0
            ],
            "size": [
              0.4,
              0.3,
              0.4
            ],
            "color": "#6B7280"
          },
          {
            "position": [
              -6.4,
              0.15,
              15.30717967697245
            ],
            "size": [
              0.4,
              0.3,
              0.4
            ],
            "color": "#6B7280"
          },
          {
            "position": [
              -5.6,
              0.15,
              15.30717967697245
            ],
            "size": [
              0.4,
              0.3,
              0.4
            ],
            "color": "#6B7280"
          }
        ]
      }
    },
    {
      "id": "campfire-fire",
      "geometry": "cone-instances",
      "color": "#F97316",
      "role": "campfire-fire",
      "roughness": 1,
      "metalness": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              0,
              0,
              0
            ],
            "radius": 0.6,
            "height": 1.2,
            "color": "#F97316"
          }
        ],
        "segments": 8
      },
      "origin": [
        -6,
        0.6,
        16
      ],
      "emissive": "#EA580C",
      "emissiveIntensity": 0.8
    },
    {
      "id": "cabin-wall",
      "geometry": "box-instances",
      "color": "#9A3412",
      "role": "work-cabin",
      "roughness": 1,
      "metalness": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              0,
              1.75,
              0
            ],
            "size": [
              5,
              3.5,
              4
            ],
            "color": "#9A3412"
          }
        ]
      },
      "origin": [
        -10,
        0,
        6
      ]
    },
    {
      "id": "cabin-roof",
      "geometry": "box-instances",
      "color": "#1E293B",
      "role": "work-cabin",
      "roughness": 1,
      "metalness": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              0,
              3.7,
              0
            ],
            "size": [
              5.6,
              0.4,
              4.6
            ],
            "color": "#1E293B"
          }
        ]
      },
      "origin": [
        -10,
        0,
        6
      ]
    },
    {
      "id": "camp-tent",
      "geometry": "cone-instances",
      "color": "#FBBF24",
      "role": "camp",
      "roughness": 1,
      "metalness": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              0,
              1.25,
              0
            ],
            "radius": 2,
            "height": 2.5,
            "rotation": [
              0,
              0.7853981633974483,
              0
            ],
            "color": "#FBBF24"
          }
        ],
        "segments": 4
      },
      "origin": [
        -14,
        0,
        -2
      ]
    },
    {
      "id": "farm-plot",
      "geometry": "plane-instances",
      "color": "#78350F",
      "role": "farm",
      "roughness": 1,
      "metalness": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              10,
              0.035,
              -2
            ],
            "size": [
              3.0,
              2.0
            ],
            "color": "#78350F"
          }
        ]
      }
    },
    {
      "id": "farm-ridges",
      "geometry": "box-instances",
      "color": "#532200",
      "role": "farm",
      "roughness": 1,
      "metalness": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              10,
              0.02,
              -2.6
            ],
            "size": [
              2.8,
              0.05,
              0.1
            ],
            "color": "#532200"
          },
          {
            "position": [
              10,
              0.02,
              -2
            ],
            "size": [
              2.8,
              0.05,
              0.1
            ],
            "color": "#532200"
          },
          {
            "position": [
              10,
              0.02,
              -1.4
            ],
            "size": [
              2.8,
              0.05,
              0.1
            ],
            "color": "#532200"
          }
        ]
      }
    },
    {
      "id": "farm-crops",
      "geometry": "ellipsoid-instances",
      "color": "#84CC16",
      "role": "farm",
      "roughness": 1,
      "metalness": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              9.0,
              0.15,
              -2.6
            ],
            "radii": [
              0.15,
              0.15,
              0.15
            ],
            "color": "#84CC16"
          },
          {
            "position": [
              9.5,
              0.15,
              -2.6
            ],
            "radii": [
              0.15,
              0.15,
              0.15
            ],
            "color": "#84CC16"
          },
          {
            "position": [
              10,
              0.15,
              -2.6
            ],
            "radii": [
              0.15,
              0.15,
              0.15
            ],
            "color": "#84CC16"
          },
          {
            "position": [
              10.5,
              0.15,
              -2.6
            ],
            "radii": [
              0.15,
              0.15,
              0.15
            ],
            "color": "#84CC16"
          },
          {
            "position": [
              11.0,
              0.15,
              -2.6
            ],
            "radii": [
              0.15,
              0.15,
              0.15
            ],
            "color": "#84CC16"
          },
          {
            "position": [
              9.0,
              0.15,
              -2
            ],
            "radii": [
              0.15,
              0.15,
              0.15
            ],
            "color": "#84CC16"
          },
          {
            "position": [
              9.5,
              0.15,
              -2
            ],
            "radii": [
              0.15,
              0.15,
              0.15
            ],
            "color": "#84CC16"
          },
          {
            "position": [
              10,
              0.15,
              -2
            ],
            "radii": [
              0.15,
              0.15,
              0.15
            ],
            "color": "#84CC16"
          },
          {
            "position": [
              10.5,
              0.15,
              -2
            ],
            "radii": [
              0.15,
              0.15,
              0.15
            ],
            "color": "#84CC16"
          },
          {
            "position": [
              11.0,
              0.15,
              -2
            ],
            "radii": [
              0.15,
              0.15,
              0.15
            ],
            "color": "#84CC16"
          },
          {
            "position": [
              9.0,
              0.15,
              -1.4
            ],
            "radii": [
              0.15,
              0.15,
              0.15
            ],
            "color": "#84CC16"
          },
          {
            "position": [
              9.5,
              0.15,
              -1.4
            ],
            "radii": [
              0.15,
              0.15,
              0.15
            ],
            "color": "#84CC16"
          },
          {
            "position": [
              10,
              0.15,
              -1.4
            ],
            "radii": [
              0.15,
              0.15,
              0.15
            ],
            "color": "#84CC16"
          },
          {
            "position": [
              10.5,
              0.15,
              -1.4
            ],
            "radii": [
              0.15,
              0.15,
              0.15
            ],
            "color": "#84CC16"
          },
          {
            "position": [
              11.0,
              0.15,
              -1.4
            ],
            "radii": [
              0.15,
              0.15,
              0.15
            ],
            "color": "#84CC16"
          }
        ],
        "ballSegments": [
          8,
          8
        ]
      }
    },
    {
      "id": "music-ball-pedestal",
      "geometry": "frustum-instances",
      "color": "#374151",
      "role": "music-ball",
      "roughness": 1,
      "metalness": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              0,
              0.6,
              6
            ],
            "size": [
              2.0,
              1.2,
              2.0
            ],
            "topRatio": 0.8,
            "color": "#374151"
          }
        ],
        "segments": 16
      }
    },
    {
      "id": "music-ball-sphere",
      "geometry": "ellipsoid-instances",
      "color": "#EC4899",
      "role": "music-ball-sphere",
      "roughness": 1,
      "metalness": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              0,
              0,
              0
            ],
            "radii": [
              0.9,
              0.9,
              0.9
            ],
            "color": "#EC4899"
          }
        ],
        "ballSegments": [
          16,
          16
        ]
      },
      "origin": [
        0,
        2.2,
        6
      ],
      "emissive": "#DB2777",
      "emissiveIntensity": 0.5
    },
    {
      "id": "music-ball-ornaments",
      "geometry": "ellipsoid-instances",
      "color": "#38BDF8",
      "role": "music-ball",
      "roughness": 1,
      "metalness": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              1.2,
              1.5,
              6.0
            ],
            "radii": [
              0.2,
              0.2,
              0.2
            ],
            "color": "#38BDF8"
          },
          {
            "position": [
              7.347880794884119e-17,
              1.5,
              7.2
            ],
            "radii": [
              0.2,
              0.2,
              0.2
            ],
            "color": "#38BDF8"
          },
          {
            "position": [
              -1.2,
              1.5,
              6.0
            ],
            "radii": [
              0.2,
              0.2,
              0.2
            ],
            "color": "#38BDF8"
          },
          {
            "position": [
              -2.2043642384652356e-16,
              1.5,
              4.8
            ],
            "radii": [
              0.2,
              0.2,
              0.2
            ],
            "color": "#38BDF8"
          }
        ],
        "ballSegments": [
          8,
          8
        ]
      }
    },
    {
      "id": "road-planes",
      "geometry": "plane-instances",
      "color": "#D9C9A3",
      "role": "road",
      "roughness": 1,
      "metalness": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              0,
              0.03,
              8
            ],
            "size": [
              3,
              34
            ],
            "color": "#D9C9A3"
          },
          {
            "position": [
              0,
              0.031,
              6
            ],
            "size": [
              20,
              3
            ],
            "color": "#D9C9A3"
          }
        ]
      }
    },
    {
      "id": "sapling-trunk",
      "geometry": "frustum-instances",
      "color": "#5C4033",
      "role": "sapling",
      "roughness": 1,
      "metalness": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              0,
              0.6,
              0
            ],
            "size": [
              0.36,
              1.2,
              0.36
            ],
            "topRatio": 0.6666666666666666,
            "color": "#5C4033"
          }
        ],
        "segments": 16
      },
      "origin": [
        -6,
        0,
        -4
      ]
    },
    {
      "id": "sapling-leaves",
      "geometry": "cone-instances",
      "color": "#22C55E",
      "role": "sapling",
      "roughness": 1,
      "metalness": 0,
      "params": {
        "rule": "explicit",
        "instances": [
          {
            "position": [
              0,
              1.8,
              0
            ],
            "radius": 0.8,
            "height": 1.6,
            "color": "#22C55E"
          }
        ],
        "segments": 16
      },
      "origin": [
        -6,
        0,
        -4
      ]
    }
  ],
  "layout": {
    "trees": {
      "xFrom": -35,
      "xTo": 35,
      "xStep": 12,
      "zFrom": -38,
      "zTo": -10,
      "zStep": 7,
      "xOffsetByZParity": 3,
      "trunk": {
        "bottomRadius": 0.5,
        "topRadius": 0.4,
        "height": 3,
        "centerY": 1.5,
        "segments": 8,
        "color": "#5C4033"
      },
      "leaves": {
        "radius": 2,
        "height": 4,
        "centerY": 4.0,
        "segments": 8,
        "color": "#15803D"
      }
    },
    "grass": {
      "xMin": -35,
      "xMax": 35,
      "zMin": -8,
      "zMax": 20,
      "step": 4,
      "centerOffset": 0.5,
      "radius": 0.4,
      "height": 0.8,
      "centerY": 0.4,
      "segments": 6,
      "color": "#4ADE80"
    },
    "logs": {
      "count": 8,
      "base": [
        12,
        0,
        14
      ],
      "radius": 0.25,
      "length": 2.5,
      "segments": 8,
      "color": "#A0522D"
    }
  }
};

// layout（密林・草地・丸太の格子配置）を部品列へ決定的に展開する。
// 展開後の部品が生成・9ゲート検証・描画の対象になる。
export function expandKaitakuScenerySpec(spec = KAITAKU_SCENERY_SPEC) {
  const parts = [...spec.parts];
  const layout = spec.layout || {};
  const treeIds = [];
  if (layout.trees) {
    const t = layout.trees;
    let counter = 0;
    for (let tx = t.xFrom; tx <= t.xTo; tx += t.xStep) {
      for (let tz = t.zFrom; tz <= t.zTo; tz += t.zStep) {
        const id = `tree-${counter++}`;
        treeIds.push(id);
        const origin = [tx + (tz % 2) * t.xOffsetByZParity, 0, tz];
        parts.push({
          id: `${id}-trunk`, geometry: 'frustum-instances', color: t.trunk.color,
          role: 'forest', dynamicId: id, origin, roughness: 1, metalness: 0,
          params: { rule: 'explicit', segments: t.trunk.segments, instances: [{
            position: [0, t.trunk.centerY, 0],
            size: [t.trunk.bottomRadius * 2, t.trunk.height, t.trunk.bottomRadius * 2],
            topRatio: t.trunk.topRadius / t.trunk.bottomRadius, color: t.trunk.color,
          }] },
        });
        parts.push({
          id: `${id}-leaves`, geometry: 'cone-instances', color: t.leaves.color,
          role: 'forest', dynamicId: id, origin, roughness: 1, metalness: 0,
          params: { rule: 'explicit', segments: t.leaves.segments, instances: [{
            position: [0, t.leaves.centerY, 0], radius: t.leaves.radius,
            height: t.leaves.height, color: t.leaves.color,
          }] },
        });
      }
    }
  }
  const grassKeys = [];
  if (layout.grass) {
    const g = layout.grass;
    for (let gx = g.xMin; gx <= g.xMax; gx += g.step) {
      for (let gz = g.zMin; gz <= g.zMax; gz += g.step) {
        const key = `${Math.floor(gx)},${Math.floor(gz)}`;
        grassKeys.push(key);
        parts.push({
          id: `grass-${key}`, geometry: 'cone-instances', color: g.color,
          role: 'grass', dynamicId: key,
          origin: [gx + g.centerOffset, g.centerY, gz + g.centerOffset],
          roughness: 1, metalness: 0,
          params: { rule: 'explicit', segments: g.segments, instances: [{
            position: [0, 0, 0], radius: g.radius, height: g.height, color: g.color,
          }] },
        });
      }
    }
  }
  if (layout.logs) {
    const l = layout.logs;
    for (let i = 0; i < l.count; i++) {
      const ly = 0.25 + Math.floor(i / 3) * 0.5;
      const lz = (i % 3) * 0.5 - 0.5;
      parts.push({
        id: `log-${i}`, geometry: 'cylinder-instances', color: l.color,
        role: 'logs', dynamicId: `log-${i}`,
        origin: [l.base[0], l.base[1] + ly, l.base[2] + lz],
        roughness: 1, metalness: 0,
        params: { rule: 'explicit', segments: l.segments, instances: [{
          position: [0, 0, 0], radius: l.radius, height: l.length,
          rotation: [0, 0, Math.PI / 2], color: l.color,
        }] },
      });
    }
  }
  return { ...spec, parts, treeIds, grassKeys };
}

// 生成（部品リスト生成器）までを通した登録モデル定義を返す。
export function generateKaitakuScenery() {
  const expanded = expandKaitakuScenerySpec();
  const generated = generatePartList(expanded);
  return { expanded, generated };
}

/**
 * 登録モデルから開拓景観Groupを構築する。
 * 返り値の roleGroups / dynamicGroups で状態連動の表示切替を行う。
 */
export function buildKaitakuSceneryModel(THREE) {
  const { expanded, generated } = generateKaitakuScenery();
  const adapter = new ThreeAdapter(null);
  adapter.attachThree(THREE);
  const group = new THREE.Group();
  group.name = 'kaitaku-scenery';
  const roleGroups = new Map();
  const dynamicGroups = new Map();
  const partEntries = new Map();
  const roleGroup = (role) => {
    if (!roleGroups.has(role)) {
      const g = new THREE.Group();
      g.name = `kaitaku-role:${role}`;
      roleGroups.set(role, g);
      group.add(g);
    }
    return roleGroups.get(role);
  };
  for (const part of generated.parts) {
    const modelId = `kaitaku-scenery:${part.id}`;
    const res = adapter.addModel({ modelId, parts: [part] });
    if (!res.ok) throw new Error(`kaitaku scenery build failed: ${part.id} ${res.reason}`);
    const entry = adapter.getObjectEntry(modelId);
    if (part.origin) entry.group.position.set(part.origin[0], part.origin[1], part.origin[2]);
    partEntries.set(part.id, entry);
    if (part.dynamicId && (part.role === 'forest' || part.role === 'grass' || part.role === 'logs')) {
      const key = `${part.role}:${part.dynamicId}`;
      if (!dynamicGroups.has(key)) {
        const g = new THREE.Group();
        g.name = `kaitaku-dynamic:${key}`;
        // 伐採回転などの原点は対象物の位置に置く（部品側の原点は相対化する）
        if (part.origin) g.position.set(part.origin[0], part.origin[1], part.origin[2]);
        dynamicGroups.set(key, g);
        roleGroup(part.role).add(g);
      }
      if (part.origin) entry.group.position.set(0, 0, 0);
      dynamicGroups.get(key).add(entry.group);
    } else if (['sapling', 'work-cabin', 'camp'].includes(part.role) && part.origin) {
      // 苗の経年拡大・小屋/キャンプの配置原点は対象物の位置に置く
      const g = roleGroup(part.role);
      g.position.set(part.origin[0], part.origin[1], part.origin[2]);
      entry.group.position.set(0, 0, 0);
      g.add(entry.group);
    } else {
      roleGroup(part.role || 'ground').add(entry.group);
    }
  }
  return {
    group, generated, expanded, roleGroups, dynamicGroups, partEntries,
    treeIds: expanded.treeIds,
    dispose() {
      for (const entry of partEntries.values()) {
        for (const geo of entry.geometries) geo.dispose?.();
        for (const mat of entry.materials) mat.dispose?.();
      }
    },
  };
}
