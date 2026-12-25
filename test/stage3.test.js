// 本体実装第3段階（スケート／開拓／店舗エリアのゲーム本体）のテスト
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { judgeEntrance, judgeReturn, ENTRANCES } from '../src/areas/area-navigation.js';
import { KaitakuArea } from '../src/areas/kaitaku-area.js';
import { MusicBallAttraction } from '../src/areas/music-ball-attraction.js';
import { ShopArea, STAGE_PRESETS } from '../src/areas/shop-area.js';
import { CirculationWalker, TOPIC_ANCHORS, ROUTE_POINTS } from '../src/areas/circulation-walker.js';
import { judgeAcousticZone } from '../src/audio/acoustic-zones.js';
import { createApplication } from '../src/main.js';

test('入口判定: 未公開は入場停止、開発者確認モードで入場、未公開を時代理由より優先', () => {
  assert.equal(judgeEntrance({ areaId: 'shop', published: false, devEntry: false, year: 2026 }).allowed, false);
  assert.match(judgeEntrance({ areaId: 'shop', published: false, devEntry: false, year: 1800 }).message, /まだ公開されていません/);
  assert.equal(judgeEntrance({ areaId: 'shop', published: false, devEntry: true, year: 2026 }).allowed, true);
  const era = judgeEntrance({ areaId: 'shop', published: false, devEntry: true, year: 1800 });
  assert.equal(era.allowed, false);
  assert.match(era.message, /日本建築が無い/);
  // 橋／飛び石は全時代入場できる
  assert.equal(judgeEntrance({ areaId: 'kaitaku', published: false, devEntry: true, year: 1800 }).allowed, true);
  // 帰還は公開状態で止めない
  assert.equal(judgeReturn({ areaId: 'shop' }).allowed, true);
  assert.ok(ENTRANCES.shop.position && ENTRANCES.kaitaku.position);
});

test('開拓: 伐採→丸太1、製材→木材4、チェーンソーは伐採時間1/2、再伐採・再刈り無効', () => {
  const k = new KaitakuArea();
  assert.deepEqual(k.getState().tools, { axe: true, sickle: true, chainsaw: true, mower: false });
  const axe = k.fellTree('tree-a', 'axe');
  const saw = k.fellTree('tree-b', 'chainsaw');
  assert.equal(saw.durationSec, axe.durationSec / 2);
  assert.equal(k.fellTree('tree-a', 'chainsaw').success, false);
  assert.equal(k.getState().logs, 2);
  const milled = k.millLog();
  assert.equal(milled.wood, 4);
  assert.equal(milled.milledTotal, 4);
  assert.equal(k.mowCell(1.2, 3.8).success, true);
  assert.equal(k.mowCell(1.9, 3.1).success, false); // 同じ1m格子
});

test('開拓: 3段階判定は3条件AND（製材総数で判定し木材消費で段階は下がらない）', () => {
  const k = new KaitakuArea();
  for (let i = 0; i < 2; i++) { k.fellTree('t' + i, 'chainsaw'); k.millLog(); }
  assert.equal(k.getStage(), 1); // 草刈り未達
  for (let i = 0; i < 6; i++) k.mowCell(i, 0);
  assert.equal(k.getStage(), 2);
  assert.equal(k.createFarmPlot().success, true);
  assert.deepEqual(k.createFarmPlot().success, false);
  for (let i = 2; i < 5; i++) { k.fellTree('t' + i, 'chainsaw'); k.millLog(); }
  for (let i = 6; i < 20; i++) k.mowCell(i, 0);
  assert.equal(k.getStage(), 3); // 伐採5・草刈り20・製材総数20
  assert.equal(k.spendWood(20), true);
  assert.equal(k.getStage(), 3);
  assert.equal(k.advanceStage(), 3);
});

test('ミュージックボール筐体: 段階3未満・木材20未満は開始せず、成功時のみ木材20消費', () => {
  const k = new KaitakuArea();
  const ball = new MusicBallAttraction();
  assert.equal(ball.buildWithWood(k).success, false);
  for (let i = 0; i < 5; i++) { k.fellTree('t' + i, 'chainsaw'); k.millLog(); }
  for (let i = 0; i < 20; i++) k.mowCell(i, 0);
  assert.equal(k.getWood(), 20);
  const ok = ball.buildWithWood(k);
  assert.equal(ok.success, true);
  assert.equal(k.getWood(), 0);
  const ng = ball.buildWithWood(k);
  assert.equal(ng.success, false);
  assert.equal(ng.deficit, 20);
});

