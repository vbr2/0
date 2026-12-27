// 茶道七則意図ID（2026-12-25 22:07 JST Bacon承認「茶道七則の男女別動作はこの構成で承認します」評点4.0により本登録）
// 旧意図ID 7種（bow・apologize・happy・think・work・cheer・bye）はラベルから外しエイリアスなし。waveは分類ラベルに含めず維持のみ。
export const INTENTS = [
  'tea_serve',
  'charcoal_place',
  'season_comfort',
  'flower_arrange',
  'early_ready',
  'umbrella_ready',
  'guest_care'
];

const INTENT_SET = new Set(INTENTS);

const RULES = [
  { intent: 'tea_serve', keywords: ['お茶', '一服', '点て', '茶碗', '飲みやすい', '服のよき'] },
  { intent: 'charcoal_place', keywords: ['炭', '湯', '沸く', '釜', '注ぐ'] },
  { intent: 'season_comfort', keywords: ['夏', '冬', '涼し', '暖か', 'うちわ', '火に当'] },
  { intent: 'flower_arrange', keywords: ['花', '野', '活け', '生け', '摘'] },
  { intent: 'early_ready', keywords: ['早め', '刻限', '時計', '急ぐ', '時間'] },
  { intent: 'umbrella_ready', keywords: ['雨', '傘', '降ら', '雨の用意'] },
  { intent: 'guest_care', keywords: ['相客', 'お客様', '皆様', 'こんにちは', 'よろしく', '申し訳', 'ありがとう', '感謝'] }
];

export function classifyIntentByRules(text) {
  if (!text || typeof text !== 'string') {
    return 'guest_care';
  }
  for (const rule of RULES) {
    for (const kw of rule.keywords) {
      if (text.includes(kw)) {
        return rule.intent;
      }
    }
  }
  return 'guest_care';
}

const TRAINING_DATA = [
  { text: '茶は服のよきように点てます。', intent: 'tea_serve' },
  { text: 'お茶を一服いかがですか。', intent: 'tea_serve' },
  { text: '茶碗を温めてお茶を点てます。', intent: 'tea_serve' },
  { text: '飲みやすい加減でお茶をどうぞ。', intent: 'tea_serve' },
  { text: '一服のお茶でほっとしましょう。', intent: 'tea_serve' },
  { text: 'お茶の点て方をご案内します。', intent: 'tea_serve' },
  { text: '茶碗を持ってお茶を味わってください。', intent: 'tea_serve' },
  { text: '服のよきように点てたお茶です。', intent: 'tea_serve' },

  { text: '炭は湯の沸くように置きます。', intent: 'charcoal_place' },
  { text: '釜の湯が沸いてきました。', intent: 'charcoal_place' },
  { text: '炭をくべて火を整えます。', intent: 'charcoal_place' },
  { text: 'お湯を注いで温めます。', intent: 'charcoal_place' },
  { text: '湯の沸く音が聞こえます。', intent: 'charcoal_place' },
  { text: '釜に炭を足しましょう。', intent: 'charcoal_place' },
  { text: '沸いた湯を注ぎます。', intent: 'charcoal_place' },
  { text: '炭火で湯を沸かします。', intent: 'charcoal_place' },

  { text: '夏は涼しく、冬は暖かにいたします。', intent: 'season_comfort' },
  { text: 'うちわで涼しい風を送ります。', intent: 'season_comfort' },
  { text: '冬は暖かくしてお待ちください。', intent: 'season_comfort' },
  { text: '火に当たって暖まってください。', intent: 'season_comfort' },
  { text: '夏の涼しさをお楽しみください。', intent: 'season_comfort' },
  { text: '暖かい部屋でおくつろぎください。', intent: 'season_comfort' },
  { text: 'うちわをご用意しました。', intent: 'season_comfort' },
  { text: '冬の寒さに暖かく備えます。', intent: 'season_comfort' },

  { text: '花は野にあるように活けます。', intent: 'flower_arrange' },
  { text: '野の花を摘んできました。', intent: 'flower_arrange' },
  { text: '花を生けて飾りましょう。', intent: 'flower_arrange' },
  { text: '摘んだ花を活けてください。', intent: 'flower_arrange' },
  { text: '野にあるような花の姿です。', intent: 'flower_arrange' },
  { text: '花入に花を活けます。', intent: 'flower_arrange' },
  { text: '季節の花を摘みました。', intent: 'flower_arrange' },
  { text: '花の傾きを整えて活けます。', intent: 'flower_arrange' },

  { text: '刻限は早めにご用意ください。', intent: 'early_ready' },
  { text: '時計を見て早めに動きましょう。', intent: 'early_ready' },
  { text: '時間に余裕を持って急ぎます。', intent: 'early_ready' },
  { text: '早めの準備が大切です。', intent: 'early_ready' },
  { text: '刻限まであと少しです。', intent: 'early_ready' },
  { text: '時計を確認して急いでください。', intent: 'early_ready' },
  { text: '時間を守って早めにどうぞ。', intent: 'early_ready' },
  { text: '急ぐときほど早めの支度を。', intent: 'early_ready' },

  { text: '降らずとも雨の用意をいたします。', intent: 'umbrella_ready' },
  { text: '傘をご用意しました。', intent: 'umbrella_ready' },
  { text: '雨が降りそうです。', intent: 'umbrella_ready' },
  { text: '雨の用意をして出かけましょう。', intent: 'umbrella_ready' },
  { text: '傘を差してお帰りください。', intent: 'umbrella_ready' },
  { text: '降らなくても傘は持ってください。', intent: 'umbrella_ready' },
  { text: '雨上がりの庭をご覧ください。', intent: 'umbrella_ready' },
  { text: '傘立てに傘があります。', intent: 'umbrella_ready' },

  { text: '相客の皆様、ありがとうございます。', intent: 'guest_care' },
  { text: 'こんにちは、よろしくお願いします。', intent: 'guest_care' },
  { text: 'お客様へ心を配ります。', intent: 'guest_care' },
  { text: '申し訳ありません、ありがとうございます。', intent: 'guest_care' },
  { text: '皆様に感謝いたします。', intent: 'guest_care' },
  { text: 'こんにちは。何か話しかけてください。', intent: 'guest_care' },
  { text: '相客に心せよと申します。', intent: 'guest_care' },
  { text: 'よろしくどうぞ、ありがとうございます。', intent: 'guest_care' }
];

