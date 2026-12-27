// 標準スケートの隊形（段階4）。
// [定義元: フィギュアスケートエリア詳細設計書 第11章]
// 楕円 長半径10.0m・短半径6.5m・周回24.0秒・位相差0.22rad、
// 法線方向オフセット±0.6m（横間隔1.2m）。滑走ポーズはMusicXML定型動作で再生し、
// 衣装なし・髪なし・全身単色（眼球同色）を維持する。
export const SKATE_ELLIPSE = Object.freeze({
  a: 10.0, b: 6.5, periodSec: 24.0, phaseDiffRad: 0.22, lateralOffsetM: 0.6,
});
export const STANDARD_SKATE_INTENT = 'skate_circulation';

// 楕円上の点と外向き法線（勾配方向を正規化）。theta は位相。
export function ellipsePoint(theta, lateralOffset = 0) {
  const { a, b } = SKATE_ELLIPSE;
  const x = a * Math.cos(theta);
  const z = -b * Math.sin(theta);
  // 楕円 x^2/a^2 + z^2/b^2 = 1 の勾配 (2x/a^2, 2z/b^2) が外向き法線
  let nx = x / (a * a);
  let nz = z / (b * b);
  const nl = Math.hypot(nx, nz) || 1;
  nx /= nl; nz /= nl;
  const dx = -a * Math.sin(theta);
  const dz = -b * Math.cos(theta);
  return {
    x: x + nx * lateralOffset,
    z: z + nz * lateralOffset,
    y: 0,
    normal: { x: nx, z: nz },
    yaw: Math.atan2(dx, dz),
    theta,
    lateralOffset,
  };
}

// 男女の標準スケート位置。男性は法線+0.6m、女性は-0.6m（横間隔1.2m）。
// 位相差0.22radを保つため、横方向成分の間隔が1.2mになる。
export function standardSkatePositions(phaseRad) {
  // 位相差により法線同士が傾くため、横間隔が設計値1.2mちょうどになるよう
  // オフセット量を補正する（公称±0.6m、補正後0.60〜0.61m）。
  const nMale = ellipsePoint(phaseRad, 0).normal;
  const nFemale = ellipsePoint(phaseRad + SKATE_ELLIPSE.phaseDiffRad, 0).normal;
  const cosDelta = nMale.x * nFemale.x + nMale.z * nFemale.z;
  const offset = (2 * SKATE_ELLIPSE.lateralOffsetM) / (1 + cosDelta);
  const male = ellipsePoint(phaseRad, offset);
  const female = ellipsePoint(phaseRad + SKATE_ELLIPSE.phaseDiffRad, -offset);
  // 横間隔: 男性位置を女性の法線方向へ射影した成分差（設計の1.2m）
  const lateralSeparation = Math.abs(
    (male.x - female.x) * female.normal.x + (male.z - female.z) * female.normal.z
    - ((ellipsePoint(phaseRad, 0).x - ellipsePoint(phaseRad + SKATE_ELLIPSE.phaseDiffRad, 0).x) * female.normal.x
      + (ellipsePoint(phaseRad, 0).z - ellipsePoint(phaseRad + SKATE_ELLIPSE.phaseDiffRad, 0).z) * female.normal.z),
  );
  return {
    male, female,
    lateralSeparationM: lateralSeparation,
    distanceM: Math.hypot(male.x - female.x, male.z - female.z),
    poseIntent: STANDARD_SKATE_INTENT,
  };
}

// 優先順位（公演 ＞ MIDI演奏連動 ＞ 氷面モニター待機 ＞ 標準スケート）。
// リンク端待機位置はリンク北端寄りの端（ボード内側）。
export const RINK_EDGE_WAIT = Object.freeze({
  male: Object.freeze({ x: -1.2, y: 0, z: -15.6, yaw: 0 }),
  female: Object.freeze({ x: 1.2, y: 0, z: -15.6, yaw: 0 }),
});
export function resolveSkatePriority({ showActive = false, performanceActive = false, iceMonitorVisible = false } = {}) {
  if (showActive) return 'show';
  if (performanceActive) return 'midi-dance';
  if (iceMonitorVisible) return 'rink-edge-wait';
  return 'standard-skate';
}
