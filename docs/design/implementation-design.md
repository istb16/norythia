# 実装設計

NORYTHIA の MVP の実装設計です。React + TypeScript + Vite で作る、ブラウザだけで完結する SPA です。

- 測定対象は流動性推理（Gf）です。問題は、MaRs-IB の較正済みの問題構造（`docs/reference/datasets/ds-001`）を元に NORYTHIA が自前で描画した図形行列 64 問です。全員が同じ 64 問に、測定ごとに決まる固定の順序で回答し、ブラウザ内の 3PL 項目反応理論（IRT）で採点します。
- 項目パラメータは元の問題の較正値を近似として当てはめた暫定値で、NORYTHIA の描画での同等性は確かめておらず、尺度は標準化していません。
- θ の横に、日本の成人（16〜65 歳）を基準にした推定 IQ（参考値）と推定偏差値（参考値）を区間つきで示します。値は公開データ（較正の回答、米国の人口統計、PIAAC）を `tools/norms/` でつないで推定したもので、計算は `scale.v1.json` に入れて配り、ブラウザでは θ からの換算だけを行います。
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
│  │  ├─ irt/            モデル、EAP、乱数
│  │  ├─ data/           valibot スキーマとデータローダー
│  │  ├─ norms/          θ から日本の成人を基準にした推定値への換算
│  │  ├─ session/        固定の出題順、セッションの進行と localStorage
│  │  ├─ share/          共有テキストと投稿 URL
│  │  └─ sources/        参照資料の一覧（型付き定数）
│  ├─ router/            History API による自前ルーター
│  ├─ screens/           各画面
│  ├─ components/        matrix（図形描画）、ui、layout
│  ├─ i18n/              ja / en のカタログ、文言チェック
│  └─ styles/            デザイントークンとグローバル CSS
├─ tools/                開発用の Node コード（バンドルしない）
│  ├─ items/             項目ジェネレーター
│  ├─ norms/             scale.v1.json のジェネレーターと PIAAC の集計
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

- **純粋なコア**（`src/core/`）: `irt/`、`norms/`、`session/`、`share/`、`data/`、`sources/`。React と DOM を使いません。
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

トップ → 開始前の確認 → 練習（2 問） → 本番（64 問） → 完了 → 結果 → 結果の詳細

### 各画面の要点

- **`/start`**: 必須のチェックボックスが 3 つあります（18 歳以上である、受検環境が整っている、処理がこの端末内で行われることを理解した）。すべてにチェックするまで開始できません。次の注意も表示します。
  - 視覚を使う課題ですが、色の区別は必要ありません。
  - 本番の回答時間は最大で「問題数 × 制限時間」分です（いまは 32 分。練習と説明の時間は別）。表示する値は `model.v1.json` と問題データから計算します。
  - 1 問ごとに制限時間（30 秒）があり、時間切れは不正解として扱います。
  - 全 64 問を開始時に決まる順序で出題し、前の問題には戻れません。
  - 途中の進捗はこのブラウザに 24 時間、終了した結果は 1 時間残ります。共有の端末では終了後に削除してください。
  - ホスティング事業者は通常のアクセスログを受け取ります。
  - スクリーンリーダーだけでは受検できません。
- **`/practice`**: 採点しない、時間制限のない練習問題 2 問です。選択肢は本番と同じ 4 つです。解答後に解説を表示します。練習の解答はコンポーネントの状態にだけ置き、セッションには入れません。
- **`/test`**: 固定の順序で 64 問すべてに回答します。前の問題には戻れません。進み具合は「n 問目（全 64 問）」と表示し、全問数は項目バンクの大きさから取ります。
- **`/complete`**: 「共有の端末ですか。今すぐ削除できます」という案内と削除ボタンを表示します。
- **`/result`**: θ、約 95% 区間、回答した問題数と、基準にした集団についての 1 行（`result.referenceNote`）を表示します。結果がこの端末に 1 時間保存されることも表示します。共有の操作もここにあります。
  - θ の次に、同じ重みの 2 つ目の区画（見出しは `norm.result.heading`、「日本の成人（{ageMin}〜{ageMax} 歳）を基準にした推定値（参考値）」）を置きます。推定 IQ（参考値）と推定偏差値（参考値）を整数で、それぞれ約 95% 区間とともに示します。
  - 区画には、公開データからの推定で保証はなく、知能検査で測った値ではないという 1 文（`norm.result.note`）と、`/result/details` へのリンクを添えます。
  - z が `display.zMin` 以下か `display.zMax` 以上のときは、値の代わりに境界の文（「〜以上」「〜以下」。`norm.result.atOrAbove`・`atOrBelow`）を示します。境界の値もデータから計算します。
  - **年齢層（任意）**: ネイティブの `<select>`（ラベル「年齢層（任意）」、初期値「指定しない」、選択肢は `scale.v1.json` の 5 つの年齢層）を置きます。選ぶと、その年齢層を基準にした行が `aria-live="polite"` の領域に加わります。選択は `useState` にだけ置き、保存も送信もしません。そのことと、範囲より上の年齢の人に当たる年齢層はないことをヒント（`norm.age.hint`）で示します。
  - `scale.v1.json` の `norms` が `null` のときは、この区画を表示しません。