test('店舗: 楽器交換は木材10（不足時は交換せず不足分、成功時のみ消費）', () => {
  const k = new KaitakuArea();
  const shop = new ShopArea();
  assert.equal(shop.exchangeInstrument('acoustic_guitar').success, false); // 財布未接続
  shop.setWallet(k);
  k.harvestWood(9);
  const ng = shop.exchangeInstrument('acoustic_guitar');
  assert.equal(ng.success, false);
  assert.equal(ng.deficit, 1);
  k.harvestWood(1);
  assert.equal(shop.exchangeInstrument('acoustic_guitar').success, true);
  assert.equal(k.getWood(), 0);
  assert.equal(shop.getState().instrument, true);
});

test('店舗: 回り舞台6舞台と話題アンカー7対・承認一周経路55.40m', () => {
  assert.deepEqual(STAGE_PRESETS.map((s) => s.id),
    ['kodan', 'rakugo', 'classical', 'jazz', 'okinawa', 'rock']); // 2026-12-25承認: kabuki廃止・講談/落語分割
  const shop = new ShopArea();
  assert.equal(shop.switchStagePreset('jazz').success, true);
  assert.equal(shop.switchStagePreset('unknown').success, false);
  assert.equal(Object.keys(TOPIC_ANCHORS).length, 7);
  for (const pair of Object.values(TOPIC_ANCHORS)) {
    const d = Math.hypot(pair.male.x - pair.female.x, pair.male.z - pair.female.z);
    assert.ok(d >= 1.1 - 1e-9 || pair === TOPIC_ANCHORS.stage, `anchor separation ${d}`);
  }
  assert.equal(ROUTE_POINTS.length, 10);
  const w = new CirculationWalker();
  assert.ok(Math.abs(w.getState().routeLength - 55.40) < 1e-9, `route ${w.getState().routeLength}`);
  const p0 = w.positionAt(0);
  assert.deepEqual([p0.x, p0.z, p0.y], [1.65, -4.55, 0.60]); // 左右反転後（平面図左側=+X）
  // 2階区間（左廊下2階・前廊下）では床Yが3.35になる
  let maxY = 0;
  for (let d = 0; d < w.getState().routeLength; d += 0.2) maxY = Math.max(maxY, w.positionAt(d).y);
  assert.ok(maxY >= 3.35);
});

test('回遊リズム: 音符で進み休符で止まり、男女で位相がずれる', () => {
  const w = new CirculationWalker();
  assert.equal(w.rhythmDistanceAt(0), 0);
  assert.ok(w.rhythmDistanceAt(8) > 0);
  // 休符区間（パターン3拍目=1.0〜1.5秒）では距離が増えない
  assert.equal(w.rhythmDistanceAt(1.0), w.rhythmDistanceAt(1.5));
  const poses = w.getWalkerPoses(5);
  assert.notDeepEqual([poses.male.x, poses.male.z], [poses.female.x, poses.female.z]);
});

test('音響ゾーン: 店舗7ゾーンは承認平面の領域判定・1階2階共用', () => {
  const z = (x, y, zz) => judgeAcousticZone({ areaId: 'shop', position: { x, y, z: zz }, year: 2026 });
  assert.equal(z(0, 0, 1.65), 'nokisaki');
  assert.equal(z(0, 0, -0.2), 'doma');
  assert.equal(z(3.3, 0.66, -2.9), 'stage');
  assert.equal(z(0, 3.35, -8), 'zashiki'); // 2階でも同じゾーン
  assert.equal(z(4.5, 0, -8), 'courtyard');
  assert.equal(z(0, 3.35, -18.3), 'balcony');
  assert.equal(z(0, 0.35, -18.15), 'engawa_garden');
  assert.equal(judgeAcousticZone({ areaId: 'kaitaku' }), 'kaitaku');
});

test('状態の保存・復元と49クラス登録・全エリア未公開の維持', async () => {
  const k = new KaitakuArea();
  k.fellTree('t0', 'chainsaw'); k.millLog(); k.mowCell(0, 0);
  const saved = JSON.parse(JSON.stringify(k.getState()));
  const k2 = new KaitakuArea();
  k2.restoreState(saved);
  assert.equal(k2.getWood(), 4);
  assert.equal(k2.getState().milledTotal, 4);
  const app = createApplication({});
  assert.equal(app.classRegistry.list().length, 49);
  assert.ok(app.kaitakuArea && app.shopArea && app.circulationWalker);
  const reg = JSON.parse(await (await import('node:fs/promises')).readFile(
    new URL('../src/config/area-registry.json', import.meta.url), 'utf8'));
  assert.ok(reg.areas.every((a) => a.published === false));
});
