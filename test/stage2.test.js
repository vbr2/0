import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { InputMidiManager, pitchBandForMidi, cc11Stage, midiGain, effectiveScale } from '../src/engine/input-midi-manager.js';
import { P2pSyncManager, DEFAULT_RTC_CONFIG } from '../src/net/p2p-sync-manager.js';
import { LlmChatService, classifyApiFailure, simpleChatReply } from '../src/net/llm-chat-service.js';
import { classifyIntentByRules, createIntentClassifier } from '../src/net/intent-classifier.js';
import { IndexedDbStore } from '../src/engine/indexed-db-store.js';
import { TimeMachineService } from '../src/time-machine/time-machine-service.js';

test('MIDI: Elefue実測形式（5バイト・vel100・CC11）を正規化する', () => {
  const mgr = new InputMidiManager(null);
  const ev = [];
  mgr.onMidiMessage((e) => ev.push(e));
  mgr.handleBlePacket(new Uint8Array([0x80, 0x80, 0x90, 60, 100]), 1000);
  mgr.handleBlePacket(new Uint8Array([0x80, 0x81, 0xb0, 11, 90]), 1030);
  mgr.handleBlePacket(new Uint8Array([0x80, 0x82, 0x80, 60, 0]), 2000);
  assert.deepEqual(ev.map((e) => e.type), ['noteOn', 'cc', 'noteOff']);
  assert.equal(ev[0].velocity, 100);
  assert.equal(ev[1].value, 90);
  assert.equal(mgr.getState().cc11, 90);
  assert.equal(mgr.isPerformancePriorityActive(), true);
  mgr.pollInputs(2000 + 2499);
  assert.equal(mgr.isPerformancePriorityActive(), true);
  mgr.pollInputs(2000 + 2500);
  assert.equal(mgr.isPerformancePriorityActive(), false);
  mgr.dispose();
});

test('MIDI: 複数メッセージ・ランニングステータス・不正パケット', () => {
  const mgr = new InputMidiManager(null);
  const ev = [];
  mgr.onMidiMessage((e) => ev.push(e));
  mgr.handleBlePacket(new Uint8Array([0x80, 0x80, 0x90, 64, 100, 0x81, 67, 100, 0x82, 0x80, 64, 0]), 3000);
  assert.deepEqual(ev.map((e) => `${e.type}:${e.midi}`), ['noteOn:64', 'noteOn:67', 'noteOff:64']);
  assert.deepEqual(mgr.getState().heldNoteKeys, ['0:67']);
  assert.deepEqual(mgr.handleBlePacket(new Uint8Array([0x00, 0x80, 0x90, 60, 100]), 4000), []);
  assert.deepEqual(mgr.handleBlePacket(new Uint8Array([0x80]), 4000), []);
  // SysEx・リアルタイム・programChange(1バイト)・pitchBend
  ev.length = 0;
  mgr.handleBlePacket(new Uint8Array([0x80, 0x80, 0xf0, 1, 2, 0xf7, 0x81, 0xc0, 42, 0x82, 0xe0, 0, 64, 0x83, 0xf8]), 5000);
  assert.deepEqual(ev.map((e) => e.type), ['programChange', 'pitchBend']);
  assert.equal(ev[0].program, 42);
  assert.equal(ev[1].value, 0);
  mgr.dispose();
});

test('MIDI: CC123は即時終了せず無音2.5秒判定、切断は即時終了', () => {
  const mgr = new InputMidiManager(null);
  mgr.handleMidiBytes([0x90, 60, 100], 0);
  mgr.handleMidiBytes([0xb0, 123, 0], 100);
  assert.equal(mgr.getState().heldNoteCount, 0);
  assert.equal(mgr.isPerformancePriorityActive(), true);
  mgr.pollInputs(100 + 2500);
  assert.equal(mgr.isPerformancePriorityActive(), false);
  mgr.handleMidiBytes([0x90, 62, 100], 5000);
  assert.equal(mgr.isPerformancePriorityActive(), true);
  mgr.disconnect();
  assert.equal(mgr.isPerformancePriorityActive(), false);
  assert.equal(mgr.getState().state, 'disconnected');
  assert.equal(mgr.getState().cc11, 127);
  assert.equal(mgr.getState().lastCc11Channel, null);
  mgr.dispose();
});

