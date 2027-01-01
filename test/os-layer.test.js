// スマホ風OS層テスト。定義元: ゲームエンジン要件定義書「スマホ風OS層（要件）」章。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { IndexedDbStore, ENGINE_STORES } from '../src/engine/indexed-db-store.js';
import { OsSettingsStore, STANDARD_SCREEN, normalizeOsSettings } from '../src/os/os-settings.js';
import { CommonScreen, DISPLAY_SURFACES, OS_CAMERAS } from '../src/os/common-screen.js';
import { BootSequence, BOOT_PHASES } from '../src/os/boot-sequence.js';
import { StoneMenu, APP_STONES } from '../src/os/stone-menu.js';
import { ActionApproval, classifyAction } from '../src/os/action-approval.js';
import { CurlingMatch, computeCurlingScore } from '../src/os/curling-match.js';
import { CarTravel, travelAvailability, classifyMotion } from '../src/os/car-travel.js';
import { RelayClient } from '../src/os/relay-client.js';
import { OsLayer } from '../src/os/os-layer.js';

test('OS起動順序: 標準サイズ→並行初期化/モデリング進捗→指定サイズ配置→メニューカメラ', async () => {
  const store = new IndexedDbStore();
  const settings = new OsSettingsStore(store);
  await settings.load();
  await settings.save({ screenScalePercent: 88, aspectW: 4, aspectH: 3 });
  const screen = new CommonScreen(settings);
  const phases = [];
  const boot = new BootSequence({ screen, onPhase: (e) => phases.push(e.phase) });
  const order = [];
  const result = await boot.run({
    initTask: async (report) => { order.push('init-start'); report(50);
      await new Promise((r) => setTimeout(r, 20)); order.push('init-end'); },
    modelingTask: async (report) => { order.push('modeling-start'); report(40);
      await new Promise((r) => setTimeout(r, 5)); order.push('modeling-end'); },
  });
  // 並行実行: 両方が始まってから終わる
  assert.ok(order.indexOf('modeling-start') < order.indexOf('init-end'));
  assert.deepEqual(boot.history.map((h) => h.phase), [...BOOT_PHASES]);
  const standard = boot.history[0];
  assert.equal(standard.size.scalePercent, STANDARD_SCREEN.scalePercent);
  assert.equal(standard.cameraId, 'center-top');
  const placed = boot.history[2];
  assert.equal(placed.size.scalePercent, 88); // 指定サイズへ拡大縮小
  assert.equal(placed.size.aspectW, 4);
  assert.equal(boot.history[3].cameraId, 'menu-top');
  assert.equal(boot.history[3].firstScreen, 'menu-area');
  assert.equal(result.state.progress.overall, 100);
  assert.ok(phases.includes('progress'));
});

test('共通2D表示: 画面1つ・表示面3種・カーナビ基準拡大・タップ割り戻し・カメラ4か所', () => {
  const screen = new CommonScreen({ screenScalePercent: 76, aspectW: 3, aspectH: 4 });
  assert.deepEqual(Object.keys(DISPLAY_SURFACES).sort(),
    ['carnavi', 'rink-center', 'stage-wall']);
  assert.equal(DISPLAY_SURFACES.carnavi.scale, 1); // カーナビサイズ基準
  assert.ok(DISPLAY_SURFACES['rink-center'].scale > 1);
  assert.ok(DISPLAY_SURFACES['stage-wall'].scale > 1);
  // 縦横比は全表示面でそろう
  for (const id of Object.keys(DISPLAY_SURFACES)) {
    const size = screen.surfaceSize(id);
    assert.ok(Math.abs(size.width / size.height - 0.75) < 1e-9);
  }
  // タップ割り戻しは拡大率で割るだけ
  const logical = screen.mapTapToLogical('rink-center', { x: 320, y: 320 });
  assert.equal(logical.x, 100);
  assert.equal(logical.y, 100);
  assert.equal(logical.inside, true);
  const back = screen.mapLogicalToSurface('rink-center', logical);
  assert.equal(back.x, 320);
  // カメラ4か所、斜めなし。ハブ単体は真上2か所。
  assert.equal(Object.keys(OS_CAMERAS).length, 4);
  assert.equal(Object.values(OS_CAMERAS).filter((c) => c.hub).length, 2);
  assert.ok(Object.values(OS_CAMERAS).every((c) => c.tiltDeg === 0));
  assert.throws(() => screen.setCamera('diagonal'), /UNKNOWN_CAMERA/);
  // 画面は1つ: アプリ切替で中身だけ差し替わる
  screen.show('settings', { title: '設定' }, 'rink-center');
  screen.show('chat', { title: 'チャット' }, 'carnavi');
  assert.equal(screen.getState().appId, 'chat');
  assert.equal(screen.getState().cameraId, 'carnavi-front');
  assert.equal(screen.getState().style.shadow, 'none');
  assert.equal(screen.getState().style.cornerRadius, 0);
});

