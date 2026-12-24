# スケートハブ・オープンワールド（本体実装 第1段階・基盤）

公開リポジトリ `vbr2/0` が `src` ファイルの正本です。GitHub Pages: https://vbr2.github.io/0/

本体実装第1段階（基盤）として、Three.js によるスケートリンク氷面の3D表示
（ドラッグ/タッチ回転・ピンチ/ホイールズーム・キー/ボタン移動）、Rapier 物理
（球・箱の落下と氷面反発、初期化失敗時はフォールバック表示）、空間音響の
計8ゾーン判定骨格を実装しています。音は自動再生せず、「音を開始」ボタンを
押すとリンク中央の音源から確認用チャイム（C5→E5→G5のサイン波、減衰
エンベロープ付き）が約1.6秒ごとに鳴り、移動ボタンで音量・定位が変化します
（聴取位置は注視点からカメラ方向へ20%の位置、距離減衰は
refDistance=2 / rolloffFactor=1。定位はイヤホン推奨）。「音を停止」でチャイムも止まります。3Dモデル生産は未実装で、
各エリアは `src/config/area-registry.json` で全て未公開（`published: false`）のままです。
Three.js 0.170.0 と Rapier 0.21.0 は `src/vendor/` へ同梱し、版とSHA-256を
`src/config/libraries.json` に記録しています（CDN不使用）。

## 構成

設計書（ゲームエンジン詳細設計書 §16.8 フォルダ構成、§16.10 インターフェース9件、
§16.11 クラス登録簿・共通操作契約・遠隔操作）の骨格に沿います。

- `index.html` — タイトルとエントリポイント読み込み
- `src/main.js` — 合成ルート（具象クラスの生成と配線はここでのみ行う）
- `src/engine/contracts.js` — §16.10 インターフェース9件（AreaFactory、ValidationGate、AgingEvaluator、YearProvider、EraController、CraftPresenter、DisplaySurface、ModelGenerator、EncyclopediaRegistrar）
- `src/remote/` — ClassRegistry、EventBus、RemoteCommandExecutor と、分割した共通操作契約7件（識別・操作・状態・購読・初期化・開始停止・破棄）
- `src/engine/`、`src/areas/`、`src/time-machine/`、`src/modeling/` — 各系統の入口モジュール雛形。安定IDは `<系統ID>.<クラス名>`
- `src/net/` — RemoteCodeLoader 分割クラス（Fetcher／SignatureVerifier／VersionManager／Activator）と AnalyticsReporter、IssueTabReporter、LlmChatService、P2pSyncManager の骨格
- `src/config/` — `engine-config.json`、`area-registry.json`、`llm-settings.json`、`module-manifest.json`
- `src/assets/` — `manifests/models-manifest.json`、`motions/intent-pose-map.json`、`time-machine/eras.json`、`time-machine/encyclopedia.json`
- `test/skeleton.test.js` — Node での最小動作テスト

## 起動方法

静的サーバで配信するか、GitHub Pages で開きます。Node でも最小動作を確認できます。

```sh
node src/main.js   # 登録結果とフォールバック状態を表示
npm test  # 骨格テスト＋第1段階テスト
python3 -m http.server 8000  # ブラウザで http://localhost:8000/ を開く
```

## 未実装範囲

- MIDI入力、P2P同期、LLMチャットの本体（3D表示・物理・空間音響は第1段階の骨格と確認用チャイムまで）
- スケート／開拓／店舗エリアのゲーム本体、タイムマシンの時代投影・経年変化
- モデリング生産（生成エンジン11種、職人、検証ゲートの実判定）とモデル登録・公開
- 課題報告・アクセス解析・遠隔操作コードの取得（骨格では実取得せず、組み込みフォールバックのみ。署名検証の公開鍵埋め込みと鍵運用手順は未決）
- ライブラリの読み込み方式・参照URL・版選定（未決のため `engine-config.json` では null）
- `src/avatar/`、`src/models/`、`src/modeling/app/`（ModelingApp 以外）・`core/`・`engines/`・`craft/`、`src/assets/models/`・`scores/` の本体モジュール（空スタブは置かず、次段階で追加）

秘密情報・トークンは含めません。APIキーは端末側 IndexedDB のみに保存する設計です。
