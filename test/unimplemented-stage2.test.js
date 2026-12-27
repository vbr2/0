// 段階2「配線基盤」回帰テスト（2026-12-27）
// MotionPlayer定義・楽譜読込／MusicXML発音一体駆動／MIDI腱ターゲットと
// 音階伸縮適用／意図ID定型動作再生／職人再開・表示面。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TendonMatrix } from '../src/avatar/tendon-matrix.js';
import { MotionPlayer } from '../src/avatar/motion-player.js';
import { loadMotionAssets, scoreEntriesFromDefinitions } from '../src/avatar/motion-assets.js';
import { InputMidiManager, pitchBandForMidi, effectiveScale } from '../src/engine/input-midi-manager.js';
import { ArtisanPresenter, ARTISAN_PAUSE_MESSAGE, ARTISAN_RESUME_MESSAGE } from '../src/modeling/artisan-presenter.js';
import { IceSurfaceMonitor } from '../src/areas/ice-surface-monitor.js';
import { SpatialAudioEngine } from '../src/audio/spatial-audio-engine.js';
import { createApplication } from '../src/main.js';

const defs = JSON.parse(readFileSync(new URL('../src/assets/motions/intent-pose-map.json', import.meta.url), 'utf8'));

function fsFetch(path) {
  const file = new URL(`../${path.replace(/^\.\//, '')}`, import.meta.url);
  try {
    const body = readFileSync(file, 'utf8');
    return Promise.resolve({
      ok: true, status: 200,
      json: async () => JSON.parse(body),
      text: async () => body,
    });
  } catch {
    return Promise.resolve({ ok: false, status: 404, json: async () => ({}), text: async () => '' });
  }
}

test('S2-01 定義・楽譜35件を読み込み意図IDが再生できる（TI-E09-01/TI-S32-01）', async () => {
  assert.equal(scoreEntriesFromDefinitions(defs).length, 35);
  const male = new MotionPlayer(new TendonMatrix(), null, { variant: 'male' });
  const female = new MotionPlayer(new TendonMatrix(), null, { variant: 'female' });
  const result = await loadMotionAssets([male, female], fsFetch);
  assert.equal(result.ok, true, JSON.stringify(result.failed));
  assert.equal(result.scoreCount, 35);
  assert.equal(result.poseCount, 70);
  for (const id of ['glide_deep', 'ice_dance_step', 'spin_high', 'jump_arc']) {
    assert.equal(male.playByIntent(id), true, id);
    assert.equal(male.getState().currentClip, id);
  }
  assert.equal(male.playByIntent('tea_serve', 1.0, 'male'), true);
  assert.equal(female.playByIntent('tea_serve', 1.0, 'female'), true);
  assert.equal(male.playByIntent('bow'), false, '旧意図は全体版フォールバックなし');
  assert.equal(male.playByIntent('unknown-intent'), false);
});

test('S2-02 読込完了前の意図は保留し完了後に再生する（TI-S-I06保留機構）', async () => {
  const mp = new MotionPlayer(new TendonMatrix(), null, { variant: 'male' });
  assert.equal(mp.playByIntent('tea_serve', 1.0, 'male'), true);
  assert.equal(mp.getLoadState().pendingCount, 1);
  await loadMotionAssets([mp], fsFetch);
  assert.equal(mp.getLoadState().pendingCount, 0);
  assert.equal(mp.getState().currentClip, 'tea_serve');
});

