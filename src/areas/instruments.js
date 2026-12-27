// 楽器11種の演奏ポーズ・保持位置・MusicXML接続（段階4）。
// [定義元: 店舗詳細設計書 第8.1節「楽器別 演奏ポーズ・保持位置・MusicXML接続仕様（全11種）」]
// アンカー座標はキャラクター胸部基準原点（単位m、右手系Y-up）。
// 携帯楽器は木材10とチャット完結で交換し、現在地で演奏できる。計10ゾーンの
// 音響パラメータが切り替わり、現在ゾーン名を案内する。演奏記録は同期・保存しない。
// 楽器単体の3D造形はモデル別設計書が正本であり、本モジュールは保持・演奏の接続のみ。
import { judgeAcousticZone, getZoneParams, ZONE_LABELS } from '../audio/acoustic-zones.js';

export const INSTRUMENTS = Object.freeze([
  { id: 'acoustic_guitar', name: 'アコースティックギター', pose: '店舗ポーズ_座りギター', standingPose: '店舗ポーズ_立ちギター',
    rightHand: [0.08, -0.05, 0.22], leftHand: [-0.28, 0.05, 0.26], support: '右大腿上・胸部密着',
    drive: '全10ゾーン携行・アルペジオ／ストローク振幅連動', portable: true, scoreId: 'sample-demo' },
  { id: 'electric_guitar', name: 'エレキギター', pose: '店舗ポーズ_立ちエレキギター',
    rightHand: [0.09, -0.04, 0.20], leftHand: [-0.30, 0.06, 0.25], support: '肩ストラップ斜め掛け',
    drive: 'ロック舞台・音高で左腕位置・右手ピッキング駆動', portable: true, scoreId: 'sample-demo' },
  { id: 'electric_bass', name: 'エレキベース', pose: '店舗ポーズ_立ちエレキベース',
    rightHand: [0.09, -0.05, 0.20], leftHand: [-0.35, 0.07, 0.26], support: '肩ストラップ腰位置保持',
    drive: 'ロック舞台・低音ノートで指弾き交互腱と左腕駆動', portable: true, scoreId: 'sample-demo' },
  { id: 'wood_bass', name: 'ウッドベース', pose: '店舗ポーズ_立ちウッドベース',
    rightHand: [0.12, 0.15, 0.28], leftHand: [-0.08, 0.58, 0.24], support: '左肩から腰への傾斜密着とエンドピン接地',
    drive: 'クラシック／ジャズ舞台・拍頭ピチカートと左腕上下駆動', portable: false, scoreId: 'sample-demo' },
  { id: 'violin', name: 'バイオリン', pose: '店舗ポーズ_立ちバイオリン',
    rightHand: [0.14, 0.34, 0.28], leftHand: [-0.18, 0.38, 0.32], support: '左鎖骨・顎当て挟み保持',
    drive: 'クラシック舞台・音長／音高で右腕ボウイング速度・左指押弦駆動', portable: true, scoreId: 'sample-demo' },
  { id: 'piano', name: 'ピアノ', pose: '店舗ポーズ_座りピアノ',
    rightHand: [0.18, -0.08, 0.32], leftHand: [-0.18, -0.08, 0.32], support: 'ピアノ椅子着座・本体床固定',
    drive: 'クラシック／ジャズ舞台・音高帯域で左右手振分けし打鍵腱駆動', portable: false, scoreId: 'sample-demo' },
  { id: 'saxophone', name: 'サックス', pose: '店舗ポーズ_立ちサックス',
    rightHand: [0.06, 0.04, 0.26], leftHand: [-0.05, 0.16, 0.24], support: 'ネックストラップと口元 (0.00, 0.44, 0.16)',
    drive: 'ジャズ舞台・発音区間で胸部呼吸膨張・両手指キイ押下腱駆動', portable: true, scoreId: 'sample-demo' },
  { id: 'drum_set', name: 'ドラムセット', pose: '店舗ポーズ_座りドラム',
    rightHand: [0.18, -0.04, 0.34], leftHand: [-0.18, -0.04, 0.34], support: 'スローン着座と右足ペダル接地',
    drive: 'ジャズ／ロック舞台・打楽器ノート種別で両腕振り・右足キック駆動', portable: false, scoreId: 'sample-demo' },
  { id: 'sanshin', name: '三線', pose: '店舗ポーズ_座り三線',
    rightHand: [0.08, -0.04, 0.22], leftHand: [-0.26, 0.06, 0.24], support: '右大腿上・胴垂直保持',
    drive: '沖縄舞台／携行・琉球音階で右手バチ・左手勘所移動腱駆動', portable: true, scoreId: 'sample-demo' },
  { id: 'eisa_drum', name: '島太鼓・エイサー太鼓', pose: '店舗ポーズ_立ちエイサー太鼓',
    rightHand: [0.10, 0.04, 0.30], leftHand: [-0.14, 0.02, 0.24], support: '肩掛け帯正面斜め抱え',
    drive: '沖縄舞台・強弱／拍で右腕バチ振り・腰捻り腱駆動', portable: true, scoreId: 'sample-demo' },
  { id: 'classical_guitar_shop', name: 'クラシックギター（店舗用）', pose: '店舗ポーズ_座りギター',
    attach: { position: [-0.22, 0.74, 0.24], rotation: [-0.18, 0.08, -1.15] },
    rightHand: [0.08, -0.05, 0.22], leftHand: [-0.28, 0.05, 0.26], support: '店舗常設プロップとして常時装着制御',
    drive: 'MusicXMLによる楽曲演奏は将来拡張対象', portable: false, scoreId: null },
]);

