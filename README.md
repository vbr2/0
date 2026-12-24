# スケートハブ・オープンワールド（本体実装 第2段階）

公開リポジトリ `vbr2/0` が `src` ファイルの正本です。GitHub Pages: https://vbr2.github.io/0/

第1段階（Three.jsスケートリンク・Rapier物理・空間音響8ゾーン骨格）に加え、
第2段階として次を実装しています。

- **MIDI入力**: Web Bluetooth（BLE-MIDI、Elefue）と Web MIDI API の2経路。
  接続状態5値（unsupported/idle/connecting/connected/disconnected）、
  BLE-MIDIパケット解析（ランニングステータス・システム系・不正パケット破棄）、
  Note On/Off・CC11で発音（CC11確定式 `totalGain=velocityGain×ccNorm`）と
  音高帯（低0-54／中55-71／高72-127）に応じたアバターの姿勢・滑走/旋回倍率切替、
  無音2.5秒で標準スケートへ復帰、切断で即時終了。非対応・接続失敗時は
  表示・操作に影響しません。定型動作MusicXML（意図ID4件）は未生産・未公開のため
  再生せず、音高帯の状態表示と簡易アバターの変化で示します。
- **P2P同期**: WebRTC DataChannel + Google公開STUN（TURNなし、Vanilla ICE）。
  Offer/Answerとワンタイム合言葉をDeflate+Base64圧縮し、QRコード画像
  （生成: qrcode-generator同梱、読取: jsQR同梱で画像ファイルから）または
  文字列貼り付けで任意のメッセージ手段で送り合う往復方式。合言葉は
  Answer受取で失効します。同期対象は現在西暦のみ（車両・MIDIは対象外、LWW統合）。
- **LLMチャット**: LLMなし（簡易チャット）で起動し、チャットからセットアップ。
  3方式（LLMなし／LLM (API)／LLM (ローカル)）とモード永続化（端末IndexedDB）、
  モデル3層指定（設定JSON既定 `gemini-3.5-flash-lite`／利用者上書き／保存時検証）、
  失敗分岐（認証失敗・403は保存モード書き戻し、404は利用者指定モデルのみ、
  429・オフラインは書き戻さない、503連続3回で書き戻し、APIキーは自動削除しない）。
  APIキーは端末IndexedDBのみに保存し、シート・GAS・Driveへ送りません。
  回答側テキストの意図判定（7種）はTensorFlow.js 4.22.0を遅延読み込みして行い、
  失敗時は規則分類へフォールバックします。
  LLM (ローカル) の wllama 4.1.0 本体（WASM約9.7MB）は第2段階では未同梱
  （段階分け）で、選択時はLLMなしへフォールバックします。

各エリアは `src/config/area-registry.json` で全て未公開（`published: false`）のままです。
ライブラリは `src/vendor/` へ同梱し、版とSHA-256を `src/config/libraries.json` に
記録しています（CDN不使用）。

## 起動方法

静的サーバで配信するか、GitHub Pages で開きます。

```sh
npm test  # 骨格＋第1段階＋第2段階テスト
python3 -m http.server 8000  # ブラウザで http://localhost:8000/ を開く
```

## 実機確認の要点

- Elefue接続は Web Bluetooth 対応端末（Fire HD 10 等）で「Elefueに接続（BLE）」。
- P2Pは2端末でQR往復（または文字列貼り付け）し、西暦スライダーで同期を確認。
- チャットはLLMなし応答とセットアップ導線、APIキー設定後の応答を確認。

## 未実装範囲

- wllama同梱とローカルLLM実応答、モデルファイル取得・OPFSキャッシュ
- スケート／開拓／店舗エリアのゲーム本体、巨大クリスマスツリーと意図ID4件の生産・公開
- モデリング生産（生成エンジン11種、職人、検証ゲートの実判定）とモデル登録・公開
- 遠隔操作コードの署名鍵運用（取得コードの初回登録）

秘密情報・トークンは含めません。APIキーは端末側 IndexedDB のみに保存します。
