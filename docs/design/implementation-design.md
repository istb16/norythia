# 実装設計

NORYTHIA の MVP の実装設計です。React + TypeScript + Vite で作る、ブラウザだけで完結する SPA です。

- 測定対象は流動性推理（Gf）です。図形行列の独自課題を、ブラウザ内の 2PL 項目反応理論（IRT）で適応的に出題します。
- 項目パラメータは暫定値で、尺度は標準化していません。
- 外部 API、サーバー側の処理、Service Worker、アクセス解析はありません。

## 1. 構成とレイアウト

Vite のプロジェクトルートはリポジトリのルートです。

```
/
├─ index.html            静的なメタタグ（OGP を含む）とエントリスクリプト
├─ package.json          スクリプトと依存関係
├─ vite.config.ts        React プラグインと Vitest の設定
├─ tsconfig*.json        app 用（src）と node 用（tools, vite.config.ts）
├─ eslint.config.js      flat config
├─ firebase.json         Hosting の設定（public: dist）
├─ public/
│  ├─ favicon.svg, logo-mark.svg, logo.svg, og-image.svg
│  └─ data/              実行時に読み込むデータ（JSON）
├─ src/
│  ├─ main.tsx, App.tsx, config.ts
│  ├─ core/              React と DOM に依存しない純粋なロジック
│  │  ├─ irt/            モデル、EAP、出題選択、終了判定、乱数
│  │  ├─ data/           valibot スキーマとデータローダー
│  │  ├─ session/        セッションの進行と localStorage
│  │  ├─ share/          共有テキストと投稿 URL
│  │  └─ sources/        参照資料の一覧（型付き定数）
│  ├─ router/            History API による自前ルーター
│  ├─ screens/           各画面
│  ├─ components/        matrix（図形描画）、ui、layout
│  ├─ i18n/              ja / en のカタログ、文言チェック
│  └─ styles/            デザイントークンとグローバル CSS
├─ tools/                開発用の Node コード（バンドルしない）
│  ├─ items/             項目ジェネレーター
│  └─ *.test.ts          ファイルを node:fs で読むリポジトリ単位のテスト
└─ docs/                 資料（分け方は docs/README.md）
   ├─ design/            設計（この資料、ブランド設計）
   ├─ development/       開発と運用の手順
   └─ reference/         調査ノートと外部データの保管庫
```

- テストは対象と同じ場所に `*.test.ts(x)` として置きます。
- `tools/` から import できるのは DOM に依存しないモジュール（`src/core/**`、`src/i18n/claims.ts`、`src/i18n/messages/*`、`src/config.ts`）だけです。
- `src/` 配下のテストは、ファイルを Vite の `?raw` と JSON import で読みます。アプリのコードに Node の型は入れません。
- ESLint は `dist/`、`.ai/`、`docs/` を対象外にします。

## 2. アーキテクチャ

- **純粋なコア**（`src/core/`）: `irt/`、`session/`、`share/`、`data/`、`sources/`。React と DOM を使いません。
- **UI**（`src/`）: `router/`、`screens/`、`components/`、`i18n/`、`styles/`。
- データとカタログの文字列はテキストとしてだけ描画します。
- インラインの `style` 属性と `dangerouslySetInnerHTML` は ESLint のエラーにします（CSP の `style-src 'self'` を保つため）。タイマーや進捗のような動的な大きさは、ネイティブの `<progress>` か SVG の属性で表します。
- ルーターは約 80 行の自前実装です（11 の静的ルートとガード）。ディープリンクは Firebase Hosting のリライトで `index.html` に届きます。
- スタイルは CSS カスタムプロパティと CSS Modules です。UI キットは使いません。

### 言語

- 保存済みの設定があればそれを使います。
- なければ `navigator.languages` の先頭を見て、`ja` で始まれば日本語、それ以外は英語にします。
- ヘッダーの切り替えで変更でき、`<html lang>` も更新します。URL に言語は含めません。

## 3. ルートと UX フロー

| パス | 画面 | ガード |
|---|---|---|
| `/` | トップ（セッションがあれば再開か破棄を選べる） | なし |
| `/about` | 概要と測定についての注意 | なし |
| `/sources` | 参照資料と測定方法 | なし |
| `/start` | 開始前の確認 | なし |
| `/practice` | 練習問題 | 同意済み。未同意なら `/start` へ |
| `/test` | 本番の課題 | 同意済み。未同意なら `/start` へ |
| `/complete` | 完了 | 終了したセッションがある。なければ `/` へ |
| `/result` | 結果 | 終了したセッションがある。なければ `/` へ |
| `/result/details` | 結果の詳しい説明 | 終了したセッションがある。なければ `/` へ |
| `/privacy` | プライバシーと利用条件、保存データの削除 | なし |
| `*` | NotFound | なし |

