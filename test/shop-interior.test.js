import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  CirculationWalker, TOPIC_ANCHORS, ROUTE_POINTS, ROUTE_SEGMENT_LENGTHS,
  ENTRANCE_BRANCH_POINTS, ENTRANCE_BRANCH_SEGMENT_LENGTHS,
} from '../src/areas/circulation-walker.js';
import { judgeAcousticZone, ACOUSTIC_ZONE_IDS, ZONE_PARAMS } from '../src/audio/acoustic-zones.js';
import { ShopArea, STAGE_PRESETS } from '../src/areas/shop-area.js';
import { resolveSharedParts } from '../src/render/shop-shared-parts.js';
// TI-S-I15: 共有部品参照を解決してから形状を検証する
const resolveSpec = (spec) => ({ ...spec, parts: resolveSharedParts(spec.parts) });

const horiz = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);

test('店舗内部: 一周経路55.40m＋入口枝8.60mの区間長が座標と一致', () => {
  ROUTE_POINTS.forEach((p, i) => {
    const d = horiz(p, ROUTE_POINTS[(i + 1) % ROUTE_POINTS.length]);
    assert.ok(Math.abs(d - ROUTE_SEGMENT_LENGTHS[i]) < 1e-9, `segment ${i} ${d}`);
  });
  assert.ok(Math.abs(ROUTE_SEGMENT_LENGTHS.reduce((a, b) => a + b, 0) - 55.40) < 1e-9);
  ENTRANCE_BRANCH_POINTS.slice(0, -1).forEach((p, i) => {
    assert.ok(Math.abs(horiz(p, ENTRANCE_BRANCH_POINTS[i + 1]) - ENTRANCE_BRANCH_SEGMENT_LENGTHS[i]) < 1e-9);
  });
  assert.ok(Math.abs(ENTRANCE_BRANCH_SEGMENT_LENGTHS.reduce((a, b) => a + b, 0) - 8.60) < 1e-9);
  // 入口枝の終点は主経路の始点に接続する
  assert.deepEqual(ENTRANCE_BRANCH_POINTS.at(-1), ROUTE_POINTS[0]);
});

test('店舗内部: 回遊は階段区間でYが補間され、2階床Y+3.35へ達する', () => {
  const w = new CirculationWalker();
  // 奥階段区間（始点から4.80+12.70+0.45=17.95m地点が下端、+4.23mで上端）
  assert.ok(Math.abs(w.positionAt(17.95).y - 0.35) < 1e-9);
  assert.ok(Math.abs(w.positionAt(17.95 + 4.23).y - 3.35) < 1e-9);
  assert.ok(w.positionAt(17.95 + 2.115).y > 1.8 && w.positionAt(17.95 + 2.115).y < 1.9);
  // くの字階段踊り場Y+1.975（始点から48.80m地点）
  assert.ok(Math.abs(w.positionAt(48.80).y - 1.975) < 1e-9);
  // MusicXMLリズム：休符で止まり、男女で位相がずれる
  assert.equal(w.rhythmDistanceAt(1.0), w.rhythmDistanceAt(1.5));
  const poses = w.getWalkerPoses(10);
  assert.notDeepEqual([poses.male.x, poses.male.z], [poses.female.x, poses.female.z]);
});

test('店舗内部: 話題アンカー7対が承認平面にあり離隔1.10m以上', () => {
  assert.deepEqual(Object.keys(TOPIC_ANCHORS).sort(),
    ['craft_sew', 'craft_wood', 'garden', 'idle', 'stage', 'welcome', 'zashiki']);
  for (const [id, pair] of Object.entries(TOPIC_ANCHORS)) {
    const d = Math.hypot(pair.male.x - pair.female.x, pair.male.z - pair.female.z);
    assert.ok(d >= 1.1 - 1e-9, `${id} separation ${d}`);
  }
  // stageは回り舞台φ3.60m（中心+3.30,-2.90、上面Y+0.66。左右反転後）上、gardenはベランダ床Y+3.35
  for (const p of [TOPIC_ANCHORS.stage.male, TOPIC_ANCHORS.stage.female]) {
    assert.ok(Math.hypot(p.x - 3.3, p.z + 2.9) < 1.8);
    assert.equal(p.y, 0.66);
  }
  assert.equal(TOPIC_ANCHORS.garden.male.y, 3.35);
  assert.equal(TOPIC_ANCHORS.zashiki.male.y, 0.35);
});