const FEATURE_DIM = 256;

function extractFeatures(text) {
  const vec = new Float32Array(FEATURE_DIM);
  if (!text || typeof text !== 'string') {
    return vec;
  }
  const clean = text.toLowerCase();
  for (let i = 0; i < clean.length - 1; i++) {
    const bigram = clean.slice(i, i + 2);
    let hash = 0;
    for (let j = 0; j < bigram.length; j++) {
      hash = (hash * 31 + bigram.charCodeAt(j)) >>> 0;
    }
    const idx = hash % FEATURE_DIM;
    vec[idx] += 1.0;
  }
  for (let i = 0; i < clean.length; i++) {
    const charCode = clean.charCodeAt(i);
    const idx = (charCode * 17) % FEATURE_DIM;
    vec[idx] += 0.5;
  }
  let norm = 0;
  for (let i = 0; i < FEATURE_DIM; i++) {
    norm += vec[i] * vec[i];
  }
  if (norm > 0) {
    norm = Math.sqrt(norm);
    for (let i = 0; i < FEATURE_DIM; i++) {
      vec[i] /= norm;
    }
  }
  return vec;
}

export function createIntentClassifier(options = {}) {
  const loader = options.loader || (() => import('../vendor/tfjs/tf.fesm.min.js'));
  // 排他ロード: wllama／MediaPipe有効時はTF.jsをロードせず規則分類で継続する。
  // acquireTfjs は排他管理経由でTF.jsを有効化し、成否を返す。
  const acquireTfjs = options.acquireTfjs || null;
  let tfInstance = null;
  let model = null;
  let isLoaded = false;
  let initPromise = null;

  async function ensureModel() {
    if (model) return model;
    if (initPromise) return initPromise;

    initPromise = (async () => {
      try {
        const tf = await loader();
        tfInstance = tf;
        // 小さな分類器はCPUで十分。Three.js描画とGPUを取り合わない
        if (typeof tf.setBackend === 'function') {
          try { await tf.setBackend('cpu'); } catch (_) {}
        }

        const inputs = [];
        const labels = [];

        for (const item of TRAINING_DATA) {
          inputs.push(Array.from(extractFeatures(item.text)));
          const labelVec = new Array(INTENTS.length).fill(0);
          const intentIdx = INTENTS.indexOf(item.intent);
          if (intentIdx !== -1) {
            labelVec[intentIdx] = 1;
          }
          labels.push(labelVec);
        }

        const xs = tfInstance.tensor2d(inputs, [inputs.length, FEATURE_DIM]);
        const ys = tfInstance.tensor2d(labels, [labels.length, INTENTS.length]);

        const m = tfInstance.sequential();
        m.add(tfInstance.layers.dense({
          units: 32,
          activation: 'relu',
          inputShape: [FEATURE_DIM]
        }));
        m.add(tfInstance.layers.dense({
          units: INTENTS.length,
          activation: 'softmax'
        }));

        m.compile({
          optimizer: 'adam',
          loss: 'categoricalCrossentropy',
          metrics: ['accuracy']
        });

        await m.fit(xs, ys, {
          epochs: 120,
          batchSize: 16,
          shuffle: true,
          verbose: 0
        });

        tfInstance.dispose([xs, ys]);
        model = m;
        isLoaded = true;
        return model;
      } catch (err) {
        isLoaded = false;
        model = null;
        throw err;
      }
    })();

    return initPromise;
  }

  return {
    isTfjsLoaded() {
      return isLoaded;
    },
    async ensureLoaded() {
      await ensureModel();
      return { dispose: () => { if (model) { try { model.dispose(); } catch (e) {} model = null; } isLoaded = false; initPromise = null; tfInstance = null; } };
    },
    async classify(text) {
      try {
        if (acquireTfjs && !(await acquireTfjs())) {
          return classifyIntentByRules(text);
        }
        const m = await ensureModel();
        if (!m || !tfInstance) {
          return classifyIntentByRules(text);
        }

        const feats = extractFeatures(text);
        const inputTensor = tfInstance.tensor2d([Array.from(feats)], [1, FEATURE_DIM]);
        const prediction = m.predict(inputTensor);
        const data = await prediction.data();
        
        tfInstance.dispose([inputTensor, prediction]);

        let maxIdx = 0;
        let maxVal = -1;
        for (let i = 0; i < data.length; i++) {
          if (data[i] > maxVal) {
            maxVal = data[i];
            maxIdx = i;
          }
        }

        const intent = INTENTS[maxIdx];
        if (INTENT_SET.has(intent)) {
          return intent;
        }
        return 'guest_care';
      } catch (e) {
        return classifyIntentByRules(text);
      }
    },
    dispose() {
      if (model) {
        try {
          model.dispose();
        } catch (e) {}
        model = null;
      }
      isLoaded = false;
      initPromise = null;
      tfInstance = null;
    }
  };
}