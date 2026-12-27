// 本体実装第4段階（タイムマシン）のテスト
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  yearRateForSpeed, classifySpeedBand, clampYear, formatYear, judgeEraChange,
} from '../src/time-machine/time-travel-rules.js';
import { VehicleController } from '../src/time-machine/vehicle-controller.js';
import { TimeMachineService } from '../src/time-machine/time-machine-service.js';
import { projectEra, eraForYear, DEFAULT_ERAS, DEFAULT_ERA_OBJECTS } from '../src/time-machine/era-projector.js';
import { AgingController } from '../src/time-machine/aging-controller.js';
import { EncyclopediaManager, DEFAULT_ENCYCLOPEDIA_ENTRIES } from '../src/time-machine/encyclopedia-manager.js';
import { judgeEntrance } from '../src/areas/area-navigation.js';
import { createApplication } from '../src/main.js';

test('速度しきい値: 滞留0.5未満・緩速0.5以上5.0未満は1年/秒・高速5.0以上は上限50年/秒（境界は未満／以上）', () => {
  assert.equal(yearRateForSpeed(0), 0);
  assert.equal(yearRateForSpeed(0.49), 0);
  assert.equal(yearRateForSpeed(-0.49), 0);
  assert.equal(yearRateForSpeed(0.5), 1);
  assert.equal(yearRateForSpeed(4.99), 1);
  assert.equal(yearRateForSpeed(-2), -1);
  assert.ok(yearRateForSpeed(5.0) >= 1);
  assert.equal(yearRateForSpeed(15), 50);
  assert.equal(yearRateForSpeed(-15), -50);
  assert.equal(yearRateForSpeed(100), 50);
  assert.equal(classifySpeedBand(0.49), 'dwell');
  assert.equal(classifySpeedBand(0.5), 'slow');
  assert.equal(classifySpeedBand(5.0), 'high');
});

test('到達範囲は紀元前3000年〜西暦3000年でクランプし、表示は紀元前／西暦', () => {
  assert.equal(clampYear(-5000), -3000);
  assert.equal(clampYear(5000), 3000);
  assert.equal(formatYear(-500), '紀元前500年');
  assert.equal(formatYear(2026), '西暦2026年');
});

test('車両走行: 加速・減速・停止、道路両端の転回で向きが変わる', () => {
  const v = new VehicleController();
  assert.equal(v.getState().position.z, 25.5); // 中心線Z=+24.0の東向き車線
  for (let i = 0; i < 50; i++) v.update(0.1, { throttle: 1 });
  assert.ok(v.speed > 5);
  for (let i = 0; i < 100; i++) v.update(0.1, { brake: true });
  assert.equal(v.speed, 0);
  // 橋あり時代は東側取付道路東端X=196の転回部で向きが変わる
  v.x = 195.9; v.speed = 15; v.direction = 1;
  v.update(0.1, {});
  assert.equal(v.direction, -1);
  assert.ok(v.x <= 196);
});

test('解錠判定: LLM未完了は時代変更不可、LLM完了のみ解錠、現在への帰還は止めない（2026-12-27 全エリア公開）', () => {
  assert.equal(judgeEraChange({ llmReady: false, currentYear: 2026, targetYear: 1800 }).allowed, false);
  assert.equal(judgeEraChange({ llmReady: false, currentYear: 2026, targetYear: 1800 }).allowed, false); // 確認用解錠なし
  assert.equal(judgeEraChange({ llmReady: true, currentYear: 2026, targetYear: 1800 }).allowed, true);
  assert.equal(judgeEraChange({ llmReady: false, currentYear: 1800, targetYear: 2026 }).allowed, true);
});

test('未解錠では走行しても西暦が進まず、解錠後は速度連動で進む', () => {
  const tm = new TimeMachineService(null, 2026);
  for (let i = 0; i < 50; i++) tm.updateLocalVehicle({ throttle: 1 }, 0.1);
  assert.equal(tm.getCurrentYear(), 2026);
  tm.setUnlockState({ llmReady: true });
  for (let i = 0; i < 50; i++) tm.updateLocalVehicle({ throttle: 1 }, 0.1);
  assert.ok(tm.getCurrentYear() > 2026);
});

test('目標年指定: 自動制御で到達し減速停止、0.6秒フェード、紀元前へも到達できる', () => {
  const tm = new TimeMachineService(null, 2026);
  tm.setUnlockState({ llmReady: true });
  assert.equal(tm.setTargetYear(1800).ok, true);
  for (let i = 0; i < 3000 && tm.getVehicleState().targetYear != null; i++) {
    tm.updateLocalVehicle({}, 0.1);
  }
  assert.equal(tm.getCurrentYear(), 1800);
  assert.equal(tm.getVehicleState().speedMps, 0);
  assert.ok(tm.getVehicleState().fadeRemainingSec > 0);
  assert.ok(tm.getVehicleState().fadeRemainingSec <= 0.6);
  tm.setTargetYear(-500);
  for (let i = 0; i < 5000 && tm.getVehicleState().targetYear != null; i++) {
    tm.updateLocalVehicle({}, 0.1);
  }
  assert.equal(tm.getCurrentYear(), -500);
  // 未解錠でも現在への帰還は止めない
  tm.setUnlockState({ llmReady: false });
  assert.equal(tm.returnToPresent().ok, true);
  for (let i = 0; i < 5000 && tm.getVehicleState().targetYear != null; i++) {
    tm.updateLocalVehicle({}, 0.1);
  }
  assert.equal(tm.getCurrentYear(), 2026);
});

