import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { Sha256, sha256Hex } from '../src/net/sha256.js';
import { LocalAssetLoader, AssetVerificationError } from '../src/net/local-asset-loader.js';
import { LocalModelStore, LocalModelError, modelDownloadUrl, MODEL_CACHE_MAX_BYTES } from '../src/net/local-model-store.js';
import { LocalRuntimeManager, judgeLatency, holisticToTendonRows, LATENCY_LIMITS } from '../src/net/local-runtime.js';
import { WLLAMA_LOAD_PARAMS } from '../src/net/wllama-runtime.js';
import { LlmChatService, LOCAL_LLM_MODELS } from '../src/net/llm-chat-service.js';
import { IndexedDbStore } from '../src/engine/indexed-db-store.js';
import { createApplication } from '../src/main.js';

const repoFile = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url));
const manifest = JSON.parse(repoFile('src/config/local-runtime-assets.json').toString('utf8'));
const sha = (buf) => createHash('sha256').update(buf).digest('hex');

test('WM-01 増分SHA-256がNode cryptoと一致（境界長・分割投入）', () => {
  for (const len of [0, 1, 55, 56, 57, 63, 64, 65, 119, 120, 128, 100000]) {
    const data = new Uint8Array(len);
    for (let i = 0; i < len; i += 1) data[i] = (i * 31 + 7) % 256;
    const inc = new Sha256();
    for (let off = 0; off < len; off += 13) inc.update(data.subarray(off, off + 13));
    assert.equal(inc.digestHex(), sha(data), `len=${len}`);
    assert.equal(sha256Hex(data), sha(data), `len=${len}`);
  }
});

test('WM-02 資産マニフェスト実測一致（格納・展開後bytes/SHA-256・LICENSE/NOTICE）', () => {
  assert.equal(manifest.assets.length, 6);
  for (const asset of manifest.assets) {
    const partPaths = asset.parts?.length ? asset.parts.map((pt) => pt.path) : [asset.path];
    for (const [i, partPath] of partPaths.entries()) {
      const part = repoFile(partPath);
      if (asset.parts?.length) {
        assert.equal(part.length, asset.parts[i].bytes, partPath);
        assert.equal(sha(part), asset.parts[i].sha256, partPath);
      }
    }
    const stored = Buffer.concat(partPaths.map((pt) => repoFile(pt)));
    assert.equal(stored.length, asset.storedBytes, asset.id);
    assert.equal(sha(stored), asset.storedSha256, asset.id);
    if (asset.encoding === 'gzip+base64') {
      const decoded = gunzipSync(Buffer.from(stored.toString('utf8').trim(), 'base64'));
      assert.equal(decoded.length, asset.bytes, asset.id);
      assert.equal(sha(decoded), asset.sha256, asset.id);
    }
  }
  for (const rel of ['src/vendor/wllama/LICENSE', 'src/vendor/wllama/NOTICE',
    'src/vendor/mediapipe/LICENSE', 'src/vendor/mediapipe/NOTICE']) {
    assert.ok(existsSync(new URL(`../${rel}`, import.meta.url)), rel);
    assert.ok(repoFile(rel).length > 100, rel);
  }
  // LLMモデル定義はマニフェストとサービスで一致（実測値の二重管理防止）
  assert.deepEqual(
    manifest.llmModels.map((m) => [m.id, m.bytes, m.sha256, m.revision]),
    LOCAL_LLM_MODELS.map((m) => [m.id, m.bytes, m.sha256, m.revision]));
  assert.equal(manifest.cache.maxModels, 1);
  assert.equal(manifest.cache.maxBytes, MODEL_CACHE_MAX_BYTES);
  const libraries = JSON.parse(repoFile('src/config/libraries.json').toString('utf8'));
  assert.ok(!JSON.stringify(libraries).includes('PENDING'));
  assert.ok(libraries.libraries.some((l) => l.name === '@wllama/wllama' && l.version === '4.1.0'));
  assert.ok(libraries.libraries.some((l) => l.name === '@mediapipe/tasks-vision' && l.version === '1.5.0'));
});

