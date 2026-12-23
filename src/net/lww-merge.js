/**
 * LWW (Last-Write-Wins) 比較純粋関数。
 * 優先順位: 1) timestamp (降順で勝ち) 2) seq (降順) 3) deviceId (辞書順で後が勝ち)
 */
export function compareLww(a, b) {
  const tsA = Number(a?.timestamp ?? 0);
  const tsB = Number(b?.timestamp ?? 0);
  if (tsA !== tsB) return tsA > tsB ? 1 : -1;

  const seqA = Number(a?.seq ?? 0);
  const seqB = Number(b?.seq ?? 0);
  if (seqA !== seqB) return seqA > seqB ? 1 : -1;

  const idA = String(a?.deviceId ?? '');
  const idB = String(b?.deviceId ?? '');
  if (idA === idB) return 0;
  return idA > idB ? 1 : -1;
}

export function mergeLwwEntry(current, incoming) {
  if (!current) return incoming;
  return compareLww(incoming, current) >= 0 ? incoming : current;
}