export function instrumentById(id) {
  return INSTRUMENTS.find((i) => i.id === id) || null;
}

// チャット文から楽器名・交換／演奏の意図を読む（チャット完結の交換手順）。
export function parseInstrumentChat(text) {
  const t = String(text || '');
  const aliases = {
    acoustic_guitar: ['アコースティックギター', 'アコギ'],
    electric_guitar: ['エレキギター'],
    electric_bass: ['エレキベース'],
    wood_bass: ['ウッドベース', 'コントラバス'],
    violin: ['バイオリン', 'ヴァイオリン'],
    piano: ['ピアノ'],
    saxophone: ['サックス', 'サクソフォン'],
    drum_set: ['ドラムセット', 'ドラム'],
    sanshin: ['三線'],
    eisa_drum: ['島太鼓', 'エイサー太鼓', 'エイサー'],
    classical_guitar_shop: ['クラシックギター'],
  };
  const found = INSTRUMENTS.find((i) => (aliases[i.id] || []).some((a) => t.includes(a)))
    || (t.includes('ギター') ? instrumentById('acoustic_guitar') : null)
    || (t.includes('ベース') ? instrumentById('electric_bass') : null);
  const wantsExchange = /交換|入手|買|ほしい|欲しい/.test(t);
  const wantsPlay = /演奏|弾|吹|叩|鳴ら/.test(t);
  if (!found && !/楽器/.test(t)) return null;
  return {
    instrumentId: found?.id || 'acoustic_guitar',
    action: wantsPlay && !wantsExchange ? 'play' : 'exchange',
  };
}

// 現在地演奏: ゾーン判定・パラメータ・ゾーン名案内・ポーズ/保持を返す。
// 発音とモーションは同一MusicXMLで一体駆動する（呼び出し側がMotionPlayerへ渡す）。
export function planInstrumentPerformance({ instrumentId, areaId, position, year = 2026 } = {}) {
  const instrument = instrumentById(instrumentId);
  if (!instrument) return { ok: false, reason: 'unknown_instrument' };
  const zoneId = judgeAcousticZone({ areaId, position, year });
  return {
    ok: true,
    instrumentId,
    pose: instrument.pose,
    rightHand: instrument.rightHand,
    leftHand: instrument.leftHand,
    support: instrument.support,
    drive: instrument.drive,
    scoreId: instrument.scoreId,
    scoreFile: instrument.scoreId ? `src/assets/scores/${instrument.scoreId}.musicxml` : null,
    zoneId,
    zoneLabel: ZONE_LABELS[zoneId] || zoneId,
    zoneParams: getZoneParams(zoneId),
    announcement: `音響ゾーン: ${ZONE_LABELS[zoneId] || zoneId}で${instrument.name}を演奏します。`,
    recordSaved: false, // 演奏記録は同期・保存しない
  };
}