test('WM-03 同梱JSに外部送信先が残らない（メトリクス・CDN除去、遅延ロード）', () => {
  const mp = repoFile('src/vendor/mediapipe/vision_bundle.mjs').toString('utf8');
  assert.ok(!mp.includes('https://www.gstatic.com'), 'gstatic既定パス除去');
  assert.ok(mp.includes('flush(t,e){this.j=[];t?.();return;'), 'メトリクスflush無効化');
  const wl = repoFile('src/vendor/wllama/index.js').toString('utf8');
  assert.ok(!wl.includes('cdn.jsdelivr.net'), 'compat CDN除去');
  // 初期表示でvendor資産を読まない（index.html/main.jsに静的参照なし）
  const html = repoFile('index.html').toString('utf8');
  assert.ok(!html.includes('src/vendor/wllama/index.js'));
  assert.ok(!html.includes('src/vendor/mediapipe/vision_bundle'));
  assert.ok(!html.includes('holistic_landmarker.task'));
  const main = repoFile('src/main.js').toString('utf8');
  assert.ok(!main.includes("from './vendor/wllama"));
  assert.ok(!main.includes("from './vendor/mediapipe"));
  // 単一スレッド初期化
  assert.equal(WLLAMA_LOAD_PARAMS.n_threads, 1);
  assert.equal(WLLAMA_LOAD_PARAMS.rpc_workers, 0);
});

test('WM-04 資産ローダー: 照合成功のみ返し、ハッシュ不一致で有効化しない', async () => {
  const files = new Map();
  for (const a of manifest.assets) {
    for (const pt of (a.parts?.length ? a.parts : [{ path: a.path }])) {
      files.set(pt.path, repoFile(pt.path));
    }
  }
  const fetchOk = async (url) => {
    const rel = url.replace('./', '');
    if (rel === 'src/config/local-runtime-assets.json') {
      return { ok: true, json: async () => manifest };
    }
    const buf = files.get(rel);
    return { ok: Boolean(buf), status: buf ? 200 : 404,
      arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length) };
  };
  const loader = new LocalAssetLoader({ fetchImpl: fetchOk,
    decompressImpl: async (bytes) => new Uint8Array(gunzipSync(bytes)) });
  const wasm = await loader.fetchVerifiedBytes('wllama-wasm');
  assert.equal(wasm.length, 10126184);
  assert.equal(sha256Hex(wasm), manifest.assets.find((a) => a.id === 'wllama-wasm').sha256);
  // 改竄された配置ファイルは拒否する
  const tampered = new LocalAssetLoader({
    manifest,
    decompressImpl: async (bytes) => new Uint8Array(gunzipSync(bytes)),
    fetchImpl: async (url) => {
      const buf = Buffer.from(files.get(url.replace('./', '')));
      buf[100] ^= 0xff;
      return { ok: true, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length) };
    },
  });
  await assert.rejects(() => tampered.fetchVerifiedBytes('mediapipe-wasm'),
    (err) => err instanceof AssetVerificationError);
});

// 偽OPFS（メモリ）
function fakeOpfs() {
  const files = new Map();
  return {
    files,
    async available() { return true; },
    async writeChunks(name, chunks) {
      const parts = [];
      for await (const c of chunks) parts.push(Buffer.from(c));
      files.set(name, Buffer.concat(parts));
    },
    async rename(from, to) { files.set(to, files.get(from)); files.delete(from); },
    async remove(name) { files.delete(name); },
    async exists(name) { return files.has(name); },
    async file(name) {
      const buf = files.get(name);
      return new Blob([buf]);
    },
    async *readChunks(name) {
      const buf = files.get(name);
      for (let off = 0; off < buf.length; off += 7) yield new Uint8Array(buf.subarray(off, off + 7));
    },
    async readText(name) { return files.has(name) ? files.get(name).toString('utf8') : null; },
    async writeText(name, text) { files.set(name, Buffer.from(text)); },
  };
}
const testModel = (bytes) => ({
  id: 'test-model', repo: 'Qwen/Qwen2.5-0.5B-Instruct-GGUF', file: 'm.gguf',
  revision: 'abc', bytes: bytes.length, sha256: sha(bytes),
  displayName: 'Test Model', license: 'Apache-2.0',
});
const streamOf = (bytes, chunk = 5) => new ReadableStream({
  start(controller) {
    for (let off = 0; off < bytes.length; off += chunk) {
      controller.enqueue(new Uint8Array(bytes.subarray(off, off + chunk)));
    }
    controller.close();
  },
});