### 基本の流れ

トップ → 開始前の確認 → 練習（2 問） → 本番（10〜16 問） → 完了 → 結果 → 結果の詳細

### 各画面の要点

- **`/start`**: 必須のチェックボックスが 3 つあります（18 歳以上である、受検環境が整っている、処理がこの端末内で行われることを理解した）。すべてにチェックするまで開始できません。次の注意も表示します。
  - 視覚を使う課題ですが、色の区別は必要ありません。
  - 所要時間は最大で約 35 分、通常は約 15 分です。
  - 1 問ごとに制限時間があり、時間切れは不正解として扱います。
  - 途中の進捗はこのブラウザに 24 時間、終了した結果は 1 時間残ります。共有の端末では終了後に削除してください。
  - ホスティング事業者は通常のアクセスログを受け取ります。
  - スクリーンリーダーだけでは受検できません。
- **`/practice`**: 採点しない、時間制限のない練習問題 2 問です。解答後に解説を表示します。練習の解答はコンポーネントの状態にだけ置き、セッションには入れません。
- **`/test`**: 適応型のため、前の問題には戻れません。
- **`/complete`**: 「共有の端末ですか。今すぐ削除できます」という案内と削除ボタンを表示します。
- **`/result`**: 結果がこの端末に 1 時間保存されることを表示します。共有の操作もここにあります。
- **`/result/details`**: 区間の意味、バンドの決め方、反応時間の中央値（採点しない参考値）を説明し、`/sources` へリンクします。
- **`/about`**: 短い概要だけを載せ、詳しい測定方法は `/sources` へ案内します。
- **`/sources`**: フッター、`/about`、`/result/details` からリンクします。
- 画面を移動すると、フォーカスを画面の `<h1 tabindex="-1">` に移し、`document.title` を更新します。
- 「保存データを削除」は `/privacy`、`/complete`、`/result` とフッターにあり、`norythia.*` のキーをすべて消します。

## 4. 参照資料と測定方法のページ（`/sources`）

ページは 2 部構成です。第 1 部は NORYTHIA が参照した資料の一覧、第 2 部は NORYTHIA 自身による測定方法の説明です。

### 第 1 部: 参照した資料

- 一覧は `src/core/sources/sources.ts` の型付き定数です。fetch する JSON ではありません。書誌情報は実行中に変わらないため、ローダーやスキーマを増やす必要がないからです。
- 各項目のフィールドは `id`、`authors`、`year`、`title`、`venue`、`doi` または `url`、`usedFor` だけです。
- `usedFor` は次の固定の段階から選ぶ配列です。ページには段階ごとに決まった 1 文（カタログキー `sources.usage.<step>`）を表示します。

| 段階 | JA | EN |
|---|---|---|
| `construct` | 測定対象の定義にあたり参考にしました。 | Referenced when defining what NORYTHIA measures. |
| `items` | 独自課題の規則タイプの設計にあたり参考にしました。 | Referenced when designing the rule types of our original items. |
| `model` | 回答モデルの選定にあたり参考にしました。 | Referenced when choosing the response model. |
| `estimation` | 能力推定方法の設計にあたり参考にしました。 | Referenced when designing the ability-estimation method. |
| `selection` | 出題順の決め方の設計にあたり参考にしました。 | Referenced when designing the item-selection procedure. |

- 項目ごとの自由記述欄はありません。そのため、このページが資料の内容を説明・要約することは構造上できません。資料の内容についての議論は `docs/reference/research-notes.md` にだけ書きます。
- 一覧の下に固定の注記（`sources.note`）を置き、これらの資料から項目・文章・データを転載していないこと、課題はすべて独自のものであることを示します。
- 一覧が空のときは `sources.empty`（「掲載している資料はまだありません」）を表示します。
- **掲載の条件**: DOI（または出版社のページ）を実際に確認し、著者、年、題名、掲載誌（書籍）がすべて一致した資料だけを加えます。確認の記録は `docs/reference/research-notes.md` に残します。確認できない資料は一覧に入れず、調査ノートで「要確認」のままにします。
- **掲載しない資料**: ICAR（International Cognitive Ability Resource）はライセンス上ここでは使えないため掲載しません。テストで拒否します。
- 書誌情報は他者の論文名などなので文言チェックの対象外です。用途の定型文と第 2 部の説明文は対象です。

