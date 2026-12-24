import { buildSkateTree, SKATE_TREE_SPEC } from './skate-tree-model.js';
import { buildShimanami, EAST_APPROACH_ROAD, WEST_APPROACH_RAMP, SHIMANAMI_SEA_RECT } from './shimanami-model.js';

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

    // --- 日本建築（店舗所有・入口） ---
    // リンク北西、中心(-27, 0, -20)。時代投影で出現・消失する（作成年は開発用暫定値）
    const buildingGroup = new THREE.Group();
    group.add(buildingGroup);
    const jpX = -27, jpZ = -20;
    // 白壁 1階
    addBox(8, 4, 6, jpX, 2, jpZ, 0xEEEEEE, undefined, buildingGroup);
    // 白壁 2階
    addBox(7, 3, 5, jpX, 5.5, jpZ, 0xDDDDDD, undefined, buildingGroup);
    // 瓦屋根 (回転Box2枚で三角プリズム代替)
    const roofMat = getMat(0x333333);
    const roof1 = new THREE.Mesh(new THREE.BoxGeometry(9, 0.4, 3.5), roofMat);
    roof1.position.set(jpX, 7.2, jpZ + 1);
    roof1.rotation.x = 0.4;
    buildingGroup.add(roof1);
    geometries.push(roof1.geometry);
    const roof2 = new THREE.Mesh(new THREE.BoxGeometry(9, 0.4, 3.5), roofMat);
    roof2.position.set(jpX, 7.2, jpZ - 1);
    roof2.rotation.x = -0.4;
    buildingGroup.add(roof2);
    geometries.push(roof2.geometry);
    // 入口の暗い開口
    addBox(1.5, 2.2, 0.2, jpX, 1.1, jpZ + 3.05, 0x111111, undefined, buildingGroup);
    // 暖簾の青い板
    addBox(1.4, 0.8, 0.1, jpX, 1.8, jpZ + 3.1, 0x2563EB, undefined, buildingGroup);
    // 軒
    addBox(8.6, 0.3, 1.0, jpX, 4.1, jpZ + 3.3, 0x5C4033, undefined, buildingGroup);

    // 入口前案内標識 (-21, -20)
    const signX = -21, signZ = -20;
    addCyl(0.1, 0.1, 2.5, signX, 1.25, signZ, 0x8B5A2B);
    addBox(1.2, 0.8, 0.1, signX, 2.5, signZ, 0xFFFFFF);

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
    // 取付勾配: 橋面Y=3.00mと地面道路Y=0の段差3.00mを30.0mで緩和（勾配10%）。
    // 西側X=-14〜16、東側X=166〜196（設計書01 AC-S03）。橋と同時に存在し、
    // 橋なし時代は西側の地面道路がX=16まで平坦に延びる。
    function addRamp(ramp, parent) {
        const dx = ramp.xMax - ramp.xMin;
        const dy = ramp.yMax - ramp.yMin;
        const slopeLen = Math.hypot(dx, dy);
        const angle = Math.atan2(dy, dx);
        const cx = (ramp.xMin + ramp.xMax) / 2;
        const cy = (ramp.yMin + ramp.yMax) / 2;
        // 盛土（くさび形プリズム）: 路面下を地面まで埋める
        const hw = ramp.width / 2 + 1.2; // 法面の張り出し
        const v = [
            [ramp.xMin, 0, ramp.centerZ - hw], [ramp.xMin, 0, ramp.centerZ + hw],
            [ramp.xMax, 0, ramp.centerZ - hw], [ramp.xMax, 0, ramp.centerZ + hw],
            [ramp.xMin, ramp.yMin, ramp.centerZ - ramp.width / 2], [ramp.xMin, ramp.yMin, ramp.centerZ + ramp.width / 2],
            [ramp.xMax, ramp.yMax, ramp.centerZ - ramp.width / 2], [ramp.xMax, ramp.yMax, ramp.centerZ + ramp.width / 2],
        ];
        const faces = [
            [0, 2, 6, 4], [1, 5, 7, 3], // 法面（南北）
            [4, 6, 7, 5], // 上面（路面下）
            [0, 4, 5, 1], [2, 3, 7, 6], // 端面
        ];
        const pos = [];
        for (const f of faces) {
            for (const i of [f[0], f[1], f[2], f[0], f[2], f[3]]) pos.push(...v[i]);
        }
        const embGeom = new THREE.BufferGeometry();
        embGeom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        embGeom.computeVertexNormals();
        geometries.push(embGeom);
        parent.add(new THREE.Mesh(embGeom, getMat(0x5B7A4E)));
        // 路面スラブ（傾斜板）。上面が勾配線に一致するよう厚さ分下げる
        const slab = addBox(slopeLen, 0.24, ramp.width, cx, cy - 0.12, ramp.centerZ, 0x4B5563, undefined, parent);
        slab.rotation.z = angle;
        // 中央破線（勾配に沿う）
        for (let t = 1.5; t <= dx - 1.5; t += 3) {
            const dash = addBox(1.5, 0.03, 0.3,
                ramp.xMin + t, ramp.yMin + dy * t / dx + 0.015, ramp.centerZ, 0xFFFFFF, undefined, parent);
            dash.rotation.z = angle;
        }
        // 路肩の白線（両縁）
        for (const side of [-1, 1]) {
            const edge = addBox(slopeLen, 0.03, 0.18, cx, cy + 0.015,
                ramp.centerZ + side * (ramp.width / 2 - 0.25), 0xE8E8E8, undefined, parent);
            edge.rotation.z = angle;
        }
    }
    const westRampGroup = new THREE.Group();
    group.add(westRampGroup);
    addRamp(WEST_APPROACH_RAMP, westRampGroup);
    const eastApproachGroup = new THREE.Group();
    group.add(eastApproachGroup);
    addRamp(EAST_APPROACH_ROAD, eastApproachGroup);
    // 東端の転回部（X=196）
    const eastTurn = addCircle(7.5, EAST_APPROACH_ROAD.xMax, 0.03, EAST_APPROACH_ROAD.centerZ, 0x4B5563);
    eastApproachGroup.add(eastTurn);
    // 橋なし時代の西側地面道路（X=-14〜12、平坦）。車道は西岸の転回部で
    // 止まり、海面西端X=26へは徒歩路だけが延びて飛び石へ接続する。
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
    // 徒歩路（砂色・幅2.0m）：転回部東端から海面西端の飛び石入口まで
    addPlane(WEST_FLAT_ROAD.footpathXMax - WEST_FLAT_ROAD.footpathXMin, WEST_FLAT_ROAD.footpathWidth,
        (WEST_FLAT_ROAD.footpathXMin + WEST_FLAT_ROAD.footpathXMax) / 2, 0.012,
        WEST_FLAT_ROAD.centerZ, 0xD9C9A3, undefined, westFlatGroup);
    westFlatGroup.visible = false;

    // --- 道路とスポーツカー（スケート所有） ---
    // 南側東西直線 中心線Z=+24、幅6m。地面道路はX=-42〜-14（平坦）で、
    // 以東は西側取付勾配→連続橋→東側取付勾配→転回部X=196へ接続する。
    // 旧・X=-42〜+42の平坦道路（海峡上まで延び橋下を通っていた）は廃止。
    addPlane(28, 6, -28, 0.01, 24, 0x4B5563);
    // 白い中央破線
    for (let tx = -39; tx <= -15; tx += 3) {
        addPlane(1.5, 0.3, tx, 0.035, 24, 0xFFFFFF);
    }
    // 西端転回部 半径7.5m円盤 (-42, +24)
    addCircle(7.5, -42, 0.03, 24, 0x4B5563);

    // スポーツカー 駐車位置(16, 0, +24) 東向き
    // 全長4.50m全幅1.85m全高1.25m 車輪径0.65m
    const carGroup = new THREE.Group();
    carGroup.position.set(16, 3.0, 25.5); // 橋西端・橋面上
    group.add(carGroup);
    // 車体赤（車両ローカル座標。走行で carGroup が道路上を移動する）
    addBox(4.5, 0.7, 1.85, 0, 0.5, 0, 0xEF4444, undefined, carGroup);
    // キャビン
    addBox(2.2, 0.55, 1.6, -0.3, 1.05, 0, 0x111111, undefined, carGroup);
    // 車輪4個 (径0.65, 幅0.3)
    const wheelOffset = [
        [1.3, 0.95], [1.3, -0.95], [-1.3, 0.95], [-1.3, -0.95]
    ];
    wheelOffset.forEach(([wx, wz]) => {
        const cylGeom = new THREE.CylinderGeometry(0.325, 0.325, 0.3, 16);
        geometries.push(cylGeom);
        const wMesh = new THREE.Mesh(cylGeom, getMat(0x1F2937));
        wMesh.rotation.z = Math.PI / 2;
        wMesh.position.set(wx, 0.325, wz);
        carGroup.add(wMesh);
    });

    // --- 巨大クリスマスツリー（承認済みモデル定義 skate-tree） ---
    // 配置(22, 0.02, -22)。2026-12-24承認（評点3.5・設計寸法維持）。
    // 点灯はMIDI接続時、呼吸点滅×CC11係数、切断で消灯。時代投影・経年で大きさが変わる
    const treeGroup = new THREE.Group();
    treeGroup.position.set(...SKATE_TREE_SPEC.position);
    group.add(treeGroup);
    const skateTree = buildSkateTree(THREE);
    treeGroup.add(skateTree.group);

    // --- 絶滅動物代替（生産・サンプル承認は別工程。簡易形状） ---
    // ドードー代替 (18, -14): 丸い体＋頭＋くちばし
    const dodoGroup = new THREE.Group();
    dodoGroup.position.set(18, 0, -14);
    group.add(dodoGroup);
    addCyl(0.55, 0.7, 0.9, 0, 0.55, 0, 0x9CA3AF, undefined, dodoGroup);
    addCyl(0.28, 0.32, 0.5, 0.35, 1.2, 0, 0xD1D5DB, undefined, dodoGroup);
    addCone(0.16, 0.55, 0.75, 1.15, 0, 0xF59E0B, undefined, dodoGroup).rotation.z = -Math.PI / 2;
    dodoGroup.visible = false;
    // マンモス代替は開拓側の出現のためハブには置かない（図鑑・投影判定のみ）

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
                buildingGroup.visible = vis.has('japanese-building');
                // しまなみ: 橋は1999年以降のみ、それ以前は飛び石68個＋島通過徒歩のみ
                shimanami.setEraState({ hasBridge: vis.has('bridge') });
                eastApproachGroup.visible = vis.has('bridge'); // 取付勾配は橋と同時に存在
                westRampGroup.visible = vis.has('bridge');
                westFlatGroup.visible = !vis.has('bridge'); // 橋なし時代は平坦な地面道路
                treeGroup.visible = vis.has('symbol-tree');
                dodoGroup.visible = vis.has('dodo');
                towerGroup.visible = vis.has('future-tower');
                const aging = state.treeAging;
                if (aging && treeGroup.visible) {
                    const sc = aging.scaleFactor || 1;
                    treeGroup.scale.set(sc, sc, sc);
                }
            }
            const vehicle = state && state.vehicle;
            if (vehicle && vehicle.position) {
                carGroup.position.set(vehicle.position.x, vehicle.position.y || 0, vehicle.position.z);
                carGroup.rotation.y = vehicle.direction < 0 ? Math.PI : 0;
                // 取付勾配では路面勾配に合わせてピッチする
                const pitch = Math.atan(vehicle.roadSlope || 0);
                carGroup.rotation.z = vehicle.direction < 0 ? -pitch : pitch;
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
        // 検証用: ツリーの点灯係数と配置
        getTreeState() {
            return {
                coefficient: skateTree.getCoefficient(),
                position: [...SKATE_TREE_SPEC.position],
                triangles: skateTree.generated.triangles,
                visible: treeGroup.visible,
            };
        },
        dispose() {
            shimanami.dispose();
            skateTree.dispose();
            geometries.forEach(g => g.dispose());
            materials.forEach(m => m.dispose());
            matCache.clear();
        }
    };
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
    // 木の橋 (帰還出口 X=0, Z=28)
    addBox(3, 0.3, 4.5, 0, 0.2, 28, 0x8B5A2B);
    addCyl(0.08, 0.08, 1.0, -1.4, 0.7, 26, 0x5C4033);
    addCyl(0.08, 0.08, 1.0, 1.4, 0.7, 26, 0x5C4033);
    addCyl(0.08, 0.08, 1.0, -1.4, 0.7, 30, 0x5C4033);
    addCyl(0.08, 0.08, 1.0, 1.4, 0.7, 30, 0x5C4033);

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
    for (let gx = -35; gx <= 35; gx += 4) {
        for (let gz = -8; gz <= 20; gz += 4) {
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
    addBox(4, 3, 4, 8, 1.5, 14, 0x8B5A2B);
    addBox(4.6, 0.3, 4.6, 8, 3.15, 14, 0x333333);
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
    addBox(5, 3.5, 4, 0, 1.75, 0, 0x9A3412); // 壁
    addBox(5.6, 0.4, 4.6, 0, 3.7, 0, 0x1E293B); // 屋根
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

    return {
        treeIds,
        group,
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
            grassMap.forEach((gMesh, key) => {
                gMesh.visible = !mowed.includes(key);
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
            workCabinGroup.visible = showStage3;
            campGroup.visible = showStage3;

            // hasFarm の表示切り替え
            farmGroup.visible = !!state.hasFarm;

            // musicBallBuilt > 0 の表示切り替え
            const mbBuilt = (state.musicBallBuilt || 0) > 0;
            musicGroup.visible = mbBuilt;
            if (mbBuilt && musicBall) {
                musicBall.rotation.y = elapsed * 0.5;
                const intVal = 0.5 + Math.sin(elapsed * 4) * 0.3;
                musicBall.material.emissiveIntensity = intVal;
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

    function addPlane(w, h, x, y, z, color, opts, parent = group) {
        const geom = new THREE.PlaneGeometry(w, h);
        geometries.push(geom);
        const mesh = new THREE.Mesh(geom, getMat(color, opts));
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(x, y, z);
        parent.add(mesh);
        return mesh;
    }

    // --- 床ゾーン色分け ---
    // 軒先 (Z:+0.9〜+2.4, Y=0, 敷石#6E6D68)
    addPlane(9, 1.5, 0, 0, 1.65, 0x6E6D68);
    // 土間 (Z:-2.0〜+0.9, Y=0, #8C7B6B)
    addPlane(9, 2.9, 0, 0, -0.55, 0x8C7B6B);
    // 舞台 (Z:-4.5〜-2.0, Y=+0.40, #C89F72)
    addBox(9, 0.4, 2.5, 0, 0.2, -3.25, 0xC89F72);
    // 座敷 (Z:-7.2〜-4.5, Y=+0.45, 畳#8B9A6B)
    addBox(9, 0.45, 2.7, 0, 0.225, -5.85, 0x8B9A6B);
    // 畳の目地線
    for (let zx = -3.5; zx <= 3.5; zx += 1.8) {
        addBox(0.05, 0.46, 2.7, zx, 0.23, -5.85, 0x4E5D3B);
    }
    // 1階縁側 (Z:-8.1〜-7.2, Y=+0.35, 木色)
    addBox(9, 0.35, 0.9, 0, 0.175, -7.65, 0x8B5A2B);
    // 庭園 (Z:-12.5〜-8.1, Y=0, 苔#6B8E55 ＋ 白砂#E5E0D5の面 ＋ 池#60A5FA円盤 ＋ 石灯籠 ＋ 松)
    addPlane(9, 4.4, 0, 0.01, -10.3, 0x6B8E55);
    addPlane(5, 3.0, -2, 0.04, -10.3, 0xE5E0D5);
    // 池円盤
    const pondGeom = new THREE.CircleGeometry(1.2, 16);
    geometries.push(pondGeom);
    const pond = new THREE.Mesh(pondGeom, getMat(0x60A5FA));
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(2.5, 0.045, -10.3);
    group.add(pond);
    // 石灯籠簡易
    addCyl(0.2, 0.3, 0.8, 2.5, 0.4, -9.2, 0x9CA3AF);
    // 松簡易
    addCyl(0.15, 0.2, 1.2, -3.5, 0.6, -11.5, 0x5C4033);
    const pineLeaves = new THREE.ConeGeometry(0.8, 1.5, 8);
    geometries.push(pineLeaves);
    const pMesh = new THREE.Mesh(pineLeaves, getMat(0x166534));
    pMesh.position.set(-3.5, 1.8, -11.5);
    group.add(pMesh);

    // --- 壁は低く（高さ1.2m程度の腰壁） ---
    // 東壁 X=+4.5, Z:-7.2〜+0.9
    addBox(0.2, 1.2, 8.1, 4.5, 0.6, -3.15, 0xD4D4D4);
    // 西壁 X=-4.5, Z:-7.2〜+0.9
    addBox(0.2, 1.2, 8.1, -4.5, 0.6, -3.15, 0xD4D4D4);
    // 奥壁 Z=-7.2, X:-4.5〜+4.5
    addBox(9, 1.2, 0.2, 0, 0.6, -7.2, 0xD4D4D4);

    // 襖(Z=-4.5、中央開口X:-1.3〜+1.3、#E5DEC9)
    addBox(2.2, 1.2, 0.1, -3.0, 0.6, -4.5, 0xE5DEC9);
    addBox(2.2, 1.2, 0.1, 3.0, 0.6, -4.5, 0xE5DEC9);
    // 黒御簾(舞台西側、#1E1B18)
    addBox(1.5, 0.8, 1.0, -3.5, 0.8, -3.25, 0x1E1B18);
    // 床の間(座敷東側、Y=+0.55、掛軸の板)
    addBox(1.8, 0.9, 0.5, 3.1, 0.85, -6.8, 0xD97706);
    addBox(0.6, 0.7, 0.05, 3.1, 1.0, -7.0, 0xFFFFFF);

    // --- 回り舞台: 舞台中央(0, -3.25)に直径2.20mの円盤 ---
    const stageDiskGroup = new THREE.Group();
    stageDiskGroup.position.set(0, 0.41, -3.25);
    const diskGeom = new THREE.CylinderGeometry(1.1, 1.1, 0.05, 32);
    geometries.push(diskGeom);
    const diskMesh = new THREE.Mesh(diskGeom, getMat(0xB45309));
    stageDiskGroup.add(diskMesh);
    // 小さい舞台装置（色の違うキューブ）
    const setPropGeom = new THREE.BoxGeometry(0.8, 0.8, 0.8);
    geometries.push(setPropGeom);
    const setPropMesh = new THREE.Mesh(setPropGeom, getMat(0x3B82F6));
    setPropMesh.position.set(0, 0.4, 0);
    stageDiskGroup.add(setPropMesh);
    group.add(stageDiskGroup);

    // --- 2階: 床版(Z:-7.2〜-2.0、座敷畳床Y=+3.45)半透明(0.55)、柱 ---
    const floor2Mat = getMat(0x8B9A6B, { transparent: true, opacity: 0.55 });
    const floor2Geom = new THREE.BoxGeometry(9, 0.1, 5.2);
    geometries.push(floor2Geom);
    const floor2 = new THREE.Mesh(floor2Geom, floor2Mat);
    floor2.position.set(0, 3.45, -4.6);
    group.add(floor2);

    // 2階縁側
    const engawa2Mat = getMat(0x8B5A2B, { transparent: true, opacity: 0.55 });
    const engawa2Geom = new THREE.BoxGeometry(9, 0.1, 0.9);
    geometries.push(engawa2Geom);
    const engawa2 = new THREE.Mesh(engawa2Geom, engawa2Mat);
    engawa2.position.set(0, 3.35, -7.65);
    group.add(engawa2);

    // 柱を四隅と中間に立てる
    const pillarPositions = [
        [-4.4, 1.8, -7.1], [4.4, 1.8, -7.1],
        [-4.4, 1.8, -2.1], [4.4, 1.8, -2.1],
        [0, 1.8, -7.1], [0, 1.8, -2.1]
    ];
    pillarPositions.forEach(([px, py, pz]) => {
        addCyl(0.12, 0.12, 3.6, px, py, pz, 0x5C4033);
    });
    // ※屋根は付けない（俯瞰確認のため）

    // --- 階段2つ: 東(X+3.95)・西(X-3.95) ---
    // 下端Z=-2.0/Y=+0.40 から 上端Z=-6.30/Y=+3.40 へ 17段
    const stairSteps = 17;
    const zStart = -2.0, zEnd = -6.30;
    const yStart = 0.40, yEnd = 3.40;
    for (let i = 0; i < stairSteps; i++) {
        const t = i / (stairSteps - 1);
        const sz = zStart + (zEnd - zStart) * t;
        const sy = yStart + (yEnd - yStart) * t;
        // 西階段
        addBox(0.7, 0.1, 0.35, -3.95, sy, sz, 0x8B5A2B);
        // 東階段
        addBox(0.7, 0.1, 0.35, 3.95, sy, sz, 0x8B5A2B);
    }

    // --- 什器 ---
    // 木工作業台(西壁X=-3.9付近)
    addBox(1.2, 0.8, 0.8, -3.9, 0.4, -1.0, 0x78350F);
    // 型紙裁断台(東壁X=+3.9付近)
    addBox(1.2, 0.8, 1.6, 3.9, 0.4, -1.5, 0x9A3412);
    // 棚
    addBox(0.5, 2.0, 1.8, 4.0, 1.0, -5.5, 0x5C4033);

    // 話題アンカー位置に小さい円盤の目印（7対、薄い色）
    const anchorCoords = [
        [-3.0, 0.02, 1.6],  // 軒先西
        [3.0, 0.02, 1.6],   // 軒先東
        [0.0, 0.02, -0.5],  // 土間中央
        [0.0, 0.42, -3.25], // 舞台中央
        [0.0, 0.47, -5.85], // 座敷中央
        [-3.9, 0.85, -1.0], // 作業台西
        [3.9, 0.85, -1.5]   // 裁断台東
    ];
    const anchorMeshes = [];
    anchorCoords.forEach(([ax, ay, az]) => {
        const aGeom = new THREE.CircleGeometry(0.3, 16);
        geometries.push(aGeom);
        const aMesh = new THREE.Mesh(aGeom, getMat(0x93C5FD, { transparent: true, opacity: 0.5 }));
        aMesh.rotation.x = -Math.PI / 2;
        aMesh.position.set(ax, ay, az);
        group.add(aMesh);
        anchorMeshes.push({ mesh: aMesh, baseZ: az, baseX: ax });
    });

    let currentPresetAngle = 0;

    return {
        group,
        update(state, dt, elapsed) {
            if (!state) return;

            // 回り舞台回転処理
            const presetIndex = state.stagePresetIndex || 0;
            const targetAngle = presetIndex * (Math.PI / 3);
            // 補間回転
            currentPresetAngle += (targetAngle - currentPresetAngle) * Math.min(1, dt * 5);
            if (stageDiskGroup) {
                stageDiskGroup.rotation.y = currentPresetAngle;
            }

            // state.topicTarget のアンカー目印を強調（色・大きさ）
            const targetIdx = state.topicTarget !== undefined ? state.topicTarget : -1;
            anchorMeshes.forEach((item, idx) => {
                const isTarget = (idx === targetIdx);
                if (isTarget) {
                    item.mesh.scale.set(1.5, 1.5, 1.5);
                    item.mesh.material.color.setHex(0xEF4444);
                    item.mesh.material.opacity = 0.9;
                } else {
                    item.mesh.scale.set(1, 1, 1);
                    item.mesh.material.color.setHex(0x93C5FD);
                    item.mesh.material.opacity = 0.5;
                }
            });
        },
        dispose() {
            geometries.forEach(g => g.dispose());
            materials.forEach(m => m.dispose());
            matCache.clear();
        }
    };
}