test('ストーンメニュー: ハウス1つ＋9個3×3・アイコン・静止・黄色バッジのみ', () => {
  const menu = new StoneMenu({ screen: new CommonScreen() });
  assert.equal(APP_STONES.length, 9);
  assert.equal(new Set(APP_STONES.map((s) => `${s.col},${s.row}`)).size, 9);
  assert.equal(APP_STONES.find((s) => s.id === 'settings').icon, 'gear');
  assert.equal(APP_STONES.find((s) => s.id === 'kaitaku').icon, 'chainsaw');
  assert.equal(APP_STONES.find((s) => s.id === 'timemachine').icon, 'car');
  assert.equal(menu.house().count, 1);
  assert.equal(menu.house().inMenuAreaOnly, true);
  const before = menu.stones().map((s) => `${s.position.x},${s.position.y}`).join('|');
  menu.setApprovalCount(2);
  const tap = menu.tapStone('settings');
  assert.equal(tap.ok, true);
  assert.equal(tap.stoneMoved, false); // 対戦以外で動かさない
  assert.equal(tap.cameraId, 'center-top');
  assert.equal(tap.flat, true);
  const after = menu.stones().map((s) => `${s.position.x},${s.position.y}`).join('|');
  assert.equal(before, after);
  const approval = menu.stones().find((s) => s.id === 'approval');
  assert.equal(approval.yellow, true);
  assert.equal(approval.badge, 2);
  assert.ok(menu.stones().every((s) => s.id === 'approval' || !s.yellow));
  // 対戦中は文字を消し、バッジも隠す
  menu.setInGame(true);
  assert.ok(menu.stones().every((s) => !s.labelVisible));
  assert.equal(menu.stones().find((s) => s.id === 'approval').badge, null);
  assert.equal(menu.tapHouse().ok, false);
  menu.setInGame(false);
  assert.equal(menu.tapHouse().entry, 'curling-match');
});

test('承認区分: 取り消せるか・外へ出るか・他者へ影響するか／禁止／登録済みのみ', async () => {
  assert.equal(classifyAction({ reversible: true }), 'auto');
  assert.equal(classifyAction({ reversible: false }), 'approval');
  assert.equal(classifyAction({ reversible: true, external: true }), 'approval');
  assert.equal(classifyAction({ reversible: true, affectsOthers: true }), 'approval');
  assert.equal(classifyAction({ sendsSecret: true }), 'forbidden');
  assert.equal(classifyAction({ bypassesApproval: true }), 'forbidden');
  assert.equal(classifyAction({ escalatesPrivilege: true }), 'forbidden');

  let count = 0;
  const approval = new ActionApproval({ onQueueChange: (n) => { count = n; } });
  approval.registerAction('local.show', { title: '表示', reversible: true,
    execute: async () => 'shown', undo: async () => {} });
  approval.registerAction('model.publish', { title: '公開', target: '完成モデル',
    summary: '本登録して公開', reversible: true, external: true,
    execute: async () => 'published', undo: async () => {} });
  approval.registerAction('secret.send', { sendsSecret: true, execute: async () => {} });

  // LLMは登録済みアクション選択のみ
  assert.equal((await approval.propose('arbitrary.code')).ok, false);
  assert.equal((await approval.propose('secret.send')).reason, 'forbidden');
  const auto = await approval.propose('local.show');
  assert.equal(auto.status, 'executed');
  const pending = await approval.propose('model.publish');
  assert.equal(pending.status, 'pending_approval');
  assert.equal(count, 1);
  const item = approval.pending()[0];
  assert.equal(item.target, '完成モデル');
  assert.equal(item.summary, '本登録して公開');
  assert.equal(item.undoable, true);
  // 却下は決定的に判定され実行されない
  assert.equal((await approval.decide(item.id, false)).status, 'rejected');
  assert.equal(approval.pendingCount, 0);
  // 承認で実行し、Undoできる
  const again = await approval.propose('model.publish');
  const decided = await approval.decide(again.approvalId, true);
  assert.equal(decided.status, 'executed');
  assert.equal((await approval.undo(decided.executionId)).status, 'undone');
  // まとめ承認と失効付き事前許可
  await approval.propose('model.publish');
  await approval.propose('model.publish');
  assert.equal((await approval.decideAll(true)).decided, 2);
  let now = 1000;
  const timed = new ActionApproval({ now: () => now });
  timed.registerAction('model.publish', { external: true, reversible: true,
    execute: async () => {}, undo: async () => {} });
  timed.preapprove('model.publish', 500);
  assert.equal((await timed.propose('model.publish')).status, 'executed');
  now = 2000; // 失効後は承認必須へ戻る
  assert.equal((await timed.propose('model.publish')).status, 'pending_approval');
});