### 第 2 部: スコアの計算方法

- このページは「NORYTHIA Gf θ（暫定）」の計算方法を説明します。
- あわせて `disclaimer.noIq` を表示し、NORYTHIA が IQ を算出しないこと、その値を表示しないことを明示します。
- 説明文はカタログの `method.*` に、節ごとに 1 キーで置きます（ja と en）。

| キー | 説明する内容 |
|---|---|
| `method.items` | 規則から生成した独自の図形行列課題と、項目バンクの大きさ |
| `method.model` | 2PL の回答モデルと、a と b の意味 |
| `method.estimation` | 求積点上で事前分布 N(0,1) を使う EAP |
| `method.interval` | 事後標準偏差としての SE と、おおよその 95% 区間 |
| `method.selection` | 情報量最大化、上位 k 問からのランダムな選択、同じ規則の連続の上限 |
| `method.stopping` | 最小・最大の項目数と SE の目標、通常は最大数まで進むこと |
| `method.timing` | 1 問ごとの制限時間と、時間切れを不正解とすること |
| `method.band` | 暫定バンドを区切り値と区間の広がりから決める方法 |
| `method.notScored` | 反応時間と練習問題は採点しないこと |
| `method.status` | パラメータが暫定で、尺度を標準化していないこと |

- 説明文の数値はすべてプレースホルダーで、読み込んだデータから埋めます: `{minItems}`、`{maxItems}`、`{seTarget}`、`{itemSeconds}`、`{gridMin}`、`{gridMax}`、`{gridPoints}`、`{topK}`、`{maxSameRule}`、`{bankSize}`、`{c1}`〜`{c4}`。文中に数値を直接書きません（例外は `2PL`、`N(0,1)`、`95` の固定表記だけです）。
- 各節には、その段階を `usedFor` に含む掲載資料の `id` を添えます（`method.items` → `items`、`method.model` → `model`、`method.estimation` と `method.interval` → `estimation`、`method.selection` → `selection`）。
- 説明文は NORYTHIA 自身の説明であり、資料の要約ではありません。

## 5. データスキーマ

実行時データは `public/data/` に置き、読み込み時に valibot で検証します。すべてのファイルが `schemaVersion` と `dataVersion` を持ちます。

| ファイル | 内容 | 作成方法 |
|---|---|---|
| `manifest.json` | `dataVersion`、各ファイル名、`provisional: true` | `tools/items/cli.ts` |
| `items.v1.json` | 本番用 24 問 | `tools/items/cli.ts` |
| `practice.v1.json` | 練習用 2 問（id は `p1`、`p2`）。項目と同じ形に `explainKey` を加える | `tools/items/cli.ts` |
| `model.v1.json` | 測定の定数 | 手書き |
| `scale.v1.json` | 尺度とバンドの定義 | 手書き |
| `result-texts.v1.json` | バンドごとの見出しと本文（`{ja, en}`） | 手書き |

### 項目

```
Item  = { id, rules[], cells[8], options[8], answerIndex, a, b, provisional: true }
Cell  = { layers: Layer[] }
Layer = { shape, count: 1〜4, rotation: 45 の倍数, size: "s"|"m"|"l",
          fill: "outline"|"hatch"|"solid", tone: "ink"|"accent"|"warm", slot: 0〜8 }
      | { segments: number[] }          // 重ね合わせ（overlay）型の項目
```

- `cells` は 3×3 のうち右下を除く 8 マスです。
- **色の冗長化**: 1 つの項目の中で、`tone` は `fill` から一意に決まります。色の違いは必ず塗りの違いでもあります。スキーマとジェネレーターのテストで強制します。
- 練習問題の `explainKey` は `practice.explain.p1` と `practice.explain.p2` で、ja と en の両方のカタログにあります。
- **規則の種類**: 個数・回転・大きさの漸進、3 種の配置（形、または塗りとそれに対応する色）、XOR / AND / OR の重ね合わせ、2〜3 規則の組み合わせ。
- **パラメータ**: 全項目 `a = 1.0`。`b` は規則数に基づく経験則で −2.0〜+2.0 に分散させます。どちらも暫定です。
- **生成**: `tools/items/` が簡潔な規則仕様から生成し（`npm run gen:items`、Node のネイティブ TypeScript 実行）、生成物をコミットします。コミット済みのファイルと生成結果が一致することをテストします。
- **正答の扱い**: 正答はデータにそのまま含め、難読化しません。リポジトリもバンドルも公開されるので、秘匿はできないためです。
- **選択肢の順序**: 位置の偏りを避けるためだけに、セッションごとにシードで並べ替えます。`optionOrder(seed, itemId)` が表示順を返し、保存する `optionIndex` は常に項目バンク上の番号です。`correct` は `optionIndex === answerIndex` です。

