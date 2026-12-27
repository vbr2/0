// ハブ（スケート）景観。起動時に読み込むのはこのモジュールのみで、
// 開拓・店舗景観は入場時に遅延読み込みする（TI-E23-01／TI-S-I14）。
import { placementFor } from '../modeling/area-placements.js';
import { buildSkateTree, SKATE_TREE_SPEC } from './skate-tree-model.js';
import { buildShimanami, SHIMANAMI_SEA_RECT } from './shimanami-model.js';
import { buildSkateRoad } from './road-model.js';
import { buildJapaneseBuilding } from './japanese-building-model.js';
import { buildSportsCar, generateSportsCar, SPORTS_CAR } from './sports-car-model.js';
import { fadeColor, colorFadeForAge, crackLinePositions, lodLevelForDistance } from './era-rendering.js';


// 橋なし時代（1999年以前）の西側地面道路の終端。
// 車道は西岸の転回部（中心X=12・半径4.5m）で止まり、海面西端X=26へは
// 徒歩路（幅2.0m）だけが延びて飛び石入口へ接続する。車道が海面へ
// はみ出して見えないよう、転回部東端X=16.5から海面まで9.5m空ける。
export const WEST_FLAT_ROAD = {
    xMin: -14, xMax: 12, centerZ: 24.0, width: 6.0,
    turnaroundX: 12, turnaroundRadius: 4.5,
    footpathXMin: 16.5, footpathXMax: SHIMANAMI_SEA_RECT.xMin, footpathWidth: 2.0,
};

export function buildHubScenery(THREE, options = {}) {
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
    // スポーツカーは一体成形生成が重いため、起動時は配置だけ確保し
    // 本体構築を遅延できる（TI-E23-01。ensureCar で同一形状を構築する。
    // 遅延中も車両位置・向きはラッパーへ反映し、ドア・車輪は構築時に適用）。
    let sportsCar = null;
    let pendingVehicle = null;
    const carGroup = new THREE.Group();
    carGroup.name = 'sports-car-placement';
    carGroup.position.set(...SPORTS_CAR.parking);
    group.add(carGroup);
    // 生成（一体成形の境界分割）と描画構築を分け、遅延初期化の
    // 合間に操作応答を挟めるようにする（生成結果はキャッシュされる）
    function prepareCar() {
        if (!sportsCar) generateSportsCar();
    }
    function ensureCar() {
        if (sportsCar) return sportsCar;
        sportsCar = buildSportsCar(THREE);
        carGroup.add(sportsCar.group);
        if (pendingVehicle) {
            if (pendingVehicle.doorOpen) sportsCar.setDoorOpen(pendingVehicle.doorOpen);
            sportsCar.setWheelState({
                spinRad: pendingVehicle.wheelSpinRad || 0,
                steerRad: pendingVehicle.steerRad || 0,
            });
        }
        return sportsCar;
    }
    if (!options.deferCar) ensureCar();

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

    // --- 未来の塔代替 (-34, +10) ---
    const towerGroup = new THREE.Group();
    towerGroup.position.set(-34, 0, 10);
    group.add(towerGroup);
    addCyl(1.6, 2.4, 14, 0, 7, 0, 0xC7D2FE, undefined, towerGroup);
    addCone(1.8, 3, 0, 15.5, 0, 0x818CF8, undefined, towerGroup);
    towerGroup.visible = false;

    return {
        group,
        ensureCar,
        prepareCar,
        isCarBuilt: () => Boolean(sportsCar),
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
                // バタフライドア開閉・車輪回転・前輪操舵（遅延構築中は保持して構築時に適用）
                pendingVehicle = vehicle;
                if (sportsCar) {
                    if (vehicle.doorOpen) sportsCar.setDoorOpen(vehicle.doorOpen);
                    sportsCar.setWheelState({
                        spinRad: vehicle.wheelSpinRad || 0,
                        steerRad: vehicle.steerRad || 0,
                    });
                }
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
                ...(sportsCar ? sportsCar.getState() : { built: false }),
                built: Boolean(sportsCar),
                position: [carGroup.position.x, carGroup.position.y, carGroup.position.z],
                rotationY: carGroup.rotation.y,
            };
        },
        // 検証用: 氷施設の配置
        getIceFacilitiesState() {
            return {
                iceBridge: { position: [...ICE_FACILITIES.iceBridge.position], rotationY: ICE_FACILITIES.iceBridge.rotationY },
                audience: { position: [...ICE_FACILITIES.audience.position] },
                iceHall: { position: [...ICE_FACILITIES.iceHall.position] },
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
            sportsCar?.dispose();
            geometries.forEach(g => g.dispose());
            materials.forEach(m => m.dispose());
            matCache.clear();
        }
    };
}

// 草メッシュの格子（4m刻み）。UIの草刈り座標列とキーを一致させるための定義元。