test('MIDI: 音高帯・CC11段階表・確定式', () => {
  assert.equal(pitchBandForMidi(54).band, 'low');
  assert.equal(pitchBandForMidi(55).band, 'mid');
  assert.equal(pitchBandForMidi(71).band, 'mid');
  assert.equal(pitchBandForMidi(72).band, 'high');
  assert.deepEqual(cc11Stage(0.2), { turnRate: 0.65, slideRate: 0.85, lightFactor: 0.82 });
  assert.equal(cc11Stage(0.8).lightFactor, 1.18);
  assert.equal(cc11Stage(1).slideRate, 1.15);
  assert.ok(Math.abs(midiGain(100, 127) - 100 / 127) < 0.001);
  assert.equal(midiGain(127, 127), 1);
  assert.equal(effectiveScale(60, 127), 1);
  assert.equal(effectiveScale(72, 127), 1.6);
});

test('MIDI: 非対応環境はunsupportedで他機能に影響しない', async () => {
  const mgr = new InputMidiManager(null);
  mgr.initialize();
  assert.equal(mgr.getState().state, 'unsupported');
  const res = await mgr.connect('ble');
  assert.equal(res.ok, false);
  assert.match(res.error, /非対応/);
  mgr.dispose();
});

// --- P2Pモック ---
function mockRtcPair() {
  const pcs = [];
  function factory() {
    const pc = {
      iceGatheringState: 'complete',
      localDescription: null,
      remoteDescription: null,
      connectionState: 'new',
      _listeners: {},
      addEventListener(name, fn) { (this._listeners[name] ||= []).push(fn); },
      removeEventListener() {},
      createDataChannel() {
        this._channel = {
          readyState: 'connecting',
          send(data) { this._peerChannel?.onmessage?.({ data }); },
          close() { this.readyState = 'closed'; },
        };
        return this._channel;
      },
      async createOffer() { return { type: 'offer', sdp: 'v=0 offer-sdp' }; },
      async createAnswer() { return { type: 'answer', sdp: 'v=0 answer-sdp' }; },
      async setLocalDescription(desc) { this.localDescription = desc; },
      async setRemoteDescription(desc) {
        this.remoteDescription = desc;
        const other = pcs.find((p) => p !== this);
        if (other?._channel && this.ondatachannel) {
          const ch = {
            readyState: 'connecting',
            send(data) { other._channel.onmessage?.({ data }); },
            close() { this.readyState = 'closed'; },
          };
          other._channel._peerChannel = ch;
          this._channel = ch;
          this.ondatachannel({ channel: ch });
          queueMicrotask(() => {
            other._channel.readyState = 'open';
            ch.readyState = 'open';
            other._channel.onopen?.();
            ch.onopen?.();
          });
        }
      },
      close() { this.connectionState = 'closed'; },
    };
    pcs.push(pc);
    return pc;
  }
  return factory;
}

test('P2P: QR往復（Offer/Answer・合言葉失効）で接続し現在西暦のみ同期する', async () => {
  const factory = mockRtcPair();
  const tmA = new TimeMachineService(null, 2026);
  const tmB = new TimeMachineService(null, 1990);
  const a = new P2pSyncManager(tmA, null, null, factory);
  const b = new P2pSyncManager(tmB, null, null, factory);
  assert.equal(DEFAULT_RTC_CONFIG.iceServers[0].urls, 'stun:stun.l.google.com:19302');

  const offer = await a.createOfferPayload();
  assert.ok(offer.startsWith('AIG1.') || offer.startsWith('AIG0.'));
  assert.equal(a.getState().state, 'offer-ready');

  const answer = await b.acceptOfferPayload(offer);
  assert.ok(answer);
  assert.equal(tmB.getCurrentYear(), 2026); // 招待側の西暦に合わせて合流

  assert.equal(await a.acceptAnswerPayload(answer), true);
  assert.equal(await a.acceptAnswerPayload(answer), false); // 合言葉失効・再利用不可
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(a.getState().state, 'connected');
  assert.equal(b.getState().state, 'connected');

  tmA.setCurrentYear(2050);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(tmB.getCurrentYear(), 2050);
  assert.equal(b.getState().syncedYear, 2050);

  // 西暦以外は同期しない
  assert.equal(a.broadcastState({ key: 'vehicle', value: 1 }), false);
  assert.equal(b.handleIncomingMessage(JSON.stringify({ type: 'midi', year: 1900 })), false);
  assert.equal(tmB.getCurrentYear(), 2050);

  a.disconnect();
  b.disconnect();
  assert.equal(a.getState().state, 'disconnected');
});

