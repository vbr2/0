import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bootstrap } from '../src/main.js';
import { INTERFACES, assertImplements } from '../src/engine/contracts.js';

test('合成ルートが登録簿へ登録し、フォールバックで起動する', () => {
  const app = bootstrap();
  assert.ok(app.results.every((r) => r.ok));
  const ids = app.registry.list().map((e) => e.stableId);
  for (const id of ['engine.ClassRegistry', 'engine.EventBus', 'engine.RemoteCommandExecutor',
    'skate.SkateArea', 'kaitaku.KaitakuArea', 'shop.ShopArea',
    'timemachine.TimeMachineService', 'modeling.ModelingApp']) {
    assert.ok(ids.includes(id), id);
  }
  assert.equal(app.remoteCode.mode, 'builtin-fallback');
});

test('イベント発行と購読解除', () => {
  const app = bootstrap();
  const seen = [];
  const off = app.eventBus.subscribe('engine.class-registered', (e) => seen.push(e));
  app.eventBus.publish({ type: 'engine.class-registered', sourceStableId: 'engine.ClassRegistry', payload: { stableId: 'x.Y' } });
  off();
  app.eventBus.publish({ type: 'engine.class-registered', sourceStableId: 'engine.ClassRegistry', payload: {} });
  assert.equal(seen.length, 1);
  assert.equal(app.eventBus.publish({ type: 'Bad Type' }).ok, false);
});

test('遠隔コマンドは明示された能力と実装契約だけを実行する', () => {
  const app = bootstrap();
  assert.equal(app.executor.execute({ targetId: 'engine.GameEngine', operation: 'getSystemStatus' }).ok, true);
  assert.equal(app.executor.execute({ targetId: 'engine.GameEngine', operation: 'noSuchOperation' }).ok, false);
  // EventBus は開始停止契約を実装しない
  assert.equal(app.executor.execute({ targetId: 'engine.EventBus', operation: 'start' }).ok, false);
  assert.equal(app.executor.execute({ targetId: 'engine.GameEngine', operation: 'start' }).ok, true);
});

test('未公開エリアへは入場できない', () => {
  const app = bootstrap();
  assert.equal(app.areaManager.loadArea('skate').ok, false);
  const published = bootstrap({ publishedAreaIds: ['skate'] });
  assert.equal(published.areaManager.loadArea('skate').ok, true);
});

test('インターフェース9件と実装側の照合', () => {
  assert.equal(Object.keys(INTERFACES).length, 9);
  const app = bootstrap();
  assert.equal(assertImplements(app.areaManager, INTERFACES.AreaFactory).ok, true);
  assert.equal(assertImplements(app.registry.get('timemachine.TimeMachineService'), INTERFACES.YearProvider).ok, true);
  assert.equal(assertImplements(app.registry.get('timemachine.TimeMachineService'), INTERFACES.EraController).ok, true);
  assert.equal(assertImplements(app.registry.get('skate.IceSurfaceMonitor'), INTERFACES.DisplaySurface).ok, true);
  assert.equal(assertImplements(app.registry.get('modeling.ArtisanPresenter'), INTERFACES.CraftPresenter).ok, true);
  assert.equal(assertImplements(app.registry.get('modeling.ModelGeneratorClient'), INTERFACES.ModelGenerator).ok, true);
  assert.equal(assertImplements(app.registry.get('modeling.ModelValidationGate'), INTERFACES.ValidationGate).ok, true);
  assert.equal(assertImplements(app.registry.get('timemachine.AgingController'), INTERFACES.AgingEvaluator).ok, true);
  assert.equal(assertImplements(app.registry.get('timemachine.EncyclopediaManager'), INTERFACES.EncyclopediaRegistrar).ok, true);
});

test('設定JSONが読め、全エリア未公開である', () => {
  const areas = JSON.parse(readFileSync(new URL('../src/config/area-registry.json', import.meta.url), 'utf8'));
  assert.deepEqual(areas.map((a) => a.id), ['engine', 'modeling', 'skate', 'kaitaku', 'shop', 'timemachine']);
  assert.ok(areas.every((a) => a.published === false));
  for (const path of ['../src/config/engine-config.json', '../src/config/llm-settings.json',
    '../src/config/module-manifest.json', '../src/assets/manifests/models-manifest.json',
    '../src/assets/motions/intent-pose-map.json']) {
    JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
  }
});
