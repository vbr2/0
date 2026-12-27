import { placementFor } from '../modeling/area-placements.js';
import { buildSkateTree, SKATE_TREE_SPEC } from './skate-tree-model.js';
import { buildShimanami, SHIMANAMI_SEA_RECT } from './shimanami-model.js';
import { buildSkateRoad } from './road-model.js';
import { buildJapaneseBuilding } from './japanese-building-model.js';
import { buildShopInterior } from './shop-interior-model.js';
import { buildSportsCar, SPORTS_CAR } from './sports-car-model.js';
import { buildAnimalGroup } from './animal-model.js';
import { fadeColor, colorFadeForAge, crackLinePositions, facilityVisibleAt, KAITAKU_FACILITIES, lodLevelForDistance } from './era-rendering.js';
import { animalsAt } from '../time-machine/animal-encounter.js';

// 橋なし時代（1999年以前）の西側地面道路の終端。
// 車道は西岸の転回部（中心X=12・半径4.5m）で止まり、海面西端X=26へは
// 徒歩路（幅2.0m）だけが延びて飛び石入口へ接続する。車道が海面へ
// はみ出して見えないよう、転回部東端X=16.5から海面まで9.5m空ける。
export const WEST_FLAT_ROAD = {
    xMin: -14, xMax: 12, centerZ: 24.0, width: 6.0,
    turnaroundX: 12, turnaroundRadius: 4.5,
    footpathXMin: 16.5, footpathXMax: SHIMANAMI_SEA_RECT.xMin, footpathWidth: 2.0,
};