- **`/result/details`**: θ と区間の意味、項目パラメータの出どころと基準にした集団（`details.reference.*`）、反応時間の中央値（採点しない参考値）を説明し、`/sources` へリンクします。
  - 推定値について、次の節を置きます（`norm.details.*`）: 2 つの値が何か（`what`）、推定のつながり（`chain`）、仮定（`assumptions`。PIAAC の 3 領域での日米の差・標準偏差の比・年齢による違いが行列推理にも当てはまること）、限界（`limits`。調査の回答率、問題の同等性を確かめていないこと、EAP の縮み、18〜64 歳と 16〜65 歳の違い）、母集団（`population`）、感度（`sensitivity`）。
  - 感度の節は、米国の平均を −δ と +δ ずらしたときの全体の推定 IQ（参考値）を、`sensitivity()`（`src/core/norms/norms.ts`）でデータから計算して示します。δ は検証していない幅として説明し、どちらの向きにずれているかは主張しません。
- **`/`（トップ）**: 推定値を示すことを伝える短い段落（`norm.top.note`）と `/sources` へのリンク（`norm.top.link`）を置きます。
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
| `items` | 問題の設計にあたり参考にしました。 | Referenced when designing the items. |
| `model` | 回答モデルの選定にあたり参考にしました。 | Referenced when choosing the response model. |
| `estimation` | 能力推定方法の設計にあたり参考にしました。 | Referenced when designing the ability-estimation method. |
| `parameters` | 問題の構造と項目パラメータにあたり参考にしました。 | Referenced for the item structures and parameters. |
| `norms` | 日本の成人を基準にした推定値の算出にあたり参考にしました。 | Referenced when deriving the estimated values relative to Japanese adults. |

- 項目ごとの自由記述欄はありません。そのため、このページが資料の内容を説明・要約することは構造上できません。資料の内容についての議論は `docs/reference/research-notes.md` にだけ書きます。
- 一覧の下に固定の注記（`sources.note`）を置き、これらの資料の画像や文章を転載していないこと、問題の構造と項目パラメータは資料の一つとともに公開された MIT ライセンスのデータ（ds-001）から導いたこと、図形はすべて NORYTHIA が描画していることを示します。
- 一覧が空のときは `sources.empty`（「掲載している資料はまだありません」）を表示します。
- **掲載の条件**: DOI（または出版社のページ）を実際に確認し、著者、年、題名、掲載誌（書籍）がすべて一致した資料だけを加えます。確認の記録は `docs/reference/research-notes.md` に残します。確認できない資料は一覧に入れず、調査ノートで「要確認」のままにします。
- **掲載しない資料**: ICAR（International Cognitive Ability Resource）はライセンス上ここでは使えないため掲載しません。テストで拒否します。
- 書誌情報は他者の論文名などなので文言チェックの対象外です。用途の定型文と第 2 部の説明文は対象です。

### 第 2 部: スコアの計算方法

- このページは「NORYTHIA Gf θ（暫定）」と、日本の成人を基準にした推定値の計算方法を説明します。
- あわせて `disclaimer.estimate` を表示し、推定 IQ（参考値）と推定偏差値（参考値）が公開データからの推定で、知能検査で測った値ではなく、保証もないことを明示します（以前の `disclaimer.noIq` は削除）。
- 説明文はカタログの `method.*` に、節ごとに 1 キーで置きます（ja と en）。

| キー | 説明する内容 |
|---|---|
| `method.items` | MaRs-IB の問題構造を元に自前で描画した図形行列課題、色が必ず塗りと一緒に変わること、項目バンクの大きさ |
| `method.model` | 3PL の回答モデルと、a・b・c の意味（c は固定の当て推量） |
| `method.estimation` | 求積点上で事前分布 N(0,1) を使う EAP |
| `method.interval` | 事後標準偏差としての SE と、おおよその 95% 区間 |
| `method.order` | 全員が全問に回答する固定の形式と、困難度で層に分けたブロックによる出題順 |
| `method.timing` | 1 問ごとの制限時間、警告の時点、時間切れを不正解とすること |
| `method.reference` | 項目パラメータの出どころ（オンラインで募集した米国の成人による較正）、近似として当てはめていること、同等性を確かめていないこと、標準化していないこと、推定値は参考値として別に示すこと |
| `method.notScored` | 反応時間と練習問題は採点しないこと |
| `method.status` | パラメータが近似値で、尺度を標準化していないこと、推定値は参考値であること |
| `method.norms` | 推定 IQ（参考値）と推定偏差値（参考値）の算出の流れ: 較正の標本の除外の基準と人数、能力の分布の確認、年齢と学歴による補正で米国の成人（CPS の年と年齢の範囲）に合わせること、PIAAC の 3 領域の平均による日米の差と標準偏差の比、日本の年齢層の位置、区間の作り方と選択の偏りの幅 δ |
| `method.normsLimits` | 推定値の限界: PIAAC は行列推理を測っていないこと、問題の同等性を確かめていないこと、EAP の縮みを補正していないこと、年齢の範囲の違い、δ は検証していない幅であること、標準化ではないこと |

