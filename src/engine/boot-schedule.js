/**
 * 起動段階分割スケジューラ（TI-E23-01／TI-S-I14、TTI 3.0秒達成）。
 *
 * 起動直後に不要な重い初期化（アバター本体・モーション資産・Rapier物理）は
 * ここへ登録し、ハブが操作可能になった合図（markHubInteractive）の後、
 * 静穏窓（既定1.3秒）を確保してから優先順に1件ずつ、合間にメインスレッドへ
 * 制御を返しながら実行する。操作応答を挟める状態を先に作り、遅延分は
 * 仮表示・フォールバックで表示と操作を維持したまま後から反映する。
 * 合図が来ない入口（テスト・別画面）では上限時間で開始し、到達を保証する。
 * 非ブラウザ環境では従来どおり即時実行する。
 */

const DEFAULT_QUIET_MS = 1300;
const DEFAULT_FALLBACK_MS = 9000;

let interactiveAt = null;
let interactiveWaiters = [];
let queue = [];
let processing = false;
let fallbackTimer = null;

export function markHubInteractive() {
  if (interactiveAt !== null) return interactiveAt;
  interactiveAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const waiters = interactiveWaiters;
  interactiveWaiters = [];
  for (const resolve of waiters) resolve(interactiveAt);
  return interactiveAt;
}

export function hubInteractiveAt() {
  return interactiveAt;
}

function yieldToMain() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

async function waitForSlot(quietMs, fallbackMs) {
  if (interactiveAt === null) {
    await Promise.race([
      new Promise((resolve) => interactiveWaiters.push(resolve)),
      new Promise((resolve) => { fallbackTimer = setTimeout(resolve, fallbackMs); }),
    ]);
    if (fallbackTimer) { clearTimeout(fallbackTimer); fallbackTimer = null; }
  }
  if (interactiveAt !== null && quietMs > 0) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const remain = interactiveAt + quietMs - now;
    if (remain > 0) await new Promise((resolve) => setTimeout(resolve, remain));
  }
  // 静穏窓の後にアイドルで開始する（上限付きで到達を保証する）
  if (typeof requestIdleCallback === 'function') {
    await new Promise((resolve) => requestIdleCallback(resolve, { timeout: 2000 }));
  }
}

async function processQueue(quietMs, fallbackMs) {
  if (processing) return;
  processing = true;
  try {
    await waitForSlot(quietMs, fallbackMs);
    while (queue.length) {
      queue.sort((a, b) => a.priority - b.priority);
      const task = queue.shift();
      try {
        task.resolve(await task.fn());
      } catch (e) {
        task.reject(e);
      }
      // 次の遅延初期化の前に操作応答・描画を挟む
      await yieldToMain();
    }
  } finally {
    processing = false;
    if (queue.length) processQueue(quietMs, fallbackMs);
  }
}

/**
 * 遅延初期化を登録する。priority が小さい順に1件ずつ実行する。
 * @returns {Promise<any>} fn の結果
 */
export function enqueueDeferred(name, priority, fn, options = {}) {
  if (typeof window === 'undefined') {
    // 非ブラウザ（Nodeテスト等）は従来どおり即時実行する
    return Promise.resolve().then(fn);
  }
  const quietMs = options.quietMs ?? DEFAULT_QUIET_MS;
  const fallbackMs = options.fallbackMs ?? DEFAULT_FALLBACK_MS;
  return new Promise((resolve, reject) => {
    queue.push({ name, priority, fn, resolve, reject });
    processQueue(quietMs, fallbackMs);
  });
}

/** テスト用: 状態を初期化する */
export function resetBootScheduleForTest() {
  interactiveAt = null;
  interactiveWaiters = [];
  queue = [];
  processing = false;
  if (fallbackTimer) { clearTimeout(fallbackTimer); fallbackTimer = null; }
}