export function buildHubScenery(THREE) {
    const group = new THREE.Group();
    const geometries = [];
    const materials = [];

    const matCache = new Map();
    function getMat(color, opts = {}) {
        const key = `${color}_${JSON.stringify(opts)}`;
        if (matCache.has(key)) return matCache.get(key);
        const mat = new THREE.MeshStandardMaterial({ color, ...opts });
        materials.push(mat);
        matCache.set(key, mat);
        return mat;
    }

    function addBox(w, h, d, x, y, z, color, opts, parent = group) {
        const geom = new THREE.BoxGeometry(w, h, d);
        geometries.push(geom);
        const mesh = new THREE.Mesh(geom, getMat(color, opts));
        mesh.position.set(x, y, z);
        parent.add(mesh);
        return mesh;
    }

    function addCyl(rt, rb, h, x, y, z, color, opts, parent = group) {
        const geom = new THREE.CylinderGeometry(rt, rb, h, 16);
        geometries.push(geom);
        const mesh = new THREE.Mesh(geom, getMat(color, opts));
        mesh.position.set(x, y, z);
        parent.add(mesh);
        return mesh;
    }

    function addCone(r, h, x, y, z, color, opts, parent = group) {
        const geom = new THREE.ConeGeometry(r, h, 16);
        geometries.push(geom);
        const mesh = new THREE.Mesh(geom, getMat(color, opts));
        mesh.position.set(x, y, z);
        parent.add(mesh);
        return mesh;
    }

    function addPlane(w, h, x, y, z, color, opts, parent = group) {
        const geom = new THREE.PlaneGeometry(w, h);
        geometries.push(geom);
        const mesh = new THREE.Mesh(geom, getMat(color, opts));
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(x, y, z);
        parent.add(mesh);
        return mesh;
    }

    function addCircle(r, x, y, z, color, opts) {
        const geom = new THREE.CircleGeometry(r, 16);
        geometries.push(geom);
        const mesh = new THREE.Mesh(geom, getMat(color, opts));
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(x, y, z);
        group.add(mesh);
        return mesh;
    }

    // --- 日本建築（店舗所有・入口、承認済みモデル定義 shop-building） ---
    // ハブ北西、配置(-27, 0, -14)、正面（土間入口）は+Z側でリンク向き。
    // うなぎの寝床型（土間間口10.80m×奥行21.00m、左右中庭、屋内廊下、
    // くの字階段、舞台＋回り舞台、2階ベランダ）。2026-12-24承認
    // （評点4.0・存在開始年1900年）。2026-12-25 店舗内部承認に合わせ
    // 左右反転済み（version 10、平面図左側=+X）。1900年以前は配置せず店舗入場停止。
    // 旧仮形状（幅12m・1965年）は本物へ差し替え済み。
    const japaneseBuilding = buildJapaneseBuilding(THREE);
    const buildingGroup = japaneseBuilding.group;
    group.add(buildingGroup);

    // 入口前案内標識（土間入口正面脇 -23.5, -10）。建物と同時に存在する
    const buildingSignGroup = new THREE.Group();
    group.add(buildingSignGroup);
    addCyl(0.1, 0.1, 2.5, -23.5, 1.25, -10, 0x8B5A2B, undefined, buildingSignGroup);
    addBox(1.2, 0.8, 0.1, -23.5, 2.5, -10, 0xFFFFFF, undefined, buildingSignGroup);

    // --- しまなみ海道モデル（承認済みモデル定義 kaitaku-shimanami-*） ---
    // 海峡幅130.0m（X26〜156）・島4島＋付随小島2・連続橋150.0m（X16〜166、
    // 中心線Z=+24.0）。2026-12-24承認（評点4.0・存在開始年1999年）。
    // 海峡・島は常時、橋は1999年以降のみ、それ以前は飛び石68個＋島通過徒歩のみ。
    // 旧簡易形状（川X26〜32・木橋・浅瀬）は本物へ差し替え済み。
    const shimanami = buildShimanami(THREE);
    group.add(shimanami.group);
    // 橋西端(16, +24)脇に案内標識（開拓入口）
    addCyl(0.1, 0.1, 2.5, 16, 1.25, 20, 0x8B5A2B);
    addBox(1.2, 0.8, 0.1, 16, 2.5, 20, 0xFFFFFF);
    // --- 道路（承認済みモデル定義 skate-road、全区間歩道） ---
    // 両側歩道各3.0m＋緩衝帯各1.0m、全幅14.0m、歩行経路X=-42〜214。
    // 2026-12-24承認（評点4.0・存在開始年1960年）。橋上歩道は橋モデル側
    // （1999年）。1960年以前は道路を配置しない。1960〜1998年は西側平坦
    // 区間のみ表示し、西岸転回部・砂色徒歩路・飛び石へ接続する。
    // 旧簡易形状（平坦道路・取付勾配の盛土/路面/破線・転回円盤）は
    // 本物へ差し替え済み。
    const skateRoad = buildSkateRoad(THREE);
    group.add(skateRoad.group);
    // 橋なし時代の西岸接続（車道は転回部で止まり、海面西端へは徒歩路のみ）。
    // 転回部・徒歩路は道路の有無によらず橋なし時代の徒歩接続として表示し、
    // 舗装の転回円盤は道路存在時（1960年以降）のみ表示する。
    const westFlatGroup = new THREE.Group();
    group.add(westFlatGroup);
    addPlane(WEST_FLAT_ROAD.xMax - WEST_FLAT_ROAD.xMin, WEST_FLAT_ROAD.width,
        (WEST_FLAT_ROAD.xMin + WEST_FLAT_ROAD.xMax) / 2, 0.01, WEST_FLAT_ROAD.centerZ,
        0x4B5563, undefined, westFlatGroup);
    for (let tx = -12; tx <= 9; tx += 3) {
        addPlane(1.5, 0.3, tx, 0.035, 24, 0xFFFFFF, undefined, westFlatGroup);
    }
    const westTurn = addCircle(WEST_FLAT_ROAD.turnaroundRadius, WEST_FLAT_ROAD.turnaroundX,
        0.03, WEST_FLAT_ROAD.centerZ, 0x4B5563);
    westFlatGroup.add(westTurn);
    westFlatGroup.visible = false;
    // 徒歩路（砂色・幅2.0m）：転回部東端から海面西端の飛び石入口まで
    const footpathGroup = new THREE.Group();
    group.add(footpathGroup);
    addPlane(WEST_FLAT_ROAD.footpathXMax - WEST_FLAT_ROAD.footpathXMin, WEST_FLAT_ROAD.footpathWidth,
        (WEST_FLAT_ROAD.footpathXMin + WEST_FLAT_ROAD.footpathXMax) / 2, 0.012,
        WEST_FLAT_ROAD.centerZ, 0xD9C9A3, undefined, footpathGroup);
    footpathGroup.visible = false;

    // --- スポーツカー（承認済みモデル定義 sports-car、一体成形方式） ---
    // 駐車位置は西側平坦部X=-18・東向き・Z=25.5を初期確定値として採用。
    // 存在開始年は時代投影対象外（createdYear=null）で全時代に配置し、
    // 橋・道路の有無は走行範囲側で制御する。2026-12-24承認（評点4.5）。
    // 旧簡易形状（赤い箱＋キャビン＋円柱車輪）は本物へ差し替え済み。
    const sportsCar = buildSportsCar(THREE);
    const carGroup = sportsCar.group;
    carGroup.position.set(...SPORTS_CAR.parking);
    group.add(carGroup);

    // --- 巨大クリスマスツリー（承認済みモデル定義 skate-tree） ---
    // 配置(22, 0.02, -22)。2026-12-24承認（評点3.5・設計寸法維持）。
    // 点灯はMIDI接続時、呼吸点滅×CC11係数、切断で消灯。時代投影・経年で大きさが変わる
    const treeGroup = new THREE.Group();
    treeGroup.position.set(...placementFor('skate-tree').position);
    group.add(treeGroup);
    const skateTree = buildSkateTree(THREE);
    treeGroup.add(skateTree.group);

    // --- 氷の橋・観客席・氷のホール（段階4配置。形状は簡易・サンプル承認待ち） ---
    // [定義元: フィギュアスケートエリア詳細設計書] 配置のみでモデル再生産は行わない。
    // 氷の橋 (0,0.02,-20.85) rotationY=π/2: リンク北ボード(Z=-17.15)と観客席前面の間。
    const ICE_FACILITIES = {
        iceBridge: { position: [0, 0.02, -20.85], rotationY: Math.PI / 2 },
        audience: { position: [0, 0.02, -26.975], rotationY: 0 },
        iceHall: { position: [-24, 0, -24.9], rotationY: 0 },
    };
    const iceBridgeGroup = new THREE.Group();
    iceBridgeGroup.position.set(...ICE_FACILITIES.iceBridge.position);
    iceBridgeGroup.rotation.y = ICE_FACILITIES.iceBridge.rotationY;
    group.add(iceBridgeGroup);
    // 橋床（長さ7.35m: ボード北面-17.35から観客席前面-24.7まで、間隔0.025m）
    addBox(7.35, 0.18, 3.0, 0, 0.09, 0, 0xBAE6FD, { roughness: 0.15 }, iceBridgeGroup);
    addBox(7.35, 0.5, 0.15, 0, 0.45, -1.45, 0xE0F2FE, { roughness: 0.2 }, iceBridgeGroup);
    addBox(7.35, 0.5, 0.15, 0, 0.45, 1.45, 0xE0F2FE, { roughness: 0.2 }, iceBridgeGroup);
    for (const px of [-3, -1, 1, 3]) {
        addCyl(0.12, 0.12, 0.9, px, 0.45, -1.45, 0x7DD3FC, undefined, iceBridgeGroup);
        addCyl(0.12, 0.12, 0.9, px, 0.45, 1.45, 0x7DD3FC, undefined, iceBridgeGroup);
    }
    // 観客席 (0,0.02,-26.975): 段状ベンチ4段（前面Z=-24.7、橋端との間隔0.025m）
    const audienceGroup = new THREE.Group();
    audienceGroup.position.set(...ICE_FACILITIES.audience.position);
    group.add(audienceGroup);
    for (let row = 0; row < 4; row++) {
        addBox(16, 0.45, 1.1, 0, 0.25 + row * 0.55, 1.7 + row * 1.15, row % 2 ? 0x334155 : 0x475569, undefined, audienceGroup);
        addBox(16, 0.5, 0.12, 0, 0.65 + row * 0.55, 2.2 + row * 1.15, 0x64748B, undefined, audienceGroup);
    }
    // 氷のホール (-24,0,-24.9): 氷の柱と屋根（北東柱との間隔0.25mを配置で確保）
    const iceHallGroup = new THREE.Group();
    iceHallGroup.position.set(...ICE_FACILITIES.iceHall.position);
    group.add(iceHallGroup);
    for (const [px, pz] of [[-4, -3], [4, -3], [-4, 3], [4, 3], [0, -3], [0, 3]]) {
        addCyl(0.35, 0.45, 5.5, px, 2.75, pz, 0xBAE6FD, { roughness: 0.12 }, iceHallGroup);
    }
    addBox(9.6, 0.35, 7.6, 0, 5.7, 0, 0xE0F2FE, { roughness: 0.15 }, iceHallGroup);
    addCone(3.2, 2.2, 0, 7.0, 0, 0x7DD3FC, { roughness: 0.15 }, iceHallGroup);
    addBox(8, 0.15, 6, 0, 0.08, 0, 0xF0F9FF, { roughness: 0.1 }, iceHallGroup);
    // ひびの線ジオメトリ（経年で濃くなる。テクスチャ不使用）
    const crackGeo = new THREE.BufferGeometry();
    crackGeo.setAttribute('position',
        new THREE.Float32BufferAttribute(crackLinePositions({ width: 6, height: 4, seed: 7 }), 3));
    const crackMat = new THREE.LineBasicMaterial({ color: 0x0369A1, transparent: true, opacity: 0.25 });
    const crackLines = new THREE.LineSegments(crackGeo, crackMat);
    crackLines.rotation.x = -Math.PI / 2;
    crackLines.position.set(0, 0.17, 0);
    iceHallGroup.add(crackLines);

    // --- カーリング: ハウス同心円とストーン（段階4） ---
    const curlingGroup = new THREE.Group();
    group.add(curlingGroup);
    const houseColors = [0x2563EB, 0xF8FAFC, 0xDC2626, 0xF8FAFC];
    [1.83, 1.22, 0.61, 0.15].forEach((r, i) => {
        const ring = new THREE.Mesh(new THREE.CircleGeometry(r, 40),
            getMat(houseColors[i], { roughness: 0.4 }));
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(0, 0.04 + i * 0.004, -12);
        curlingGroup.add(ring);
    });
    const curlingStones = [];
    for (let i = 0; i < 8; i++) {
        const stoneGroup = new THREE.Group();
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.11, 20),
            getMat(0x9CA3AF, { roughness: 0.35 }));
        body.position.y = 0.06;
        const handle = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.02, 8, 16),
            getMat(i % 2 ? 0xFACC15 : 0xDC2626, { roughness: 0.4 }));
        handle.position.y = 0.16;
        stoneGroup.add(body, handle);
        stoneGroup.visible = false;
        curlingGroup.add(stoneGroup);
        curlingStones.push(stoneGroup);
    }

    // --- 絶滅動物の承認待ち仮出現（段階3 AnimalEngine生成、本登録しない） ---
    const hubAnimals = {};
    for (const id of ['mammoth', 'dodo', 'tyrannosaurus']) {
        const built = buildAnimalGroup(THREE, id);
        group.add(built.group);
        hubAnimals[id] = built;
    }
    const dodoGroup = hubAnimals.dodo.group;

    // --- 未来の塔代替 (-34, +10) ---
    const towerGroup = new THREE.Group();
    towerGroup.position.set(-34, 0, 10);
    group.add(towerGroup);
    addCyl(1.6, 2.4, 14, 0, 7, 0, 0xC7D2FE, undefined, towerGroup);
    addCone(1.8, 3, 0, 15.5, 0, 0x818CF8, undefined, towerGroup);
    towerGroup.visible = false;

    return {
        group,
        update(state, dt, elapsed) {
            // ツリー点灯: MIDI接続で点灯、呼吸（2.4秒・75〜100%）×CC11係数、切断で消灯
            skateTree.setLighting({
                lit: Boolean(state && state.treeLit),
                elapsedSec: elapsed || 0,
                ccFactor: state && state.treeCcFactor != null ? state.treeCcFactor : 1,
            });
            // 第4段階: 時代投影（作成前・消滅以降は配置しない）と車両移動
            const proj = state && state.eraProjection;
            if (proj) {
                const vis = new Set(proj.visibleIds || []);
                japaneseBuilding.setEraState({ present: vis.has('japanese-building') });
                buildingSignGroup.visible = vis.has('japanese-building');
                // しまなみ: 橋は1999年以降のみ、それ以前は飛び石68個＋島通過徒歩のみ
                shimanami.setEraState({ hasBridge: vis.has('bridge') });
                // 道路: 1960年以降のみ。橋なし時代は西側平坦区間のみ＋
                // 西岸転回部・砂色徒歩路で飛び石へ接続（車は渡れない）
                skateRoad.setEraState({ present: vis.has('skate-road'), hasBridge: vis.has('bridge') });
                westFlatGroup.visible = vis.has('skate-road') && !vis.has('bridge');
                footpathGroup.visible = !vis.has('bridge');
                treeGroup.visible = vis.has('symbol-tree');
                towerGroup.visible = vis.has('future-tower');
                // 絶滅動物は生息年代別・非同時表示（スケート/開拓のみ、店舗には出さない）
                const presentAnimals = new Set(animalsAt(proj.year, 'skate').map((a) => a.id));
                for (const [id, built] of Object.entries(hubAnimals)) {
                    built.group.visible = presentAnimals.has(id);
                }
                // 経年の色補間と線ジオメトリの濃さ（ツリー経年を代表値に使う）
                const fade = state.treeAging?.colorFade ?? 0;
                crackMat.opacity = 0.15 + fade * 0.7;
                const aging = state.treeAging;
                if (aging && treeGroup.visible) {
                    const sc = aging.scaleFactor || 1;
                    treeGroup.scale.set(sc, sc, sc);
                }
            }
            // カーリングのストーン位置（段階4）
            if (state && Array.isArray(state.curlingStones)) {
                curlingStones.forEach((sg, i) => {
                    const s = state.curlingStones[i];
                    sg.visible = Boolean(s);
                    if (s) sg.position.set(s.x, 0.02, s.z);
                });
            }
            // 公演照明（色・明るさ）: 氷施設の発光へ反映
            if (state && state.showLighting) {
                const c = new THREE.Color(state.showLighting.color);
                iceBridgeGroup.traverse((o) => {
                    if (o.material?.emissive) {
                        o.material = o.material.clone();
                        o.material.emissive = c;
                        o.material.emissiveIntensity = 0.25 * (state.showLighting.brightness ?? 1);
                    }
                });
                state.showLighting = null; // 一度だけ適用
            }
            const vehicle = state && state.vehicle;
            if (vehicle && vehicle.position) {
                carGroup.position.set(vehicle.position.x, vehicle.position.y || 0, vehicle.position.z);
                carGroup.rotation.y = vehicle.direction < 0 ? Math.PI : 0;
                // 取付勾配では路面勾配に合わせてピッチする
                const pitch = Math.atan(vehicle.roadSlope || 0);
                carGroup.rotation.z = vehicle.direction < 0 ? -pitch : pitch;
                // バタフライドア開閉・車輪回転・前輪操舵
                if (vehicle.doorOpen) sportsCar.setDoorOpen(vehicle.doorOpen);
                sportsCar.setWheelState({
                    spinRad: vehicle.wheelSpinRad || 0,
                    steerRad: vehicle.steerRad || 0,
                });
            }
        },
        // 検証用: しまなみモデルの時代状態・三角形数・飛び石数
        getShimanamiState() {
            return {
                ...shimanami.getState(),
                bridgeTriangles: shimanami.bridgeGenerated.triangles,
                straitTriangles: shimanami.straitGenerated.triangles,
                steppingStoneCount: shimanami.steppingStoneCount,
            };
        },
        // 検証用: 道路の時代状態・三角形数・西岸接続
        getRoadState() {
            return {
                ...skateRoad.getState(),
                westFlatVisible: westFlatGroup.visible,
                footpathVisible: footpathGroup.visible,
            };
        },
        // 検証用: 日本建築の時代状態・配置・三角形数
        getJapaneseBuildingState() {
            return japaneseBuilding.getState();
        },
        // 検証用: スポーツカーの配置・ドア・車輪・三角形数
        getSportsCarState() {
            return {
                ...sportsCar.getState(),
                position: [carGroup.position.x, carGroup.position.y, carGroup.position.z],
                rotationY: carGroup.rotation.y,
            };
        },
        // 検証用: 氷施設の配置と動物仮出現
        getIceFacilitiesState() {
            return {
                iceBridge: { position: [...ICE_FACILITIES.iceBridge.position], rotationY: ICE_FACILITIES.iceBridge.rotationY },
                audience: { position: [...ICE_FACILITIES.audience.position] },
                iceHall: { position: [...ICE_FACILITIES.iceHall.position] },
                animals: Object.fromEntries(Object.entries(hubAnimals).map(([id, b]) =>
                    [id, { visible: b.group.visible, triangles: b.triangles }])),
            };
        },
        // 検証用: ツリーの点灯係数と配置
        getTreeState() {
            return {
                coefficient: skateTree.getCoefficient(),
                position: [...placementFor('skate-tree').position],
                triangles: skateTree.generated.triangles,
                visible: treeGroup.visible,
            };
        },
        dispose() {
            japaneseBuilding.dispose();
            shimanami.dispose();
            skateRoad.dispose();
            skateTree.dispose();
            sportsCar.dispose();
            geometries.forEach(g => g.dispose());
            materials.forEach(m => m.dispose());
            matCache.clear();
        }
    };
}