### `model.v1.json`

```
{
  schemaVersion, dataVersion,
  quadrature: { min: -4, max: 4, points: 81 },
  selection:  { topK: 3, maxSameRule: 2 },
  stopping:   { minItems: 10, maxItems: 16, seTarget: 0.40 },
  timing:     { itemSeconds: 120 }
}
```

### `scale.v1.json`

```
{ schemaVersion, dataVersion, type: "theta", normed: false, bands: [...], norms: null }
```

- `bands` は 1〜5 の暫定バンドで、区切り値は −1.5 / −0.5 / 0.5 / 1.5 です。
- 将来、較正と標準化の研究を経て基準表を持つ場合は、`norms` を次の形にする想定です。MVP では `null` のままで、画面は `norms` を使いません。

```
norms: {
  sampleId: string,          // 標準化に使った研究の識別子
  collectedFrom: string,     // 収集期間の開始日（ISO 8601）
  collectedTo: string,       // 収集期間の終了日（ISO 8601）
  n: number,                 // 標本の大きさ
  population: { ja: string, en: string },  // 標本の説明
  table: { theta: number, percentile: number }[]  // θ の昇順
}
```

### ローダー

- 起動時に `cache: "no-cache"` で全ファイルを取得し、メモリに保持します。読み込み後はオフラインでも受検できます。
- 次の場合は `DataLoadError` を投げ、エラー画面を表示します。
  - JSON でない応答（SPA のリライトにより、存在しないファイルにも `index.html` が 200 で返るため）。
  - マニフェストのファイル名が `/^[a-z0-9.-]+\.json$/` に一致しない（その名前では fetch しません）。
  - `dataVersion` または `schemaVersion` がマニフェストと異なる。
  - スキーマ検証に失敗した。

## 6. 測定仕様

定数はすべて `model.v1.json` から読みます。以下の数値は MVP 時点の値です。

### モデル

- 2PL: `P(θ) = 1 / (1 + exp(−a(θ − b)))`、ロジスティック尺度（D = 1）。
- 対数確率は数値的に安定な softplus で計算します。

### 推定

- EAP。θ ∈ [−4, 4] を等間隔の 81 点で区切り、事前分布は N(0,1) です。
- 対数尤度は項目 id の順に並べた回答で合計します。出題順によって結果が変わりません。
- `exp` の前に最大値を引き、重みを正規化します。
- SE は事後分布の標準偏差です。
- 区間は `EAP ± 1.96·SE` を格子の範囲に収めたもので、「おおよその 95% 区間」と表記します。

### 出題選択

- 現在の EAP（最初の 1 問は θ = 0）でフィッシャー情報量 `a²PQ` が大きい順に並べます。
- 上位 3 問から、シード付きの `mulberry32` で 1 問を選びます（randomesque 法）。シードはセッションに保存します。
- n 問目の乱数は `(seed, n)` から、項目の選択肢の順序は `(seed, itemId)` から導きます。乱数生成器の状態に依存しないので、再読み込みしても同じ順序が再現されます。
- 情報量の差が 1e-9 以内なら同点とみなし、項目 id で決めます。ブラウザごとの `Math.exp` の差を吸収するためです。
- 内容の制約として、同じ主規則の項目は 2 問までしか連続させません。その規則しか残っていない場合は連続を許します。

### 終了条件

- 最小 10 問、最大 16 問、または SE ≤ 0.40 で終了します。
- 暫定の a = 1.0 では SE の目標に届きません（16 問での期待 SE はおよそ 0.45〜0.50）。そのため通常は 16 問まで進みます。画面と資料でもそう説明します。

### 時間