- 説明文の数値はすべてプレースホルダーで、読み込んだデータから埋めます: `{itemSeconds}`、`{warningSeconds}`、`{gridMin}`、`{gridMax}`、`{gridPoints}`、`{bankSize}`、`{blockSize}`、`{guess}`（項目バンクの `c` の値）。`method.norms` と `method.normsLimits` の数値（人数、年、年齢の範囲、差と比、δ など）は `scale.v1.json` の `norms`（主に `norms.chain`）から埋めます。文中に数値を直接書きません（例外は `3PL`、`N(0,1)`、`95` の固定表記だけです）。
- 各節には、その段階を `usedFor` に含む掲載資料の `id` を添えます（`method.items` → `items`、`method.model` → `model`、`method.estimation` と `method.interval` → `estimation`、`method.reference` → `parameters`、`method.norms` と `method.normsLimits` → `norms`）。節の見出しは `sources.section.norms`・`sources.section.normsLimits` で、用語を含めません。
- 説明文は NORYTHIA 自身の説明であり、資料の要約ではありません。

## 5. データスキーマ

実行時データは `public/data/` に置き、読み込み時に valibot で検証します。すべてのファイルが `schemaVersion` と `dataVersion` を持ちます。

| ファイル | 内容 | 作成方法 |
|---|---|---|
| `manifest.json` | `dataVersion`、各ファイル名（`items`・`practice`・`model`・`scale`）、`provisional: true` | `tools/items/cli.ts` |
| `items.v1.json` | 本番用 64 問と、パラメータの出どころ（`parameterSource`。ds-001 の著作権表示と許諾表示を含む） | `tools/items/cli.ts` |
| `practice.v1.json` | 練習用 2 問（id は `p1`、`p2`）。項目と同じ図形の形に `explainKey` を加え、パラメータは持たない | `tools/items/cli.ts` |
| `model.v1.json` | 測定の定数 | 手書き |
| `scale.v1.json` | 尺度の種類（θ、標準化していない）と、日本の成人を基準にした推定値の値（`norms`） | 生成（`tools/norms/cli.ts`、`npm run gen:norms`） |

### 項目

```
ItemsFile = { schemaVersion, dataVersion,
              parameterSource: { dataset: "ds-001", doi, model: "3PL",
                                 applied: "approximate", license },
              items: Item[] }
Item      = { id, structure, source, cells[8], options[4], answerIndex: 0〜3,
              a > 0, b: −4〜4, c: 0 以上 1 未満, provisional: true }
Structure = { elements: ElementCodes[1〜4] }
ElementCodes = { color, shape, posTri, posRow, posCol, size }   // それぞれ 0〜2
Source    = { template, distractor: "md"|"pd", cloneIds: number[] }
Cell      = { layers: Layer[1〜4] }   // 要素 1 つが図形 1 つ
Layer     = { shape, size: "xs"|"s"|"m"|"l", fill: "outline"|"hatch"|"solid",
              tone: "ink"|"accent"|"warm", x: 0〜6, y: 0〜6 }
PracticeItem = { id, structure, cells[8], options[4], answerIndex, explainKey }
```

- `cells` は 3×3 のうち右下を除く 8 マスです。
- **色の冗長化**: 1 つの項目の中で、`tone` は `fill` から一意に決まります（`TONE_BY_FILL`）。色の違いは必ず塗りの違いでもあります。スキーマとジェネレーターのテストで強制します。
- 練習問題の `explainKey` は `practice.explain.p1` と `practice.explain.p2` で、ja と en の両方のカタログにあります。

#### 構造コードから図形へ

ds-001 の `features.csv` は、問題構造（template）ごとに要素の数と、要素ごとの 6 つの属性の変わり方を 0〜2 で持ちます。NORYTHIA は次のように描画します。

| コード | 9 マスでの値（行 i、列 j） |
|---|---|
| 0 | 一定 |
| 1 | `perm[i]` または `perm[j]`（どちらの軸に沿うかは属性ごとにシードで決める。練習問題は固定） |
| 2 | ラテン方格 `perm[(i + s·j) mod 3]`、`s` は 1 か 2 をシードで決める |

| 属性 | 描画 |
|---|---|
| `color` | 塗り（outline / hatch / solid）。`tone` は塗りから決まるので、色だけが手がかりになることはない |
| `shape` | 5 種の図形のうち 3 種（シードで選ぶ） |
| `size` | `s` / `m` / `l`（要素が 1 つの構造だけ。ジェネレーターが確かめる） |
| `pos_row` | 要素の y が 3 つの値をとる |
| `pos_col` | 要素の x が 3 つの値をとる |
| `pos_tri` | 要素が三角形の 3 頂点を移る |

- **格子**: 位置は `x, y ∈ 0〜6` で、中心は 100×100 のマスの `12.5·(1 + n)` です。要素が 1 つの項目は奇数の座標（3×3 の中心）と `s`・`m`・`l` を使い、動く要素は `m` にします。要素が複数の項目は偶数の座標（4×4、間隔は同じ 25）と `xs`（半径 10）を使います。
- **図形は重ならない**: 要素ごとに占める点の集合（footprint）を、決まった順に互いに重ならないよう割り当てます。(1) 縦横の両方に動く要素は x, y ∈ {0, 2, 4} のブロック、(2) 縦に動く要素は x = 6、次に x = 0、横に動く要素は y = 6、次に y = 0、(3) 三角形は固定の表から空いている最初の 3 点、(4) 動かない要素は固定の一覧から空いている最初の点です。重なり、同じ構造の複製どうしでのコードの食い違い、`n_features ≠ n_elements` があれば、ジェネレーターは例外を投げます。
- 規則に従わない属性は、構造の番号から導いたシードで基準値を決め、要素ごとに違う形にします。