test('S2-03 MusicXML発音一体駆動: playAudio有効・非休符・音高ありのみ発音（TI-E19-01）', async () => {
  const calls = [];
  const sink = {
    noteOn: (ch, midi) => calls.push(['on', ch, midi]),
    noteOff: (ch, midi) => calls.push(['off', ch, midi]),
  };
  const mp = new MotionPlayer(new TendonMatrix(), null, { audioSink: sink });
  await loadMotionAssets([mp], fsFetch);
  // 登録済み意図はplayAudio=false: 発音しない
  mp.playByIntent('glide_deep');
  mp.update(1.0);
  assert.deepEqual(calls, []);
  // playAudio=trueのタイムライン: 同一イベントで発音、休符で停止
  const events = [
    { timeSec: 0, durationSec: 1, midi: 60, poseName: 'glide_low', isRest: false },
    { timeSec: 1, durationSec: 1, midi: null, poseName: null, isRest: true },
    { timeSec: 2, durationSec: 1, midi: 64, poseName: 'glide_curve', isRest: false },
  ];
  mp.playTimeline('test-score', events, { playAudio: true });
  mp.update(1.0);
  mp.update(1.0);
  mp.stop();
  assert.deepEqual(calls, [['on', 15, 60], ['off', 15, 60], ['on', 15, 64], ['off', 15, 64]]);
});

test('S2-04 腱ターゲット2体登録・解除とscale復帰（TI-E27-01/02/03）', () => {
  const mgr = new InputMidiManager(null);
  const a = [], b = [];
  const targetA = (s, active) => a.push([s, active]);
  const targetB = (s, active) => b.push([s, active]);
  mgr.registerTendonTarget(targetA);
  mgr.registerTendonTarget(targetB);
  assert.equal(mgr.getState().tendonTargetCount, 2);
  mgr.handleMidiBytes([0x90, 64, 100], 1000);
  assert.equal(mgr.getTendonScale(), 1.2);
  assert.deepEqual(a.at(-1), [1.2, true]);
  assert.deepEqual(b.at(-1), [1.2, true]);
  mgr.handleMidiBytes([0xb0, 11, 64], 1030);
  assert.equal(mgr.getTendonScale(), effectiveScale(64, 64));
  mgr.handleMidiBytes([0x80, 64, 0], 2000);
  assert.equal(mgr.getTendonScale(), 1.0, '全離鍵で1.0復帰');
  mgr.handleMidiBytes([0x90, 72, 100], 3000);
  mgr.handleMidiBytes([0xb0, 123, 0], 3100);
  assert.equal(mgr.getTendonScale(), 1.0, 'CC123で即時1.0復帰');
  mgr.handleMidiBytes([0x90, 72, 100], 4000);
  mgr.disconnect();
  assert.equal(mgr.getTendonScale(), 1.0, '切断で1.0復帰');
  assert.equal(mgr.getState().lastCc11Channel, null, '切断後CC11未受信へ戻る');
  mgr.handleMidiBytes([0x90, 72, 100], 5000);
  mgr.unregisterTendonTarget(targetA);
  mgr.unregisterTendonTarget(targetB);
  assert.equal(mgr.getTendonScale(), 1.0, '解除で1.0復帰');
  assert.equal(mgr.getState().tendonTargetCount, 0);
});

test('S2-05 音高省略時の参照順とNoteOff再計算（TI-E25-01）', () => {
  const mgr = new InputMidiManager(null);
  assert.equal(mgr.referenceMidiForChannel(0), 60, '未発音時は60');
  mgr.handleMidiBytes([0x90, 64, 100], 1000);
  mgr.handleMidiBytes([0x90, 67, 100], 1100);
  assert.equal(mgr.referenceMidiForChannel(0), 67, '保持中最新');
  mgr.handleMidiBytes([0x80, 67, 0], 1200);
  assert.equal(mgr.getTendonScale(), effectiveScale(64, 127), '残存最新で再計算');
  mgr.handleMidiBytes([0x80, 64, 0], 1300);
  assert.equal(mgr.getTendonScale(), 1.0);
  assert.equal(mgr.referenceMidiForChannel(0), 67, '直近ノートを参照');
  mgr.handleMidiBytes([0xb0, 11, 127], 1400);
  assert.equal(mgr.getTendonScale(), effectiveScale(67, 127), 'CC11は直近ノート基準');
});

