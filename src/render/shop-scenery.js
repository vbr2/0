// 店舗景観（入場時に遅延読み込み、先行7件の一部、TI-S-I14）。
import { buildShopInterior } from './shop-interior-model.js';
import { placementFor } from '../modeling/area-placements.js';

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