#### 誤答の作り方（選択肢 4 つ）

「変更」とは、1 つの（要素, 属性）の値を、その属性の別の値に置き換えることです。規則に従う属性を優先し、位置の変更はその要素の footprint の中に限ります。

- **MD**: 3 つの誤答が、それぞれ正答と 1 か所だけ違います。できるだけ違う組を使います。
- **PD**: 2 つの組 A と B を選び、正答、A′、B′、A′B′ の 4 つにします。A と B の各値はちょうど 2 回ずつ現れるので、最も多く現れる選択肢が正答になることはありません。
- 塗りだけが違う誤答も認めます。塗りは色以外の手がかりで、これを除くと色の規則を確かめる誤答がなくなるためです。
- `answerIndex` は誤答の種類ごとに、シード付きの均等な山から配ります（各種類 32 問で 0〜3 が 8 回ずつ）。表示位置はセッションごとに `optionOrder` でさらに並べ替えます。

#### パラメータ

- ジェネレーターは `DATASET_DIR = docs/reference/datasets/ds-001` から CSV と `NOTICE.md` を読みます。
- 1 構造につき 1 問（64 問）です。構造を番号の昇順に並べ、偶数番目（0 から数える）を MD、奇数番目を PD にします（32 問ずつ）。
- `a` は、その構造・その誤答の種類の 3 つの図形違い（clone）の α の平均、`b` は同じ 3 つの `β/α` の平均で、どちらも小数 3 桁に丸めます。`c = 0.25` です。`β/α` への変換の根拠は `docs/reference/research-notes.md` に記録しています。
- 各項目は `structure` と `source { template, distractor, cloneIds }` を持ちます。
- `parameterSource.license` は ds-001 の `NOTICE.md` の囲み（著作権表示と MIT の許諾表示）を、ジェネレーターがそのまま写したものです。囲みがなければ例外を投げます。配信されるのは `dist/` だけなので、データとともに表示を配ります。
- パラメータは近似なので、`provisional: true` と「（暫定）」の表記を残します。

#### 練習問題

- 64 問のどの構造とも違う、手書きの 2 構造です（軸は固定）。p1 は要素 1 つで形が行の中で変わる（MD）、p2 は要素 1 つで形が行の中、塗りが列の中で変わる（PD）。採点せず、パラメータを持ちません。

#### その他

- **生成**: `tools/items/` が ds-001 と練習問題の仕様から生成し（`npm run gen:items`、Node のネイティブ TypeScript 実行）、生成物をコミットします。コミット済みのファイルと生成結果が一致することをテストします。
- **正答の扱い**: 正答はデータにそのまま含め、難読化しません。リポジトリもバンドルも公開されるので、秘匿はできないためです。
- **選択肢の順序**: 位置の偏りを避けるためだけに、セッションごとにシードで並べ替えます。`optionOrder(seed, itemId)` が表示順を返し、保存する `optionIndex` は常に項目バンク上の番号です。`correct` は `optionIndex === answerIndex` です。

### `model.v1.json`

```
{
  schemaVersion, dataVersion,
  quadrature: { min: -4, max: 4, points: 81 },
  form:       { blockSize: 8 },
  timing:     { itemSeconds: 30, warningSeconds: 25 }
}
```

- `warningSeconds` は `itemSeconds` より小さくなければなりません（スキーマで確かめます）。

### `scale.v1.json`

```
{ schemaVersion, dataVersion, type: "theta", normed: false, norms: Norms | null }

Norms = {
  status: "estimated",
  population: { country: "JP", ageMin, ageMax },          // 16〜65
  scores: { iq: { mean, sd }, deviation: { mean, sd } },  // 100/15 と 50/10
  display: { zMin, zMax },                                // これ以上・以下は境界の文で示す
  overall: Group,                                         // 日本の成人全体
  ageGroups: ({ id, ageMin, ageMax } & Group)[],          // 5 つの年齢層。昇順で隙間なく続く
  chain: {
    calibration: { dataset: "ds-004", recruited, excluded, n, marginalMean, marginalSd },
    us: { dataset: "ds-005", year, ageMin, ageMax } & Group,
    bridge: { dataset: "ds-006", year,
              domains: { id, gap, sdRatio }[],
              gap: { mean, domainSd, se }, sdRatio: { mean, domainSd, se } },
    selectionAllowance                                    // δ（θ の単位）
  },
  attribution: string        // ds-006 の NOTICE.md の囲みを写したもの
}
Group = { mean, sd, meanSe, sdRelSe, corr }  // θ の単位、小数 4 桁。corr は −1〜1
```