test('WM-05 モデル取得: 同意必須・容量不足案内・検証成功で確定・不一致は破棄', async () => {
  const bytes = Buffer.from('GGUF-test-model-bytes-0123456789');
  const model = testModel(bytes);
  let fetches = 0;
  const fetchOk = async (url) => {
    fetches += 1;
    assert.equal(url, modelDownloadUrl(model));
    return { ok: true, status: 200, body: streamOf(bytes) };
  };
  // 同意なし: 外部接続しない
  const opfs1 = fakeOpfs();
  const store1 = new LocalModelStore({ opfs: opfs1, fetchImpl: fetchOk,
    estimateImpl: async () => ({ quota: 10 ** 12, usage: 0 }) });
  await assert.rejects(() => store1.ensureModel(model, {}),
    (err) => err instanceof LocalModelError && err.reason === 'CONSENT_REQUIRED');
  assert.equal(fetches, 0);
  // 容量不足: 取得せず案内
  const store2 = new LocalModelStore({ opfs: fakeOpfs(), fetchImpl: fetchOk,
    estimateImpl: async () => ({ quota: 100, usage: 99 }) });
  await assert.rejects(() => store2.ensureModel(model, { consent: true }),
    (err) => err.reason === 'INSUFFICIENT_STORAGE' && /空き容量/.test(err.notice));
  assert.equal(fetches, 0);
  // 検証成功: 確定し、次回はキャッシュ再照合で取得しない
  const ensured = await store1.ensureModel(model, { consent: true });
  assert.equal(ensured.source, 'download');
  assert.equal(fetches, 1);
  assert.equal((await store1.cachedModel()).modelId, 'test-model');
  const again = await store1.ensureModel(model, {});
  assert.equal(again.source, 'cache');
  assert.equal(fetches, 1);
  // ハッシュ不一致: 破棄して有効化しない
  const badModel = { ...model, id: 'bad-model', sha256: '0'.repeat(64) };
  const opfs3 = fakeOpfs();
  const store3 = new LocalModelStore({ opfs: opfs3, fetchImpl: fetchOk,
    estimateImpl: async () => ({ quota: 10 ** 12, usage: 0 }) });
  await assert.rejects(() => store3.ensureModel(badModel, { consent: true }),
    (err) => err.reason === 'HASH_MISMATCH');
  assert.equal(await store3.cachedModel(), null);
  assert.equal(opfs3.files.size, 0); // 一時ファイルも残さない
});

test('WM-06 モデル切替: 旧削除前確認・保持1モデル・キャッシュ改竄は再照合で破棄', async () => {
  const bytesA = Buffer.from('model-A-bytes');
  const bytesB = Buffer.from('model-B-bytes-longer');
  const modelA = { ...testModel(bytesA), id: 'model-a' };
  const modelB = { ...testModel(bytesB), id: 'model-b' };
  const opfs = fakeOpfs();
  const store = new LocalModelStore({ opfs,
    fetchImpl: async (url) => ({ ok: true, body: streamOf(url.includes('model-b') || fetchesB ? bytesB : bytesA) }),
    estimateImpl: async () => ({ quota: 10 ** 12, usage: 0 }) });
  let fetchesB = false;
  await store.ensureModel(modelA, { consent: true });
  // 確認なし切替は旧を消さず拒否
  await assert.rejects(() => store.ensureModel(modelB, { consent: true }),
    (err) => err.reason === 'CONFIRM_DELETE_REQUIRED');
  assert.equal((await store.cachedModel()).modelId, 'model-a');
  fetchesB = true;
  const switched = await store.ensureModel(modelB, { consent: true, confirmDelete: true });
  assert.equal(switched.source, 'download');
  assert.equal((await store.cachedModel()).modelId, 'model-b');
  assert.equal([...opfs.files.keys()].filter((k) => k.endsWith('.gguf')).length, 1);
  // キャッシュ改竄: 次回引き継ぎ再照合で破棄し、勝手に再取得しない
  const cached = await store.cachedModel();
  opfs.files.get(cached.fileName)[0] ^= 0xff;
  const verified = await store.verifyCached(modelB);
  assert.equal(verified.ok, false);
  assert.equal(verified.reason, 'CACHE_HASH_MISMATCH');
  assert.equal(await store.cachedModel(), null);
});

