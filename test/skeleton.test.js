import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createApplication } from '../src/main.js';
import { assemblePayloads, RemoteCodeFetcher } from '../src/net/remote-code-fetcher.js';

const config = JSON.parse(readFileSync(new URL('../src/config/engine-config.json', import.meta.url), 'utf8'));

test('合成ルートが登録簿へ登録する', () => {
  const app = createApplication(config);
  assert.equal(app.classRegistry.list().length, 49);
});

test('GAS入口URLが設定されている', () => {
  assert.match(config.remoteCode.endpoint, /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/);
});

test('codeタブ行群から最大版を結合する', () => {
  const rows = [
    ['a', 'issue', 2, 'k1', 2, 2, 'CD', 4, 'h2', 's2', false, ''],
    ['a', 'issue', 2, 'k1', 1, 2, 'AB', 4, 'h2', 's2', false, ''],
    ['a', 'issue', 1, 'k1', 1, 1, 'old', 3, 'h0', 's0', false, ''],
  ];
  const payloads = assemblePayloads(rows);
  assert.equal(payloads.length, 1);
  assert.equal(payloads[0].body, 'ABCD');
  assert.equal(payloads[0].version, 2);
});

test('最大版が不完全なら取得失敗とする', () => {
  assert.equal(assemblePayloads([['a', 'issue', 2, 'k1', 2, 2, 'CD', 4, 'h', 's', false, '']]), null);
});

test('取得はaction=codeでrows応答を受ける', async () => {
  let seenUrl = '';
  const fetcher = new RemoteCodeFetcher('https://example.invalid/exec', async (url) => {
    seenUrl = url;
    return { ok: true, json: async () => ({ ok: true, rows: [] }) };
  });
  const result = await fetcher.fetchCode();
  assert.match(seenUrl, /action=code$/);
  assert.deepEqual(result, { ok: true, payloads: [] });
});

test('空の取得結果では組み込みフォールバックで継続する', async () => {
  const app = createApplication({ ...config, remoteCode: { endpoint: '' } });
  const event = await app.remoteCodeLoader.loadOnStartup();
  assert.equal(event.type, 'engine.remote-code-fallback');
});