- `normed` は `false` のままです。`norms` は公開データからの推定で、標本を集めて作った基準表ではないためです。
- `mean`・`sd` はその集団の θ の平均と標準偏差、`meanSe` は平均の標準誤差、`sdRelSe` は ln σ の標準誤差、`corr` はその 2 つの誤差の相関です。
- スキーマ（`NormsSchema`）は、標準偏差が正であること、`corr` が −1〜1 にあること、年齢層が昇順で隙間なく続くこと、`zMin < zMax` を確かめます。`norms` は `null` も許し、そのとき画面は推定値の区画を隠します。配るファイルは `null` でないことをテストで確かめます。
- ファイル全体が `npm run gen:norms` の生成物で、手で直しません。コミット済みのファイルと `generateScale()` の結果の一致をテストします。計算の手順と仮定は `docs/reference/research-notes.md` の「日本の成人を基準にした推定値（#26）」にあります。
- 区切り値やバンドは持ちません。パーセンタイルも持ちません。

#### ブラウザでの換算（`src/core/norms/norms.ts`）

- z = (θ̂ − μ_g)/σ_g。θ̂ は結果に示す EAP（事前分布 N(0,1)）そのもので、縮みは補正しません（限界として示します）。
- Var(z) = (se_θ² + meanSe²)/σ_g² + z²·sdRelSe² + 2z·corr·meanSe·sdRelSe/σ_g。区間は z ± 1.96·√Var(z) です。
- 値は M + S·z（`scores` の平均と標準偏差）で、値と区間の両端を換算のあとで整数に丸めます。
- `groupFor(norms, id)` は年齢層の id でその年齢層を、`null` や未知の id で全体を返します。`sensitivity()` は全体の平均を ±δ ずらした結果を返します。

### ローダー

- 起動時に `cache: "no-cache"` で全ファイルを取得し、メモリに保持します。読み込み後はオフラインでも受検できます。
- 次の場合は `DataLoadError` を投げ、エラー画面を表示します。
  - JSON でない応答（SPA のリライトにより、存在しないファイルにも `index.html` が 200 で返るため）。
  - マニフェストのファイル名が `/^[a-z0-9.-]+\.json$/` に一致しない（その名前では fetch しません）。
  - `dataVersion` または `schemaVersion` がマニフェストと異なる。
  - スキーマ検証に失敗した。
  - 項目バンクの問題数が `model.form.blockSize` の倍数でない（理由は `schema`。ファイルをまたぐ検査なので、各ファイルの検証のあとに `loadAllData` が行います）。

## 6. 測定仕様

定数はすべて `model.v1.json` と項目バンクから読みます。以下の数値は現在の値です。

### モデル

- 3PL: `P(θ) = c + (1 − c) / (1 + exp(−a(θ − b)))`、ロジスティック尺度（D = 1）。全項目 `c = 0.25`（4 択）です。
- 対数確率は数値的に安定に計算します。`log P` は log-sum-exp、`log Q = log(1 − c) − softplus(a(θ − b))` です。
- 情報量は `a²·(Q/P)·((P − c)/(1 − c))²` です。

### 推定

- EAP。θ ∈ [−4, 4] を等間隔の 81 点で区切り、事前分布は N(0,1) です。
- 対数尤度は項目 id の順に並べた回答で合計します。出題順によって結果が変わりません。
- `exp` の前に最大値を引き、重みを正規化します。
- SE は事後分布の標準偏差です。
- 区間は `EAP ± 1.96·SE` を格子の範囲に収めたもので、「おおよその 95% 区間」と表記します。

### 出題順（固定の形式）

- 全員が項目バンクの 64 問すべてに回答します。回答の内容で後の問題は変わりません（適応型の出題と終了判定はありません）。
- 順序は `formOrder(items, seed, blockSize)`（`src/core/session/form.ts`）が決めます。
  1. 問題数が `blockSize` の倍数でなければ例外を投げます。
  2. `(b, id)` の順に並べ、`blockSize`（8）個の層に、`問題数 / blockSize` 問ずつ切り分けます。
  3. `問題数 / blockSize` 個のブロックのそれぞれに、各層から 1 問ずつを `rngFor(seed, "form")` で割り当てます。
  4. ブロックの中は `(b, id)` の昇順に並べます。
- そのため、どの区間も易しい問題から難しい問題までを含み、易しい問題から始まります。どの問題が同じブロックに入るかはセッションごとに変わるので、疲れや位置の影響が困難度と重なりません。
- 順序はシードだけから導くので、新しい保存項目はありません。再読み込みしても同じ順序が再現されます。`nextItemId` はその順序の最初の未回答の項目を返し、全問に回答したら終了します。
- 選択肢の表示順は `(seed, itemId)` から導きます。

### 時間