test('WM-07 排他ロードと切替時解放（解放完了後に次を初期化）', async () => {
  const order = [];
  const mk = (name) => async () => { order.push(`load:${name}`); return { kind: name }; };
  const rel = (name) => async () => { order.push(`release:${name}`); };
  const rt = new LocalRuntimeManager({
    loaders: { wllama: mk('wllama'), mediapipe: mk('mediapipe'), tfjs: mk('tfjs') },
    releasers: { wllama: rel('wllama'), mediapipe: rel('mediapipe'), tfjs: rel('tfjs') },
  });
  await rt.activate('tfjs');
  await rt.activate('wllama');
  await rt.activate('mediapipe');
  await rt.activate('wllama');
  assert.deepEqual(order, [
    'load:tfjs', 'release:tfjs', 'load:wllama',
    'release:wllama', 'load:mediapipe',
    'release:mediapipe', 'load:wllama',
  ]);
  assert.equal(rt.getState().active, 'wllama');
  // 同一ランタイム再activateは再ロードしない
  const reused = await rt.activate('wllama');
  assert.equal(reused.reused, true);
});

test('WM-08 遅延判定とソフト再初期化（45秒/TTFT基準・180ms待機）', async () => {
  assert.equal(judgeLatency({ totalMs: 44999 }).stalled, false);
  assert.equal(judgeLatency({ totalMs: 45000 }).stalled, true);
  assert.equal(judgeLatency({ ttftMs: 19999 }).stalled, false);
  assert.equal(judgeLatency({ ttftMs: 20000 }).stalled, true);
  assert.equal(judgeLatency({ ttftMs: 39999, baselineTtftMs: 10000 }).stalled, false);
  assert.equal(judgeLatency({ ttftMs: 40000, baselineTtftMs: 10000 }).stalled, true);
  const waits = [];
  let loads = 0;
  const rt = new LocalRuntimeManager({
    loaders: { wllama: async () => { loads += 1; return { kind: 'wllama' }; } },
    sleepImpl: async (ms) => { waits.push(ms); },
  });
  await rt.activate('wllama');
  rt.noteGeneration({ ttftMs: 100, totalMs: 1000 }); // 基準TTFT確定
  const judged = rt.noteGeneration({ ttftMs: 50000, totalMs: 51000 });
  assert.equal(judged.stalled, true);
  assert.equal(rt.getState().pendingSoftReinit, true);
  const result = await rt.consumePendingSoftReinit();
  assert.equal(result.reinitialized, true);
  assert.deepEqual(waits, [LATENCY_LIMITS.softReinitWaitMs]);
  assert.equal(loads, 2);
  assert.equal(rt.getState().pendingSoftReinit, false);
});

test('WM-09 Holistic変換は全108行（腱92＋表情12＋眼球4）を返す', () => {
  const poseMap = JSON.parse(repoFile('src/assets/motions/intent-pose-map.json').toString('utf8'));
  const tendonNames = poseMap.skeletalRows;
  assert.equal(tendonNames.length, 92);
  const pose = Array.from({ length: 33 }, (_, i) => ({ x: 0.5 + (i % 5) * 0.05, y: i / 33, z: 0 }));
  const face = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  face[468] = { x: 0.52, y: 0.5, z: 0 }; face[133] = { x: 0.48, y: 0.5, z: 0 };
  face[33] = { x: 0.56, y: 0.5, z: 0 }; face[159] = { x: 0.52, y: 0.48, z: 0 }; face[145] = { x: 0.52, y: 0.52, z: 0 };
  const out = holisticToTendonRows({
    poseLandmarks: [pose],
    faceLandmarks: [face],
    leftHandLandmarks: [Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }))],
    rightHandLandmarks: [],
    faceBlendshapes: [{ categories: [{ categoryName: 'jawOpen', score: 0.8 }] }],
  }, tendonNames);
  assert.equal(out.rows.length, 108);
  assert.equal(out.expressions.length, 12);
  assert.equal(out.eyeLook.length, 4);
  assert.ok(out.rows.every((v) => v >= 0 && v <= 1));
  assert.equal(out.expressions[10], 0.8); // jawOpen
  assert.deepEqual(out.detected, { pose: true, face: true, leftHand: true, rightHand: false });
  // 未検出でも全行中立で返す
  const empty = holisticToTendonRows({}, tendonNames);
  assert.equal(empty.rows.length, 108);
  assert.deepEqual(empty.eyeLook, [0.5, 0.5, 0.5, 0.5]);
});