- 1 問あたり 120 秒です。時間切れは `timedOut` として記録し、不正解として採点します。`/start` で事前に知らせます。
- **所要時間**: 本番は最大 16 問 × 120 秒 = 32 分で、練習を含めて最大で約 35 分です。通常は約 15 分で終わります。
- 経過時間は 5 秒ごと、`pagehide` のとき、`/test` から別の画面に移ったときに保存し、再開時はそこから続けます。
- 回答の確定時にも経過時間を確かめ、制限時間に達していれば時間切れとして記録します。
- **既知の制限（時計が止まる場合）**: タブを閉じている間と、ヘッダーやフッターのリンクで `/test` 以外の画面に移っている間は時計が止まります。再開すると残り時間は離れた時点の値から続くので、時間の条件は厳密にはそろいません。
- **複数のタブ**: セッションは `storage` イベントでタブ間に同期します。別のタブで削除されたセッション、別のセッションに置き換えられたセッション、別のタブで先に進んだセッションへの書き込みは拒否し、保存済みの状態を読み直します。
- スクリーンリーダーへの読み上げは残り 30 秒と 10 秒の 2 回だけです。

### 反応時間

- 1 問ごとに記録し、結果の詳細画面に中央値を採点外の参考値として示します。
- 採点に使わない理由は、端末と入力の遅延に差があること、較正済みの反応時間モデルがないこと、速さと正確さのトレードオフが推定を乱すことです。

### 結果の表示

- 名称は「NORYTHIA Gf θ（暫定）」です。符号付きの θ を小数 2 桁で示し、区間を添えます。
- 暫定バンド 1〜5 は区切り値 −1.5 / −0.5 / 0.5 / 1.5 で決め、項目バンクの難しさに対する位置として説明します。母集団との比較ではありません。
- 区切り値ちょうどの θ は上のバンドに入ります（θ = −1.5 はバンド 2、θ = 1.5 はバンド 5）。
- 区間が複数のバンドにまたがる場合は、その範囲（例: 2〜4）を示します。
- パーセンタイル、T スコアは表示しません。知能指数も表示しない。
- 丸めは表示のときだけ行います。

### 既知の制限

- 選択肢が 8 つあるため当て推量の余地がありますが、2PL はそれを考慮しません。3PL は較正の段階で検討します。
- パラメータが暫定なので、θ の意味は緩やかなものにとどまります。
- `Math.exp` の最終桁はブラウザごとに異なりうるため、ブラウザ間でビット単位に同じ θ になることは保証しません。

## 7. 保存、プライバシー、セキュリティ

### 保存するもの（localStorage だけ）

| キー | 内容 |
|---|---|
| `norythia.session.v1` | `{schemaVersion, dataVersion, seed, consent, status, updatedAt, responses[{itemId, optionIndex, correct, rtMs, timedOut}], currentItemId, currentElapsedMs}` |
| `norythia.prefs.v1` | `{locale}` |

- 結果は保存した回答から毎回計算し直します。結果そのものは保存しません。
- 回答も結果もサーバーには送りません。

### 保存期間

- 終了していないセッションは、`updatedAt` から 24 時間で期限切れです（`SESSION_TTL_MS`）。
- 終了したセッション（結果）は 1 時間で期限切れです（`RESULT_TTL_MS`）。
- `updatedAt` が未来の時刻になっているセッションは期限切れとして扱います。
- 結果は 1 時間で消えるため、残したい場合は受検者が書き留める必要があります。`/result` にその旨を表示します。

### 起動時の削除

- `main.tsx` が最初の描画の前に `purgeExpired(now)` を実行します。
- 期限切れのセッションと、形のスキーマに合わないセッションを削除します。
- 既知の 2 キー以外の `norythia.*` キーも削除します。

### 読み込み時の確認

データの読み込み後、`loadSession(now, data)` は次のいずれかに当たるセッションを、通知を出したうえで破棄します。

- `dataVersion` が一致しない。
- `itemId` が未知、または重複している。
- `optionIndex` が 0〜7 の範囲外。
- `currentItemId` が未知、または回答済み。
- `seed`、`rtMs`、`currentElapsedMs` が有限の非負の数でない。または `currentElapsedMs` が制限時間を超えている。

### 保存の失敗

- ストレージの呼び出しはすべて try/catch で包みます。
- 読み込みで例外が出たら `loadSession` は `null` を返します。
- `saveSession` は例外を投げず、失敗したら `false` を返します。課題画面は「このブラウザでは進捗を保存できません」という通知を 1 回だけ表示し、受検は続けられます。

### 共有の端末

- 途中の進捗は 24 時間、結果は 1 時間、そのブラウザに残ります。
- `/start` で事前に知らせ、`/complete` で「今すぐ削除」を案内します。
- 削除は `/privacy`、`/complete`、`/result`、フッターからいつでもできます。

### 正直に書いておく制限

- 期限切れの削除は、サイトを開いたときにしか動きません。二度とサイトを開かないブラウザでは、データがディスクに残り続けます。`/privacy` とこの資料で明示します。