// 草メッシュの格子（4m刻み）。UIの草刈り座標列とキーを一致させるための定義元。
export const GRASS_GRID = { xMin: -35, xMax: 35, zMin: -8, zMax: 20, step: 4 };
export function grassCellKeys() {
    const keys = [];
    for (let gx = GRASS_GRID.xMin; gx <= GRASS_GRID.xMax; gx += GRASS_GRID.step) {
        for (let gz = GRASS_GRID.zMin; gz <= GRASS_GRID.zMax; gz += GRASS_GRID.step) {
            keys.push(`${gx},${gz}`);
        }
    }
    return keys;
}
// 1m格子の草刈り座標が属する草メッシュ（4m格子）のキー。
// 刈り済み1m格子を含む草メッシュを隠すことで、どの座標経路で刈っても
// 視覚反映される（UI座標列と草キーの不一致で反映0件だった不具合の是正）。
export function grassMeshKeyForCell(x, z) {
    const gx = GRASS_GRID.xMin
        + Math.floor((Math.floor(x) - GRASS_GRID.xMin) / GRASS_GRID.step) * GRASS_GRID.step;
    const gz = GRASS_GRID.zMin
        + Math.floor((Math.floor(z) - GRASS_GRID.zMin) / GRASS_GRID.step) * GRASS_GRID.step;
    return `${gx},${gz}`;
}

