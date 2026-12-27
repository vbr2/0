// MotionPlayerへの定義・楽譜読込（段階2配線）。
// intent-pose-map.json の定義を読み込み、意図定義が指す楽譜35件
// （男女variantを含む）を全て取得して各MotionPlayerへ登録する。
// 取得失敗した楽譜は登録せず、その意図は再生しない
// （全体版フォールバックなし）。

import { fetchPoseMap, POSE_MAP_PATH } from './pose-map-cache.js';

export const MOTION_DEFINITIONS_PATH = POSE_MAP_PATH;

export function scoreEntriesFromDefinitions(defs) {
  const entries = [];
  for (const [intentId, clip] of Object.entries(defs?.intents || {})) {
    if (clip?.variants) {
      for (const [variant, variantDef] of Object.entries(clip.variants)) {
        if (variantDef?.score) entries.push({ intentId, variant, path: variantDef.score });
      }
    } else if (clip?.score) {
      entries.push({ intentId, variant: null, path: clip.score });
    }
  }
  return entries;
}

export async function loadMotionAssets(players, fetchFn = globalThis.fetch, basePath = '.') {
  const list = (Array.isArray(players) ? players : [players]).filter(Boolean);
  if (!list.length || typeof fetchFn !== 'function') {
    return { ok: false, intentCount: 0, poseCount: 0, scoreCount: 0, failed: ['fetch-unavailable'] };
  }
  const resolve = (path) => (path.startsWith('./') || path.startsWith('src/'))
    ? `${basePath}/${path.replace(/^\.\//, '')}` : path;
  // 定義はアバター描画と共有取得する（二重取得しない、TI-E23-01）
  const defs = basePath === '.'
    ? await fetchPoseMap(fetchFn)
    : await (async () => {
      const res = await fetchFn(resolve(MOTION_DEFINITIONS_PATH), { cache: 'no-cache' });
      if (!res.ok) throw new Error(`motion definitions fetch ${res.status}`);
      return res.json();
    })();
  const entries = scoreEntriesFromDefinitions(defs);
  const failed = [];
  let scoreCount = 0;
  await Promise.all(entries.map(async (entry) => {
    try {
      const res = await fetchFn(resolve(entry.path), { cache: 'no-cache' });
      if (!res.ok) throw new Error(String(res.status));
      const xml = await res.text();
      let registered = false;
      for (const player of list) {
        registered = player.loadScoreXml(entry.intentId, xml, entry.variant) || registered;
      }
      if (registered) scoreCount += 1;
      else failed.push(entry.path);
    } catch {
      failed.push(entry.path);
    }
  }));
  // 定義は楽譜登録後に読み込む（保留中の意図が楽譜未登録で落ちないように）
  for (const player of list) player.loadMotionDefinitions(defs);
  return {
    ok: failed.length === 0,
    intentCount: Object.keys(defs.intents || {}).length,
    poseCount: Object.keys(defs.poses || {}).length,
    scoreCount,
    failed,
  };
}