test('時代投影: 作成前・消滅以降は配置せず、橋なし時代は飛び石、日本建築なし時代は店舗入場停止', () => {
  const past = projectEra(1800);
  assert.equal(past.hasJapaneseBuilding, false);
  assert.equal(past.kaitakuEntrance, 'stepping-stones');
  assert.equal(judgeEntrance({ areaId: 'shop', published: true, year: 1800 }).allowed, false);
  assert.equal(judgeEntrance({ areaId: 'kaitaku', published: true, year: 1800 }).allowed, true);
  const present = projectEra(2026);
  assert.equal(present.hasJapaneseBuilding, true);
  assert.equal(present.kaitakuEntrance, 'bridge');
  assert.ok(present.visibleIds.includes('symbol-tree'));
  assert.equal(projectEra(1979).visibleIds.includes('symbol-tree'), false);
  // 公式動物の時代出現は廃止（2026-12-27）: どの時代にも動物オブジェクトは無い
  assert.equal(DEFAULT_ERA_OBJECTS.some((o) => o.kind === 'animal'), false);
  for (const y of [-2500, 1600, 2026, 2200]) {
    assert.deepEqual(projectEra(y).animals, []);
  }
  // 消滅年以降は配置しない（一般規則の境界）
  const gone = { id: 'gone-x', label: '消滅した建物', areaId: 'skate', kind: 'building', createdYear: 1500, disappearedYear: 1682 };
  assert.ok(projectEra(1600, { objects: [gone] }).visibleIds.includes('gone-x'));
  assert.equal(projectEra(1682, { objects: [gone] }).visibleIds.includes('gone-x'), false);
  assert.ok(projectEra(2200).visibleIds.includes('future-tower'));
  assert.equal(eraForYear(1700).id, 'edo');
});

test('経年変化: 作成前は非表示、木は苗から大木へ、色あせが進む', () => {
  const aging = new AgingController();
  assert.equal(aging.evaluateVisualAging({ createdYear: 1980, kind: 'tree' }, 1979).visible, false);
  const young = aging.evaluateVisualAging({ createdYear: 1980, kind: 'tree' }, 1985);
  const old = aging.evaluateVisualAging({ createdYear: 1980, kind: 'tree' }, 2050);
  assert.ok(young.scaleFactor < old.scaleFactor);
  assert.ok(young.colorFade < old.colorFade);
  assert.equal(aging.evaluateVisualAging({ createdYear: 1900, disappearedYear: 1950 }, 1950).visible, false);
});

test('図鑑: 5区分で登録し、時代・場所・別で検索でき、保存復元できる（同期対象外）', () => {
  const enc = new EncyclopediaManager();
  // 公式動物の図鑑定義は廃止（2026-12-27）。出会った建物等と作成モデルを登録する
  assert.deepEqual(DEFAULT_ENCYCLOPEDIA_ENTRIES.map((e) => e.id),
    ['symbol-tree', 'music-ball-housing', 'japanese-building', 'shimanami-strait', 'bridge', 'skate-road']);
  enc.registerEntry('symbol-tree', { recordKind: 'encountered', year: 2026, areaId: 'skate' });
  enc.registerEntry('music-ball-housing', { recordKind: 'created', year: 2026, areaId: 'kaitaku', creator: 'プレイヤー' });
  const tree = enc.getEntry('symbol-tree');
  assert.ok(tree.name && tree.createdYear === 1980 && tree.disappearedYear === null
    && tree.creator && tree.areaId === 'skate' && tree.recordKind === 'encountered');
  assert.equal(enc.listEntries({ areaId: 'kaitaku' }).length, 1);
  assert.equal(enc.listEntries({ recordKind: 'created' }).length, 1);
  assert.equal(enc.listEntries({ eraId: 'edo' }).length, 0);
  assert.equal(enc.listEntries({ eraId: 'modern' }).length, 2);
  assert.equal(enc.listEntries({ year: 1990 }).length, 1);
  const enc2 = new EncyclopediaManager();
  enc2.restore(enc.serialize());
  assert.equal(enc2.listEntries().length, 2);
});

test('P2P同期は現在西暦のみ（車両位置・速度・図鑑を含めない）', () => {
  const tm = new TimeMachineService(null, 1900);
  assert.deepEqual(Object.keys(tm.getSyncState()), ['currentYear']);
  const tm2 = new TimeMachineService(null, 2026);
  assert.equal(tm2.applySyncState(tm.getSyncState()), true);
  assert.equal(tm2.getCurrentYear(), 1900);
});

test('eras.json / encyclopedia.json がモジュール既定値と一致する', () => {
  const eras = JSON.parse(readFileSync(new URL('../src/assets/time-machine/eras.json', import.meta.url), 'utf8'));
  assert.deepEqual(eras.eras, DEFAULT_ERAS);
  assert.deepEqual(eras.objects, DEFAULT_ERA_OBJECTS);
  const enc = JSON.parse(readFileSync(new URL('../src/assets/time-machine/encyclopedia.json', import.meta.url), 'utf8'));
  assert.deepEqual(enc.entries, DEFAULT_ENCYCLOPEDIA_ENTRIES);
});

test('合成ルート: 49クラス不変でタイムマシン3クラスへ到達できる', () => {
  const app = createApplication({});
  assert.equal(app.classRegistry.list().length, 49);
  assert.ok(app.timeMachineService && app.agingController && app.encyclopediaManager);
  assert.equal(app.timeMachineService.getCurrentYear(), 2026);
});
