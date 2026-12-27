// 全エリア公開（AC-PB1〜PB4相当）
// 2026-12-27 Bacon指示「全エリアが未公開を公開にして下さい」に基づく。
// 開発者確認モードを廃止し、area-registry 全6件 published=true で通常入場する。
// 署名鍵保管は後回し：公開鍵リスト空・未署名実行経路なし・検証失敗時は
// 組み込みへフォールバック。遠隔操作・緊急停止は使えない状態で公開する。
// モデル（男女version 6）・マニフェスト（version 14）・ポーズ70件・楽譜35件は不変。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { judgeEntrance, judgeReturn } from '../src/areas/area-navigation.js';
import { judgeEraChange } from '../src/time-machine/time-travel-rules.js';
import { TimeMachineService } from '../src/time-machine/time-machine-service.js';
import { REMOTE_CODE_PUBLIC_KEYS } from '../src/remote/public-keys.js';
import { RemoteCodeSignatureVerifier } from '../src/net/remote-code-signature-verifier.js';

const readText = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const readJson = (rel) => JSON.parse(readText(rel));

test('AC-PB1 area-registry 全6件が published=true', () => {
  const reg = readJson('../src/config/area-registry.json');
  assert.deepEqual(reg.areas.map((a) => a.id),
    ['engine', 'modeling', 'skate', 'kaitaku', 'shop', 'timemachine']);
  assert.ok(reg.areas.every((a) => a.published === true), '全エリア公開');
});

test('AC-PB1 公開状態で店舗・開拓へ入場でき、帰還は止めない。未公開・時代理由は停止', () => {
  const reg = readJson('../src/config/area-registry.json');
  const published = Object.fromEntries(reg.areas.map((a) => [a.id, a.published]));
  assert.equal(judgeEntrance({ areaId: 'shop', published: published.shop, year: 2026 }).allowed, true);
  assert.equal(judgeEntrance({ areaId: 'kaitaku', published: published.kaitaku, year: 2026 }).allowed, true);
  assert.equal(judgeEntrance({ areaId: 'kaitaku', published: published.kaitaku, year: 1800 }).allowed, true);
  assert.equal(judgeReturn({ areaId: 'shop' }).allowed, true);
  assert.equal(judgeReturn({ areaId: 'kaitaku' }).allowed, true);
  // 未公開は時代理由より優先して入場停止（判定仕様は不変）
  assert.equal(judgeEntrance({ areaId: 'shop', published: false, year: 2026 }).reason, 'not_published');
  assert.equal(judgeEntrance({ areaId: 'shop', published: false, year: 1800 }).reason, 'not_published');
  // 公開でも日本建築が無い時代は店舗入場停止
  assert.equal(judgeEntrance({ areaId: 'shop', published: true, year: 1800 }).reason, 'era_mismatch');
});

test('AC-PB1 index.html に開発者確認モード・未公開前提がなく、registry取得とフォールバックがある', () => {
  const html = readText('../index.html');
  assert.ok(!html.includes('dev-entry'), 'dev-entry UIなし');
  assert.ok(!html.includes('devEntry') && !html.includes('devMode'), '確認用扱いなし');
  assert.ok(!html.includes('開発者確認モード'), '開発者確認モード表記なし');
  assert.ok(!html.includes('全エリア未公開'), '未公開表記なし');
  assert.ok(html.includes('全エリア公開'), '公開表記あり');
  // 段階5: 取得分離（版キャッシュ→Pages）。通信失敗時はキャッシュ継続で、
  // 全公開フォールバックにはしない（未公開停止と区別する）。
  assert.ok(html.includes("areaLoader.fetchRegistry('./src/config/area-registry.json')"), 'registryをAreaLoaderで取得して判定');
  assert.ok(!html.includes('AREA_PUBLISHED_FALLBACK'), '全公開フォールバックなし');
  assert.ok(!html.includes('published: false'), 'published固定なし');
  const pkg = readJson('../package.json');
  assert.ok(pkg.description.includes('全エリア公開'));
  assert.ok(!pkg.description.includes('全エリア未公開'));
  assert.ok(pkg.scripts.test.includes('test/all-area-publish.test.js'));
});

test('AC-PB2 解錠はLLMセットアップ完了のみ、現在への帰還は止めない', () => {
  assert.equal(judgeEraChange({ llmReady: false, currentYear: 2026, targetYear: 1800 }).allowed, false);
  assert.equal(judgeEraChange({ llmReady: true, currentYear: 2026, targetYear: 1800 }).allowed, true);
  assert.equal(judgeEraChange({ llmReady: false, currentYear: 1800, targetYear: 2026 }).allowed, true);
  assert.ok(!('devUnlocked' in judgeEraChange({ llmReady: false, currentYear: 2026, targetYear: 1800 })));
  const tm = new TimeMachineService(null, 2026);
  assert.equal(tm.getUnlockState(1800).allowed, false);
  tm.setUnlockState({ llmReady: true });
  assert.equal(tm.getUnlockState(1800).allowed, true);
  tm.setUnlockState({ llmReady: false });
  assert.equal(tm.returnToPresent().ok, true);
});

test('AC-PB2 公開鍵リスト空・未署名は検証失敗（未署名実行経路なし）', async () => {
  assert.deepEqual(REMOTE_CODE_PUBLIC_KEYS, []);
  const verifier = new RemoteCodeSignatureVerifier();
  const res = await verifier.verify({
    code_id: 'x', kind: 'code', version: '1', key_id: 'unknown',
    disabled: false, chunk_count: 1, body: 'globalThis.__pwned = true',
    body_length: 26, body_sha256: '0'.repeat(64), signature: '',
  });
  assert.equal(res.ok, false);
  assert.equal(globalThis.__pwned, undefined);
  const readme = readText('../README.md');
  assert.ok(readme.includes('遠隔操作') && readme.includes('緊急停止は使えない'),
    '遠隔操作・緊急停止が使えないことが記録される');
  assert.ok(!readme.includes('開発者確認モード') && !readme.includes('全エリア未公開'));
});

test('AC-PB4 モデル・マニフェスト・ポーズ・楽譜・色は不変（版数据え置き）', () => {
  const male = readJson('../src/assets/models/avatar-body-male.json');
  const female = readJson('../src/assets/models/avatar-body-female.json');
  for (const spec of [male, female]) {
    assert.equal(spec.version, '6', spec.id);
    assert.equal(spec.published, true, spec.id);
    assert.equal(spec.bones.length, 61, spec.id);
    assert.equal(spec.tendons.length, 92, spec.id);
    assert.equal(spec.rowOrder.length, 108, spec.id);
  }
  assert.equal(male.mesh.color, '#87CEEB');
  assert.equal(female.mesh.color, '#F09199');
  const man = readJson('../src/assets/manifests/models-manifest.json');
  assert.equal(man.version, '15');
  const defs = readJson('../src/assets/motions/intent-pose-map.json');
  assert.equal(Object.keys(defs.poses).length, 70);
  const mm = readJson('../src/assets/motions/motion-musicxml-manifest.json');
  assert.equal(Object.values(mm.categories).flatMap((c) => c.scores).length, 35);
});
