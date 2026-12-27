// 開拓景観（入場時に遅延読み込み、TI-E23-01）。
import { buildKaitakuSceneryModel } from './kaitaku-scenery-model.js';
import { fadeColor, colorFadeForAge, facilityVisibleAt, KAITAKU_FACILITIES } from './era-rendering.js';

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
    // 登録モデル kaitaku-scenery（仕様JSON→生成→9ゲート→登録、TI-K03-01）を
    // 描画する。寸法・位置・色は従来の手組み景観と完全一致（見た目不変）。
    // 状態連動は role / dynamicId 単位の表示切替で維持する。
    const model = buildKaitakuSceneryModel(THREE);
    const group = model.group;
    const role = (name) => model.roleGroups.get(name);
    const treeMeshes = new Map();
    for (const id of model.treeIds) treeMeshes.set(id, model.dynamicGroups.get(`forest:${id}`));
    const grassMap = new Map();
    for (const key of model.expanded.grassKeys) grassMap.set(key, model.dynamicGroups.get(`grass:${key}`));
    const logMeshes = [];
    for (let i = 0; i < 8; i++) logMeshes.push(model.dynamicGroups.get(`logs:log-${i}`));
    const woodenBridgeGroup = role('wooden-bridge');
    const sawmillGroup = role('sawmill');
    const logGroup = role('logs');
    const workCabinGroup = role('work-cabin');
    const campGroup = role('camp');
    const farmGroup = role('farm');
    const musicGroup = new THREE.Group();
    musicGroup.name = 'kaitaku-role:music-ball-all';
    // 筐体（台座・飾り）と球（登録モデル kaitaku-music-ball の色・寸法）を束ねる
    group.add(musicGroup);
    musicGroup.add(role('music-ball'), role('music-ball-sphere'));
    const roadGroup = role('road');
    roadGroup.visible = false;
    const saplingGroup = role('sapling');
    saplingGroup.visible = false;
    const fireEntry = model.partEntries.get('campfire-fire');
    const fireMesh = fireEntry.group;
    const musicBallEntry = model.partEntries.get('music-ball-sphere');
    const musicBall = musicBallEntry.group;
    const sawmillWallMaterial = model.partEntries.get('sawmill-wall').materials[0];

    // --- 対象オブジェクトのライトアップ（職人対話・話題連動、UI表示） ---
    const highlightRing = new THREE.Mesh(
        new THREE.RingGeometry(1.1, 1.35, 32),
        new THREE.MeshBasicMaterial({ color: 0xFDE68A, transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
    );
    highlightRing.rotation.x = -Math.PI / 2;
    highlightRing.position.set(0, 0.06, 6);
    highlightRing.visible = false;
    group.add(highlightRing);

    return {
        treeIds: model.treeIds,
        group,
        grassMap,
        workCabinGroup,
        campGroup,
        model,
        getEraState() {
            return {
                sawmillVisible: sawmillGroup.visible,
                woodenBridgeVisible: woodenBridgeGroup.visible,
                roadVisible: roadGroup.visible,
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
            const logsCount = Math.min(logMeshes.length, Math.max(0, state.logs || 0));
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
            sawmillWallMaterial.color.setHex(fadeColor(0x8B5A2B, colorFadeForAge(sawmillAge)));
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
                    musicBallEntry.materials[0].emissiveIntensity = state.musicBallMotion.emissiveIntensity;
                } else {
                    musicBall.rotation.y = elapsed * 0.5;
                    musicBallEntry.materials[0].emissiveIntensity = 0.5 + Math.sin(elapsed * 4) * 0.3;
                }
            }
        },
        dispose() {
            model.dispose();
            highlightRing.geometry.dispose();
            highlightRing.material.dispose();
        }
    };
}