### ホスティングのログ

- サイトは Firebase Hosting で配信します。ホスティング事業者は、IP アドレスを含む通常のアクセスログを受け取ります。
- NORYTHIA 自身はアクセス解析を入れず、回答や結果をログに送りません。
- `/start` と `/privacy` でこのことを知らせます。

### HTTP ヘッダー（`firebase.json`）

- `public: "dist"`、`**` を `/index.html` にリライトします。
- `headers` は次の 2 件だけで、この順に並べます。
  1. `source: "**"`: CSP、ほかの 4 つのセキュリティヘッダー、`Cache-Control: no-cache`。すべてのパスに当たるので、`/result` などのディープリンクと `/data/` 配下もすべて対象になります。
  2. `source: "/assets/**"`: `Cache-Control: public, max-age=31536000, immutable` だけ。
- CSP: `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'none'`
- ほかのヘッダー:
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: no-referrer`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
  - `Strict-Transport-Security: max-age=31536000`
- 後のエントリが `/assets/` の `Cache-Control` を上書きするかは未確認です。上書きされない場合、ハッシュ付きのアセットも `no-cache` で配信されます。遅くはなりますが、古い内容が出ることはありません。デプロイ後に [`deployment.md`](../development/deployment.md) の手順で確認します。

## 8. 共有と OGP

### 共有

- `buildShareText` は `"{line}\n{url} #NORYTHIA"` を作ります。初期状態ではスコアを含めません。
- 「θ を含める」チェックボックスは初期状態でオフです。
- 文面はテキストエリアで編集できます。文字数は重み付きで数え（CJK は 2、URL は 23）、280 を超えると投稿ボタンを無効にします。
- `buildIntentUrl` は `https://x.com/intent/tweet?text=` に `encodeURIComponent(text)` をつなげて返します。文面は `text` パラメータ 1 つにまとめるので、編集した内容がそのまま投稿されます。
- リンクは `<a target="_blank" rel="noopener noreferrer">` です。
- サイトの URL は `src/config.ts` の定数 `SITE_URL` 1 つだけです。値はカスタムドメイン `https://norythia.tk3.biz` です（Firebase プロジェクト `norythia-2453c`。既定のドメイン `https://norythia-2453c.web.app` でも同じ内容を配信します）。デプロイのジョブは、`SITE_URL` が期待する URL（環境 `production` の変数 `SITE_URL`、なければ `https://<FIREBASE_PROJECT_ID>.web.app`）と一致しない限りデプロイしません。

### OGP

- `index.html` に静的なメタタグを置きます: title、description、`og:title`、`og:description`、`og:url`（`SITE_URL` と同じ文字列。テストで一致を確認）、`twitter:card=summary`。
- **`og:image` は MVP では設定しません。** X は SVG のカードを表示せず、PNG はまだないためです。
- `public/og-image.svg` は、将来 PNG を作るための元データとして同梱します。
- **結果ごとのカード画像は作れません。** 静的な SPA ではクローラーに結果ごとのメタタグを返せないためです。共有されるカードは常にサイト共通のものです。

## 9. アクセシビリティ

- 選択肢はネイティブのラジオグループです。矢印キーで移動でき、数字キー 1〜8 で選び、Enter で確定します。
- フォーカスは常に見えるようにし、タッチ対象は 44px 以上にします。
- 行列の図は `role="img"` で、ラベルには位置と進捗だけを入れます。選択肢のラベルは「選択肢 n」です。図形の言葉による説明は正答を漏らすか、課題を不正確に伝えてしまうため付けません。
- **制限**: 課題は視覚的なもので、スクリーンリーダーだけでは受検できません。`/start` とこの資料で明示します。
- **色だけに依存しない（WCAG 1.4.1）**: 色の違いは必ず塗りの違いを伴います（`tone` は `fill` から一意に決まる）。図形はテーマに関係なく固定の紙色と固定の配色で描くので、ダークモードでも刺激は同じです。テストで、色を取り除いてもマスと選択肢が互いに区別できることを確認します。
- **時間制限（WCAG 2.2.1）**: 1 問ごとの制限は測定に不可欠な時間制限（例外）として扱います。ただしタブを閉じたときや `/test` 以外の画面に移ったときに時計が止まるという制限があり、この主張は弱まります。
- `prefers-reduced-motion` を尊重し、動きはフォーカスと進捗の表示に限ります。

## 10. 外部サービスとライブラリ

### 外部サービス