test('S2-06 ライブMIDI倍率はMusicXML倍率へ置換し停止後復帰（TI-E27-03③）', async () => {
  const mp = new MotionPlayer(new TendonMatrix(), null, { variant: 'male' });
  await loadMotionAssets([mp], fsFetch);
  mp.playByIntent('glide_deep');
  const musicScale = mp.getState().scaleFactor;
  mp.applyTendonScale(0.5, true);
  assert.equal(mp.getState().liveScale, 0.5);
  assert.equal(mp.getState().effectiveScale, 0.5, '置換（非乗算）');
  mp.applyTendonScale(1.0, false);
  assert.equal(mp.getState().liveScale, null);
  mp.update(0.1);
  assert.notEqual(mp.getState().scaleFactor, 0.5, 'MusicXML側倍率へ復帰');
  assert.ok(musicScale > 0);
});

test('S2-07 音高帯境界とjump_arc選択規則の前提（TI-S11-01）', () => {
  assert.equal(pitchBandForMidi(54).intentId, 'glide_deep');
  assert.equal(pitchBandForMidi(55).intentId, 'ice_dance_step');
  assert.equal(pitchBandForMidi(71).intentId, 'ice_dance_step');
  assert.equal(pitchBandForMidi(72).band, 'high');
});

test('S2-08 職人一時停止・再開と表示面（TI-M-IT07/TI-K32-01/TI-TM-I16）', () => {
  const events = [];
  const bus = { publish: (e) => events.push(e) };
  const artisan = new ArtisanPresenter(bus);
  artisan.start();
  artisan.startCrafting({});
  artisan.onPerformanceStateChanged(true, 'NOTE_ON');
  assert.equal(artisan.getState().state, 'paused');
  assert.equal(artisan.getState().pauseMessage, ARTISAN_PAUSE_MESSAGE);
  assert.equal(artisan.getState().displaySurface, 'ice');
  artisan.onPerformanceStateChanged(false, 'SILENCE_TIMEOUT');
  assert.equal(artisan.getState().state, 'crafting', '無音判定で再開');
  assert.equal(artisan.getState().message, ARTISAN_RESUME_MESSAGE);
  artisan.setArea('shop');
  assert.equal(artisan.getState().displaySurface, 'speech');
  assert.ok(events.some((e) => e.type === 'modeling.crafting-resumed' && e.message === ARTISAN_RESUME_MESSAGE));
});

test('S2-09 氷面モニター文字表示状態（TI-S30-01）', () => {
  const events = [];
  const monitor = new IceSurfaceMonitor({ publish: (e) => events.push(e) });
  monitor.showMessage(ARTISAN_PAUSE_MESSAGE);
  assert.equal(monitor.getState().message, ARTISAN_PAUSE_MESSAGE);
  assert.equal(events.at(-1).message, ARTISAN_PAUSE_MESSAGE);
  monitor.clear();
  assert.equal(monitor.getState().message, null);
});

test('S2-10 空間音響の省略時既定値（TI-E18-01）', () => {
  const engine = new SpatialAudioEngine(null, null);
  assert.deepEqual(engine.getZoneParams(), {
    lpHz: 18000, hpHz: 20, wet: 0.0, dry: 1.0, rt60: 0.8, delayMs: 0, delayFb: 0.0,
  });
});

test('S2-11 合成ルート配線: 男女MotionPlayer・腱ターゲット・音響シンク', async () => {
  const app = createApplication({});
  assert.equal(app.classRegistry.list().length, 49);
  assert.equal(app.inputMidiManager.getState().tendonTargetCount, 2);
  const result = await loadMotionAssets([app.motionPlayer, app.motionPlayerFemale], fsFetch);
  assert.equal(result.scoreCount, 35);
  app.inputMidiManager.handleMidiBytes([0x90, 64, 100], 1000);
  assert.equal(app.motionPlayer.getState().liveScale, 1.2);
  assert.equal(app.motionPlayerFemale.getState().liveScale, 1.2);
  app.inputMidiManager.handleMidiBytes([0x80, 64, 0], 2000);
  assert.equal(app.motionPlayer.getState().liveScale, null);
  assert.equal(app.motionPlayer.playByIntent('glide_deep'), true);
});