test('P2P: ペイロード圧縮往復と不正ペイロード拒否', async () => {
  const p = new P2pSyncManager(new TimeMachineService(null, 2026), null, null, mockRtcPair());
  const offer = await p.createOfferPayload();
  const decoded = await p.decodePayload(offer);
  assert.equal(decoded.kind, 'offer');
  assert.equal(decoded.year, 2026);
  assert.ok(decoded.token.length >= 20);
  assert.equal(await p.decodePayload('not-a-payload'), null);
  assert.equal(await p.acceptOfferPayload('AIG1.invalid'), null);
  p.disconnect();
});

// --- LLM ---
function mockFetchQueue(responses) {
  const calls = [];
  const fn = async (url, opts) => {
    calls.push({ url, opts });
    const next = responses.shift();
    if (next instanceof Error) throw next;
    return {
      ok: next.status >= 200 && next.status < 300,
      status: next.status,
      json: async () => next.body || { candidates: [{ content: { parts: [{ text: 'こんにちは！お辞儀いたします。' }] } }] },
    };
  };
  fn.calls = calls;
  return fn;
}

// OS層仕様: 外部APIは自前中継のみ・ログイン必須・APIキーはブラウザに保持しない。
function mockRelayQueue(responses) {
  const calls = [];
  return {
    configured: true, calls,
    async hasLogin() { return true; },
    async send(kind, payload) {
      calls.push({ kind, payload });
      const next = responses.shift();
      if (next instanceof Error) throw next;
      if (next.status >= 200 && next.status < 300) {
        return { ok: true, sent: true, status: next.status,
          data: next.body || { candidates: [{ content: { parts: [{ text: 'こんにちは！お辞儀いたします。' }] } }] } };
      }
      return { ok: false, sent: true, status: next.status, reason: `RELAY_HTTP_${next.status}` };
    },
  };
}

test('LLM: LLMなしで起動し応答、セットアップ導線、意図判定', async () => {
  const svc = new LlmChatService(null, null, mockFetchQueue([]), { store: new IndexedDbStore() });
  await svc.initialize();
  assert.equal(svc.getCurrentMode(), 'none');
  const res = await svc.sendPrompt('こんにちは');
  assert.equal(res.mode, 'none');
  assert.equal(res.intent, 'guest_care'); // 2026-12-25 茶道七則承認登録で旧bow→guest_care
  const setup = await svc.sendPrompt('セットアップしたい');
  assert.equal(setup.setupRequested, true);
  assert.equal(classifyIntentByRules('ありがとう、嬉しい'), 'guest_care'); // 茶道七則: 感謝はguest_care
  assert.equal(simpleChatReply('さようなら').intent, 'guest_care'); // 茶道七則: 旧byeは廃止し既定guest_care
});

test('LLM: モード永続化と中継（キー非保持・ログイン必須・直接接続なし）', async () => {
  const store = new IndexedDbStore();
  const relay = mockRelayQueue([{ status: 200 }, { status: 200 }]);
  const svc = new LlmChatService(null, null, mockFetchQueue([]), { store, relayClient: relay });
  await svc.initialize();
  const saved = await svc.saveApiKey('test-key-123');
  assert.equal(saved.ok, false); // キーはブラウザに保存しない
  assert.equal(svc.getState().hasApiKey, false);
  assert.equal(await store.get('system_auth', 'llmApiKey'), null);
  assert.equal((await svc.validateRelay()).ok, true);
  assert.equal(relay.calls[0].kind, 'health');
  assert.ok(!JSON.stringify(relay.calls).includes('test-key-123'));
  assert.equal((await svc.setMode('api')).ok, true);
  const res = await svc.sendPrompt('こんにちは');
  assert.equal(res.mode, 'api');

  // 再起動相当: 保存モードとキーを読み戻す
  const svc2 = new LlmChatService(null, null, mockFetchQueue([]),
    { store, relayClient: mockRelayQueue([]) });
  await svc2.initialize();
  assert.equal(svc2.getCurrentMode(), 'api');
  assert.equal(svc2.getState().hasApiKey, false);
  assert.ok(!JSON.stringify(svc2.getSnapshot()).includes('test-key-123'));
});

