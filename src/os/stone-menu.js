// ストーンメニュー：メニューエリアにハウス1つ＋アプリストーン9個（3×3）。
// アイコン＋文字表示（設定=歯車、開拓=チェーンソー、タイムマシン=スポーツカー）。
// ストーンはカーリング対戦以外では動かさない。承認待ちは黄色の承認待ち
// アプリストーンだけとし、件数バッジを付ける（赤いストーンは置かない）。
// タップでリンク中央の平らな2D画面を開きカメラを切り替える（浮いたカードにしない）。

export const APP_STONES = Object.freeze([
  Object.freeze({ id: 'shop', name: '店舗', icon: 'shop', color: '#c0392b', col: 0, row: 0, desc: '店舗エリアへ入場します。' }),
  Object.freeze({ id: 'kaitaku', name: '開拓', icon: 'chainsaw', color: '#27864a', col: 1, row: 0, desc: '開拓エリアへ入場します。' }),
  Object.freeze({ id: 'modeling', name: 'モデリング', icon: 'cube', color: '#7d4fa6', col: 2, row: 0, desc: '職人エージェントとのモデリングを開きます。' }),
  Object.freeze({ id: 'chat', name: 'チャット', icon: 'chat', color: '#2f6fb2', col: 0, row: 1, desc: 'LLMチャットを開きます。' }),
  Object.freeze({ id: 'approval', name: '承認待ち', icon: 'check', color: '#d99a00', col: 1, row: 1, desc: '承認待ちの操作を確認します。' }),
  Object.freeze({ id: 'history', name: '履歴', icon: 'history', color: '#5b7a8c', col: 2, row: 1, desc: '操作と監査の履歴を開きます。' }),
  Object.freeze({ id: 'settings', name: '設定', icon: 'gear', color: '#44546a', col: 0, row: 2, desc: '画面サイズ・縦横比と各ストーンの音符を設定します。' }),
  Object.freeze({ id: 'data', name: 'データ', icon: 'data', color: '#0f8b8d', col: 1, row: 2, desc: '端末内データのエクスポート／インポート。' }),
  Object.freeze({ id: 'timemachine', name: 'タイムマシン', icon: 'car', color: '#b03a7a', col: 2, row: 2, desc: '時代移動とスポーツカー往来を開きます。' }),
]);

// メニューエリア内の静止位置（割合座標）。ハウスはメニューエリアに1つだけ。
export const MENU_HOUSE = Object.freeze({ id: 'house', label: 'カーリング対戦', x: 0.5, y: 0.16 });
export function stonePosition(stone) {
  return { x: 0.18 + stone.col * 0.32, y: 0.42 + stone.row * 0.24 };
}

export class StoneMenu {
  constructor({ screen = null } = {}) {
    this._screen = screen;
    this._approvalCount = 0;
    this._inGame = false;
    this._openAppId = null;
  }

  get inGame() { return this._inGame; }
  get approvalCount() { return this._approvalCount; }

  setApprovalCount(count) {
    this._approvalCount = Math.max(0, Math.trunc(Number(count) || 0));
    return this._approvalCount;
  }

  // 対戦中はストーンの文字を消す。対戦以外では静止位置から動かさない。
  stones() {
    return APP_STONES.map((stone) => ({
      ...stone,
      position: stonePosition(stone),
      labelVisible: !this._inGame,
      // 承認待ちは黄色ストーン＋件数バッジのみ。赤ストーンは存在しない。
      yellow: stone.id === 'approval',
      badge: stone.id === 'approval' && this._approvalCount > 0 && !this._inGame
        ? this._approvalCount : null,
    }));
  }

  house() { return { ...MENU_HOUSE, count: 1, inMenuAreaOnly: true }; }

  // タップ：ストーンは静止したままリンク中央の平らな画面を開きカメラ切替。
  tapStone(appId) {
    if (this._inGame) return { ok: false, reason: 'in_game' };
    const stone = APP_STONES.find((s) => s.id === appId);
    if (!stone) return { ok: false, reason: 'unknown_app' };
    this._openAppId = appId;
    this._screen?.show(appId, { title: stone.name, desc: stone.desc }, 'rink-center');
    return { ok: true, appId, cameraId: 'center-top', surfaceId: 'rink-center',
      stoneMoved: false, flat: true, shadow: 'none' };
  }

  closeApp() {
    this._openAppId = null;
    this._screen?.setCamera('menu-top');
    return { ok: true, cameraId: 'menu-top' };
  }

  // ハウスタップがカーリング対戦の入口。
  tapHouse() {
    if (this._inGame) return { ok: false, reason: 'in_game' };
    return { ok: true, entry: 'curling-match', cameraId: 'menu-top' };
  }

  setInGame(inGame) {
    this._inGame = Boolean(inGame);
    return this._inGame;
  }

  getState() {
    return { house: this.house(), stones: this.stones(),
      approvalCount: this._approvalCount, inGame: this._inGame,
      openAppId: this._openAppId };
  }
}