- 1 問あたり 30 秒です（ds-001 の較正の条件に合わせています）。時間切れは `timedOut` として記録し、不正解として採点します。`/start` で事前に知らせます。
- 経過 25 秒（`warningSeconds`）で、文字の警告（色だけに頼らない）を表示し、スクリーンリーダーに 1 回だけ「残り 5 秒です」と伝えます。読み上げはこの 1 回だけです。
- **所要時間**: 本番は最大 64 問 × 30 秒 = 32 分です。`/start` の表示はこの上限を `maxFormMinutes`（`src/core/session/engine.ts`）で計算し、数値を文言に直接書きません。途中に休憩はありません。
- 経過時間は 2 秒ごと、`pagehide` のとき、`/test` から別の画面に移ったときに保存し、再開時はそこから続けます。再読み込みで取り戻せる時間は最大 2 秒です（1 問あたり約 15 回の書き込み）。
- 回答の確定時にも経過時間を確かめ、制限時間に達していれば時間切れとして記録します。
- **経過時間は戻らない**: `useItemTimer` は、セッションの `currentElapsedMs` が自分の経過時間より大きくなったら、その値に合わせます（小さい値には合わせません）。`commitSession` は、保存済みのセッションが同じセッションで回答数も同じなら、保存済みと新しい値の大きいほうを書きます（`peekSession` が `currentElapsedMs` を返します）。同じ問題を開いた 2 つのタブは大きいほうの値にそろい、再読み込みもその値から始まります。
- **既知の制限（時計が止まる場合）**: タブを閉じている間と、ヘッダーやフッターのリンクで `/test` 以外の画面に移っている間は時計が止まります。再開すると残り時間は離れた時点の値から続くので、時間の条件は厳密にはそろいません。制限時間が 30 秒なので、この影響は相対的に大きくなります。
- **複数のタブ**: セッションは `storage` イベントでタブ間に同期します。別のタブで削除されたセッション、別のセッションに置き換えられたセッション、別のタブで先に進んだセッションへの書き込みは拒否し、保存済みの状態を読み直します。
- 3 秒未満の回答も通常どおり採点します。除くと難しい問題を飛ばすことが有利になるためです（較正の条件との違いです）。

### 反応時間

- 1 問ごとに記録し、結果の詳細画面に中央値を採点外の参考値として示します。
- 採点に使わない理由は、端末と入力の遅延に差があること、較正済みの反応時間モデルがないこと、速さと正確さのトレードオフが推定を乱すことです。

### 結果の表示

- 名称は「NORYTHIA Gf θ（暫定）」です。符号付きの θ を小数 2 桁で示し、区間と回答した問題数を添えます。
- あわせて、基準にした集団についての 1 行（`result.referenceNote`）を示します。項目パラメータはオンラインで募集した米国の成人による較正から近似として当てはめたもので、NORYTHIA の問題での同等性は確かめておらず、尺度も標準化していないことを書きます。
- バンドや区切り値は示しません。借りた尺度の上の区切り値は、書かれていない母集団の範囲として読まれてしまうためです。
- θ の次に、日本の成人を基準にした推定 IQ（参考値）と推定偏差値（参考値）を区間つきで示します（「3. ルートと UX フロー」の `/result`）。米国の較正標本の上での位置（100 + 15θ のような値）は、3 つ目の数として誤って読まれやすいので示しません。
- パーセンタイルは表示しません。知能指数という名前も表示しない。
- 丸めは表示のときだけ行います。

### 測定の精度

64 問すべてに回答したときの期待 SE（`1/√(1 + ΣI(θ))`、事前分布 N(0,1) の情報量 1 を含む）は次のとおりです。`tools/items/generate.test.ts` が、情報量を `P′²/(P·Q)` の数値微分で計算し直し、この値に固定しています。パラメータを意図して変えたときは更新します。

| θ | 期待 SE |
|---|---|
| −2 | 0.508928133 |
| 0 | 0.297049538 |
| 2 | 0.341554639 |

### 既知の制限

- **同等性を確かめていない**: パラメータは元の問題（別の図形）の較正値で、NORYTHIA の描画に近似として当てはめています。同じ構造でも図形の違いで困難度は変わりえます。問題と正答は公開されています。
- **MD と PD の作り方は近似**: NORYTHIA の誤答の作り方は論文の説明を読んだ解釈で、元の問題の作り方とは違いうるものです（`docs/reference/research-notes.md`）。
- **標準化していない**: θ は ds-001 の較正尺度の上の値で、母集団との比較ではありません。日本の成人を基準にした推定値は、公開データをつないだ推定で、日本の成人の標本で測った基準ではありません。仮定と限界は `docs/reference/research-notes.md` にあります。
- **推定値の区間は広い**: 推定のつながりの不確かさ（特に選択の偏りの幅 δ）を含めるので、区間は 10 点を大きく超える幅になります。狭く見せるために削りません。
- **長さ**: 64 問で最大 32 分、休憩はありません。途中でやめると結果は出ません。
- パラメータが近似なので、θ の意味は緩やかなものにとどまります。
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

- `dataVersion` が一致しない（項目バンクを入れ替えたときの古いセッションと結果は、これで破棄されます）。
- 回答が、シードから導いた固定の順序の先頭と一致しない（未知・重複・順序違いの `itemId`）。
- `optionIndex` が 0〜3 の範囲外、または `correct` が `optionIndex` と合わない。
- 終了したセッションで、回答数が問題数と一致しない、または `currentItemId` が `null` でない。
- 途中のセッションで、回答数が問題数以上、または `currentItemId` が固定の順序の次の項目でない。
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

