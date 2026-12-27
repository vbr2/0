/**
 * wllama（@wllama/wllama 4.1.0同梱）の遅延ロードと生成。
 * - 検証済みindex.js／wasmだけを使う（資産マニフェスト照合後）。
 * - GitHub PagesはCOOP/COEP不可のため単一スレッド（n_threads: 1）前提。
 *   マルチスレッドとRPCワーカーは使わない。互換ビルドCDNは使わない
 *   （setCompat(null)）。通常ビルドが動かない環境ではLLMなしへフォールバック。
 * - モデルは検証済みOPFS Fileを loadModel() へ渡す。
 *   wllama内蔵のHugging Face取得経路は使わない（検証を自前で一本化）。
 */
import { LocalAssetLoader } from './local-asset-loader.js';

export const WLLAMA_LOAD_PARAMS = {
  n_threads: 1,
  rpc_workers: 0,
  n_ctx: 2048,
};

export async function createWllamaRuntime({
  assetLoader = new LocalAssetLoader(),
  modelFile,
  loadParams = {},
  importImpl = null,
} = {}) {
  if (!modelFile) throw new Error('MODEL_FILE_REQUIRED');
  const mod = importImpl
    ? await importImpl()
    : await assetLoader.importVerifiedModule('wllama-js');
  const { Wllama } = mod;
  if (typeof Wllama !== 'function') throw new Error('WLLAMA_EXPORT_MISSING');
  const wasmUrl = await assetLoader.verifiedBlobUrl('wllama-wasm', 'application/wasm');
  const wllama = new Wllama({ default: wasmUrl });
  if (typeof wllama.setCompat === 'function') wllama.setCompat(null);
  try {
    await wllama.loadModel([modelFile], { ...WLLAMA_LOAD_PARAMS, ...loadParams, n_threads: 1, rpc_workers: 0 });
  } catch (err) {
    try { await wllama.exit?.(); } catch { /* 解放済み */ }
    URL.revokeObjectURL(wasmUrl);
    const wrapped = new Error('WLLAMA_LOAD_FAILED');
    wrapped.reason = 'WLLAMA_LOAD_FAILED';
    wrapped.notice = 'ローカルLLMの初期化に失敗しました（この端末・ブラウザでは動作しない可能性があります）。LLMなしで継続します。';
    wrapped.cause = err;
    throw wrapped;
  }

  let exited = false;
  return {
    kind: 'wllama',
    loadParams: { ...WLLAMA_LOAD_PARAMS, ...loadParams, n_threads: 1, rpc_workers: 0 },
    async generate(messages, { onToken = null, maxTokens = 256 } = {}) {
      const startedAt = Date.now();
      let firstTokenAt = null;
      let text = '';
      const stream = await wllama.createChatCompletion({
        messages,
        max_tokens: maxTokens,
        temperature: 0.7,
        stream: true,
      });
      for await (const chunk of stream) {
        const piece = chunk?.choices?.[0]?.delta?.content || '';
        if (piece) {
          if (firstTokenAt == null) firstTokenAt = Date.now();
          text += piece;
          onToken?.(piece);
        }
      }
      const finishedAt = Date.now();
      return {
        text,
        ttftMs: firstTokenAt == null ? null : firstTokenAt - startedAt,
        totalMs: finishedAt - startedAt,
      };
    },
    async exit() {
      if (exited) return;
      exited = true;
      try { await wllama.exit?.(); } finally { URL.revokeObjectURL(wasmUrl); }
    },
    close() { return this.exit(); },
  };
}