| サービス | 用途 | 備考 |
|---|---|---|
| Firebase Hosting（Spark プラン） | 静的ファイルの配信 | 保存容量 10 GB、転送量 360 MB/日（要確認: 2026-11-30 時点の公式料金ページで未確認） |

- ほかの外部サービス（API、解析、フォント CDN、エラー収集）は使いません。

### 実行時の依存

| パッケージ | 用途 |
|---|---|
| `react`, `react-dom` | UI |
| `valibot` | データとセッションの検証。1 つのスキーマから型を推論できる |
| `@fontsource-variable/inter` | Inter Variable のセルフホスト |

### 開発時の依存

| パッケージ | 用途 |
|---|---|
| `vite`, `@vitejs/plugin-react` | 開発サーバーとビルド |
| `typescript`, `@types/react`, `@types/react-dom`, `@types/node` | 型検査 |
| `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event` | テスト |
| `eslint`, `@eslint/js`, `globals`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y` | Lint（アクセシビリティの検査を含む） |

- Prettier は入れません。
- バージョンは導入時点の最新安定版を使い、`package-lock.json` で固定します。

## 11. テスト計画

`npm test`（Vitest）で実行します。主なテストは次のとおりです。パスは `src/` からの相対で、`tools/` で始まるものはリポジトリのルートからです。

| 対象 | テスト | 確認すること |
|---|---|---|
| IRT | `core/irt/model.test.ts` | 既知の確率値、θ に対する単調性、極端な値での数値の安定性 |
| | `core/irt/eap.test.ts` | 事前分布だけの場合、対称性、正答数に対する単調性、回答順に依存しないこと、独立な Simpson 積分との照合と Stein の恒等式、区間とその範囲制限 |
| | `core/irt/select.test.ts` | 情報量最大の選択、上位 3 問からの選択、同点の扱いとシードの再現性、同じ規則の連続の制約 |
| | `core/irt/stop.test.ts` | 最小数、最大数、SE の目標による終了 |
| | `core/irt/rng.test.ts` | 固定シードでの乱数列 |
| データ | `core/data/schemas.test.ts` | 同梱データがスキーマを満たすこと、不正なデータ（塗りと色の対応が崩れた項目を含む）を拒否すること |
| | `core/data/load.test.ts` | HTML の応答、版の不一致、不正なファイル名を拒否すること |
| 生成 | `tools/items/generate.test.ts` | コミット済みのファイルと生成結果の一致、正答の正しさ、色を除いても区別できること、項目バンクの形 |
| 参照資料 | `core/sources/sources.test.ts` | 各項目の形、ICAR が含まれないこと |
| セッション | `core/session/engine.test.ts` | 決定的な全体の流れ、並べ替えた選択肢での正誤、再開、バンド、再計算と実行時の結果の一致、時間切れ |
| | `core/session/storage.test.ts` | 保存と読み込み、期限（24 時間と 1 時間の前後 1 ms）、起動時の削除、意味の検査、ストレージが例外を出す場合 |
| 共有 | `core/share/share.test.ts` | URL のエンコード、初期の文面、重み付きの文字数 |
| 文言 | `i18n/catalog.test.ts` | ja と en のキーとプレースホルダーの一致、`method.*` に数値を直書きしていないこと |
| | `i18n/index.test.tsx` | 言語の判定、`format`、`<html lang>` の更新 |
| | `i18n/claims.test.ts` | 否定のない用語を含む例文がすべて検出されること、否定された文と免責文が検出されないこと、カタログ全体が規則を満たすこと |
| | `tools/repo-claims.test.ts` | `result-texts.v1.json`、`index.html` のメタ、`README.md`・`README.ja.md`、`docs/**/*.md`（`docs/reference/datasets/` を除く） が文言ルールを満たすこと、`og:url` と `SITE_URL` の一致、`og:image` がないこと、練習問題の解説キーの存在 |
| 配信 | `tools/hosting.test.ts` | `firebase.json` のリライトと 2 件のヘッダー、`index.html` にインラインのスクリプトと `style` 属性がないこと |
| 配色 | `styles/tokens.test.ts` | 両テーマのコントラスト比と、項目の配色の紙色に対するコントラスト比 |
| 描画 | `components/matrix/MatrixFigure.test.tsx` | 8 マスと空欄、ラベルに図形の言葉がないこと、同じデータから同じ SVG |
| 画面 | `screens/*.test.tsx` | `/sources` の一覧・空の場合・設定値からの数値・固定の文、練習が採点されず時間制限もないこと、課題画面のキー操作・タイマー・`pagehide`・読み上げ・保存失敗、同意のゲート、削除、共有リンク・θ のオプトイン・文字数の上限 |
| ルーター | `router/router.test.tsx` | ガードによるリダイレクト、`/sources` がセッションなしで表示されること |
| 全体 | `app.flow.test.tsx` | トップから結果の削除までの一連の流れ、`/sources` への 3 つのリンク |

- ビルド後の `dist/index.html` はテストの対象外です（テストはビルドの前に走るため）。統合の段階で `vite preview` に CSP を適用して 1 回確認します。

### 実ブラウザテスト

`npm run test:browser`（設定は `vitest.browser.config.ts`、Playwright の Chromium）で実行します。`npm test` とは分け、jsdom では確かめられないものだけを置きます。初回は `npx playwright install chromium` が必要です。

| 対象 | テスト | 確認すること |
|---|---|---|
| `screens/TestScreen.browser.test.tsx` | 実際のキー入力 | 数字キーで選び Enter で確定すると次の問題に進み、フォーカスが見出しに移る |
| `screens/TestScreen.browser.test.tsx` | 図形のレイアウト | 行列と 8 つの図形が大きさを持って描かれる |
| `styles/theme.browser.test.ts` | 配色の切り替え | `prefers-color-scheme: dark` で画面の色が変わり、課題の図形の色（`--item-*`）は変わらない |

## 12. リリースと較正のパイプライン

### CI とデプロイ

- ワークフローは `.github/workflows/ci.yml` の 1 本で、`pull_request` と `push` で動きます。Node 24 を使い、コマンドはリポジトリのルートで実行します。
- すべてのアクションをコミット SHA で固定し、バージョンのコメントを付けます。Dependabot（npm とアクション、週 1 回）が更新します。
- 最上位の権限は `contents: read` です。
- ジョブ `verify`: `npm ci` → `npm run typecheck` → `npm run lint` → `npm test` → Chromium の導入 → `npm run test:browser` → `npm run build` → `dist` をアーティファクトとしてアップロード。
- ジョブ `deploy`:
  - `verify` の成功後、`main` への push で、かつフォークでない場合だけ動きます。
  - `environment: production`、権限は `contents: read` と `checks: write`。
  - サイト URL のガード: `src/config.ts` に `"https://${FIREBASE_PROJECT_ID}.web.app"` が含まれない場合（シークレットが空の場合を含む）は失敗します。
  - `dist` をダウンロードし、Firebase Hosting の live チャンネルへデプロイします。`firebase-tools` のバージョンは 1 つに固定します。
- 初回の `main` への push は、2 つのシークレットが登録され、`SITE_URL` がプロジェクトと一致するまで deploy で失敗します。手順は [`deployment.md`](../development/deployment.md) にあります。

### 項目パラメータの較正

MVP のパラメータは暫定です。較正は将来の別の研究として、次の流れで行います。

1. **収集**: 本サービスとは別の研究として、同意した参加者の回答だけを集めます。MVP は回答を送信しないので、収集の仕組みは研究ごとに別途設計し、同意と保存期間を明示します。
2. **推定**: オフラインで R の `mirt` を使い、2PL と 3PL を当てはめます。
3. **確認**: 適合度チェックと、言語・端末などの集団間での DIF（特異項目機能）チェックを行います。基準を満たさない項目は外すか作り直します。
4. **公開**: 新しいパラメータを新しい `dataVersion` として公開します。古い版のセッションは読み込み時に通知つきで破棄されます。

- 標準化（母集団の基準表）を行う場合は、`scale.v1.json` の `norms` に記録し、`normed: true` にします。それまでは基準に基づく表示をしません。
- 項目と正答は公開されているため、露出は大きくなります。較正済みの、より大きな項目バンクが必要です。

## 13. ロードマップ

MVP は Gf だけを測ります。次の能力は、同じ「独自の課題、ブラウザ内での処理、暫定であることの明示」という方針で追加を検討します。

| 段階 | 能力 | 課題の方向性 |
|---|---|---|
| 1 | Gf（流動性推理） | MVP。図形行列の独自課題 |
| 2 | Gv（視覚処理） | 心的回転、図形の構成 |
| 3 | Gwm（作業記憶） | 位置や系列の保持と操作 |
| 4 | Gc（結晶性知能） | 語彙や一般知識。言語ごとに別の項目と較正が必要 |
| 5 | Gs（処理速度） | 時間内の単純な判断。端末の遅延の扱いを先に設計する |

- どの段階でも、較正と標準化が済むまでは暫定の θ だけを示します。