test('LLM: 失効分岐（認証失敗・通信例外は書き戻し、429は書き戻さない）', async () => {
  assert.equal(classifyApiFailure(401, {}).wroteBack, true);
  assert.equal(classifyApiFailure(403, {}).wroteBack, true);
  assert.equal(classifyApiFailure(404, { userModel: true }).wroteBack, true);
  assert.equal(classifyApiFailure(404, { userModel: false }).wroteBack, false);
  assert.equal(classifyApiFailure(429, {}).wroteBack, false);

  const store = new IndexedDbStore();
  const relay = mockRelayQueue([{ status: 429 }, new Error('offline'), { status: 401 }]);
  const svc = new LlmChatService(null, null, mockFetchQueue([]), { store, relayClient: relay });
  await svc.initialize();
  await svc.setMode('api');

  let res = await svc.sendPrompt('hi');
  assert.equal(res.mode, 'none'); // その発話のみ簡易
  assert.equal(svc.getCurrentMode(), 'api'); // 書き戻さない
  res = await svc.sendPrompt('hi');
  // 通信例外はLLMなしへ自動移行し永続モードも書き戻す（2026-12-27是正。
  // 429等のHTTP分類で書き戻さない分岐は維持する）
  assert.equal(svc.getCurrentMode(), 'none');
  assert.equal(await store.get('startup_meta', 'llmMode'), 'none');
  await svc.setMode('api'); // 認証失敗分岐の確認のため戻す
  res = await svc.sendPrompt('hi');
  assert.equal(svc.getCurrentMode(), 'none'); // 認証失敗は書き戻し
  assert.equal(await store.get('startup_meta', 'llmMode'), 'none');
  assert.equal(svc.getState().hasApiKey, false); // キーはブラウザに保持しない
});

test('LLM: 503連続3回で書き戻し、ローカル同意なし未取得はフォールバック', async () => {
  const store = new IndexedDbStore();
  const relay = mockRelayQueue([{ status: 503 }, { status: 503 }, { status: 503 }]);
  const svc = new LlmChatService(null, null, mockFetchQueue([]), { store, relayClient: relay });
  await svc.initialize();
  await svc.setMode('api');
  await svc.sendPrompt('a');
  await svc.sendPrompt('a');
  assert.equal(svc.getCurrentMode(), 'api');
  await svc.sendPrompt('a');
  assert.equal(svc.getCurrentMode(), 'none');

  // 同梱済みでも同意なし・未取得では外部取得せずLLMなしで継続する
  const local = await svc.setMode('local');
  assert.equal(local.mode, 'none');
  assert.match(local.notice, /同意|取得/);
});

test('意図分類器: tfjs遅延読み込みで分類し、失敗時は規則へ', async () => {
  // tf.fesm.min.js はNode実行時に require を参照する（ブラウザでは参照しない）
  globalThis.require = createRequire(import.meta.url);
  const classifier = createIntentClassifier();
  assert.equal(classifier.isTfjsLoaded(), false);
  assert.equal(await classifier.classify('こんにちは！お辞儀いたします。今日も楽しく対話しましょう。'), 'guest_care'); // 茶道七則ラベル
  assert.equal(classifier.isTfjsLoaded(), true);
  classifier.dispose();

  const failing = createIntentClassifier({ loader: async () => { throw new Error('no tfjs'); } });
  assert.equal(await failing.classify('ありがとう、嬉しいです'), 'guest_care'); // 茶道七則: 感謝はguest_care
});

test('同梱ライブラリ（QR・tfjs・wllama・MediaPipe）のSHA-256一致', () => {
  const libs = JSON.parse(readFileSync(new URL('../src/config/libraries.json', import.meta.url), 'utf8'));
  for (const name of ['qrcode-generator', 'jsqr', '@tensorflow/tfjs']) {
    const lib = libs.libraries.find((l) => l.name === name);
    assert.ok(lib, name);
    const bytes = readFileSync(new URL(`../${lib.path}`, import.meta.url));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), lib.sha256, name);
  }
  const wllama = libs.libraries.find((l) => l.name === '@wllama/wllama');
  assert.equal(wllama.version, '4.1.0');
  // 同梱済み: wasm展開後SHA-256が資産マニフェストと一致する
  const assets = JSON.parse(readFileSync(new URL('../src/config/local-runtime-assets.json', import.meta.url), 'utf8'));
  assert.equal(wllama.sha256, assets.assets.find((a) => a.id === 'wllama-wasm').sha256);
  const mediapipe = libs.libraries.find((l) => l.name === '@mediapipe/tasks-vision');
  assert.equal(mediapipe.version, '1.5.0');
  assert.equal(mediapipe.sha256, assets.assets.find((a) => a.id === 'mediapipe-wasm').sha256);
  const llm = JSON.parse(readFileSync(new URL('../src/config/llm-settings.json', import.meta.url), 'utf8'));
  assert.equal(llm.api.defaultModel, 'gemini-3.5-flash-lite');
  assert.equal(llm.defaultMode, 'none');
});
