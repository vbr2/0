/**
 * intent-pose-map.json の共有取得（TI-E23-01）。
 * モーション資産とアバター描画が同じ定義を二重取得しないよう、
 * 取得Promiseを1つに共有する。失敗時は次回呼び出しで再取得できる。
 */
export const POSE_MAP_PATH = './src/assets/motions/intent-pose-map.json';

let cachedPromise = null;

export function fetchPoseMap(fetchFn = globalThis.fetch) {
  if (!cachedPromise) {
    cachedPromise = (async () => {
      const res = await fetchFn(POSE_MAP_PATH, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`POSE_MAP_HTTP_${res.status}`);
      return res.json();
    })();
    cachedPromise.catch(() => { cachedPromise = null; });
  }
  return cachedPromise;
}

export function resetPoseMapCache() {
  cachedPromise = null;
}
