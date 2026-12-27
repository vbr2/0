import * as THREE from '../vendor/three/three.module.min.js';
import { buildHubScenery } from './hub-scenery.js';
import { SHIMANAMI_SEA_RECT } from './shimanami-model.js';
import { TOPIC_ANCHORS } from '../areas/circulation-walker.js';
import { loadAvatarBodies, applyAvatarPose } from './avatar-body-model.js';
import { standardSkatePositions, resolveSkatePriority, RINK_EDGE_WAIT } from '../areas/skate-formation.js';
import { ShopCameraFollow, shopCameraFov } from '../areas/shop-camera.js';
import { computeFovForAspect } from '../engine/camera-controller.js';
import { enqueueDeferred } from '../engine/boot-schedule.js';

// 聴取位置は注視点からカメラ方向へこの割合の位置。俯瞰カメラ位置そのまま
// では音源から約30m離れ、移動2mで音量・定位の変化が知覚できなかった。
export const LISTENER_CAMERA_RATIO = 0.2;

// 注視点とカメラ位置から聴取位置と向き（注視点方向）を求める純粋関数。
/** カメラ画角自動拡大: エンジン共通処理へ委譲（TI-E22-01）。基準42度→上限88度。 */
export function computeHubFov(aspect) {
    return computeFovForAspect(aspect, { mode: 'hub' });
}
export function computeAudioListenerPose(target, cameraPosition) {
    const position = {
        x: target.x + (cameraPosition.x - target.x) * LISTENER_CAMERA_RATIO,
        y: target.y + (cameraPosition.y - target.y) * LISTENER_CAMERA_RATIO,
        z: target.z + (cameraPosition.z - target.z) * LISTENER_CAMERA_RATIO,
    };
    const fx = target.x - cameraPosition.x;
    const fy = target.y - cameraPosition.y;
    const fz = target.z - cameraPosition.z;
    const fl = Math.hypot(fx, fy, fz) || 1;
    const forward = { x: fx / fl, y: fy / fl, z: fz / fl };
    // right = forward × worldUp、up = right × forward
    let rx = -forward.z;
    let rz = forward.x;
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl; rz /= rl;
    const up = {
        x: 0 * forward.z - rz * forward.y,
        y: rz * forward.x - rx * forward.z,
        z: rx * forward.y - 0 * forward.x,
    };
    return {
        position,
        orientation: {
            x: forward.x, y: forward.y, z: forward.z,
            upX: up.x, upY: up.y, upZ: up.z,
        },
    };
}