test('設定: IndexedDB保存・再読込保持・localStorage不使用', async () => {
  assert.ok(ENGINE_STORES.includes('os_state'));
  const store = new IndexedDbStore();
  const settings = new OsSettingsStore(store);
  await settings.load();
  await settings.save({ screenScalePercent: 64, aspectW: 5, aspectH: 3,
    notes: { settings: 'C5' } });
  const reloaded = new OsSettingsStore(store);
  const loaded = await reloaded.load();
  assert.equal(loaded.screenScalePercent, 64);
  assert.equal(loaded.aspectW, 5);
  assert.equal(loaded.notes.settings, 'C5');
  // 不正値は正規化される
  const normalized = normalizeOsSettings({ screenScalePercent: 999, notes: { x: 'ZZ' } });
  assert.equal(normalized.screenScalePercent, 96);
  assert.equal(normalized.notes.x, undefined);
  for (const file of ['os-settings.js', 'os-layer.js', 'os-ui.js', 'common-screen.js']) {
    const src = readFileSync(new URL(`../src/os/${file}`, import.meta.url), 'utf8');
    assert.ok(!/localStorage\s*[.\[]/.test(src), file); // 実使用なし（言及コメントは可）
  }
});

test('カーリング対戦: 3〜5個・Rapier反発・衝突音符・得点・AI完走・文字消去', async () => {
  assert.deepEqual(computeCurlingScore([
    { team: 'red', x: 0, z: -4 }, { team: 'red', x: 0.5, z: -4 },
    { team: 'blue', x: 1.5, z: -4 },
  ]), { red: 2, blue: 0, winner: 'red' });

  const notes = [];
  const match = new CurlingMatch({ notes: ['C4', 'D4', 'E4', 'F4'],
    onCollisionNote: (note, gain) => notes.push({ note, gain }) });
  assert.equal((await match.start('ai', 2)).ok, false);
  assert.equal((await match.start('ai', 6)).ok, false);
  assert.equal((await match.start('ai', 3)).ok, true);
  assert.equal(match.getState().labelsVisible, false); // 対戦中は文字を消す
  let guard = 0;
  while (!match.getState().over && guard < 20) {
    guard += 1;
    const state = match.getState();
    if (state.turn === 'red') {
      // ハウス中心を狙う（減衰に見合う初速）
      match.throwCurrent(0, -2.45);
    } else {
      match.aiThrow();
    }
    match.runUntilSettled();
  }
  const final = match.getState();
  assert.equal(final.over, true);
  assert.deepEqual(final.thrown, { red: 3, blue: 3 });
  assert.ok(final.score);
  assert.ok(final.stones.every((s) => Number.isFinite(s.x) && Number.isFinite(s.z)));
  // 衝突が起きた場合は両ストーンの音符が相対速度比例の音量で鳴る
  for (const collision of final.collisions) {
    assert.equal(collision.notes.length, 2);
    assert.ok(collision.gain > 0 && collision.gain <= 0.6);
  }
  assert.equal(notes.length, final.collisions.length * 2);
  // 再戦とメニュー復帰
  assert.equal((await match.rematch()).ok, true);
  const ended = match.endToMenu();
  assert.equal(ended.labelsVisible, true);
  assert.equal(ended.cameraId, 'menu-top');
});

test('カーリング2人対戦: 交互投球で完走する', async () => {
  const match = new CurlingMatch({});
  await match.start('2p', 3);
  let guard = 0;
  while (!match.getState().over && guard < 20) {
    guard += 1;
    match.throwCurrent(0.05, -2.4);
    match.runUntilSettled();
  }
  assert.equal(match.getState().over, true);
  assert.deepEqual(match.getState().thrown, { red: 3, blue: 3 });
});

test('スポーツカー往来: 時代別可否・車位置保持・経路到着としきい値区別・カーナビ', () => {
  assert.equal(travelAvailability(2026).car, true);
  assert.equal(travelAvailability(1999).car, true);
  assert.equal(travelAvailability(1998).car, false);
  assert.equal(travelAvailability(1960).car, false);
  assert.equal(travelAvailability(1959).road, false);
  assert.ok(travelAvailability(1980).walk);

  const travel = new CarTravel({ year: 2026 });
  const arrived = travel.travel('kaitaku', { byCar: true });
  assert.equal(arrived.mode, 'car');
  assert.equal(travel.carAreaId, 'kaitaku'); // 車の現在位置を保持
  assert.equal(travel.travel('skate', { byCar: true }).mode, 'car');
  // 橋なし時代は徒歩のみで車は出発側に残る
  travel.setYear(1980);
  const walked = travel.travel('kaitaku', { byCar: true });
  assert.equal(walked.mode, 'walk');
  assert.equal(walked.carLeftBehind, true);
  assert.equal(travel.carAreaId, 'skate');
  // 車が反対側にあるときは車で戻れない
  travel.setYear(2026);
  assert.equal(travel.travel('skate', { byCar: true }).reason, 'car_not_here');
  // 速度しきい値: 超過で時代移動、未満は往来のみ
  assert.equal(classifyMotion(0.4).eraMovement, false);
  assert.equal(classifyMotion(0.4).nearThreshold, true);
  assert.equal(classifyMotion(0.5).eraMovement, true);
  travel.setSpeed(0.4);
  const navi = travel.carnavi();
  assert.equal(navi.yearLabel, '西暦2026年');
  assert.equal(navi.carTravelAvailable, true);
  assert.ok(navi.thresholdApproach > 0.7 && navi.thresholdApproach < 1);
  assert.equal(navi.surfaceId, 'carnavi');
});

test('自前中継: 未ログイン不送信・キー非保持・直接接続なし', async () => {
  let fetchCalls = 0;
  const fetchImpl = async () => { fetchCalls += 1;
    return { ok: true, status: 200, json: async () => ({ reply: 'ok' }) }; };
  const noLogin = new RelayClient({ endpoint: 'https://example.invalid/gas', fetchImpl });
  const refused = await noLogin.send('llm', { prompt: 'hi', apiKey: 'secret' });
  assert.equal(refused.ok, false);
  assert.equal(refused.reason, 'login_required');
  assert.equal(refused.sent, false);
  assert.equal(fetchCalls, 0); // 未ログインでは何も送らない
  const unconfigured = new RelayClient({ fetchImpl });
  assert.equal((await unconfigured.send('llm', {})).reason, 'relay_not_configured');
  const loggedIn = new RelayClient({ endpoint: 'https://example.invalid/gas',
    fetchImpl, idTokenProvider: async () => 'id-token' });
  const request = loggedIn.buildRequest('llm',
    { prompt: 'hi', apiKey: 'secret', nested: { secret: 'x' } }, 'id-token');
  assert.ok(!request.body.includes('secret'));
  assert.equal(request.headers.Authorization, 'Bearer id-token');
  assert.equal((await loggedIn.send('llm', { prompt: 'hi' })).ok, true);
  assert.equal(loggedIn.getState().directConnection, false);
  assert.equal(loggedIn.getState().apiKeyInBrowser, false);
});

test('OS層統合: 氷面・職人・LLMセットアップを共通画面へ、完成モデル出現と承認', async () => {
  const os = new OsLayer({ store: new IndexedDbStore(), year: 2026 });
  await os.loadSettings();
  os.showIceMessage('案内です');
  assert.equal(os.screen.getState().surfaceId, 'rink-center');
  os.showArtisanDialog({ state: 'working' });
  assert.equal(os.screen.getState().appId, 'modeling');
  os.showLlmSetup({});
  assert.equal(os.screen.getState().appId, 'chat');
  const presented = await os.presentCompletedModel({ id: 'm1', name: '完成モデル' });
  assert.equal(presented.model.appearedAtCenter, true);
  assert.equal(presented.proposal.status, 'pending_approval');
  assert.equal(os.menu.approvalCount, 1); // 黄色ストーンのバッジ件数
  const item = os.approval.pending()[0];
  assert.equal((await os.approval.decide(item.id, true)).status, 'executed');
  assert.equal(os.menu.approvalCount, 0);
  const state = os.getState();
  assert.equal(state.relay.loginRequired, true);
  assert.equal(state.carTravel.carnavi.year, 2026);
});

test('OS層カーリング再戦: 対戦中のまま開始し直せる', async () => {
  const os = new OsLayer({ store: new IndexedDbStore() });
  assert.equal((await os.startCurling('ai', 3)).ok, true);
  assert.equal(os.menu.inGame, true);
  os.curling.throwCurrent(0, -2.45);
  os.curling.runUntilSettled();
  const rematch = await os.startCurling('ai', 3);
  assert.equal(rematch.ok, true);
  assert.deepEqual(os.curling.getState().thrown, { red: 0, blue: 0 });
  os.endCurlingToMenu();
  assert.equal(os.menu.inGame, false);
});