export function buildKaitakuScenery(THREE) {
    const group = new THREE.Group();
    const geometries = [];
    const materials = [];

    const matCache = new Map();
    function getMat(color, opts = {}) {
        const key = `${color}_${JSON.stringify(opts)}`;
        if (matCache.has(key)) return matCache.get(key);
        const mat = new THREE.MeshStandardMaterial({ color, ...opts });
        materials.push(mat);
        matCache.set(key, mat);
        return mat;
    }

    function addBox(w, h, d, x, y, z, color, opts, parent = group) {
        const geom = new THREE.BoxGeometry(w, h, d);
        geometries.push(geom);
        const mesh = new THREE.Mesh(geom, getMat(color, opts));
        mesh.position.set(x, y, z);
        parent.add(mesh);
        return mesh;
    }

    function addCyl(rt, rb, h, x, y, z, color, opts, parent = group) {
        const geom = new THREE.CylinderGeometry(rt, rb, h, 16);
        geometries.push(geom);
        const mesh = new THREE.Mesh(geom, getMat(color, opts));
        mesh.position.set(x, y, z);
        parent.add(mesh);
        return mesh;
    }

    function addCone(r, h, x, y, z, color, opts, parent = group) {
        const geom = new THREE.ConeGeometry(r, h, 16);
        geometries.push(geom);
        const mesh = new THREE.Mesh(geom, getMat(color, opts));
        mesh.position.set(x, y, z);
        parent.add(mesh);
        return mesh;
    }

    function addPlane(w, h, x, y, z, color, opts, parent = group) {
        const geom = new THREE.PlaneGeometry(w, h);
        geometries.push(geom);
        const mesh = new THREE.Mesh(geom, getMat(color, opts));
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(x, y, z);
        parent.add(mesh);
        return mesh;
    }

    // --- 地面: 緑の大きな平面（80×80） ---
    addPlane(80, 80, 0, 0, 0, 0x228B22);
    // 出現地点(0, +24)付近に目印
    addPlane(2, 2, 0, 0.035, 24, 0xF59E0B);

    // --- 川と橋: 南側 Z:+26〜+30 の東西帯の川、X=0に木の橋 ---
    addPlane(80, 4, 0, 0.045, 28, 0x3B82F6);
    // 木の橋 (帰還出口 X=0, Z=28)。時代差分で作成前は配置しない
    const woodenBridgeGroup = new THREE.Group();
    group.add(woodenBridgeGroup);
    addBox(3, 0.3, 4.5, 0, 0.2, 28, 0x8B5A2B, undefined, woodenBridgeGroup);
    addCyl(0.08, 0.08, 1.0, -1.4, 0.7, 26, 0x5C4033, undefined, woodenBridgeGroup);
    addCyl(0.08, 0.08, 1.0, 1.4, 0.7, 26, 0x5C4033, undefined, woodenBridgeGroup);
    addCyl(0.08, 0.08, 1.0, -1.4, 0.7, 30, 0x5C4033, undefined, woodenBridgeGroup);
    addCyl(0.08, 0.08, 1.0, 1.4, 0.7, 30, 0x5C4033, undefined, woodenBridgeGroup);

    // --- 密林: 北側 Z<-8 に木を格子状に約40本 ---
    const treeIds = [];
    const treeMeshes = new Map();
    let treeCounter = 0;
    for (let tx = -35; tx <= 35; tx += 12) {
        for (let tz = -38; tz <= -10; tz += 7) {
            const id = `tree-${treeCounter++}`;
            treeIds.push(id);
            const tGroup = new THREE.Group();
            tGroup.position.set(tx + (tz % 2) * 3, 0, tz);

            // 幹
            const trunkGeom = new THREE.CylinderGeometry(0.4, 0.5, 3, 8);
            geometries.push(trunkGeom);
            const trunk = new THREE.Mesh(trunkGeom, getMat(0x5C4033));
            trunk.position.y = 1.5;
            tGroup.add(trunk);

            // 葉
            const leavesGeom = new THREE.ConeGeometry(2, 4, 8);
            geometries.push(leavesGeom);
            const leaves = new THREE.Mesh(leavesGeom, getMat(0x15803D));
            leaves.position.y = 4.0;
            tGroup.add(leaves);

            group.add(tGroup);
            treeMeshes.set(id, tGroup);
        }
    }

    // --- 草地: 中央 Z:-8〜+20 に草の小さい円錐を格子状に配置 ---
    const grassMap = new Map(); // "x,z" -> mesh
    for (let gx = GRASS_GRID.xMin; gx <= GRASS_GRID.xMax; gx += GRASS_GRID.step) {
        for (let gz = GRASS_GRID.zMin; gz <= GRASS_GRID.zMax; gz += GRASS_GRID.step) {
            const cx = gx + 0.5;
            const cz = gz + 0.5;
            const grassGeom = new THREE.ConeGeometry(0.4, 0.8, 6);
            geometries.push(grassGeom);
            const grass = new THREE.Mesh(grassGeom, getMat(0x4ADE80));
            grass.position.set(cx, 0.4, cz);
            group.add(grass);
            grassMap.set(`${Math.floor(gx)},${Math.floor(gz)}`, grass);
        }
    }

    // --- 製材所(+8, +14): 小屋＋丸太の円柱を積んだ山 ---
    const sawmillGroup = new THREE.Group();
    group.add(sawmillGroup);
    const sawmillWall = addBox(4, 3, 4, 8, 1.5, 14, 0x8B5A2B, undefined, sawmillGroup);
    sawmillWall.material = sawmillWall.material.clone(); // 色補間用に分離
    addBox(4.6, 0.3, 4.6, 8, 3.15, 14, 0x333333, undefined, sawmillGroup);
    const logGroup = new THREE.Group();
    logGroup.position.set(12, 0, 14);
    group.add(logGroup);
    const maxLogs = 8;
    const logMeshes = [];
    for (let i = 0; i < maxLogs; i++) {
        const logGeom = new THREE.CylinderGeometry(0.25, 0.25, 2.5, 8);
        geometries.push(logGeom);
        const log = new THREE.Mesh(logGeom, getMat(0xA0522D));
        log.rotation.z = Math.PI / 2;
        const ly = 0.25 + Math.floor(i / 3) * 0.5;
        const lz = (i % 3) * 0.5 - 0.5;
        log.position.set(0, ly, lz);
        logGroup.add(log);
        logMeshes.push(log);
    }

    // --- 焚き火(-6, +16): 石の円＋炎の円錐 ---
    for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        addBox(0.4, 0.3, 0.4, -6 + Math.cos(ang) * 0.8, 0.15, 16 + Math.sin(ang) * 0.8, 0x6B7280);
    }
    const fireGeom = new THREE.ConeGeometry(0.6, 1.2, 8);
    geometries.push(fireGeom);
    const fireMesh = new THREE.Mesh(fireGeom, getMat(0xF97316, { emissive: 0xEA580C, emissiveIntensity: 0.8 }));
    fireMesh.position.set(-6, 0.6, 16);
    group.add(fireMesh);

    // --- 作業小屋(-10, +6)とキャンプ場(-14, -2) ---
    // stage >= 3 のとき表示
    const workCabinGroup = new THREE.Group();
    workCabinGroup.position.set(-10, 0, 6);
    // 親グループ指定漏れで段階1から中央(0,0)に常時表示されていた是正:
    // workCabinGroup（-10,+6）へ追加し、段階3未満は表示切替で隠れる。
    addBox(5, 3.5, 4, 0, 1.75, 0, 0x9A3412, undefined, workCabinGroup); // 壁
    addBox(5.6, 0.4, 4.6, 0, 3.7, 0, 0x1E293B, undefined, workCabinGroup); // 屋根
    group.add(workCabinGroup);

    const campGroup = new THREE.Group();
    campGroup.position.set(-14, 0, -2);
    // テント（三角プリズム代替）
    const tentGeom = new THREE.ConeGeometry(2, 2.5, 4);
    geometries.push(tentGeom);
    const tent = new THREE.Mesh(tentGeom, getMat(0xFBBF24));
    tent.position.set(0, 1.25, 0);
    tent.rotation.y = Math.PI / 4;
    campGroup.add(tent);
    group.add(campGroup);

    // --- 畑(+10, -2)付近: hasFarm のとき茶色い区画＋畝＋作物 ---
    const farmGroup = new THREE.Group();
    farmGroup.position.set(10, 0, -2);
    // 2.0 × 3.0m の茶色い区画
    farmGroup.add(addPlane(3.0, 2.0, 10, 0.035, -2, 0x78350F)); farmGroup.position.set(0,0,0);
    // 畝の線＋作物の小さい球
    for (let fz = -0.6; fz <= 0.6; fz += 0.6) {
        farmGroup.add(addBox(2.8, 0.05, 0.1, 10, 0.02, -2 + fz, 0x532200));
        for (let fx = -1.0; fx <= 1.0; fx += 0.5) {
            const cropGeom = new THREE.SphereGeometry(0.15, 8, 8);
            geometries.push(cropGeom);
            const crop = new THREE.Mesh(cropGeom, getMat(0x84CC16));
            crop.position.set(10 + fx, 0.15, -2 + fz);
            farmGroup.add(crop);
        }
    }
    group.add(farmGroup);

    // --- ミュージックボール筐体(0, +6): musicBallBuilt > 0 のとき表示 ---
    const musicGroup = new THREE.Group();
    musicGroup.position.set(0, 0, 6);
    // 台座
    musicGroup.add(addCyl(0.8, 1.0, 1.2, 0, 0.6, 6, 0x374151)); musicGroup.position.set(0,0,0);
    // 大きな球
    const ballGeom = new THREE.SphereGeometry(0.9, 16, 16);
    geometries.push(ballGeom);
    const musicBall = new THREE.Mesh(ballGeom, getMat(0xEC4899, { emissive: 0xDB2777, emissiveIntensity: 0.5 }));
    musicBall.position.set(0, 2.2, 6);
    musicGroup.add(musicBall);
    // 周囲の小さい球の飾り
    for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2;
        const sGeom = new THREE.SphereGeometry(0.2, 8, 8);
        geometries.push(sGeom);
        const sm = new THREE.Mesh(sGeom, getMat(0x38BDF8));
        sm.position.set(Math.cos(ang) * 1.2, 1.5, 6 + Math.sin(ang) * 1.2);
        musicGroup.add(sm);
    }
    group.add(musicGroup);

    // --- 道（段階2解錠で敷設） ---
    const roadGroup = new THREE.Group();
    group.add(roadGroup);
    addPlane(3, 34, 0, 0.03, 8, 0xD9C9A3, undefined, roadGroup);
    addPlane(20, 3, 0, 0.031, 6, 0xD9C9A3, undefined, roadGroup);
    roadGroup.visible = false;

    // --- 絶滅動物の承認待ち仮出現（開拓側） ---
    const kaitakuAnimals = {};
    for (const id of ['mammoth', 'dodo', 'tyrannosaurus']) {
        const built = buildAnimalGroup(THREE, id);
        if (id === 'mammoth') built.group.position.set(-14, 0, -2);
        if (id === 'dodo') built.group.position.set(14, 0, -6);
        group.add(built.group);
        kaitakuAnimals[id] = built;
    }

    // --- 時代仕掛けの苗（植えた年から経年で大木へ） ---
    const saplingGroup = new THREE.Group();
    saplingGroup.position.set(-6, 0, -4);
    group.add(saplingGroup);
    addCyl(0.12, 0.18, 1.2, 0, 0.6, 0, 0x5C4033, undefined, saplingGroup);
    addCone(0.8, 1.6, 0, 1.8, 0, 0x22C55E, undefined, saplingGroup);
    saplingGroup.visible = false;

    // --- 対象オブジェクトのライトアップ（職人対話・話題連動） ---
    const highlightRing = new THREE.Mesh(
        new THREE.RingGeometry(1.1, 1.35, 32),
        new THREE.MeshBasicMaterial({ color: 0xFDE68A, transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
    );
    highlightRing.rotation.x = -Math.PI / 2;
    highlightRing.position.set(0, 0.06, 6);
    highlightRing.visible = false;
    group.add(highlightRing);

    return {
        treeIds,
        group,
        grassMap,
        workCabinGroup,
        campGroup,
        getEraState() {
            return {
                sawmillVisible: sawmillGroup.visible,
                woodenBridgeVisible: woodenBridgeGroup.visible,
                roadVisible: roadGroup.visible,
                animals: Object.fromEntries(Object.entries(kaitakuAnimals).map(([id, b]) =>
                    [id, { visible: b.group.visible, triangles: b.triangles }])),
            };
        },
        update(state, dt, elapsed) {
            if (!state) return;

            // 密林の伐採反映
            const felled = state.felledTrees || [];
            treeMeshes.forEach((tMesh, id) => {
                if (felled.includes(id)) {
                    tMesh.rotation.z = Math.PI / 2;
                    tMesh.position.y = 0.3;
                } else {
                    tMesh.rotation.z = 0;
                    tMesh.position.y = 0;
                }
            });

            // 草地の刈込反映
            const mowed = state.mowedCells || [];
            const mowedMeshKeys = new Set(mowed.map((cell) => {
                const [cx, cz] = String(cell).split(',').map(Number);
                return Number.isFinite(cx) && Number.isFinite(cz)
                    ? grassMeshKeyForCell(cx, cz) : cell;
            }));
            grassMap.forEach((gMesh, key) => {
                gMesh.visible = !mowedMeshKeys.has(key);
            });

            // 製材所の丸太数
            const logsCount = Math.min(maxLogs, Math.max(0, state.logs || 0));
            logMeshes.forEach((lm, idx) => {
                lm.visible = idx < logsCount;
            });

            // 焚き火脈動
            if (fireMesh) {
                const scale = 1.0 + Math.sin(elapsed * 10) * 0.15;
                fireMesh.scale.set(scale, scale, scale);
            }

            // stage >= 3 の表示切り替え
            const showStage3 = (state.stage || 0) >= 3;
            const eraYear = state.year ?? state.eraProjection?.year ?? 2026;
            const fac = (id) => KAITAKU_FACILITIES.find((f) => f.id === id);
            workCabinGroup.visible = showStage3 && facilityVisibleAt(fac('work-cabin'), eraYear);
            campGroup.visible = showStage3 && facilityVisibleAt(fac('camp'), eraYear);

            // hasFarm の表示切り替え（作成年月日前は配置しない）
            farmGroup.visible = !!state.hasFarm && facilityVisibleAt(fac('farm'), eraYear);

            // 時代差分描画適用（段階4）: 施設の作成/消滅年月日で配置を切り替える。
            // 紀元前では製材所・小屋・畑・筐体・木の橋を表示しない。
            const year = state.year ?? state.eraProjection?.year ?? 2026;
            const facility = (id) => KAITAKU_FACILITIES.find((f) => f.id === id);
            sawmillGroup.visible = facilityVisibleAt(facility('sawmill'), year);
            logGroup.visible = sawmillGroup.visible;
            woodenBridgeGroup.visible = facilityVisibleAt(facility('wooden-bridge'), year);
            // 経年の色補間（製材所の壁色を色あせさせる）
            const sawmillAge = Math.max(0, year - (facility('sawmill').createdYear ?? year));
            sawmillWall.material.color.setHex(fadeColor(0x8B5A2B, colorFadeForAge(sawmillAge)));
            // 絶滅動物（生息年代別・非同時表示）
            const presentAnimals = new Set(animalsAt(year, 'kaitaku').map((a) => a.id));
            for (const [id, built] of Object.entries(kaitakuAnimals)) {
                built.group.visible = presentAnimals.has(id);
            }
            // 道は段階2解錠後
            roadGroup.visible = Boolean(state.roadBuilt) || (state.stage || 0) >= 2;
            // 時代仕掛けの苗（状態は呼び出し側が state.sapling で渡す）
            if (state.sapling) {
                saplingGroup.visible = Boolean(state.sapling.visible);
                const sc = state.sapling.scaleFactor || 1;
                saplingGroup.scale.set(sc * 3, sc * 3, sc * 3);
            }
            // 対象ライトアップ
            if (state.highlight) {
                highlightRing.visible = true;
                highlightRing.position.set(state.highlight.x ?? 0, 0.06, state.highlight.z ?? 6);
                highlightRing.material.opacity = 0.65 + Math.sin(elapsed * 4) * 0.3;
            } else {
                highlightRing.visible = false;
            }

            // musicBallBuilt > 0 の表示切り替え（作成年月日前は配置しない）
            const mbBuilt = (state.musicBallBuilt || 0) > 0
                && facilityVisibleAt(facility('music-ball'), year, state.musicBallCreatedYear ?? null);
            musicGroup.visible = mbBuilt;
            if (mbBuilt && musicBall) {
                // 動きは曲連動（state.musicBallMotion があれば拍基準、無ければ従来）
                if (state.musicBallMotion) {
                    musicBall.rotation.y = state.musicBallMotion.rotationY;
                    musicBall.material.emissiveIntensity = state.musicBallMotion.emissiveIntensity;
                } else {
                    musicBall.rotation.y = elapsed * 0.5;
                    musicBall.material.emissiveIntensity = 0.5 + Math.sin(elapsed * 4) * 0.3;
                }
            }
        },
        dispose() {
            geometries.forEach(g => g.dispose());
            materials.forEach(m => m.dispose());
            matCache.clear();
        }
    };
}

export function buildShopScenery(THREE) {
    // 店舗内部（承認済みモデル定義 shop-interior、2026-12-25 Bacon承認・本登録）
    // 平面図左側=+X、平面図右側=-X（舞台X=+3.30、右廊下1階X=-3.15、左廊下2階X=+3.15）。
    // 旧・手組み簡易形状は承認モデル（モデリングエンジン生産、30部品種・
    // 900インスタンス・15,692三角形）へ差し替え済み。2階床は半透明表示、
    // 回り舞台は6舞台切替で回転する（shop-interior-model.js）。
    // 外観・屋根は登録済み日本建築モデル（shop-building、左右反転済み）が担う。
    // エリアは2026-12-27に全エリア公開。
    const interior = buildShopInterior(THREE);
    const group = new THREE.Group();
    group.add(interior.group);
    const geometries = [];
    const materials = [];
    const matCache = new Map();
    function getMat(color, opts = {}) {
        const key = `${color}_${JSON.stringify(opts)}`;
        if (matCache.has(key)) return matCache.get(key);
        const mat = new THREE.MeshStandardMaterial({ color, ...opts });
        materials.push(mat);
        matCache.set(key, mat);
        return mat;
    }
    // 話題アンカー目印（7対の中心、承認構成の初期確定値。gardenはベランダ）
    const anchorOrder = ['craft_wood', 'craft_sew', 'welcome', 'stage', 'zashiki', 'garden', 'idle'];
    const anchorCoords = [
        [-3.55, 0.02, -1.15], [-3.55, 0.02, -3.35], [0, 0.02, -0.2],
        [3.3, 0.68, -2.9], [0, 0.37, -8.0], [0, 3.37, -18.3], [0, 0.02, -2.9],
    ];
    const anchorMeshes = anchorCoords.map(([ax, ay, az], idx) => {
        const aGeom = new THREE.CircleGeometry(0.3, 16);
        geometries.push(aGeom);
        const aMesh = new THREE.Mesh(aGeom, getMat(0x93C5FD, { transparent: true, opacity: 0.5 }));
        aMesh.rotation.x = -Math.PI / 2;
        aMesh.position.set(ax, ay, az);
        group.add(aMesh);
        return { mesh: aMesh, id: anchorOrder[idx] };
    });
    // 対象オブジェクトのライトアップ（話題連動。店員は置かず対象を示す）
    const shopHighlight = new THREE.Mesh(
        new THREE.RingGeometry(0.55, 0.75, 32),
        new THREE.MeshBasicMaterial({ color: 0xFDE68A, transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
    );
    shopHighlight.rotation.x = -Math.PI / 2;
    shopHighlight.visible = false;
    group.add(shopHighlight);
    return {
        group,
        interior,
        update(state, dt, elapsed) {
            if (!state) return;
            interior.update(state, dt);
            const anchorIdx = anchorOrder.indexOf(state.topicTarget);
            if (anchorIdx >= 0 && state.shopMode === 'topic') {
                const [ax, ay, az] = anchorCoords[anchorIdx];
                shopHighlight.visible = true;
                shopHighlight.position.set(ax, ay + 0.04, az);
                shopHighlight.material.opacity = 0.65 + Math.sin((elapsed || 0) * 4) * 0.3;
            } else {
                shopHighlight.visible = false;
            }
            const target = state.topicTarget;
            anchorMeshes.forEach((item, idx) => {
                const isTarget = (item.id === target) || (idx === target);
                item.mesh.scale.setScalar(isTarget ? 1.5 : 1);
                item.mesh.material = getMat(isTarget ? 0xEF4444 : 0x93C5FD, { transparent: true, opacity: isTarget ? 0.9 : 0.5 });
            });
        },
        dispose() {
            interior.dispose();
            geometries.forEach(g => g.dispose());
            materials.forEach(m => m.dispose());
            matCache.clear();
        }
    };
}