export function createSkateStage({ canvas, physicsCore, onStatus, walker = null }) {
    let renderer, scene, camera;
    let animationFrameId = null;
    let isRunning = false;
    let resizeObserver = null;

    // カメラ・操作状態
    const target = new THREE.Vector3(0, 0, 4);
    // 縦長画面ではリンク全体が収まるよう初期距離を広げる
    let cameraDistance = (canvas.clientWidth / Math.max(canvas.clientHeight, 1)) < 1 ? 56 : 46;
    let cameraAzimuth = 0;
    let cameraElevation = 1.05; // 天頂からの角度
    const minDistance = 8;
    const maxDistance = 80;
    const minElevation = 0.15;
    const maxElevation = 1.45;

    // インタラクション用
    let isPointerDown = false;
    let previousPointerPosition = { x: 0, y: 0 };
    let initialPinchDistance = null;

    // アバター・物理メッシュ・オブジェクト
    let avatars = [];
    let physicsMeshes = [];
    const clock = new THREE.Clock();

    // MIDI演奏連動状態（音高帯・CC11段階表。定型動作MusicXMLは登録・公開済みで
    // MotionPlayerが再生し、腱行列が男女アバター本体へ反映される）
    const performance = { active: false, band: null, slideRate: 1, turnRate: 0.9, lightFactor: 0.7 + 0.6 * 0.8, connected: false };
    let skatePhase = 0;
    // 第3段階: エリア切替（スケートハブ／開拓／店舗）と簡易景観
    let currentAreaId = 'skate';
    let sceneryState = {};
    let provisionalGroup = null;
    let provisionalInfo = null;
    let shopMode = 'circulation'; // 'circulation'（回遊）| 'topic'（話題アンカー）
    let topicTarget = 'idle';
    let showState = { active: false, mode: null, lighting: null }; // 公演（段階4）
    let curlingStones = [];
    const shopCameraFollow = new ShopCameraFollow();
    let lastFormation = null;
    // スポーツカー本体は静穏窓後の遅延初期化で構築する（TI-E23-01）
    const hubScenery = buildHubScenery(THREE, { deferCar: true });
    enqueueDeferred('hub-sports-car-generate', 15, () => hubScenery.prepareCar()).catch(() => {});
    enqueueDeferred('hub-sports-car-build', 16, () => hubScenery.ensureCar()).catch(() => {});
    // 開拓・店舗景観は入場時に遅延読み込みする（起動時はハブのみ、TI-E23-01）。
    // 読み込み失敗（5秒タイムアウト・再試行1回）時は基本形状で動作を続ける。
    let kaitakuScenery = null;
    let shopScenery = null;
    const sceneryLoad = {
        kaitaku: { state: 'idle', attempts: 0 },
        shop: { state: 'idle', attempts: 0 },
    };
    const sceneryFallbackGroups = {};
    function basicSceneryFallback(areaId) {
        const group = new THREE.Group();
        group.name = `basic-model-fallback:${areaId}`;
        const ground = new THREE.Mesh(
            new THREE.BoxGeometry(30, 0.2, 30),
            new THREE.MeshStandardMaterial({ color: areaId === 'shop' ? 0x8a6d4a : 0x4a7a4a }),
        );
        ground.position.y = -0.1;
        const marker = new THREE.Mesh(
            new THREE.BoxGeometry(2, 2, 2),
            new THREE.MeshStandardMaterial({ color: 0xfacc15 }),
        );
        marker.position.y = 1;
        group.add(ground, marker);
        group.userData.fallback = 'basic-model';
        return { group, update: () => {}, getEraState: () => null, dispose: () => {} };
    }
    async function ensureAreaScenery(areaId) {
        if (areaId !== 'kaitaku' && areaId !== 'shop') return { ok: true, state: 'hub' };
        const slot = sceneryLoad[areaId];
        if (slot.state === 'ready' || slot.state === 'fallback') return { ok: true, state: slot.state };
        if (slot.promise) return slot.promise;
        slot.state = 'loading';
        const load = async () => {
            const mod = areaId === 'kaitaku'
                ? await import('./kaitaku-scenery.js')
                : await import('./shop-scenery.js');
            return areaId === 'kaitaku' ? mod.buildKaitakuScenery(THREE) : mod.buildShopScenery(THREE);
        };
        slot.promise = (async () => {
            let lastError = null;
            for (let attempt = 0; attempt < 2; attempt++) {
                slot.attempts += 1;
                try {
                    const built = await Promise.race([
                        load(),
                        new Promise((_, reject) => setTimeout(
                            () => reject(new Error('SCENERY_LOAD_TIMEOUT')), 5000)),
                    ]);
                    if (areaId === 'kaitaku') kaitakuScenery = built; else shopScenery = built;
                    built.group.visible = currentAreaId === areaId;
                    scene.add(built.group);
                    slot.state = 'ready';
                    return { ok: true, state: 'ready', attempts: slot.attempts };
                } catch (e) { lastError = e; }
            }
            const fallback = basicSceneryFallback(areaId);
            sceneryFallbackGroups[areaId] = fallback;
            if (areaId === 'kaitaku') kaitakuScenery = fallback; else shopScenery = fallback;
            fallback.group.visible = currentAreaId === areaId;
            scene.add(fallback.group);
            slot.state = 'fallback';
            slot.reason = lastError?.message || 'SCENERY_LOAD_FAILED';
            if (onStatus) onStatus({ notice: '基本モデルで動作中', areaId, reason: slot.reason });
            return { ok: false, state: 'fallback', notice: '基本モデルで動作中', reason: slot.reason };
        })();
        return slot.promise;
    }
    let spinAngle = 0;

    // ステータス更新用タイマー
    let lastStatusTime = 0;
    let frameCount = 0;
    let currentFps = 0;

    try {
        renderer = new THREE.WebGLRenderer({
            canvas: canvas,
            antialias: true,
            powerPreference: 'high-performance'
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
        renderer.shadowMap.enabled = false;
    } catch (e) {
        if (onStatus) onStatus({ error: e.message || 'WebGL initialization failed' });
        return {
            start: () => false,
            dispose: () => {},
            resetBodies: () => {},
            moveTarget: () => {},
            resetCamera: () => {},
            getListenerPosition: () => ({ x: 0, y: 0, z: 0 }),
            getAudioListenerPose: () => computeAudioListenerPose({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }),
            getState: () => ({}),
            setPerformanceState: () => ({}),
            setArea: () => {},
            setSceneryState: () => {},
            setShopMode: () => {},
            setEraState: () => {},
            setAvatarPose: () => false,
            setAvatarRows: () => false,
            setIceMonitorText: () => null,
            setProvisionalModel: () => false,
            setShowState: () => ({}),
            setCurlingState: () => ({})
        };
    }

    // シーン構築
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x16324f);
    scene.fog = new THREE.FogExp2(0x16324f, 0.006);
    scene.add(hubScenery.group);

    // ライティング (テクスチャ不使用・色と形のみ)
    const ambientLight = new THREE.HemisphereLight(0xffffff, 0xb0c4de, 0.7);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(20, 40, 20);
    scene.add(dirLight);

    // カメラ初期化
    camera = new THREE.PerspectiveCamera(computeHubFov(canvas.clientWidth / Math.max(canvas.clientHeight,1)), canvas.clientWidth / canvas.clientHeight, 0.1, 500);
    updateCameraPosition();

    // 氷面・リンク構築
    // 大きな平面
    // 地面はしまなみ海道（橋東端X=166・東側取付道路X=196）まで覆う。
    // 海面上面（Y=-0.05）と地面（Y=-0.05）が同一平面で重なると
    // z-fighting で海面がちらつく（2026-12-24 Bacon指摘）ため、
    // ハブ表示時は海面矩形を避けた4分割の地面を使い、他エリアでは
    // 従来の全面地面を使う。どちらも同じマテリアルで色を共有する。
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x2c4a63, roughness: 0.9 });
    const GROUND_Y = -0.05;
    const groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(440, 300), groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.set(40, GROUND_Y, 0);
    groundMesh.visible = false; // ハブ初期表示では分割地面を使う
    scene.add(groundMesh);
    const sea = SHIMANAMI_SEA_RECT;
    const groundPieces = [
        // 西岸側（X=-180〜海面西端）、東岸側（海面東端〜X=260）
        { w: sea.xMin + 180, d: 300, x: (sea.xMin - 180) / 2, z: 0 },
        { w: 260 - sea.xMax, d: 300, x: (sea.xMax + 260) / 2, z: 0 },
        // 海面の南北（Xは海面範囲、Zは海面の外側）
        { w: sea.xMax - sea.xMin, d: sea.zMin + 150, x: (sea.xMin + sea.xMax) / 2, z: (sea.zMin - 150) / 2 },
        { w: sea.xMax - sea.xMin, d: 150 - sea.zMax, x: (sea.xMin + sea.xMax) / 2, z: (sea.zMax + 150) / 2 },
    ].map((p) => {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.d), groundMat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(p.x, GROUND_Y, p.z);
        scene.add(mesh);
        return mesh;
    });

    // リンク面 (幅34m, 奥行34.3m, 北側ボードZ=-17.15に合わせる)
    // ※ 南側寸法未確定 (将来的な拡張や実測値微調整の余地あり)
    const rinkWidth = 34.0;
    const rinkDepth = 34.3;
    const rinkGeo = new THREE.BoxGeometry(rinkWidth, 0.1, rinkDepth);
    // 氷面の反射と光沢（clearcoat。テクスチャ不使用）
    const rinkMat = new THREE.MeshPhysicalMaterial({
        color: 0xdff2fb, roughness: 0.08, metalness: 0.0,
        clearcoat: 1.0, clearcoatRoughness: 0.08, envMapIntensity: 1.2,
    });
    const rinkMesh = new THREE.Mesh(rinkGeo, rinkMat);
    // 北側ボードZ = -17.15 から奥行分配置
    const rinkCenterX = 0;
    const rinkCenterZ = -17.15 + rinkDepth / 2;
    rinkMesh.position.set(rinkCenterX, -0.05, rinkCenterZ);
    scene.add(rinkMesh);

    // ボード（白い低い壁を四周）
    const wallHeight = 1.0;
    const wallThickness = 0.4;
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
    
    const northWall = new THREE.Mesh(new THREE.BoxGeometry(rinkWidth + wallThickness, wallHeight, wallThickness), wallMat);
    northWall.position.set(0, wallHeight / 2, -17.15 - wallThickness / 2);
    scene.add(northWall);

    const southWall = new THREE.Mesh(new THREE.BoxGeometry(rinkWidth + wallThickness, wallHeight, wallThickness), wallMat);
    southWall.position.set(0, wallHeight / 2, -17.15 + rinkDepth + wallThickness / 2);
    scene.add(southWall);

    const westWall = new THREE.Mesh(new THREE.BoxGeometry(wallThickness, wallHeight, rinkDepth), wallMat);
    westWall.position.set(-rinkWidth / 2 - wallThickness / 2, wallHeight / 2, rinkCenterZ);
    scene.add(westWall);

    const eastWall = new THREE.Mesh(new THREE.BoxGeometry(wallThickness, wallHeight, rinkDepth), wallMat);
    eastWall.position.set(rinkWidth / 2 + wallThickness / 2, wallHeight / 2, rinkCenterZ);
    scene.add(eastWall);
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x1565c0, roughness: 0.4 });
    const boardStripes = [];
    for (const [w,d,x,z] of [[rinkWidth+wallThickness,wallThickness+0.04,0,-17.15-wallThickness/2],[rinkWidth+wallThickness,wallThickness+0.04,0,-17.15+rinkDepth+wallThickness/2],[wallThickness+0.04,rinkDepth,-rinkWidth/2-wallThickness/2,rinkCenterZ],[wallThickness+0.04,rinkDepth,rinkWidth/2+wallThickness/2,rinkCenterZ]]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, d), stripeMat);
      stripe.position.set(x, wallHeight - 0.09, z);
      scene.add(stripe);
      boardStripes.push(stripe);
    }

    // 楕円軌道ライン (a=10.0, b=6.5)
    const ellipseA = 10.0;
    const ellipseB = 6.5;
    const curve = new THREE.EllipseCurve(0, 0, ellipseA, ellipseB, 0, 2 * Math.PI, false, 0);
    const points = curve.getPoints(100);
    const ellipseCurve3d = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p.x, 0.03, p.y)), true);
    const ellipseGeo = new THREE.TubeGeometry(ellipseCurve3d, 128, 0.06, 6, true);
    const ellipseMat = new THREE.MeshBasicMaterial({ color: 0x1565c0 });
    const ellipseLine = new THREE.Mesh(ellipseGeo, ellipseMat);
    // 点列はXZ平面で生成済みのため回転しない
    // リンク中心近傍に配置する場合調整可能だが、仕様に基づき原点または指定位置に
    scene.add(ellipseLine);

    // 氷面モニター平面の輪郭 (14.0 x 8.0m, 中心原点, y=0.03, 半透明)
    const monitorGeo = new THREE.PlaneGeometry(14.0, 8.0);
    const monitorMat = new THREE.MeshBasicMaterial({ color: 0x1e90ff, transparent: true, opacity: 0.25, side: THREE.DoubleSide });
    const monitorMesh = new THREE.Mesh(monitorGeo, monitorMat);
    monitorMesh.rotation.x = -Math.PI / 2;
    monitorMesh.position.set(0, 0.03, 0);
    scene.add(monitorMesh);
    // 氷面モニター文字表示（段階2配線）: 平面へCanvasで文字を描く画面UI。
    // 3Dモデリングのテクスチャ不使用規則とは別扱い（設計書13.1）。
    let iceMonitorText = null;
    const monitorCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
    if (monitorCanvas) { monitorCanvas.width = 1024; monitorCanvas.height = 512; }
    const monitorTexture = monitorCanvas ? new THREE.CanvasTexture(monitorCanvas) : null;
    function setIceMonitorText(text) {
        iceMonitorText = text ? String(text) : null;
        if (!monitorCanvas || !monitorTexture) return iceMonitorText;
        const ctx = monitorCanvas.getContext('2d');
        ctx.clearRect(0, 0, monitorCanvas.width, monitorCanvas.height);
        if (iceMonitorText) {
            ctx.fillStyle = 'rgba(8, 32, 64, 0.88)';
            ctx.fillRect(0, 0, monitorCanvas.width, monitorCanvas.height);
            ctx.strokeStyle = '#7dd3fc';
            ctx.lineWidth = 10;
            ctx.strokeRect(14, 14, monitorCanvas.width - 28, monitorCanvas.height - 28);
            ctx.fillStyle = '#f1f5f9';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const lines = [];
            let line = '';
            for (const ch of iceMonitorText) {
                if ((line + ch).length > 11 && line) { lines.push(line); line = ch; }
                else line += ch;
            }
            if (line) lines.push(line);
            ctx.font = 'bold 88px system-ui, sans-serif';
            lines.slice(0, 5).forEach((l, i) => {
                ctx.fillText(l, monitorCanvas.width / 2,
                    monitorCanvas.height / 2 + (i - (Math.min(lines.length, 5) - 1) / 2) * 112);
            });
            monitorMat.map = monitorTexture;
            monitorMat.color.setHex(0xffffff);
            monitorMat.opacity = 0.96;
        } else {
            monitorMat.map = null;
            monitorMat.color.setHex(performance.active ? 0xffb020 : 0x1e90ff);
            monitorMat.opacity = 0.25;
        }
        monitorMat.needsUpdate = true;
        monitorTexture.needsUpdate = true;
        return iceMonitorText;
    }

    // 滑走跡: 細い線のジオメトリで残し、頂点色の減衰で少しずつ消す
    const TRAIL_MAX = 240;
    const trails = [0x38bdf8, 0xf472b6].map((color) => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(TRAIL_MAX * 3), 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(TRAIL_MAX * 3), 3));
        const mat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85 });
        const line = new THREE.Line(geo, mat);
        line.frustumCulled = false;
        scene.add(line);
        return { line, geo, points: [], baseColor: new THREE.Color(color) };
    });
    function pushTrail(trail, x, z) {
        trail.points.push({ x, z, age: 0 });
        if (trail.points.length > TRAIL_MAX) trail.points.shift();
        const pos = trail.geo.attributes.position.array;
        const col = trail.geo.attributes.color.array;
        trail.points.forEach((pt, i) => {
            pos[i * 3] = pt.x; pos[i * 3 + 1] = 0.045; pos[i * 3 + 2] = pt.z;
            const fade = i / Math.max(1, trail.points.length - 1); // 古い跡ほど薄い
            col[i * 3] = trail.baseColor.r * fade;
            col[i * 3 + 1] = trail.baseColor.g * fade;
            col[i * 3 + 2] = trail.baseColor.b * fade;
        });
        trail.geo.setDrawRange(0, trail.points.length);
        trail.geo.attributes.position.needsUpdate = true;
        trail.geo.attributes.color.needsUpdate = true;
    }

    // 本体取得までの仮表示（全身単色カプセル。男性空色#87CEEB／女性桃色#F09199）。
    // ブロック人形は作らない。リグ欠落時は標準ベース静的メッシュへ差し替わる
    // （TI-S-U02、avatar-body-model.js の buildStaticAvatarBody）。
    function createAvatar(color) {
        const group = new THREE.Group();
        const bodyGeo = new THREE.CapsuleGeometry(0.4, 1.0, 4, 8);
        const bodyMat = new THREE.MeshStandardMaterial({ color: color, roughness: 0.4 });
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.position.y = 0.9;
        group.add(body);
        const headGeo = new THREE.SphereGeometry(0.3, 16, 16);
        const head = new THREE.Mesh(headGeo, bodyMat); // 全身単色（眼球色・髪は戻さない）
        head.position.y = 1.7;
        group.add(head);
        scene.add(group);
        return group;
    }

    avatars = [
        { mesh: createAvatar(0x87ceeb), phaseOffset: 0.0, variant: 'male' },
        { mesh: createAvatar(0xf09199), phaseOffset: 0.22, variant: 'female' }
    ];
    // アバター本体（Human Base Meshes男女・腱駆動、本登録済み）を取得できたら
    // 仮表示から差し替える。リグ欠落時は静的メッシュ、取得失敗時は仮表示を維持。
    let avatarPoses = {};
    let avatarBodyLoaded = false;
    let avatarFallback = { male: null, female: null };
    // アバター本体はハブ操作可能後の静穏窓を確保してから取得する
    // （TI-E23-01。取得までは全身単色の仮表示で操作を維持する）。
    enqueueDeferred('avatar-bodies', 10, () => loadAvatarBodies(THREE)).then((loaded) => {
        if (!loaded) return;
        avatarPoses = loaded.poses || {};
        avatarFallback = loaded.fallback || avatarFallback;
        for (const avatar of avatars) {
            const body = loaded[avatar.variant];
            if (!body) continue;
            avatar.mesh.clear();
            avatar.mesh.add(body);
            avatar.body = body;
        }
        avatarBodyLoaded = true;
    }).catch(() => {});

    // 物理物体作成 (球3個・箱2個)
    const physicsObjectsConfig = [
        { type: 'ball', x: -5, y: 4, z: 3, radius: 0.55, color: 0xff69b4, mass: 1 },
        { type: 'ball', x: 0, y: 6, z: 4, radius: 0.5, color: 0xffd700, mass: 1 },
        { type: 'ball', x: 5, y: 5, z: 2, radius: 0.6, color: 0x00fa9a, mass: 2 },
        { type: 'box', x: -3, y: 3, z: -3, sx: 0.9, sy: 0.9, sz: 0.9, color: 0x9370db, mass: 1.5 },
        { type: 'box', x: 3.5, y: 4, z: -2.5, sx: 1.0, sy: 0.9, sz: 1.0, color: 0xff8c00, mass: 1.5 }
    ];

    function initPhysicsBodies() {
        if (!physicsCore) return;
        // 地面追加 (氷面摩擦 0.02)
        if (typeof physicsCore.addGround === 'function') {
            physicsCore.addGround({ id: 'ice', halfExtents: { x: 17, y: 0.5, z: 17.15 }, position: { x: 0, y: -0.5, z: 0 }, friction: 0.02 }); // 氷面frictionは0に近い値（エンジン詳細第9章）
        }

        physicsMeshes = physicsObjectsConfig.map(config => {
            let mesh;
            let bodyId;
            if (config.type === 'ball') {
                const geo = new THREE.SphereGeometry(config.radius, 16, 16);
                const mat = new THREE.MeshStandardMaterial({ color: config.color, roughness: 0.3 });
                mesh = new THREE.Mesh(geo, mat);
                scene.add(mesh);
                if (typeof physicsCore.addBall === 'function') {
                    bodyId = physicsCore.addBall({
                        position: { x: config.x, y: config.y, z: config.z },
                        radius: config.radius,
                        massKg: config.mass,
                        restitution: 0.55
                    });
                }
            } else {
                const geo = new THREE.BoxGeometry(config.sx, config.sy, config.sz);
                const mat = new THREE.MeshStandardMaterial({ color: config.color, roughness: 0.3 });
                mesh = new THREE.Mesh(geo, mat);
                scene.add(mesh);
                if (typeof physicsCore.addBox === 'function') {
                    bodyId = physicsCore.addBox({
                        position: { x: config.x, y: config.y, z: config.z },
                        halfExtents: { x: config.sx / 2, y: config.sy / 2, z: config.sz / 2 },
                        massKg: config.mass,
                        restitution: 0.5
                    });
                }
            }
            return { mesh, bodyId, config };
        });
    }

    initPhysicsBodies();
    const hubOnlyMeshes = [rinkMesh, northWall, southWall, westWall, eastWall, ellipseLine, monitorMesh, ...boardStripes,
        ...trails.map((tr) => tr.line),
        ...physicsMeshes.map((m) => m.mesh)];
    groundMesh.visible = false;
    groundPieces.forEach((m) => { m.visible = true; });

    // カメラ位置計算関数
    function updateCameraPosition() {
        const x = target.x + cameraDistance * Math.sin(cameraElevation) * Math.sin(cameraAzimuth);
        const y = target.y + cameraDistance * Math.cos(cameraElevation);
        const z = target.z + cameraDistance * Math.sin(cameraElevation) * Math.cos(cameraAzimuth);
        camera.position.set(x, y, z);
        camera.lookAt(target);
    }

    // イベントリスナー (Pointer Events, Resize, キーボード)
    canvas.style.touchAction = 'none';

    const activePointers = new Map();
    let lastPinchDistance = 0;
    function onPointerDown(e) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        isPointerDown = true;
        previousPointerPosition = { x: e.clientX, y: e.clientY };
        if (activePointers.size === 2) {
            const [a, b] = [...activePointers.values()];
            lastPinchDistance = Math.hypot(a.x - b.x, a.y - b.y);
        }
    }

    function onPointerMove(e) {
        if (activePointers.has(e.pointerId)) activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activePointers.size === 2) {
            const [a, b] = [...activePointers.values()];
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            if (lastPinchDistance > 0) {
                cameraDistance = Math.max(minDistance, Math.min(maxDistance, cameraDistance * (lastPinchDistance / d)));
                updateCameraPosition();
            }
            lastPinchDistance = d;
            return;
        }
        if (!isPointerDown) return;
        const deltaX = e.clientX - previousPointerPosition.x;
        const deltaY = e.clientY - previousPointerPosition.y;

        cameraAzimuth -= deltaX * 0.005;
        cameraElevation -= deltaY * 0.005;
        cameraElevation = Math.max(minElevation, Math.min(maxElevation, cameraElevation));

        previousPointerPosition = { x: e.clientX, y: e.clientY };
        updateCameraPosition();
    }

    function onPointerUp(e) {
        activePointers.delete(e.pointerId);
        lastPinchDistance = 0;
        isPointerDown = activePointers.size > 0;
    }

    function onWheel(e) {
        e.preventDefault();
        cameraDistance += e.deltaY * 0.05;
        cameraDistance = Math.max(minDistance, Math.min(maxDistance, cameraDistance));
        updateCameraPosition();
    }

    function onKeyDown(e) {
        const step = 1.0;
        const forward = new THREE.Vector3();
        camera.getWorldDirection(forward);
        forward.y = 0;
        forward.normalize();
        const right = new THREE.Vector3(-forward.z, 0, forward.x);

        switch (e.key.toLowerCase()) {
            case 'w': case 'arrowup':
                target.addScaledVector(forward, step);
                break;
            case 's': case 'arrowdown':
                target.addScaledVector(forward, -step);
                break;
            case 'a': case 'arrowleft':
                target.addScaledVector(right, -step);
                break;
            case 'd': case 'arrowright':
                target.addScaledVector(right, step);
                break;
        }
        updateCameraPosition();
    }

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);

    // リサイズ監視
    if (window.ResizeObserver) {
        resizeObserver = new ResizeObserver(entries => {
            for (let entry of entries) {
                const width = entry.contentRect.width;
                const height = entry.contentRect.height;
                if (width > 0 && height > 0) {
                    camera.aspect = width / height;
                    if (currentAreaId !== 'shop') camera.fov = computeHubFov(width / height);
                    camera.updateProjectionMatrix();
                    renderer.setSize(width, height, false);
                }
            }
        });
        resizeObserver.observe(canvas);
    }

    // メインループ
    function animate() {
        if (!isRunning) return;
        animationFrameId = requestAnimationFrame(animate);

        const dt = Math.min(clock.getDelta(), 0.1);
        const elapsedTime = clock.getElapsedTime();

        // アバターの滑走アニメーション (T=24.0秒, 反時計回り: x = a*cos(theta), z = -b*sin(theta))
        // 演奏中はCC11段階表の滑走速度倍率で位相を進める（位相積算で急変を避ける）
        const T = 24.0;
        const slideRate = performance.active ? performance.slideRate : 1;
        skatePhase += (dt / T) * (2 * Math.PI) * slideRate;
        if (performance.active && performance.band === 'high') {
          spinAngle += dt * 4 * performance.turnRate;
        }
        const baseTheta = skatePhase;

        if (currentAreaId === 'shop') {
            // 店舗: 回遊経路（MusicXMLリズム骨格）または話題アンカーへ歩いて移動
            const poses = walker ? walker.getWalkerPoses(elapsedTime) : null;
            let targets;
            if (shopMode === 'topic' && walker?.updateTopicWalk) {
                const walked = walker.updateTopicWalk(dt);
                targets = [walked.male, walked.female];
            } else {
                const anchor = TOPIC_ANCHORS[topicTarget] || TOPIC_ANCHORS.idle;
                targets = poses ? [poses.male, poses.female] : [anchor.male, anchor.female];
            }
            avatars.forEach((avatar, i) => {
                const tg = targets[i];
                const pos = avatar.mesh.position;
                if (shopMode === 'topic') {
                    pos.set(tg.x, tg.y || 0, tg.z); // 歩行位置そのもの（補間しない）
                } else {
                    const k = Math.min(1, dt * 2.2);
                    pos.x += (tg.x - pos.x) * k;
                    pos.z += (tg.z - pos.z) * k;
                    pos.y += ((tg.y || 0) - pos.y) * k;
                }
                avatar.mesh.scale.set(1, 1, 1);
                avatar.mesh.rotation.set(0, tg.yaw ?? avatar.mesh.rotation.y, 0);
            });
            // カメラ追随（階アンカー・時定数0.35秒・最大1.80m/s・FOV自動拡大）
            const avatarY = Math.max(avatars[0].mesh.position.y, avatars[1].mesh.position.y);
            const follow = shopCameraFollow.update(dt, avatarY);
            camera.position.set(follow.position.x, follow.position.y, follow.position.z);
            camera.lookAt(follow.lookAt.x, follow.lookAt.y, follow.lookAt.z);
            const aspect = canvas.clientWidth / Math.max(canvas.clientHeight, 1);
            const fov = shopCameraFov(aspect);
            if (Math.abs(camera.fov - fov) > 0.01) {
                camera.fov = fov;
                camera.updateProjectionMatrix();
            }
        } else if (currentAreaId === 'kaitaku') {
            // 開拓: 出現地点付近で作業待機（伐採等の対象は画面操作で進める）
            const spots = [{ x: -1.2, z: 20 }, { x: 1.2, z: 20 }];
            avatars.forEach((avatar, i) => {
                const tg = spots[i];
                const pos = avatar.mesh.position;
                const k = Math.min(1, dt * 2.2);
                pos.x += (tg.x - pos.x) * k;
                pos.z += (tg.z - pos.z) * k;
                pos.y = Math.abs(Math.sin(elapsedTime * 2 + i)) * 0.05;
                avatar.mesh.scale.set(1, 1, 1);
                avatar.mesh.rotation.set(0, Math.PI, 0);
            });
        } else {
            // 優先順位: 公演 ＞ MIDI演奏連動 ＞ 氷面モニター待機 ＞ 標準スケート
            const priority = resolveSkatePriority({
                showActive: showState.active,
                performanceActive: performance.active,
                iceMonitorVisible: Boolean(iceMonitorText),
            });
            const formation = standardSkatePositions(baseTheta);
            lastFormation = { ...formation, priority };
            const formationPos = [formation.male, formation.female];
            avatars.forEach((avatar, i) => {
                let x, z, yaw;
                if (priority === 'rink-edge-wait') {
                    const wait = i === 0 ? RINK_EDGE_WAIT.male : RINK_EDGE_WAIT.female;
                    x = wait.x; z = wait.z; yaw = wait.yaw;
                } else {
                    x = formationPos[i].x; z = formationPos[i].z; yaw = formationPos[i].yaw;
                }
                let y = 0;
                let scaleY = 1;
                let lean = 0;
                if (performance.active && performance.band === 'low' && priority === 'midi-dance') {
                  scaleY = 0.72; lean = 0.35; // 低重心グライド相当
                } else if (performance.active && performance.band === 'high' && priority === 'midi-dance') {
                  y = Math.abs(Math.sin(elapsedTime * 2.2)) * 0.85; // ジャンプ弧相当
                }
                avatar.mesh.position.set(x, y, z);
                avatar.mesh.scale.set(1, scaleY, 1);
                avatar.mesh.rotation.set(lean, yaw + (performance.active && performance.band === 'high' && priority === 'midi-dance' ? spinAngle : 0), 0);
                if (priority !== 'rink-edge-wait') pushTrail(trails[i], x, z);
            });
        }
        // 氷面モニターの発光で接続・CC11係数 0.7+0.6e を示す（ツリー点灯と併用）。
        // 文字表示中は文字表示を優先する。
        if (!iceMonitorText) {
          monitorMat.opacity = performance.connected
            ? Math.min(0.75, 0.25 * performance.lightFactor + 0.15)
            : 0.25;
          monitorMat.color.setHex(performance.active ? 0xffb020 : 0x1e90ff);
        }

        // 物理ステップ実行とメッシュ同期
        if (physicsCore && typeof physicsCore.step === 'function') {
            physicsCore.step(dt);
            if (typeof physicsCore.getBodyStates === 'function') {
                const states = new Map(physicsCore.getBodyStates().map(st => [st.id, st]));
                physicsMeshes.forEach(item => {
                    const st = states.get(item.bodyId);
                    if (st) {
                        item.mesh.position.set(st.position.x, st.position.y, st.position.z);
                        item.mesh.quaternion.set(st.rotation.x, st.rotation.y, st.rotation.z, st.rotation.w);
                    }
                });
            }
        }

        hubScenery.update({ treeLit: performance.connected, treeCcFactor: performance.active ? performance.lightFactor : 1, eraProjection: sceneryState.eraProjection, vehicle: sceneryState.vehicle, treeAging: sceneryState.treeAging, curlingStones, showLighting: showState.lighting }, dt, elapsedTime);
        if (showState.lighting) showState = { ...showState, lighting: null };
        if (currentAreaId === 'kaitaku' && kaitakuScenery) kaitakuScenery.update(sceneryState, dt, elapsedTime);
        if (currentAreaId === 'shop' && shopScenery) shopScenery.update(sceneryState, dt, elapsedTime);
        renderer.render(scene, camera);

        // ステータス・FPS計算 (約0.5秒ごと)
        frameCount++;
        const now = elapsedTime;
        if (now - lastStatusTime >= 0.5) {
            currentFps = Math.round((frameCount / (now - lastStatusTime)));
            frameCount = 0;
            lastStatusTime = now;

            if (onStatus) {
                onStatus({
                    physicsStatus: physicsCore && typeof physicsCore.getStatus === 'function' ? physicsCore.getStatus() : 'active',
                    fps: currentFps
                });
            }
        }
    }

    // パブリックAPI
    function start() {
        if (isRunning) return true;
        isRunning = true;
        clock.start();
        lastStatusTime = clock.getElapsedTime();
        frameCount = 0;
        // 初回描画（シェーダ初期化を含む）は構築タスクと分け、
        // 合間に描画・操作応答を挟めるようにする（TI-E23-01）
        animationFrameId = requestAnimationFrame(animate);
        return true;
    }

    function dispose() {
        isRunning = false;
        if (animationFrameId) {
            cancelAnimationFrame(animationFrameId);
        }
        canvas.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('wheel', onWheel);
        window.removeEventListener('keydown', onKeyDown);

        if (resizeObserver) {
            resizeObserver.disconnect();
        }

        scene.traverse(child => {
            if (child.geometry) child.geometry.dispose();
            if (child.material) {
                if (Array.isArray(child.material)) {
                    child.material.forEach(m => m.dispose());
                } else {
                    child.material.dispose();
                }
            }
        });

        if (renderer) {
            renderer.dispose();
        }
    }

    function resetBodies() {
        if (!physicsCore || typeof physicsCore.resetBodies !== 'function') {
            // physicsCore側にリセット機能がない場合のフォールバックとして設定値から再配置
            physicsMeshes.forEach(item => {
                if (typeof physicsCore.setBodyState === 'function') {
                    physicsCore.setBodyState(item.bodyId, item.config);
                }
            });
            return;
        }
        physicsCore.resetBodies();
    }

    function moveTarget(dx, dz) {
        target.x += dx;
        target.z += dz;
        updateCameraPosition();
    }

    function resetCamera() {
        target.set(0, 0, 0);
        cameraDistance = (canvas.clientWidth / Math.max(canvas.clientHeight, 1)) < 1 ? 44 : 30;
        cameraAzimuth = 0;
        cameraElevation = 1.05;
        updateCameraPosition();
    }

    function getListenerPosition() {
        return {
            x: camera.position.x,
            y: camera.position.y,
            z: camera.position.z
        };
    }

    function getAudioListenerPose() {
        return computeAudioListenerPose(target, camera.position);
    }

    function getState() {
        return {
            cameraPosition: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
            target: { x: target.x, y: target.y, z: target.z },
            avatarPositions: avatars.map(a => ({ x: a.mesh.position.x, y: a.mesh.position.y, z: a.mesh.position.z })),
            performance: { ...performance },
            tree: hubScenery.getTreeState(),
            currentAreaId, shopMode, topicTarget, avatarBodyLoaded, avatarFallback, iceMonitorText, provisional: provisionalInfo,
            formation: lastFormation ? {
                lateralSeparationM: lastFormation.lateralSeparationM,
                distanceM: lastFormation.distanceM,
                priority: lastFormation.priority,
                poseIntent: lastFormation.poseIntent,
            } : null,
            trailPoints: trails.map((tr) => tr.points.length),
            iceReflection: { clearcoat: rinkMat.clearcoat, roughness: rinkMat.roughness },
            show: { ...showState },
            curlingStones: curlingStones.map((s) => ({ ...s })),
            cameraFov: camera.fov,
            shopCamera: shopCameraFollow.getState(),
            iceFacilities: hubScenery.getIceFacilitiesState ? hubScenery.getIceFacilitiesState() : null,
            sportsCar: hubScenery.getSportsCarState ? hubScenery.getSportsCarState() : null,
            kaitakuEra: kaitakuScenery?.getEraState ? kaitakuScenery.getEraState() : null,
            sceneryLoad: { kaitaku: sceneryLoad.kaitaku.state, shop: sceneryLoad.shop.state },
        };
    }

    function setPerformanceState(next = {}) {
        Object.assign(performance, next);
        return { ...performance };
    }
    function setShowState(next = {}) {
        showState = { ...showState, ...next };
        return { ...showState };
    }
    function setCurlingState(stones = []) {
        curlingStones = Array.isArray(stones) ? stones : [];
        return curlingStones;
    }

    function setArea(areaId) {
        currentAreaId = areaId;
        const isSkate = areaId === 'skate';
        hubOnlyMeshes.forEach((m) => { m.visible = isSkate; });
        hubScenery.group.visible = isSkate;
        if (kaitakuScenery) kaitakuScenery.group.visible = areaId === 'kaitaku';
        if (shopScenery) shopScenery.group.visible = areaId === 'shop';
        if (areaId === 'kaitaku' || areaId === 'shop') ensureAreaScenery(areaId);
        groundMesh.visible = !isSkate;
        groundPieces.forEach((m) => { m.visible = isSkate; });
        groundMat.color.setHex(areaId === 'shop' ? 0x4a3b2a : 0x2c4a63);
        scene.background.setHex(areaId === 'kaitaku' ? 0x9fd3e8 : areaId === 'shop' ? 0x2a2118 : 0x16324f);
        if (areaId === 'kaitaku') { target.set(0, 0, 6); cameraDistance = 44; cameraAzimuth = 0; cameraElevation = 1.0; }
        else if (areaId === 'shop') { target.set(0, 1.2, -8.2); cameraDistance = 30; cameraAzimuth = 0; cameraElevation = 0.85; } // 承認平面（奥行21.00m）が収まる画角
        else { target.set(0, 0, 4); cameraDistance = (canvas.clientWidth / Math.max(canvas.clientHeight, 1)) < 1 ? 56 : 46; cameraAzimuth = 0; cameraElevation = 1.05; }
        if (areaId === 'shop') shopCameraFollow.reset();
        else if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); }
        updateCameraPosition();
        return currentAreaId;
    }
    function setSceneryState(state = {}) {
        sceneryState = { ...sceneryState, ...state };
        if (state.topicTarget) topicTarget = state.topicTarget;
        return sceneryState;
    }
    function setShopMode(mode) { shopMode = mode === 'topic' ? 'topic' : 'circulation'; return shopMode; }
    function setEraState(state = {}) {
        sceneryState = { ...sceneryState, eraProjection: state.eraProjection, vehicle: state.vehicle, treeAging: state.treeAging };
        if (currentAreaId === 'skate' && state.eraProjection) {
            const proj = state.eraProjection;
            if (proj.sky) scene.background.set(proj.sky);
            if (proj.ground) groundMat.color.set(proj.ground);
            // 霧・太陽の時代パラメータ
            if (proj.fog) scene.fog.color.set(proj.fog);
            if (proj.fogDensity != null) scene.fog.density = proj.fogDensity;
            if (proj.sunColor) dirLight.color.set(proj.sunColor);
            if (proj.sunAngleDeg != null) {
                const rad = proj.sunAngleDeg * Math.PI / 180;
                dirLight.position.set(Math.cos(rad) * 40, Math.sin(rad) * 40, 20);
            }
        }
        return sceneryState;
    }

    // MotionPlayerの腱行列（全108行）を男女アバター本体へ適用する（段階2配線）
    function setAvatarRows(variant, rows) {
        const avatar = avatars.find((a) => a.variant === variant);
        if (!avatar?.body || !Array.isArray(rows)) return false;
        return applyAvatarPose(avatar.body, { rows });
    }

    // 腱行列ポーズ（ポーズ名またはポーズ定義）を男女アバター本体へ適用する
    function setAvatarPose(variant, poseNameOrPose) {
        const avatar = avatars.find((a) => a.variant === variant);
        const pose = typeof poseNameOrPose === 'string' ? avatarPoses[poseNameOrPose] : poseNameOrPose;
        if (!avatar?.body || !pose) return false;
        return applyAvatarPose(avatar.body, pose);
    }

    // 職人対話モデリング（段階3）: 完成モデルの仮出現を所定位置に描画する。
    // parts は中間形式（vertices/faces/color）。承認で確定配置として残し、
    // 差し戻しで取り消す（null を渡す）。
    function setProvisionalModel(parts, areaId = currentAreaId) {
        if (provisionalGroup) {
            scene.remove(provisionalGroup);
            provisionalGroup.traverse((obj) => { obj.geometry?.dispose?.(); obj.material?.dispose?.(); });
            provisionalGroup = null;
            provisionalInfo = null;
        }
        if (!Array.isArray(parts) || !parts.length) return false;
        const group = new THREE.Group();
        let triangles = 0;
        for (const part of parts) {
            if (!part?.vertices?.length || !part?.faces?.length) continue;
            const positions = [];
            for (const face of part.faces) {
                for (const idx of face) {
                    const v = part.vertices[idx];
                    if (v) positions.push(v[0], v[1], v[2]);
                }
            }
            if (!positions.length) continue;
            triangles += part.faces.length;
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
            geometry.computeVertexNormals();
            const material = new THREE.MeshStandardMaterial({
                color: new THREE.Color(part.color || '#c8a165'),
                roughness: 0.7, metalness: 0.05, side: THREE.DoubleSide,
                emissive: new THREE.Color(0x332200),
            });
            group.add(new THREE.Mesh(geometry, material));
        }
        if (!group.children.length) return false;
        // 所定位置: スケートはリンク手前、店舗は土間手前、開拓は原点付近。
        // 小さいモデルは確認できるよう表示倍率を掛ける（形状・比率は不変）。
        const box = new THREE.Box3().setFromObject(group);
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z, 0.01);
        const displayScale = Math.min(6, Math.max(1, 2.2 / maxDim));
        group.scale.setScalar(displayScale);
        const anchor = areaId === 'shop' ? [0, 0, -1.5] : areaId === 'kaitaku' ? [0, 0, 6] : [5.5, 0.06, 9];
        group.position.set(anchor[0], anchor[1] - box.min.y * displayScale, anchor[2]);
        scene.add(group);
        provisionalGroup = group;
        provisionalInfo = { areaId, triangles, displayScale, position: [...anchor] };
        return true;
    }

    return {
        setProvisionalModel,
        setAvatarPose,
        setAvatarRows,
        setIceMonitorText,
        setArea,
        setSceneryState,
        ensureAreaScenery,
        setShopMode,
        setEraState,
        start,
        dispose,
        resetBodies,
        moveTarget,
        resetCamera,
        getListenerPosition,
        getAudioListenerPose,
        getState,
        setPerformanceState,
        setShowState,
        setCurlingState
    };
}
