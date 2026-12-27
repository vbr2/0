// 話題分類器（段階4）: 回答側テキストを7話題へ分類する。
// [定義元: 店舗詳細設計書 第4章]
// craft_wood 木工・商品 / craft_sew 洋裁・服 / welcome 挨拶・接客・軒先 /
// stage 舞台・黒御簾・演奏 / zashiki 座敷・床の間・お茶 /
// garden 日本庭園・縁側 / idle 該当なし時の定位置待機。
// 分類結果で話題アンカーの目標座標を取得して歩いて移動する（瞬間移動しない）。

export const TOPICS = Object.freeze([
  'craft_wood', 'craft_sew', 'welcome', 'stage', 'zashiki', 'garden', 'idle',
]);

const TOPIC_KEYWORDS = {
  craft_wood: ['木工', '木材', '家具', '椅子', '机', 'テーブル', '作業台', '製材', '丸太', '彫刻', '商品', '木の'],
  craft_sew: ['洋裁', '裁断', '型紙', 'ミシン', '服', '着物', '縫', '布', '衣装'],
  welcome: ['こんにちは', 'いらっしゃい', 'ようこそ', '挨拶', '軒先', '入口', 'お迎え', '接客'],
  stage: ['舞台', '講談', '落語', '演奏', '音楽', '楽器', '黒御簾', '回り舞台', '公演', '歌'],
  zashiki: ['座敷', '床の間', 'お茶', '茶道', '畳', '掛け軸', '花'],
  garden: ['庭園', '庭', '縁側', '池', '松', '紅葉', '石灯籠', 'ベランダ'],
};

// 回答側テキストを分類する。同点は話題順（craft_wood優先）で決め、
// 該当なしは idle。スコアと根拠語を返して検証可能にする。
export function classifyTopic(text) {
  const t = String(text || '');
  let best = { topic: 'idle', score: 0, matched: [] };
  for (const topic of TOPICS.slice(0, 6)) {
    const matched = TOPIC_KEYWORDS[topic].filter((kw) => t.includes(kw));
    const score = matched.reduce((sum, kw) => sum + kw.length, 0);
    if (score > best.score) best = { topic, score, matched };
  }
  return best;
}