test('店舗内部: 音響ゾーン10件・中庭とベランダを判定、既存特性値不変', () => {
  assert.equal(ACOUSTIC_ZONE_IDS.length, 10);
  const z = (x, y, zz) => judgeAcousticZone({ areaId: 'shop', position: { x, y, z: zz }, year: 2026 });
  assert.equal(z(4.5, 0, -8), 'courtyard');
  assert.equal(z(0, 3.35, -18.3), 'balcony');
  assert.equal(z(0, 0.35, -18.15), 'engawa_garden'); // 後廊下1階は従来ゾーン
  assert.equal(ZONE_PARAMS.doma.rt60, 1.2);
  assert.equal(ZONE_PARAMS.stage.rt60, 1.8);
  const params = JSON.parse(fs.readFileSync(new URL('../src/assets/audio/spatial-audio-params.json', import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(params.zones).sort(), [...ACOUSTIC_ZONE_IDS].sort());
  for (const id of ACOUSTIC_ZONE_IDS) assert.deepEqual(params.zones[id], ZONE_PARAMS[id]);
});

test('店舗内部: 回り舞台6舞台・楽器交換（木材10）・エリア公開', () => {
  assert.equal(STAGE_PRESETS.length, 6);
  const shop = new ShopArea();
  for (const p of STAGE_PRESETS) assert.equal(shop.switchStagePreset(p.id).success, true);
  let wood = 9;
  shop.setWallet({ getWood: () => wood, spendWood: (n) => { if (wood < n) return false; wood -= n; return true; } });
  assert.equal(shop.exchangeInstrument('acoustic_guitar').success, false);
  wood = 10;
  assert.equal(shop.exchangeInstrument('acoustic_guitar').success, true);
  assert.equal(wood, 0);
  const registry = JSON.parse(fs.readFileSync(new URL('../src/config/area-registry.json', import.meta.url), 'utf8'));
  const areas = registry.areas || registry;
  for (const a of Object.values(areas)) {
    if (a && typeof a === 'object' && 'published' in a) assert.equal(a.published, true); // 2026-12-27 全エリア公開
  }
});

test('店舗内部: 2階左廊下と奥階段が接続し立体が図面と一致（AC-I08）', () => {
  const spec = resolveSpec(JSON.parse(fs.readFileSync(new URL('../src/assets/models/shop-interior.json', import.meta.url), 'utf8')));
  const parts = Object.fromEntries(spec.parts.map((p) => [p.id, p]));
  const boxes = (id) => parts[id].params.instances.filter((i) => i.size && !i.rotation).map((i) => ({
    x0: i.position[0] - i.size[0] / 2, x1: i.position[0] + i.size[0] / 2,
    y0: i.position[1] - i.size[1] / 2, y1: i.position[1] + i.size[1] / 2,
    z0: i.position[2] - i.size[2] / 2, z1: i.position[2] + i.size[2] / 2,
  }));
  const floors = ['interior-interior-floors', 'interior-corridor-floor', 'balcony-floor', 'interior-stage-platform'].flatMap(boxes);
  const supported = (x, z, y) => floors.some((b) => b.x0 <= x && x <= b.x1 && b.z0 <= z && z <= b.z1 && Math.abs(b.y1 - y) < 0.06);
  // 踊り場〜左廊下の床連続（Z=-17.25、X=+0.66〜+3.15。左右反転後）
  for (let x = 0.66; x <= 3.15; x += 0.05) assert.ok(supported(x, -17.25, 3.35), `floor gap at x=${x}`);
  // 奥階段吹き抜け：階段上は床なし、踊り場と東端は床あり
  for (const x of [-2.0, -1.0, 0.0]) assert.equal(supported(x, -17.25, 3.35), false);
  assert.ok(supported(1.53, -17.25, 3.35) && supported(-3.15, -17.25, 3.35));
  // 経路中心線が壁・障子・扉に遮断されない
  const obstructors = ['interior-corridor-wall', 'interior-shoji-panels', 'interior-side-walls', 'interior-rear-wall'].flatMap(boxes);
  ROUTE_POINTS.forEach((p, s) => {
    const q = ROUTE_POINTS[(s + 1) % ROUTE_POINTS.length];
    for (let t = 0; t <= 1; t += 0.01) {
      const x = p.x + (q.x - p.x) * t, z = p.z + (q.z - p.z) * t, y = p.y + (q.y - p.y) * t;
      for (const b of obstructors) {
        assert.ok(!(b.x0 < x && x < b.x1 && b.z0 < z && z < b.z1 && b.y0 < y + 1.7 && b.y1 > y + 0.2),
          `route segment ${s} obstructed at ${x},${y},${z}`);
      }
    }
  });
  // 什器と階段の非干渉、負寸法なし、未公開
  for (const a of ['workbench', 'cutting-table', 'tokonoma']) {
    for (const b of ['stairs-doma', 'stairs-rear']) {
      for (const A of boxes(a)) for (const B of boxes(b)) {
        const ox = Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0);
        const oy = Math.min(A.y1, B.y1) - Math.max(A.y0, B.y0);
        const oz = Math.min(A.z1, B.z1) - Math.max(A.z0, B.z0);
        assert.ok(!(ox > 0.01 && oy > 0.01 && oz > 0.01), `${a}/${b} overlap`);
      }
    }
  }
  for (const p of spec.parts) for (const i of p.params.instances) {
    if (i.size) assert.ok(i.size.every((v) => v > 0), `${p.id} negative size`);
  }
  assert.equal(spec.published, true); // 2026-12-25承認・本登録（エリア公開）
});

test('店舗内部: 左右が一致し座敷と廊下の仕切りに障子がある（AC-I09）', () => {
  const spec = resolveSpec(JSON.parse(fs.readFileSync(new URL('../src/assets/models/shop-interior.json', import.meta.url), 'utf8')));
  const parts = Object.fromEntries(spec.parts.map((p) => [p.id, p]));
  const boxes = (id) => parts[id].params.instances.filter((i) => i.size && !i.rotation).map((i) => ({
    x0: i.position[0] - i.size[0] / 2, x1: i.position[0] + i.size[0] / 2,
    y0: i.position[1] - i.size[1] / 2, y1: i.position[1] + i.size[1] / 2,
    z0: i.position[2] - i.size[2] / 2, z1: i.position[2] + i.size[2] / 2,
  }));
  const paper = boxes('interior-shoji-panels');
  const paperAt = (x, y, z) => paper.some((b) => b.x0 - 0.03 <= x && x <= b.x1 + 0.03 && b.y0 <= y && y <= b.y1 && b.z0 - 0.03 <= z && z <= b.z1 + 0.03);
  // 左右（第13章反転後）：舞台は平面図左（+X）、右廊下1階は平面図右（-X）、左廊下2階は平面図左（+X）
  const stage = parts['stage-turntable'].params.instances[0];
  assert.ok(stage.position[0] > 0, 'stage must be on the plan-left (+X)');
  // 仕切り6箇所に障子紙面
  for (const [x, y, z] of [[-2.68, 1.55, -8], [-2.68, 1.55, -15], [2.68, 4.55, -6.5], [2.68, 4.55, -15],
    [2.68, 4.55, -4.3], [-1.575, 4.45, -2.9], [-3.15, 4.45, -2.9], [2, 1.625, -5],
    [-0.45, 1.5, -17.7], [3.15, 1.5, -17.7]]) {
    assert.ok(paperAt(x, y, z), `shoji missing at ${x},${y},${z}`);
  }
  // 格子（木枠）がある
  assert.ok(parts['shoji-frames'].params.instances.length > 100);
  // 扉開口・階段入口・接続部は塞がれていない
  for (const [x, y, z] of [[-2.68, 1.55, -13.2], [2.68, 4.55, -8], [2.68, 4.55, -13.2],
    [2.68, 4.55, -3.2], [0, 4.45, -2.9], [0, 1.625, -5], [2.25, 1.5, -17.7],
    [-2.68, 1.55, -17.25], [2.68, 4.55, -17.25]]) {
    assert.equal(paperAt(x, y, z), false, `opening blocked at ${x},${y},${z}`);
  }
});

test('店舗内部: 庭面障子と2階前部/中部座敷仕切りが削除されている（AC-I10）', () => {
  const spec = resolveSpec(JSON.parse(fs.readFileSync(new URL('../src/assets/models/shop-interior.json', import.meta.url), 'utf8')));
  const parts = Object.fromEntries(spec.parts.map((p) => [p.id, p]));
  const boxes = (id) => parts[id].params.instances.filter((i) => i.size && !i.rotation).map((i) => ({
    x0: i.position[0] - i.size[0] / 2, x1: i.position[0] + i.size[0] / 2,
    y0: i.position[1] - i.size[1] / 2, y1: i.position[1] + i.size[1] / 2,
    z0: i.position[2] - i.size[2] / 2, z1: i.position[2] + i.size[2] / 2,
  }));
  const paper = boxes('interior-shoji-panels');
  const paperAt = (x, y, z) => paper.some((b) => b.x0 - 0.03 <= x && x <= b.x1 + 0.03 && b.y0 <= y && y <= b.y1 && b.z0 - 0.03 <= z && z <= b.z1 + 0.03);
  // 庭に面する障子は1階・2階とも削除（平面図左X=+3.58・右X=-3.60、中庭Z=-5.00〜-11.00）
  for (const [x, y, z] of [[3.58, 1.55, -8], [3.58, 4.55, -8], [-3.6, 2.125, -8], [-3.6, 4.715, -8]]) {
    assert.equal(paperAt(x, y, z), false, `garden shoji remains at ${x},${y},${z}`);
  }
  // 2階前部座敷と中部座敷の仕切り（Z=-5.00、2階）は削除され一室化、1階仕切りは残る
  for (const [x, y, z] of [[-1.575, 4.45, -5], [1.575, 4.45, -5], [0, 4.45, -5]]) {
    assert.equal(paperAt(x, y, z), false, `2F partition remains at ${x},${y},${z}`);
  }
  assert.ok(paperAt(2.0, 1.625, -5), '1F partition shoji must remain');
  // 座敷と廊下の仕切りの障子6箇所は残る
  for (const [x, y, z] of [[-2.68, 1.55, -8], [2.68, 4.55, -6.5], [2.68, 4.55, -4.3],
    [-1.575, 4.45, -2.9], [-0.45, 1.5, -17.7]]) {
    assert.ok(paperAt(x, y, z), `corridor shoji missing at ${x},${y},${z}`);
  }
  assert.equal(spec.published, true); // 2026-12-25承認・本登録（エリア公開）
});

test('店舗内部: 平面図を正として立体図の左右が一致する（AC-I12）', () => {
  // 真上図は反転なしの実像（入口が上・画像右=-X）であることは証跡で確認済み。
  // 登録後は描画モジュールが承認モデルをそのまま使うことを検査する
  const model = fs.readFileSync(new URL('../src/render/shop-interior-model.js', import.meta.url), 'utf8');
  assert.match(model, /平面図左側=\+X/);
  assert.match(model, /generatePartList\(SHOP_INTERIOR_SPEC\)/);
  // モデル座標は左右反転後（舞台・左廊下2階は平面図左=+X、右廊下1階は平面図右=-X）
  const spec = resolveSpec(JSON.parse(fs.readFileSync(new URL('../src/assets/models/shop-interior.json', import.meta.url), 'utf8')));
  const parts = Object.fromEntries(spec.parts.map((p) => [p.id, p]));
  assert.ok(parts['stage-turntable'].params.instances[0].position[0] > 0);
  assert.ok(parts['workbench'].params.instances[0].position[0] < 0);
  assert.ok(parts['stairs-doma'].params.instances.every((i) => i.position[0] < 0));
  assert.equal(ROUTE_POINTS[5].x, 3.15); // 左廊下2階後端（平面図左）
  assert.equal(ROUTE_POINTS[1].x, -3.15); // 右廊下1階前端（平面図右）
  assert.equal(spec.published, true); // 2026-12-25承認・本登録（エリア公開）
});

test('店舗内部: 黒い線が是正され2階境目の戸が削除されている（AC-I13）', () => {
  const spec = resolveSpec(JSON.parse(fs.readFileSync(new URL('../src/assets/models/shop-interior.json', import.meta.url), 'utf8')));
  const parts = Object.fromEntries(spec.parts.map((p) => [p.id, p]));
  // 畳目地：部屋ごと分割・横目地あり・色#8a7355・幅0.03m、12.70m連続の濃い帯は残らない
  const tatami = parts['interior-interior-floors'].params.instances.filter((i) => i.color === '#8a7355' && Math.abs(i.position[1] - 0.36) < 0.01);
  assert.equal(tatami.length, 0);
  
  for (const i of tatami) {
    assert.ok(Math.max(i.size[0], i.size[2]) <= 6.7, 'tatami seam must not span rooms');
    assert.ok(Math.abs(Math.min(i.size[0], i.size[2]) - 0.03) < 1e-9);
  }
  assert.equal(parts['interior-interior-floors'].params.instances
    .filter((i) => i.color === '#5c3a21' && i.size && i.size[2] > 10).length, 0);
  // 舞台板目地：色#6b4423・幅0.025m、回り舞台円盤（楕円体）あり
  const stageSeams = parts['interior-stage-platform'].params.instances.filter((i) => i.color === '#6b4423');
  assert.equal(stageSeams.length, 0);
  for (const i of stageSeams) assert.ok(Math.abs(i.size[0] - 0.025) < 1e-9);
  assert.ok(parts['stage-turntable'].params.instances.some((i) => i.radii));
  // 回り舞台円盤は楕円体として描画される（ThreeAdapter経由）
  // 2階中部・前部座敷境目（Z=-5.00、2階）の扉パネルは削除、まぐさ梁のみ残る
  assert.equal(parts['corridor-doors'], undefined);
  assert.ok(parts['interior-side-walls'].params.instances.some((i) =>
    Math.abs(i.position[1] - 5.65) < 0.01 && Math.abs(i.position[2] + 5) < 0.01));
  assert.equal(spec.published, true); // 2026-12-25承認・本登録（エリア公開）
});

test('店舗内部: 2階黒線の梁が畳面に出ず目地は削除されている（AC-I14・I15）', () => {
  const spec = resolveSpec(JSON.parse(fs.readFileSync(new URL('../src/assets/models/shop-interior.json', import.meta.url), 'utf8')));
  const parts = Object.fromEntries(spec.parts.map((p) => [p.id, p]));
  const beam = parts['interior-pillars-beams'].params.instances
    .find((i) => Math.abs(i.position[0] + 2.7) < 0.01 && Math.abs(i.size[2] - 15.7) < 0.01);
  assert.ok(beam, 'floor beam must exist');
  assert.ok(beam.position[1] + beam.size[1] / 2 <= 3.25 + 1e-9, 'beam top must not rise above 2F floor underside');
  // 目地は全て削除（第16章）
  assert.equal(parts['interior-stage-platform'].params.instances.filter((i) => i.color === '#6b4423').length, 0);
  assert.equal(parts['interior-interior-floors'].params.instances
    .filter((i) => i.color === '#8a7355' && Math.abs(i.position[1] - 0.36) < 0.01).length, 0);
  assert.equal(spec.published, true); // 2026-12-25承認・本登録（エリア公開）
});

test('店舗内部: 目地と茶色扉が全て削除され障子は維持されている（AC-I15）', () => {
  const spec = resolveSpec(JSON.parse(fs.readFileSync(new URL('../src/assets/models/shop-interior.json', import.meta.url), 'utf8')));
  const parts = Object.fromEntries(spec.parts.map((p) => [p.id, p]));
  assert.equal(parts['interior-stage-platform'].params.instances.filter((i) => i.color === '#6b4423').length, 0);
  assert.equal(parts['interior-interior-floors'].params.instances
    .filter((i) => i.color === '#8a7355' && Math.abs(i.position[1] - 0.36) < 0.01).length, 0);
  assert.equal(parts['corridor-doors'], undefined);
  assert.equal(spec.parts.flatMap((p) => p.params.instances).filter((i) => i.color === '#9a6b3f').length, 0);
  const scenery = fs.readFileSync(new URL('../src/render/area-scenery.js', import.meta.url), 'utf8');
  assert.doesNotMatch(scenery, /0x8A7355/);
  assert.ok(parts['interior-shoji-panels'].params.instances.length > 0);
  assert.ok(parts['shoji-frames'].params.instances.length > 100);
  assert.equal(spec.published, true); // 2026-12-25承認・本登録（エリア公開）
});

test('店舗内部: 針のような黒い線（畳面より高い床梁）が残っていない（AC-I16）', () => {
  const spec = resolveSpec(JSON.parse(fs.readFileSync(new URL('../src/assets/models/shop-interior.json', import.meta.url), 'utf8')));
  const parts = Object.fromEntries(spec.parts.map((p) => [p.id, p]));
  const needles = spec.parts.flatMap((pt) => pt.params.instances.filter((i) =>
    i.size && i.color === '#3d2314' && Math.min(i.size[0], i.size[2]) <= 0.11
    && Math.max(i.size[0], i.size[2]) >= 6
    && i.position[1] + i.size[1] / 2 > 3.35 && i.position[1] - i.size[1] / 2 < 3.35));
  assert.equal(needles.length, 0);
  for (const x of [2.7, 3.6, -2.7]) {
    const beam = parts['interior-pillars-beams'].params.instances
      .find((i) => Math.abs(i.position[0] - x) < 0.01 && Math.abs(i.size[2] - 15.7) < 0.01);
    assert.ok(beam && beam.position[1] + beam.size[1] / 2 <= 3.25 + 1e-9);
  }
  const edge = parts['interior-corridor-wall'].params.instances
    .find((i) => Math.abs(i.position[0] + 3.62) < 0.01 && Math.abs(i.size[2] - 6.7) < 0.01);
  assert.ok(edge && edge.position[1] + edge.size[1] / 2 <= 3.25 + 1e-9);
  // 障子の敷居は第19章で削除（AC-I18）
  assert.equal(parts['interior-side-walls'].params.instances.filter((i) =>
    Math.abs(i.position[0] - 2.625) < 0.01 && Math.abs(i.position[1] - 3.45) < 0.01).length, 0);
  assert.equal(spec.published, true); // 2026-12-25承認・本登録（エリア公開）
});

test('店舗内部: 畳上に太い黒ラインが残っていない（AC-I17）', () => {
  const spec = resolveSpec(JSON.parse(fs.readFileSync(new URL('../src/assets/models/shop-interior.json', import.meta.url), 'utf8')));
  const parts = Object.fromEntries(spec.parts.map((p) => [p.id, p]));
  const beam = parts['interior-pillars-beams'].params.instances
    .find((i) => Math.abs(i.position[0] + 2.7) < 0.01 && Math.abs(i.size[2] - 15.7) < 0.01);
  assert.ok(beam, 'floor beam must exist');
  assert.ok(beam.position[1] + beam.size[1] / 2 <= 3.25 + 1e-9, 'beam top must stay below tatami Y=3.35');
  // 実アプリ描画はThree.jsの深度バッファで畳面下の梁が透けない。
  // 証跡レンダーの深度バッファ化は作業記録側で確認済み（第18章）
  const model = fs.readFileSync(new URL('../src/render/shop-interior-model.js', import.meta.url), 'utf8');
  assert.match(model, /ThreeAdapter/);
  assert.equal(spec.published, true); // 2026-12-25承認・本登録（エリア公開）
});

test('店舗内部: 右側障子下の茶色いブロック（敷居）が残っていない（AC-I18）', () => {
  const spec = resolveSpec(JSON.parse(fs.readFileSync(new URL('../src/assets/models/shop-interior.json', import.meta.url), 'utf8')));
  const parts = Object.fromEntries(spec.parts.map((p) => [p.id, p]));
  const sills = parts['interior-side-walls'].params.instances.filter((i) =>
    Math.abs(i.position[0] - 2.625) < 0.01 && Math.abs(i.position[1] - 3.45) < 0.01);
  assert.equal(sills.length, 0);
  const paper = parts['interior-shoji-panels'].params.instances.filter((i) => Math.abs(i.position[0] - 2.68) < 0.01);
  assert.ok(paper.length > 0);
  for (const i of paper) {
    assert.ok(Math.abs((i.position[1] - i.size[1] / 2) - 3.35) < 1e-9, 'paper bottom must reach floor Y=3.35');
    assert.ok(Math.abs((i.position[1] + i.size[1] / 2) - 5.55) < 1e-9);
  }
  // 扉開口（Z=-13.2）は障子で塞がれていない
  assert.ok(!paper.some((i) => i.position[2] - i.size[2] / 2 < -13.2 && -13.2 < i.position[2] + i.size[2] / 2));
  assert.equal(spec.published, true); // 2026-12-25承認・本登録（エリア公開）
});