- `buildShareText` は `"{line}\n{url} #NORYTHIA"` を作ります。初期状態ではスコアを含めません。任意で 2 行目（推定値の行）を受け取ります。
- 「θ を含める」チェックボックスは初期状態でオフです。
- 2 つ目のチェックボックス（`norm.share.include`）も初期状態でオフです。オンにすると `norm.share.line` を加えます: 「日本の成人（{ageMin}〜{ageMax} 歳）基準の推定 IQ（参考値）: {iq}（約 95% 区間 {lo}〜{hi}）。推定値で、保証はありません。」
  - この行は、年齢層を選んでいても常に全体（`groupFor(norms, null)`）の値を使います。そのことをチェックボックスの横に `norm.share.scope` で示します。
  - 外に出る唯一の文なので、推定値の表記、母集団、区間、保証がないことを必ず含めます。θ と推定値の両方を含め、値が最も長いときでも、文字数の上限に収まることをテストします。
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

- 選択肢はネイティブのラジオグループで、4 つを 1 行に並べ、狭い画面では 2×2 にします。矢印キーで移動でき、数字キー 1〜4（選択肢の数。ヒントの文言もデータから埋める）で選び、Enter で確定します。それ以外の数字キーは無視します。
- フォーカスは常に見えるようにし、タッチ対象は 44px 以上にします。
- 行列の図は `role="img"` で、ラベルには位置と進捗だけを入れます。選択肢のラベルは「選択肢 n」です。図形の言葉による説明は正答を漏らすか、課題を不正確に伝えてしまうため付けません。
- **制限**: 課題は視覚的なもので、スクリーンリーダーだけでは受検できません。`/start` とこの資料で明示します。
- **色だけに依存しない（WCAG 1.4.1）**: 色の違いは必ず塗りの違いを伴います（`tone` は `fill` から一意に決まる）。図形はテーマに関係なく固定の紙色と固定の配色で描くので、ダークモードでも刺激は同じです。テストで、すべての図形で `tone` が塗りから決まること、同じ色のまま 3 種の塗りの描画が互いに違うことを確認します。
- **時間制限（WCAG 2.2.1）**: 1 問ごとの制限は測定に不可欠な時間制限（例外）として扱います。終わる 5 秒前に文字の警告と 1 回の読み上げで知らせます。ただしタブを閉じたときや `/test` 以外の画面に移ったときに時計が止まるという制限があり、この主張は弱まります。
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
| IRT | `core/irt/model.test.ts` | 3PL の既知の確率値（下の漸近線が c、c = 0 で 2PL と一致）、極端な θ での `logP`・`logQ` の有限性と確率との一致、情報量の既知の値と数値微分との一致 |
| | `core/irt/eap.test.ts` | 事前分布だけの場合、対称性、正答数に対する単調性、回答順に依存しないこと、独立な Simpson 積分との照合（3PL を含む）と Stein の恒等式、固定の回答での θ と SE の値、区間とその範囲制限 |
| | `core/irt/rng.test.ts` | 固定シードでの乱数列 |
| データ | `core/data/schemas.test.ts` | 同梱の 5 ファイルがスキーマを満たすこと、不正なデータ（選択肢 8 つ、`c` の欠落と範囲外、`a ≤ 0`、範囲外の `b`、塗りと色の対応の崩れ、空の `license`、範囲外のコード・要素数・座標、`warningSeconds ≥ itemSeconds`、`bands` を持つ尺度）を拒否すること |
| | `core/data/load.test.ts` | HTML の応答、版の不一致、不正なファイル名、`blockSize` の倍数でない問題数を拒否すること、マニフェストに `resultTexts` がないこと |
| 生成 | `tools/items/dataset.test.ts` | `β/α` による困難度の変換、MD と PD の項目（構造 11 と 10）と `cloneMean(11, "pd")` の `a`・`b`・`cloneIds` の値 |
| | `tools/items/layout.test.ts` | footprint の割り当てと重なりの検出 |
| | `tools/items/generate.test.ts` | コミット済みのファイルと生成結果の一致、項目バンクの形（64 問、MD と PD が 32 問ずつ、`c = 0.25`、`cloneIds`）、ライセンスの表示、構造コードどおりの変化、正答が 1 つだけであること、MD と PD の形、正答の位置の均等、塗りから決まる色、練習問題、全問での期待 SE の値 |
| 推定値 | `core/norms/norms.test.ts` | 平均の θ で 100 と 50 になること、z = ±1・−2 での値、区間の式（`corr` の項を含む）、整数への丸め、境界（`zMin`・`zMax`）の扱い、極端な θ、`groupFor`、±δ の感度 |
| | `tools/norms/*.test.ts` | 除外の人数（70・8・7、和集合 83、残り 1,501）、能力の分布の確認と固定した μ・σ、潜在回帰が σ ≠ 1 を取り戻すこと、CPS の表のセルと合計、事後層化と bootstrap、PIAAC の集計（重み付きの平均と標準偏差、反復重みの数、推算値の結合、年齢の絞り込み）、日本の基準の平均と標準偏差と誤差、コミット済みの `scale.v1.json` と生成結果の一致、`attribution` と ds-006 の囲みの一致 |
| 参照資料 | `core/sources/sources.test.ts` | 各項目の形と DOI、使わなくなった段階がないこと、ICAR が含まれないこと |
| セッション | `core/session/form.test.ts` | 出題順が並べ替えであること、シードごとに決定的なこと、各ブロックが各層から 1 問ずつで昇順なこと、シードによって変わること、同点の扱い、`blockSize` の倍数でない数での例外 |
| | `core/session/engine.test.ts` | 固定の順序に従って 64 問で終わること、再開、並べ替えた選択肢での正誤、時間切れ、再計算と実行時の結果の一致、当て推量が推定値に効くこと |
| | `core/session/storage.test.ts` | 保存と読み込み、期限（24 時間と 1 時間の前後 1 ms）、起動時の削除、古い `dataVersion` のセッションと結果の破棄、順序の検査、ストレージが例外を出す場合 |
| 共有 | `core/share/share.test.ts` | URL のエンコード、初期の文面、重み付きの文字数 |
| 文言 | `i18n/catalog.test.ts` | ja と en のキーとプレースホルダーの一致、`method.*` に数値を直書きしていないこと |
| | `i18n/index.test.tsx` | 言語の判定、`format`、`<html lang>` の更新 |
| | `i18n/claims.test.ts` | 否定のない用語を含む例文がすべて検出されること、否定された文と免責文が検出されないこと、推定値の表記（修飾とラベル）の合格と不合格、カタログのキーの 3 つの範囲、カタログ全体が規則を満たすこと |
| | `tools/repo-claims.test.ts` | `index.html` のメタ、`AGENTS.md`、`README.md`・`README.ja.md`、`docs/**/*.md`（`docs/reference/datasets/` を除く） が文言ルールを満たすこと、`og:url` と `SITE_URL` の一致、`og:image` がないこと、練習問題の解説キーの存在 |
| 配信 | `tools/hosting.test.ts` | `firebase.json` のリライトと 2 件のヘッダー、`index.html` にインラインのスクリプトと `style` 属性がないこと |
| 配色 | `styles/tokens.test.ts` | 両テーマのコントラスト比と、項目の配色の紙色に対するコントラスト比 |
| 描画 | `components/matrix/MatrixFigure.test.tsx` | 8 マスと空欄、ラベルに図形の言葉がないこと、同じデータから同じ SVG、`xs` と格子上の位置の描画 |
| | `components/matrix/shapes.test.tsx` | 同じ色のまま 3 種の塗りの描画が違うこと、同梱の全図形がマスに収まり互いに重ならないこと |
| 画面 | `screens/*.test.tsx` | `/sources` の一覧・空の場合・設定値からの数値・固定の文、練習が採点されず時間制限もないこと、課題画面のキー操作（1〜4）・タイマー（25 秒の警告と 1 回の読み上げ、30 秒の時間切れ）・2 秒ごとの保存と `pagehide`・再開時の経過時間・別のタブが先に進んだときの経過時間・保存失敗、経過時間が戻らないこと（`AppState`）、同意のゲート、結果の基準の 1 行と詳細の節、削除、共有リンク・θ のオプトイン・文字数の上限 |
| ルーター | `router/router.test.tsx` | ガードによるリダイレクト、`/sources` がセッションなしで表示されること |
| 全体 | `app.flow.test.tsx` | トップから 64 問を経て結果の削除までの一連の流れ、`/sources` への 3 つのリンク |