function fakeLocalService({ store = new IndexedDbStore(), generateImpl = null } = {}) {
  const bytes = Buffer.from('GGUF-fake-model');
  const model = { ...testModel(bytes), id: 'fake-local' };
  const opfs = fakeOpfs();
  const modelStore = new LocalModelStore({ opfs,
    fetchImpl: async () => ({ ok: true, body: streamOf(bytes) }),
    estimateImpl: async () => ({ quota: 10 ** 12, usage: 0 }) });
  let exits = 0;
  const runtime = new LocalRuntimeManager({
    loaders: { wllama: async () => ({
      kind: 'wllama',
      generate: generateImpl || (async () => ({ text: 'こんにちは。お茶をどうぞ。', ttftMs: 10, totalMs: 100 })),
      exit: async () => { exits += 1; },
    }) },
  });
  const svc = new LlmChatService(null, null, async () => ({ ok: false, status: 500 }), {
    store, localRuntime: runtime, localModelStore: modelStore, localModels: [model],
  });
  return { svc, runtime, modelStore, model, store, exits: () => exits };
}

test('WM-10 セットアップ完了でWorker終了・取得済み・次回引き継ぎ（TI-S-I01/TI-E07-04）', async () => {
  const { svc, runtime, store } = fakeLocalService();
  await svc._initPromise;
  assert.equal(svc.getCurrentMode(), 'none'); // 初回はLLMなし
  const prepared = await svc.prepareLocal({ consent: true });
  assert.equal(prepared.ok, true);
  assert.equal(prepared.acquired, true);
  assert.equal(prepared.workerTerminated, true);
  assert.equal(runtime.getState().active, null); // Worker終了済み
  assert.equal(svc.getState().localModelAcquired, true);
  assert.equal(await store.get('startup_meta', 'llmMode'), 'local');
  // 生成時に遅延ロードして応答する
  const res = await svc.sendPrompt('こんにちは');
  assert.equal(res.mode, 'local');
  assert.match(res.reply, /お茶/);
  assert.equal(runtime.getState().active, 'wllama');
  // 次回アクセス: 保存済みlocal＋キャッシュ再照合成功でlocal開始
  const next = fakeLocalService({ store });
  // 同じモデルストアを共有する（端末キャッシュ相当）
  next.svc._localModelStore = svc._localModelStore;
  await next.svc._initPromise;
  assert.equal(next.svc.getCurrentMode(), 'local');
  assert.equal(next.svc.getState().unlocked, true);
});

test('WM-11 ローカル生成失敗はLLMなしへ移行し保存モードを書き戻す', async () => {
  const { svc, store } = fakeLocalService({
    generateImpl: async () => { throw new Error('OOM'); },
  });
  await svc._initPromise;
  await svc.prepareLocal({ consent: true });
  const res = await svc.sendPrompt('こんにちは');
  assert.equal(res.mode, 'none');
  assert.match(res.notice, /LLMなし/);
  assert.equal(svc.getCurrentMode(), 'none');
  assert.equal(await store.get('startup_meta', 'llmMode'), 'none');
});

test('WM-12 20回連続生成は再ロードなしで完走（機構確認。実モデル実機は実施不可）', async () => {
  let loads = 0;
  const { svc, runtime } = fakeLocalService({
    generateImpl: async () => ({ text: 'はい、承知しました。', ttftMs: 5, totalMs: 50 }),
  });
  runtime.setLoader('wllama', async () => {
    loads += 1;
    return { kind: 'wllama', generate: async () => ({ text: 'はい、承知しました。', ttftMs: 5, totalMs: 50 }), exit: async () => {} };
  });
  await svc._initPromise;
  await svc.prepareLocal({ consent: true });
  for (let i = 0; i < 20; i += 1) {
    const res = await svc.sendPrompt(`質問${i}`);
    assert.equal(res.mode, 'local', `turn=${i}`);
  }
  assert.equal(loads, 1); // ページ再読み込み・再ロードなし
});

test('WM-13 合成ルート: 共有排他管理・同梱状態・全エリア公開維持', () => {
  const app = createApplication({});
  assert.equal(app.localRuntime.isBundled('wllama'), true);
  assert.equal(app.localRuntime.isBundled('mediapipe'), true);
  assert.equal(app.llmChatService.getState().localBundled, true);
  assert.equal(app.classRegistry.list().length, 49);
  const registry = JSON.parse(repoFile('src/config/area-registry.json').toString('utf8'));
  const areas = registry.areas || registry;
  assert.ok(areas.every((a) => a.published === true));
  const html = repoFile('index.html').toString('utf8');
  for (const id of ['llm-local-consent', 'btn-llm-local-prepare', 'btn-mediapipe-capture']) {
    assert.ok(html.includes(id), id);
  }
  assert.ok(!html.includes('wllama未同梱'));
});
