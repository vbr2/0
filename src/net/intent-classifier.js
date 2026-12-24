export const INTENTS = [
  'bow',
  'apologize',
  'happy',
  'think',
  'work',
  'cheer',
  'bye'
];

const INTENT_SET = new Set(INTENTS);

const RULES = [
  { intent: 'bow', keywords: ['こんにちは', '初めまして', 'はじめまして', 'よろしく', 'お辞儀'] },
  { intent: 'apologize', keywords: ['すみません', '申し訳', 'ごめん', '謝罪', '失礼', '許して'] },
  { intent: 'happy', keywords: ['嬉しい', 'やった', 'ありがとう', '最高', '楽しい', '良かった', '笑', 'w'] },
  { intent: 'cheer', keywords: ['頑張', 'ファイト', '応援', 'いける', '負けるな', 'エイエイオー'] },
  { intent: 'bye', keywords: ['さようなら', 'またね', 'バイバイ', '失礼します', 'お疲れ様', '良い一日を'] },
  { intent: 'work', keywords: ['作業', '進め', 'コード', '実装', '修正', '作成', 'タスク', '実行', '開発'] }
];

export function classifyIntentByRules(text) {
  if (!text || typeof text !== 'string') {
    return 'think';
  }
  for (const rule of RULES) {
    for (const kw of rule.keywords) {
      if (text.includes(kw)) {
        return rule.intent;
      }
    }
  }
  return 'think';
}

const TRAINING_DATA = [
  { text: 'こんにちは！お辞儀いたします。今日も楽しく対話しましょう。', intent: 'bow' },
  { text: 'こんにちは。何か話しかけてください。', intent: 'bow' },
  { text: 'どういたしまして！お役に立てて嬉しいです。', intent: 'happy' },
  { text: 'さようなら！またいつでもお声がけくださいね。', intent: 'bye' },
  { text: 'いえいえ、気にしないでくださいね。', intent: 'apologize' },
  { text: 'セットアップで職人対話モデリングとタイムマシンが使えるようになります。', intent: 'cheer' },
  { text: 'なるほど、考えてみます。', intent: 'think' },
  { text: '初めまして、どうぞよろしくお願いします。', intent: 'bow' },
  { text: '本日はお招きいただきありがとうございます。', intent: 'bow' },
  { text: '失礼いたします、よろしくお願いいたします。', intent: 'bow' },
  { text: '新しく担当になりました、よろしくです。', intent: 'bow' },
  { text: 'お世話になっております、よろしくどうぞ。', intent: 'bow' },
  { text: '皆様、初めまして。よろしくおねがいします。', intent: 'bow' },
  { text: 'ご挨拶申し上げます。よろしくどうぞ。', intent: 'bow' },
  { text: 'おじぎをしながらよろしく挨拶します。', intent: 'bow' },

  { text: '本当に申し訳ありませんでした。', intent: 'apologize' },
  { text: 'ごめんなさい、私のミスです。', intent: 'apologize' },
  { text: '深くお詫び申し上げます。', intent: 'apologize' },
  { text: 'すみませんでした、気をつけます。', intent: 'apologize' },
  { text: '大変なご迷惑をおかけして申し訳ない。', intent: 'apologize' },
  { text: '許してください、失敗しました。', intent: 'apologize' },
  { text: '謝罪いたします、すいません。', intent: 'apologize' },
  { text: '不手際がありまして、申し訳ございません。', intent: 'apologize' },

  { text: 'やったー！とても嬉しいです！', intent: 'happy' },
  { text: 'ありがとうございます、最高です！', intent: 'happy' },
  { text: 'すごく楽しいですね、嬉しいな。', intent: 'happy' },
  { text: 'うまくいって良かったです、ハッピー！', intent: 'happy' },
  { text: '感謝します、本当に嬉しいです。', intent: 'happy' },
  { text: 'わあ、素晴らしい！嬉しい気分です。', intent: 'happy' },
  { text: '大成功ですね、ありがとう！', intent: 'happy' },
  { text: '喜びで胸がいっぱいです、楽しい。', intent: 'happy' },

  { text: 'うーん、どういうことでしょうか。', intent: 'think' },
  { text: '少し考えてみますね。', intent: 'think' },
  { model: '構造を検討中...', intent: 'think' },
  { text: '何が原因なのか思案しています。', intent: 'think' },
  { text: 'ふむ、なかなか難しい問題ですね。', intent: 'think' },
  { text: 'ちょっと頭を整理させてください。', intent: 'think' },
  { text: 'どうすべきか考え込んでいます。', intent: 'think' },
  { text: '推論中です、少々お待ちを。', intent: 'think' },

  { text: 'タスクを進めてコードを実装します。', intent: 'work' },
  { text: '作業を開始してプログラムを書きます。', intent: 'work' },
  { text: 'バグを修正して機能を開発中です。', intent: 'work' },
  { text: 'ドキュメントを作成して作業を進めます。', intent: 'work' },
  { text: 'コードレビューを行って修正します。', intent: 'work' },
  { text: '現在、システムの実装作業中です。', intent: 'work' },
  { text: '指示されたタスクを遂行します。', intent: 'work' },
  { text: 'ファイルを作成してビルドします。', intent: 'work' },

  { text: 'がんばれ！ファイトですよ！', intent: 'cheer' },
  { text: '応援しています、負けないで！', intent: 'cheer' },
  { text: 'きっとうまくいきます、エイエイオー！', intent: 'cheer' },
  { text: '君ならできる、がんばって！', intent: 'cheer' },
  { text: 'ファイト一発、応援してるよ。', intent: 'cheer' },
  { text: '全力でサポート、応援します！', intent: 'cheer' },
  { text: '負けずに最後まで頑張りましょう。', intent: 'cheer' },
  { text: 'いけるいける、ファイト！', intent: 'cheer' },

  { text: 'それではさようなら、また会いましょう。', intent: 'bye' },
  { text: 'バイバイ、お疲れ様でした！', intent: 'bye' },
  { text: 'またお話しできるのを楽しみにしています。', intent: 'bye' },
  { text: 'そろそろ失礼します、お疲れ様。', intent: 'bye' },
  { text: '良い一日を、さようなら。', intent: 'bye' },
  { text: 'お先に失礼します、バイバイ。', intent: 'bye' },
  { text: 'またね、お疲れ様でした。', intent: 'bye' },
  { text: 'これで終了します、さようなら。', intent: 'bye' }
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
    async classify(text) {
      try {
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
        return 'think';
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