- ビルド後の `dist/index.html` はテストの対象外です（テストはビルドの前に走るため）。統合の段階で `vite preview` に CSP を適用して 1 回確認します。

### 実ブラウザテスト

`npm run test:browser`（設定は `vitest.browser.config.ts`、Playwright の Chromium）で実行します。`npm test` とは分け、jsdom では確かめられないものだけを置きます。初回は `npx playwright install chromium` が必要です。

| 対象 | テスト | 確認すること |
|---|---|---|
| `screens/TestScreen.browser.test.tsx` | 実際のキー入力 | 数字キーで選び Enter で確定すると次の問題に進み、フォーカスが見出しに移る |
| `screens/TestScreen.browser.test.tsx` | 図形のレイアウト | 行列と 4 つの選択肢が大きさを持って描かれる |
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

現在のパラメータは、ds-001 の較正値を NORYTHIA の描画に近似として当てはめた暫定値です。NORYTHIA の問題そのものの較正は、将来の別の研究として次の流れで行います。

1. **収集**: 本サービスとは別の研究として、同意した参加者の回答だけを集めます。MVP は回答を送信しないので、収集の仕組みは研究ごとに別途設計し、同意と保存期間を明示します。
2. **推定**: オフラインで R の `mirt` を使い、2PL と 3PL を当てはめます。
3. **確認**: 適合度チェックと、言語・端末などの集団間での DIF（特異項目機能）チェックを行います。基準を満たさない項目は外すか作り直します。
4. **公開**: 新しいパラメータを新しい `dataVersion` として公開します。古い版のセッションは読み込み時に通知つきで破棄されます。

- いまの `scale.v1.json` の `norms` は、公開データをつないだ推定（`status: "estimated"`）で、`normed` は `false` です。画面は推定値を「推定 IQ（参考値）」「推定偏差値（参考値）」として、区間と算出方法とともに示すだけです。
- 標本を明示した研究で標準化（母集団の基準表）を行うまでは、`normed: true` にしません。行う場合は、標本、収集期間、方法を記録できるよう `norms` の形を見直し、新しい `dataVersion` として公開します。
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

- どの段階でも、較正と標準化が済むまでは暫定の θ を中心に示します。母集団を基準にした値は、Gf と同じく公開データからの推定であることを名前と区間で示せる場合に限ります。
