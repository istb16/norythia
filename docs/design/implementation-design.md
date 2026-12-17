# 実装設計

NORYTHIA の MVP の実装設計です。React + TypeScript + Vite で作る、ブラウザだけで完結する SPA です。

- 測定対象は流動性推理（Gf）です。問題は、MaRs-IB の較正済みの問題構造（`docs/reference/datasets/ds-001`）を元に NORYTHIA が自前で描画した図形行列で、64 構造 × 誤答の種類 2（MD・PD）の 128 問です。出題は長さを固定した適応型（CAT）で、それまでの回答から次の問題を選ぶので、出る問題は人によって違います。通常版は 64 問（各構造から 1 問）、短縮版は同じ規則の最初の 24 問で終え、その結果が残っている間は、残りの 40 問を同じ規則で続けて通常版の結果にできます。採点はブラウザ内の 3PL 項目反応理論（IRT）で行います。
- 項目パラメータは元の問題の較正値を近似として当てはめた暫定値で、NORYTHIA の描画での同等性は確かめておらず、尺度は標準化していません。
- θ の横に、推定 IQ（参考値）を、基準の名前を添えて区間つきで示します。基準集団は日本の成人と米国の成人で、既定の基準は表示の言語で決まり（日本語は日本の成人、英語は米国の成人）、結果の詳細で切り替えられます。日本語の表示で日本の成人を基準にしたときは、推定偏差値（参考値）も示します。
- 基準集団ごとの値は、公開データ（較正の回答、米国の人口統計、PIAAC）を `tools/norms/` でつないで推定したものです。計算の結果は `scale.v1.json` に入れて配り、ブラウザでは θ からの換算だけを行います。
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
│  ├─ main.tsx, boot.tsx, App.tsx, config.ts
│  ├─ battery/           課題のレジストリ（registry.ts）、図形の課題の定義（matrix.tsx）、対称スパン課題の定義（symmetry-span.tsx）、心的回転課題の定義（mental-rotation.tsx）、符号置換課題の定義（symbol-coding.tsx）、語彙の課題の定義（vocabulary.tsx）、課題ごとの画面の一覧（<id>.screens.tsx。必要になったときに読み込む）、画面の読み込みとその失敗の扱い（screens.tsx）
│  ├─ core/              React と DOM に依存しない純粋なロジック
│  │  ├─ battery/        課題の共通部分（キー、セッションの共通の形、保存・確認・削除）
│  │  ├─ irt/            モデル、EAP、乱数、出題の規則（cat.ts）
│  │  ├─ data/           valibot スキーマとデータローダー
│  │  ├─ norms/          θ から基準集団ごとの推定値への換算
│  │  ├─ session/        セッションの進行と localStorage
│  │  ├─ share/          共有テキストと投稿 URL
│  │  ├─ sources/        参照資料の一覧（型付き定数）
│  │  ├─ series/         数列の課題の出題の形と採点（登録していない。#13）
│  │  ├─ symmetry-span/  対称スパン課題の受け入れの条件、GPCM、EAP、データの検証と読み込み、内容の生成、受検の進行、印、推定値、投稿文（#13）
│  │  ├─ mental-rotation/ 心的回転課題の受け入れの条件、ブロックの得点からの EAP、正確な数え上げ、図の生成器と描画、データの検証と読み込み、内容の生成、受検の進行と時計の規則、印、推定値、投稿文（#13）
│  │  ├─ symbol-coding/ 符号置換課題の受け入れの条件、定数の範囲、記号の族、正規分布の関数、基準の表の引き方と区間、データの検証と読み込み、内容の生成と入力の読み取り、受検の進行と時計の規則、印、推定値、投稿文（#13）
│  │  └─ vocabulary/    語彙の課題の受け入れの条件、データの検証と読み込み、受検の進行と時計の規則、印、推定値、投稿文（#13）
│  ├─ router/            History API による自前ルーター
│  ├─ screens/           各画面（対称スパン課題の画面は symmetry-span/、心的回転課題の画面は mental-rotation/、符号置換課題の画面は symbol-coding/、語彙の課題の画面は vocabulary/）
│  ├─ components/        matrix（図形描画）、ui、layout
│  ├─ i18n/              ja / en のカタログ（messages/。必要になったときに読み込む）、カタログの読み込み（catalogs.ts）、起動の失敗の文言（boot.ts）、文言チェック
│  └─ styles/            デザイントークンとグローバル CSS
├─ tools/                開発用の Node コード（バンドルしない）
│  ├─ build/             ビルドの確認（check:build。チャンクの大きさと、必要になったときに読み込むものの境界、#74）
│  ├─ items/             項目ジェネレーター
│  ├─ correction/        correction.v1.json のジェネレーター（EAP の縮みの補正表）と生成の記録
│  ├─ norms/             scale.v1.json のジェネレーターと PIAAC の集計
│  ├─ precision/         出題の形を比べるシミュレーション（#42 の記録）
│  ├─ series/            数列の課題の事前に決めた条件、書き写し、条件のシミュレーションと記録（#13）
│  ├─ symmetry-span/     対称スパン課題の事前に決めた条件、抜き出し、パラメータの推定、正確な補正表、データの生成（#13）
│  ├─ mental-rotation/   心的回転課題の事前に決めた条件、抜き出し、パラメータと図の見込み幅の推定、正確な補正表、データの生成（#13）
│  ├─ symbol-coding/     符号置換課題の事前に決めた条件、抜き出し、基準の表と誤差、記号の引き方と見直し、データの生成（#13）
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

- **純粋なコア**（`src/core/`）: `battery/`、`irt/`、`norms/`、`session/`、`share/`、`data/`、`sources/`。React と DOM を使いません。
- **UI**（`src/`）: `battery/`、`router/`、`screens/`、`components/`、`i18n/`、`styles/`。
- **課題のレジストリ**: 課題ごとに、データのファイル、`schemaVersion` と `dataVersion`、セッション、保存のキー、完了日の記録、ルート、結果の画面と共有の文を持ちます。純粋な部分（`TestCore`、`src/core/battery/types.ts`）は id、`schemaVersion`、版の名前（`forms`）、読み込み、`dataVersion`、試験的かどうか、セッションの項目、データとの照合（`check`）、進み具合の頭（`head`）、前の回答を保つかどうか（`keepsProgress`）、タブ間で引き継ぐ時計（`elapsed`。`step` か `session`）です。UI の部分（`TestDefinition`、`src/battery/context.ts`）は名前、パスの一覧（`paths`）、使わなくなったアドレスと移す先（`retiredPaths`。`paths` には入れず、画面もありません）、画面を読み込む関数（`loadScreens`）、役割ごとのパス（開始、本番、結果、同意が要るパス、終了が要るパス）、トップの入口と注記です。画面そのものは `src/battery/<id>.screens.tsx`（パスから画面への表）にあり、`loadScreens` が動的な import で読み込みます。定義、レジストリ、トップの入口、ガード、`/sources` の測定方法（`method.ts`）は起動時に読み込み、課題の画面と、画面だけが使うコード（結果の文、投稿文、図形の描画など）は読み込みません（「読み込み」）。`buildRegistry`（`src/battery/registry.ts`）は `paths` と役割だけで定義を確かめ（役割ごとのパスは、開始のパスが一つ以上あり、どれもその課題のパスであること。本番のパスは同意が要るパスに、結果のパスは終了が要るパスに含まれ、どのパスもいずれかの役割に入っていること。同じパスを二度書かないこと。使わなくなったアドレスは、その課題のパスでなく、その課題のパスの下にあり（図形の課題を除く）、フレームやほかの課題のパスと重ならず、ほかの課題のパスの下にもなく（図形の課題も同じ）、移す先がその課題のパスであること）、`loadScreens` は呼びません。`TESTS` に今登録しているのは図形の課題（`matrix`）、対称スパン課題（`symmetry-span`）、心的回転課題（`mental-rotation`）、符号置換課題（`symbol-coding`）の 4 つです。`App` は `tests` を受け取れるので、テストは 2 つ目の課題（fixture）を足せます。
- `AppStateProvider` は課題ごとにスロットを持ち、セッション、保存済みかどうか、最後に読み書きした頭、通知（`sessionDiscarded`・`resultExpired`）をスロットごとに保ちます。`useAppState()` は図形の課題のスロット、`useTestState(core)` は任意の課題のスロットを返し、どちらも `otherInProgress`（ほかの課題が途中かどうか）を持ちます。`storage` イベントはキーからスロットを決めます。
- データとカタログの文字列はテキストとしてだけ描画します。
- インラインの `style` 属性と `dangerouslySetInnerHTML` は ESLint のエラーにします（CSP の `style-src 'self'` を保つため）。タイマーや進捗のような動的な大きさは、ネイティブの `<progress>` か SVG の属性で表します。
- ルーターは約 140 行の自前実装です（フレームの 4 つと、課題の 21 の静的なパスとガード）。使わなくなった 4 つのアドレス（課題ごとの完了の画面のもの）は、`AppRoutes` が持ち主を探す前に移す先へ移し、そこでガードが決めます。ディープリンクは Firebase Hosting のリライトで `index.html` に届きます（`/assets/` の下を除く。「HTTP ヘッダー」）。
- スタイルは CSS カスタムプロパティと CSS Modules です。UI キットは使いません。

### 言語

- 保存済みの設定があればそれを使います。
- なければ `navigator.languages` の先頭を見て、`ja` で始まれば日本語、それ以外は英語にします。
- ヘッダーの切り替えで変更でき、`<html lang>` も更新します。URL に言語は含めません。
- カタログ（`src/i18n/messages/ja.ts`・`en.ts`）は、表示する言語の分だけを読み込みます（#74）。起動時に `initialLocale()` で決めた言語のカタログを読み込み、届いてから描画します。`MessageKey` の型の元は `ja.ts` のままで、ほかのコードは型としてだけ import します。
- 切り替えでは、もう一方のカタログを先に読み込み、届くまでは今の言語のまま表示し、押したボタンに `aria-busy` を付けます。届いてから表示を変え、設定を保存します（`norythia.prefs.v1` の形は変えません）。続けて別の言語を選んだときは、前の読み込みが後から届いても使いません。読み込めなかったときは言語も設定も変えず、ヘッダーの `role="status"` の行に `header.locale.failed` を示し、次に切り替えたときに消します。

## 3. ルートと UX フロー

| パス | 画面 | ガード |
|---|---|---|
| `/` | トップ（セッションがあれば再開か破棄を選べる） | なし |
| `/about` | 概要と測定についての注意 | なし |
| `/sources` | 参照資料と測定方法 | なし |
| `/start` | 開始前の確認（通常版） | なし |
| `/start/short` | 開始前の確認（短縮版） | なし |
| `/practice` | 練習問題。本番を始めたあと（回答があるか、問題の時間が進んだあと）は `/test` へ | 同意済み。未同意なら `/start` へ |
| `/test` | 本番の課題 | 同意済み。未同意なら `/start` へ。終了していれば `/result` へ |
| `/result` | 結果 | 終了したセッションがある。短縮版の続きの途中なら `/test` へ、それ以外は `/` へ |
| `/result/details` | 結果の詳しい説明 | 同上 |
| `/privacy` | プライバシーと利用条件、保存データの削除 | なし |
| `/symmetry-span/start` | 対称スパン課題の開始前の確認 | 下の「課題ごとのルート」 |
| `/symmetry-span/practice` | 対称スパン課題の練習（四角だけ、判断だけ、両方）。本番の試行が動いたあとは本番へ | 同意済み |
| `/symmetry-span/test` | 対称スパン課題の本番。判断の制限時間がまだなければ練習へ | 同意済み |
| `/symmetry-span/result` | 対称スパン課題の結果 | 終了したセッションがある |
| `/symmetry-span/result/details` | 対称スパン課題の結果の詳しい説明 | 同上 |
| `/mental-rotation/start` | 心的回転課題の開始前の確認（2 つの確認、静かな環境の文、端末で値が変わることの説明） | 下の「課題ごとのルート」 |
| `/mental-rotation/practice` | 心的回転課題の練習（採点せず、時間を区切らず、正誤を文字で示す）。ブロックを始めたあとは本番へ | 同意済み |
| `/mental-rotation/test` | 心的回転課題の本番。ブロックごとにボタンで始め、残り時間を `<progress>` で示す | 同意済み |
| `/mental-rotation/result` | 心的回転課題の結果 | 終了したセッションがある |
| `/mental-rotation/result/details` | 心的回転課題の結果の詳しい説明 | 同上 |
| `/symbol-coding/start` | 符号置換課題の開始前の確認（2 つの確認、静かな環境の文、半角の数字、端末で値が変わることの説明） | 下の「課題ごとのルート」 |
| `/symbol-coding/practice` | 符号置換課題の練習（採点せず、時間を区切らず、正誤を示し、数字として受け付けたときだけ進む）。本番を始めたあとは本番へ | 同意済み |
| `/symbol-coding/test` | 符号置換課題の本番。ボタンで始め、残り時間を `<progress>` で示す。練習の途中なら練習へ | 同意済み |
| `/symbol-coding/result` | 符号置換課題の結果 | 終了したセッションがある |
| `/symbol-coding/result/details` | 符号置換課題の結果の詳しい説明（年齢層を選ぶ欄を含む） | 同上 |
| `/vocabulary/start` | 語彙の課題の開始前の確認（2 つの確認、静かな環境の文、英語を母語とする人向けの英語の課題であることの注記） | 下の「課題ごとのルート」 |
| `/vocabulary/practice` | 語彙の課題の練習（採点せず、時間を区切らず、答えたあとに意味のいちばん近い語を文字で示す）。本番を始めたあとは本番へ | 同意済み |
| `/vocabulary/test` | 語彙の課題の本番。ボタンで始め、語ごとに注視点のあと語を示し、終わりの数秒だけ残り時間を示す。練習の途中なら練習へ | 同意済み |
| `/vocabulary/result` | 語彙の課題の結果 | 終了したセッションがある |
| `/vocabulary/result/details` | 語彙の課題の結果の詳しい説明 | 同上 |
| `/complete`、`/symmetry-span/complete`、`/mental-rotation/complete`、`/symbol-coding/complete` | なし（使わなくなったアドレス。画面を読み込まない） | その課題の結果のパスへ移し、そこのガードに従う |
| `*` | NotFound | なし |

### 課題ごとのルートと、途中の課題は一つだけ

- 図形の課題は、ただ一つの例外として今のパス（`/start`、`/start/short`、`/practice`、`/test`、`/result`、`/result/details`）と、使わなくなったアドレス `/complete` を保ちます。あとから足す課題は `/<id>/...` に置きます。id は `^[a-z][a-z0-9-]{0,31}$` で、フレームと図形の課題のパスと使わなくなったアドレスの最初の区切り（`about`、`sources`、`privacy`、`start`、`practice`、`test`、`complete`、`result`）と静的なディレクトリ（`data`、`assets`）は使えません。
- 途中の課題は一度に一つだけにし、それを開始のときにだけ確かめます。ほかの課題が途中で、その課題が途中でないとき、その課題の開始のパスは `/` に移します。そのほかのパスは、その課題自身のガード（今の `guardRedirect` と同じ規則）に従います。

課題 T のパスの扱い:

| T のパス | T のセッションなし | T が途中 | T が終了 |
|---|---|---|---|
| 開始のパス（ほかの課題が途中） | `/` へ | 表示 | `/` へ |
| 開始のパス（ほかに途中の課題なし） | 表示 | 表示 | 表示 |
| 練習、本番 | T の開始のパスへ（そのあと上の行） | 表示 | 本番は T の結果へ |
| 結果、結果の詳細 | `/` へ | `/` へ（短縮版の続きの途中なら T の本番へ） | 表示（ほかの課題の状態によらない） |

- `/`、`/about`、`/sources`、`/privacy` にガードはありません。
- ほかに途中の課題がなければ、図形の課題の行は今の `guardRedirect` と同じです。
- ほかの課題が途中のとき、セッションのない課題の練習と本番は、2 回の移動のあと `/` に着きます。
- 二つのタブの競合で二つの課題が途中になったときは、どちらもそのまま再開でき、どちらの開始のパスも開け、何も破棄しません。
- ほかの課題が途中の間は、短縮版の続きのボタンを出さず、続きも受け付けません。

**トップの画面**:

- 登録が一つ: 今の画面と同じ DOM（id を含む）です。リファクタの前に取ったものと比べるテスト（`screens/frame.pin.test.tsx`）で固定しています（#19 で紹介の部分を足したときに取り直し、あとから読み込む説明は比べる対象から外しています）。
- 登録が二つ以上で、途中の課題がない: 課題ごとのカード（名前、注記、その課題の通知、開始の入口、終了した結果があれば「結果を見る」）を並べます。結果が残っている横で新しく始めることもできます。
- 登録が二つ以上で、途中の課題がある: 途中の課題ごとの再開の節（続ける、破棄）だけを、課題の名前を見出しにして出します。カードと開始の入口はどの課題にも出しません。途中でない課題の通知は、その課題の名前を見出しにした小さな節に入れ、再開の節より前に置きます。
- 登録が二つ以上のとき、id には課題の id を入れ（`top-<id>-resume`、`top-<id>-result`、`top-<id>-form-<form>`）、続ける・破棄・結果を見るの操作は、自分のラベルと課題の名前の要素から名前を取ります（`aria-labelledby`）。課題の名前は `test.matrix.name` で、この表示のときだけ使います。
- 紹介と説明（#19）: 登録の数によらず、入口の前に紹介を、入口のあとに説明を置きます。
  - 紹介は、ロゴの印（3 × 3 の点で、最後の 1 つだけが輪）、キャッチコピー、サービス紹介文と、短い 3 つの点です。点は、登録した課題の数と名前（`top.point.tests`。数と名前はレジストリから取ります）、採点と推定がブラウザの中で行われること（`top.point.local`）、回答と結果をブラウザの外に送らないこと（`top.point.private`）です。
  - 説明（`src/screens/top/TopGuide.tsx`）は、課題の図を描くコード（`components/matrix`、心的回転課題の立方体、符号置換課題の記号）を使うので、`React.lazy` で必要になったときに読み込み、届くまでは何も出しません（起動時に読み込むコードの境界は変えません）。リンクとボタンは置きません。
  - 説明の 1 つ目の節「課題が測るもの」は、登録した課題ごとに名前と、測る能力を 1 文で示します（`guide.ability.*`）。図形の課題が登録されているときだけ、2 つ目の節「流動性推理とは」で、知っていることを使う問題（結晶性の能力、Gc。図形の課題はこれに頼らないように作っている）と、初めての問題で規則を見つける問題（流動性推理、Gf）を、2 つの絵と文で並べます。
  - 3 つ目の節「どんな問題が出るか」は、登録した課題ごとに例の図を 1 つずつ示します。図形の課題は 3 × 3 の並びと 4 つの選択肢（行に沿って形が、列に沿って大きさが変わる）、対称スパン課題は左右対称な模様、覚える四角、出た順の位置（マスの数と模様の大きさは課題のデータから取ります）、心的回転課題は見本、回したもの、鏡に映したもの、符号置換課題は対応表と出た記号です。
  - 例の図はこの説明のために作ったもので、練習にも本番にも出ません（`guide.examples.note`）。`src/screens/top/examples.ts` に置き、`examples.test.ts` が、図形の例が本番と練習のどのマスの並びとも違うこと、立方体の例が 12 個の図のどれとも、どの向きでも鏡像でも一致しないこと、記号が課題の 9 つの記号とどの対称でも一致しないことを確かめます。
  - 4 つ目の節「測定の進み方」は、登録した課題ごとに、練習、本番、結果の 3 つの段を横に並べます（狭い画面では縦）。図形の課題は練習の問題数、通常版と短縮版の問題数、制限時間と警告の時点、時間切れの扱い、次の問題をそれまでの回答に応じて選ぶこと、回答時間の上限を、ほかの課題は練習のしかたと本番の試行の数や時間を、それぞれのデータから示します。結果の段は、結果の保存期間（`RESULT_TTL_MS`）を示します。心的回転課題の時間の区切りは、`mrot.*` のキーの外なので「区切り」と書きます。
  - 5 つ目の節「結果の見え方」（図形の課題があるときだけ）は、θ と、表示の言語の既定の基準にした推定値の見本を、値と区間の文と、数直線の上の点と帯で示します。見本の値は、作った EAP（`SAMPLE_EAP`、`src/screens/top/examples.ts`）から、コミット済みの補正表（通常版）と基準集団の推定値で、結果の画面と同じ関数（`correctEstimate`、`estimateNormed`）で求めます。数直線の端は、θ が補正表の節点の両端、推定値が表示の上限と下限です。「見本」の印と、どなたの結果でもないことの注記を付け、θ がどの集団とも比べていないこと、推定値が基準集団の分布の中の位置に換算した参考値で保証がなく、百分位を示さないことを添えます。人数の分布は描きません。`norms` が `null` のときは θ の見本だけです。
  - 6 つ目の節「回答と結果の扱い」は、お使いのブラウザ（採点と推定、回答と結果の保存）とこのサイトの配信（問題のデータを配ること、ホスティング事業者が受け取るアクセスログ）を 2 つの枠で示し、問題のデータが届く矢印と、回答と結果を送らない矢印を描きます。保存期間は `SESSION_TTL_MS`・`RESULT_TTL_MS` から求め（`guide.privacy.periods`。`privacy.storage.body` と同じ内容）、`/privacy` へのリンクを置きます。
  - 図はすべて名前（`aria-label`）を持ち、名前のない飾りは `aria-hidden` にします。課題の例の色は `--item-*` で、明暗どちらでも同じです。
- 最後の入口（`top.end.*`）: 説明のあとに、図形の課題の入口をもう一度置きます。説明と同じ `Suspense` の中に置くので、説明が届くまでは出ません。どれかの課題が途中のときは、その課題の名前と、続けると破棄のボタンだけを出し、開始の入口は出しません（途中の回答を黙って上書きしないため）。図形の課題が終了していれば「結果を見る」を出します。続けて「測定について」（`/about`）と「参照資料」（`/sources`）へのリンクを置きます。id は `top-end` で始め、続ける・破棄・結果を見るの操作は課題の名前から名前を取ります。

### 読み込み（#74）

起動時に読み込むのはフレーム（トップ、`/about`、`/sources`、`/privacy`、ヘッダーとフッター）、課題の定義とレジストリ、ガード、データの読み込みと確認、表示する言語のカタログだけです。React と React DOM は別のチャンクにします。課題の画面は課題ごとに一つのチャンク、カタログは言語ごとに一つのチャンクです。

起動の順（`src/boot.tsx`。`main.tsx` はこれを呼ぶだけ）:

1. 期限切れや形の違う保存データを削除します（`purgeExpired`。何かを読み込む前）。
2. 言語を決め（`initialLocale()`）、`<html lang>` を設定します。
3. カタログとデータの読み込みを同時に始めます。データの読み込みはすぐに、失敗しない結果（`{ ok: true, loaded }` か `{ ok: false }`）に包みます。最初のパスが課題のパスなら（直接開いたときと再読み込み）、その課題の画面の読み込みもここで始めます。時間を区切ったブロックの途中で再読み込みしても、画面を待つ時間がガードのあとに足されないようにするためです。そのあとガードが別のパスに移したときは、読み込んだ画面は使いません。
4. カタログが届いたら描画します。データの読み込みが失敗していれば、いつ失敗したかによらず、今の読み込みエラーの画面を示します。カタログを読み込めなかったときは、起動の失敗の画面を示します。

課題の画面を読み込むのは、`AppRoutes` がガードを通したパスを描画するときだけです（上の 3 を除く）。ガードが移すとき、フレームのパスでは、途中のセッションがあっても課題のコードを読み込みません。トップから再開したときは、「続ける」を押したときに読み込みます。読み込み中は、`<main>` の中に、すぐには空で、約 300 ms（`LOADING_TEXT_DELAY_MS`）後に `app.loading` の文を入れる `role="status"` の行を出します（すぐに届いたときは何も見えません）。行を入れる箱は高さを決めてあり、文が入ってもフッターは動きません。フォーカスは今の規則のとおりで、移動のあとは見出しへ移し、直接開いたときは動かしません。

**課題の画面を読み込めなかったとき**（通信の失敗や、サイトの更新で古いチャンクがなくなったとき）: その課題のパスに「画面を読み込めませんでした」の画面（`ScreenLoadErrorScreen`。題、本文、再読み込みのボタン、トップへのリンク）を示します。保存データには触れず、進行状況と結果は消えません。課題ごとに区切るので、ほかの課題とフレームは使えます。一度その課題を離れて、また開いたときに、もう一度だけ読み込みます。画面が投げたほかのエラーは、この画面にせず、そのまま外に伝えます。

**カタログを読み込めなかったとき**: カタログの外にある 3 つの文（`src/i18n/boot.ts` の題、本文、再読み込みのボタン。決めた言語で）だけで、起動の失敗の画面（`BootErrorScreen`）を示します。保存データには触れません。この文はカタログと同じ文言の検査を通します。

### 基本の流れ

トップ → 開始前の確認 → 練習（2 問） → 本番（64 問） → 結果 → 結果の詳細

短縮版: トップ → `/start/short` → 練習（2 問） → 本番（24 問） → 結果。結果が残っている間（1 時間）は、結果の画面から残りの 40 問を続け（練習は通さない）、`/test` → 64 問の結果になります。

本番を終えると、完了の画面を通さずに結果の画面へ移ります（4 つの課題とも。#20）。前の完了の画面のアドレスは結果のパスへ移します。

### 受検中のフレーム（#20）

- **受検中**は、パスがその課題の練習か本番（同意が要るパス）で、ガードが通すときです（短縮版の続きの途中の `/test` を含む）。
- 受検中のヘッダーは文字のロゴだけで、トップへのリンクと言語の切り替えを置きません。フッターは注意の文を残し、リンクの代わりに「保存データを削除」のボタンだけを置きます。うっかり受検の画面を離れないためです。
- データの読み込み中に練習か本番のパスを開いたときは、ヘッダーを同じように減らし、削除のボタンは置きません。読み込みエラーの画面はいつものヘッダーとフッターで示します。
- 削除のボタンは、いつもの確認のダイアログ（`ConfirmDialog`）を開くだけです。ダイアログはフレーム（`App.tsx` の `Frame`）が持ち、受検中か開いている間だけ置きます。そのほかの画面の DOM は変わりません。
- ダイアログを開いている間に問題やブロックの時間が切れて結果の画面へ移っても、ダイアログは開いたままです（時間は止めません）。
- キャンセルすると、開いたボタンがまだあればそこへ、なければ今の画面の見出しへフォーカスを戻します。
- 削除すると、`deleteAll()` のあと `/` へ移し（履歴は置き換え）、ヘッダーの下、`<main>` の外の `role="status"` の行に `common.deleted` を示します。この行は受検中かダイアログを開いている間は空で置き、文は次に `/` を離れるまで残します。削除のあとはすべてのスロットが空なので、あとから来る時計、時間切れ、`pagehide`、画面を離れるときの保存は書き込みません（`stale`）。
- ダイアログを開いている間は、課題のキーの操作（図形の課題の数字と Enter、符号置換課題の数字）を受け付けません（`modalOpen()`）。ほかの課題のボタンは、モーダルのダイアログの後ろで操作できません。

### 版（通常版と短縮版）

- 呼び方は「通常版」「短縮版」（英語は "Standard" / "Short"、カタログの `form.standard.name`・`form.short.name`）です。
- 問題数は `formLength(data, mode)`（`src/core/session/engine.ts`）で決まります。通常版は構造の数（64）、短縮版は `model.cat.shortItems` です。最大の回答時間は `maxFormMinutes(data, mode)` です。文言に数値を直接書きません。
- 出題の規則（「出題順（適応型）」）は版によらず、シードとそれまでの回答だけで次の問題を決めるので、短縮版の問題は、同じシードで同じ回答をした通常版の最初の問題と一致します。出る問題は回答とシードで変わるので、人によって違います。
- 続きを受けると、セッションは `mode: "standard"`、`extended: true` になり、24 問の回答から同じ規則で 25 問目を選んで再開します（`extendSession`）。結果は保存した回答のすべてから計算し直すので、別の計算はしません。補正には通常版の表を使います（同じシードと回答なら、最初から通常版を受けた場合と同じ 64 問になるため）。
- 続きを始めた直後（`mode: "standard"` で回答が短縮版の数しかない間）は、版の全問がそろっていないので補正した値を求めません（`corrected: null`）。結果の画面と結果の詳細は何も表示しません。

### 各画面の要点

- **`/start`・`/start/short`**: 同じ画面で、版を props（`mode`）で受けます。最初に版と問題数（`start.version`）を示します。このブラウザに期間内の完了日の記録があるとき（`recentCompletion(Date.now())`）だけ、その下に、最近この測定を終えた記録があり今回の結果に受け直しであることを添えるという段落（`start.notice.retake`、`shared.notice`）を置きます。必須のチェックボックスが 3 つあります（18 歳以上である、受検環境が整っている、ほかの人の手助けや AI・検索・メモなどの道具を使わない（`start.consent.unaided`））。すべてにチェックするまで開始できません。次の注意も表示します（[実施条件](./administration-conditions.md)）。
  - 視覚を使う課題ですが、色の区別は必要ありません。
  - なるべく大きな画面で受けることと、端末による結果の違いは確かめていないこと（`start.notice.screen`）。画面の大きさは判定しません。
  - 本番の回答時間は最大で「問題数 × 制限時間」分です（いまは通常版が 32 分、短縮版が 12 分。練習と説明の時間は別）。表示する値は `model.v1.json` と問題データから計算します。
  - 1 問ごとに制限時間（30 秒）があり、時間切れは不正解として扱います。
  - 選んだ版の問題（通常版は 64 問、短縮版は 24 問）を、それまでの回答に応じて 1 問ずつ選んで出題し、前の問題には戻れません（`start.notice.order`）。
  - 短縮版では、通常版と同じ選び方の最初の部分で終えること、区間が通常版より広くなること、結果が残っている間は残りを続けて通常版の結果にできること（`start.notice.short`）を、順序の注意のすぐ後に示します。
  - 繰り返すと結果が上がることがあり、このブラウザで受け直した結果にはその旨を添えること（`start.notice.repeat`）。期間は書きません。
  - スクリーンリーダーだけでは受検できません。
  - 最後に 1 回だけ、回答と結果はブラウザ内で処理され、サーバーには送信されないこと、受け直しを見分けるために完了日の記録をこのブラウザに残すこと（`start.notice.local`）を示し、続けて `/privacy` へのリンク（`start.notice.privacyLink`）を置きます。文とリンクの間には、カタログの `start.notice.separator`（日本語は空、英語は空白 1 つ）を置きます。保存期間とアクセスログは `/privacy` だけに書きます。
- **`/practice`**: 採点しない、時間制限のない練習問題 2 問です。選択肢は本番と同じ 4 つです。見出しは「練習 n / N」（`practice.progress`）で、`document.title` は `practice.title` です。練習の説明（`practice.intro`）は 1 問目だけに示します。回答すると、正しい選択肢に `data-correct`、アクセントの色の枠、文字の印（`practice.correctMark`、「正解」）を付け（`OptionGrid` の `revealIndex`。ほかの選択肢と違って薄くしません）、選択肢の下に解説と「次の練習問題へ」（最後は本番への案内とボタン）をまとめて置き、そのまとまりを見える位置へ移します（`scrollIntoView({ block: "nearest" })`）。レイアウトは本番と同じです（次の「図形の課題のレイアウト」）。2 列のときは、解説と次へのボタンを 2 列の下に横に並べます。練習の解答はコンポーネントの状態にだけ置き、セッションには入れません。最後の案内の問題数は、セッションの版の問題数です。
- **`/test`**: 出題の規則が選ぶ問題に 1 問ずつ回答し、版の問題数で終えます。前の問題には戻れません。見出し（`<h1>`）が進み具合で、「n 問目（全 N 問）」（`test.progress`）と表示し、N はセッションの版の問題数（`formLength(data, session.mode)`）です。別の進み具合のバーは置きません。続きを受けたあとは「25 問目（全 64 問）」から進みます。見出しと残りの秒数が 1 行目に並び、その下に時間のバーと警告の行（表示する前から場所を取っています）、行列、選択肢、回答のボタンの順です。保存の失敗（`test.saveFailed`）と時間切れ（`test.timedOut`）の知らせは回答のボタンの下に置きます。キー操作の案内（`test.keyboardHint`）は `(hover: hover) and (pointer: fine)` のときだけ表示し、タッチの端末では隠します。正しい選択肢の印は付けません（`revealIndex` を渡しません）。
- **図形の課題のレイアウト（`/test`・`/practice`、#20）**: 375×667 の画面で、スクロールせずに行列、選択肢、残りの秒数、回答のボタンが見えるようにします。高さの割り当ては `@supports selector(:has(*)) and (width: 1cqh)` の中だけで行い、使えないブラウザでは今までどおり文書がスクロールします。
  - 受検中はヘッダーと `<main>` を一つの包み（`Shell` の `sitting`）に入れ、フッターはその後ろ（画面の外）に置きます。包みは、高さを合わせるページ（`Page` の `fit`）を含むときは `height: 100dvh` の縦の flex で、ヘッダーは高さを保ち、`<main>` は残りの高さ（`flex: 1 1 0; min-height: 0`）を受け、内容が入らなければ `<main>` の中がスクロールします（`overflow-y: auto`）。ページは `<main>` を満たし、内容より縮みません。ほかの 3 つの課題の包みは `min-height: 100dvh` で、文書のスクロールのままです。
  - 行列の置き場（stage）は残りの高さを受ける行（`minmax(12rem, 1fr)`）で、その中の位置を決めた箱が size のコンテナーになり、行列は `min(100cqw, 100cqh, 26rem)` の正方形です。入りきらないときは行列が 12rem で止まり、`<main>` がスクロールします。マスの `aspect-ratio: 1` と `--item-*` の色は変えません。
  - 縦の画面は 1 列で、選択肢は 4 つを 1 行に並べます。幅が 40rem 以上では 2 列にし、行列を左の全行に、見出し、残り時間、選択肢、ボタンを右に置きます。右の列の選択肢は、高さが 36rem 以上なら 2×2、それより低ければ 1 行（小さめ）です。選択肢の `legend` は見た目だけ隠します。
  - 時間の部品（`Timer`）と問題の包みは `display: contents` で、その子をページの格子に並べます。


- **`/result`**: 補正した θ とその区間、測定の版と回答した問題数（`result.itemCount`）と、基準にした集団についての 1 行（`result.referenceNote`）を表示します。共有の操作もここにあります。削除のボタンは置きません。
  - θ と区間の端が表の端に当たるときは、`norm.result.atOrAbove`・`atOrBelow` の形で示します（`formatThetaBound`）。共有の文の `{theta}` も同じ形にします。
  - **区間のラベル**: 通常版か短縮版を最初から受け、時間切れの問題がなく、回答のパターンと再受検の規則のどれにも当たらない結果は「約 95% 区間」（`result.interval`）です。続きを受けた結果（`outsideClaim.extended`）、時間切れの問題がある結果（`outsideClaim.timedOut`）、回答のパターンの規則（`rapid`・`unanswered`・`samePosition`）か再受検（`retake`）に当たった結果（`isOutsideClaim`）は、約 95% の性質の範囲の外なので、自分の区間を示す文をすべて `.outside` の形（「目安の区間」）にします。θ の区間、推定値とその年齢層の行（`norm.result.interval.outside`）、共有の文（`norm.share.line.outside`）が対象で、「95」を出しません。
  - θ の区間の下に、`claimNotes(result.outsideClaim)` の順に、注記ごとに短い 1 行（`result.interval.note.<注記>`、`data-interval-note="<注記>"`）を示します。続きを受けた結果は `extended`、時間切れの問題があった結果は `timeout`、時間切れが多い結果は `timeout` の代わりに `unanswered`、速すぎる回答が多い結果は `rapid`、同じ位置の連続は `samePosition`、再受検は `retake` です。注記はパターンを述べるだけで、意図を推し量る言葉を使いません。共有の文は変えず、どの注記でも `.outside` の形になります。
  - **残りの問題を続ける**: 短縮版の結果のときだけ、節（`result.extend.*`）を置きます。残りの問題数、続けたあとの全問数、残りの最大の回答時間を示し、続きを始めると残りを終えるまで短縮版の結果は表示されないこと、中断しても 24 時間は再開できること、続けられるのは結果が残っている間だけであることを書きます。ボタンは 1 回の操作で、`commitSession(extendSession(session, data, Date.now()))` を呼び、結果が `stale` でなければ `/test` に移ります（`failed` でも移り、本番の画面が保存の失敗を示します）。確認の手順や、短縮版の結果に戻る操作はありません。
  - 結果の保存期間を過ぎてから押したときは続けられません（「保存と同期」の節）。保存してある結果は消え、ガードでトップに戻り、トップに `notice.resultExpired` を示します。
  - θ の次に、同じ重みの 2 つ目の区画を置きます。基準は表示の言語の既定の基準（`defaultReference(norms, locale)`。日本語は日本の成人、英語は米国の成人）で、見出し（`norm.result.heading`）に基準の名前と年齢の範囲を入れます。
  - 値の行は、推定 IQ（参考値・{reference}基準）の行（`norm.result.iq`）と、日本語の表示で日本の成人を基準にしたときだけ置く推定偏差値（参考値・{reference}基準）の行（`norm.result.deviation`、`showsDeviation`）です。値は整数で、それぞれ区間（範囲の外の結果では目安の区間）とともに示します。
  - 区画には、公開データからの推定で保証はなく、知能検査で測った値ではないという 1 文（`norm.result.note`）を添え、区画のすぐあとに `/result/details` へのリンクを副のボタンの形（`buttonClass("secondary")`）で置きます。
  - **並び（#20）**: θ の区画、推定値の区画（値、`norm.result.note`、もう一方の基準への案内、年齢層）、結果の詳しい説明へのリンク、残りの問題を続ける節、共有の節の順です。スマートフォンで値と区間のすぐあとに主な操作が来るように、年齢層の選択はネイティブの `<details>` にたたみ（見出しは `norm.age.label`、`<select>` のラベルは視覚的に隠す）、年齢層を選んであるとき（`ageGroupId` があるとき。結果の詳細から戻ったときなど）は開いた状態で描きます。
  - z が `display.zMin` 以下か `display.zMax` 以上のときは、値の代わりに境界の文（「〜以上」「〜以下」。`norm.result.atOrAbove`・`atOrBelow`）を示します。境界の値もデータから計算します。
  - **もう一方の基準への案内**: 基準が二つ以上あるときだけ、結果の詳しい説明ではもう一方の基準を基準にした値も見られることを、その基準の名前で示します（`norm.result.other`）。もう一方の基準の値、区間、ラベルは計算も表示もしません。
  - **年齢層（任意）**: 既定の基準が年齢層を持つとき（今は日本の成人だけ）、ネイティブの `<select>`（ラベル「年齢層（任意）」、初期値「指定しない」、選択肢はその基準の年齢層）を置きます。選ぶと、その年齢層を基準にした行が `aria-live="polite"` の領域に加わります。選択は `AppStateProvider` の `ageGroupId`（React の状態）にだけ置き、保存も送信もしません（画面の文言では示しません）。範囲より上の年齢の人に当たる年齢層はないことだけを、ヒント（`norm.age.hint`）で示します。
  - 言語を切り替えて年齢層のない基準になっても、選んだ年齢層の id は残します。その間は全体の値を示し、日本語に戻すと年齢層の行も戻ります。
  - `scale.v1.json` の `norms` が `null` のときは、この区画、もう一方の基準への案内、共有の推定値の選択肢を表示しません。
- **`/result/details`**: 最初に結果の画面と同じ版と問題数の行（`result.itemCount`）を示します。θ と区間の意味、項目パラメータの出どころと基準にした集団（`details.reference.*`）、反応時間の中央値（採点しない参考値）を説明し、`/sources` へリンクします。
  - θ の節に、補正した θ、その区間、補正前の EAP を一行で示します（`details.theta.values`、範囲の外の結果は `.outside`）。補正前の EAP を示すのはこの行だけです。
  - 区間の節は、区間が版ごとのシミュレーションの表から作られ、左右で幅が違ったり端が「以下」「以上」になったりすること（`details.interval.body`）を説明します。続けて、どの版の結果でも、表が人によって違う問題の組をならしたもので、受けた組ごとに同じ割合で真の値を含むことまでは保証しないこと（`details.interval.sets`、`data-interval-sets`）を示します。短縮版では短縮版の表を使い、区間が広く端が開きやすいこと（`details.interval.short`）、そのあとに、`claimNotes(result.outsideClaim)` の注記ごとに、その順で段落を 1 つずつ置きます。
    - `extended`: 通常版の表を使うが、短縮版の結果を見てから続けるかを選んでいるため区間は目安であること（`details.interval.extended`、`data-interval-extended`）。
    - `timeout`: 表の前提から外れるため区間は目安であること（`details.interval.timeout`、`data-interval-timeout`）。`unanswered` のときは出しません。
    - `unanswered`: 時間切れの数としきい値、時間切れは不正答として扱うこと、表の前提から外れ、較正の調査がこのような回答の組を除いていたこと（`details.interval.unanswered`、`{count}`・`{threshold}`）。
    - `rapid`: `{seconds}` 秒より短い回答の数としきい値と、較正の調査がこのような回答の組を除いていたこと（`details.interval.rapid`）。
    - `samePosition`: 同じ位置の最長の連続としきい値と、NORYTHIA が偶然の確率から決めた規則であること（`details.interval.samePosition`、`{run}`・`{threshold}`）。較正の調査には触れません。
    - `retake`: このブラウザで `{retakeDays}` 日以内に終えた記録があったこと、繰り返すと結果が上がることがあり、この問題でどの程度かは分からないこと（`details.interval.retake`）。較正の調査には触れません。
    - `{count}`・`{run}`・`{threshold}` は `result.patterns`、`{seconds}` は `model.conditions.rapid.seconds`、`{retakeDays}` は `RETAKE_DAYS` から入れます。新しい 4 つの段落は `data-interval-note="<注記>"` を持ちます。
  - 区間の節の次に、すべての結果に「受検の条件について」の節（`details.conditions.heading`・`.body`、`data-conditions`）を置きます。監督がなく正答も公開しているので手助けや道具を使わない確認は確かめられないこと、端末の違いと受け直しの影響は確かめていないこと、注記はこのブラウザに保存したデータからこのブラウザの中だけで判定したもので、そのデータは変えたり消したりできることを書きます。
  - 推定値の限界の節には、どの版の結果でも、補正の表が人によって違う問題の組をならしたもので、組ごとの違いは補正に含まないこと（`norm.details.limits.sets`、`data-norm-limits-sets`）を足します。短縮版では、さらに短縮版の表で補正していることと、区間が広く端が開きやすいこと（`norm.details.limits.short`）を足します。推定値そのものは通常版と同じように示します。
  - **基準の切り替え**: 基準が二つ以上あるときだけ、ネイティブの `<fieldset>` と `<legend>`（`norm.switch.legend`）の中に、基準ごとに一つの `<input type="radio">` を置きます。各ラジオのラベルは `norm.switch.option`（基準の名前と年齢の範囲）で、支援技術には `group` とその名前、ラジオの名前として伝わります。
  - 切り替えの選択は画面の `useState` にだけ置き、初期値は未選択です。表示する基準は、選んだ基準か、未選択なら既定の基準です。明示的に選んだ基準は、画面を開いている間は言語を切り替えても保ちます。未選択なら言語に従います。
  - **値の領域**（`aria-live="polite"`）: 表示する基準の全体の値と区間を示します。結果の画面から引き継いだ年齢層があり、その基準がその年齢層を持つときは、年齢層の行も示します。年齢層を持たない基準では、代わりに `norm.details.ageNote` を示します。
  - **年齢層の引き継ぎ**: 結果の画面で選んだ年齢層は、`AppStateProvider` の `ageGroupId` で引き継ぎます。メモリの中だけで、localStorage、URL、`history.state` には置かず、再読み込みで消えます。セッションがなくなったときと別のセッションに替わったとき（`beginSession`、`discardSession`、`deleteAll`、別のタブからの `resync`）に、`adopt` の中で消します。同じセッションの更新では残します。
  - 推定値について、次の節を置きます（`norm.details.*`）: 値が何か（`what`。尺度は `what.scale`。日本語の表示で日本の成人を基準にしたときは `what.deviation` と `what.deviationScale` も）、推定のつながり（`chain`）、仮定（`assumptions`）、限界（`limits`）、母集団（`population`）、感度（`sensitivity`）。
  - `chain`・`assumptions`・`limits`・`population`・`sensitivity` の本文は基準ごとのキー（`.jp.body`・`.us.body`）で、表示する基準に従います。米国の成人の本文は、較正の標本から米国の成人への補正（段階 1〜2）だけを説明します。日本の成人の本文は、それに加えて PIAAC による日本への当てはめ（段階 3。3 領域での日米の差・標準偏差の比・年齢による違いが行列推理にも当てはまること）を説明します。
  - **感度**の節は、表示している集団の平均を、その基準の見込み幅 δ だけ下げたときと上げたときの値を、`sensitivity(corrected, group, reference.allowance, norms)`（`src/core/norms/norms.ts`）でデータから計算して示します。範囲の外の結果では `.body.outside` の形（目安の区間）を使います。
  - 集団は `groupFor(reference, ageGroupId)` で、日本の成人では引き継いだ年齢層（なければ成人全体）、米国の成人では常に成人全体です。範囲の行（`norm.details.sensitivity.scope.all`・`.scope.age`）で、どちらの集団かを年齢の範囲とともに示します。
  - ずらすことが見込み幅の代わりになるので、ずらす前に `withoutAllowance` で集団の誤差から δ を除きます（meanSe' = √(meanSe² − δ²)、corr' = corr·meanSe/meanSe'）。結果の `meanLower`・`meanHigher` はそれぞれ区間を持つ換算の結果で、その区間には見込み幅を含みません。
  - 感度の本文は、向きごとに一文で、基準の名前を入れた形、値、その区間の順に書き、二つの区間が見込み幅を含まないことを一文で添えます。δ は、米国の成人では標本の選ばれ方の分、日本の成人ではそれに日本へ当てはめる分を足したもので、どちらも検証していない判断の値として説明します。どちらの向きにずれているかは主張しません。
  - `norms` が `null` のときは、切り替え、値の領域、推定値の節を表示しません。基準が一つだけのときは切り替えを出さず、その基準の節だけを示します。
- **`/`（トップ）の中断した測定**: 中断した測定があるときは、続きから再開するボタンと破棄するボタン（`discardSession`）を置きます。`top.resume.body` で、破棄で消えるのは途中の測定だけで、完了日の記録は残り、保存データの削除で消えることを書きます。
- **`/`（トップ）**: 中断した測定がないときは、入口を 2 つ置きます。主ボタンの「測定を始める」（`/start`）と、副ボタンの「短縮版で始める」（`/start/short`）です。それぞれに版の名前、問題数、最大の回答時間を書いた注記（`top.form.note`）を `aria-describedby` で結び、二つの違いを 1 段落（`top.form.compare`）で示します。前回の結果の案内は結果の画面へのリンクだけで、続きはそこから受けます。続きを断られたあとは `notice.resultExpired` を示します（`resultExpired` が立っている間。新しいセッションを始めるか、すべて削除すると消えます）。
- **`/`（トップ）の推定値の案内**: 推定値を示すことを伝える短い段落と、`/sources` へのリンク（`norm.top.link`）を置きます。段落は、一般的な説明（`norm.top.note`）、この言語での既定の基準（`norm.top.default`）、もう一方の基準も見られること（`norm.top.switch`、基準が二つ以上のときだけ）、推定偏差値（参考値・日本の成人基準）も示すこと（`norm.top.deviation`、日本語の表示で既定が日本の成人のときだけ）の四つの文からなります。文と文の間、最後の文とリンクの間には、カタログの `norm.top.separator`（日本語は空、英語は空白 1 つ）を置きます。言語ごとの区切りをコードで決めません。`norms` が `null` のときは出しません。
- **`/about`**: 短い概要だけを載せ、詳しい測定方法は `/sources` へ案内します。限界の文（`about.limits.body`）は、基準集団ごとの値を、公開データをつなげて求めた推定値として、基準の名前を添えて参考値として示すだけで保証はないことを書きます。この文には基準の名前を入れません。
- **`/sources`**: フッター、`/about`、`/result/details` からリンクします。
- **`/privacy`**: 処理の場所、保存されるデータ、アクセスログ、利用条件、保存データの削除の 5 つの節です。保存期間は `src/config.ts` の `SESSION_TTL_MS` と `RESULT_TTL_MS` から計算し、`privacy.storage.body` の `{sessionHours}` と `{resultMinutes}` に入れます。同じ段落で、期限切れのデータは次にこのサイトを開いたときに削除されることを書きます。`privacy.storage.body` は保存するものに完了日の記録も挙げます。続く段落（`privacy.storage.retake`、`{retakeDays}` は `RETAKE_DAYS`）で、完了日の記録には最後に終えた日付（UTC）と版だけを残すこと、終えた日から `{retakeDays}` 日が過ぎたあと最初に UTC の日付が変わった時点で期限切れになること、期間内にもう一度終えると置き換わること、トップの破棄では消えず削除のボタンで消えることを書きます。精度を UTC の日付の変わり目で書くので、この段落に日数の数字は入りません。
- **`/sources`**: 測定方法の第 2 部に「実施の条件」（`sources.section.conditions`、`method.conditions`）を置きます。プレースホルダーは `model.conditions`、`formLength` から求めたしきい値と L(n)、`RETAKE_DAYS` で埋めます。参考にした資料の工程に `conditions`（`sources.usage.conditions`）を足し、較正の調査（`zorowitz2023`）に付けます。
- **完了日の記録の呼び方**: `privacy.storage.body`、`privacy.storage.retake`、`start.notice.local`、`top.resume.body`、`common.deleteConfirm.body` の 5 つのキーは、同じ言い方（日本語は「完了日の記録」、英語は "completion date record"）を使います（`catalog.test.ts` で確かめます）。
- **読み込みエラーの画面**: データのファイルを読み込めなかったときの画面で、「再読み込み」と「保存データを削除」を置きます。この画面は `AppStateProvider` の外で表示するので、削除のボタンは `clearAll` を直接呼びます。
- 画面を移動すると、フォーカスを画面の `<h1 tabindex="-1">` に移し、`document.title` を更新します。同じパスで `focusKey` が変わったとき（図形の課題と練習の次の問題）は、ページに `scrollTargetRef`（行列の置き場）があれば、見出しにスクロールせずにフォーカスを移し（`focus({ preventScroll: true })`）、続けて置き場を見える位置へ移します（`scrollIntoView({ block: "nearest" })`。`behavior` は指定しません）。それ以外（パスの移動、`scrollTargetRef` のないページ）は、今までどおりの `focus()` です（`useFocusAndTitle`）。
- 「保存データを削除」は `/privacy`、読み込みエラーの画面、受検中のフッターにあり、`norythia.*` のキーをすべて消します。
- 結果の詳細の画面（4 つの課題とも）は、`/sources` へのリンクの行の下に、結果へ戻るリンクを副ボタンの形で別の行に置きます。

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
| `norms` | 基準にした集団ごとの推定値の算出にあたり参考にしました。 | Referenced when deriving the estimated values for each reference population. |
| `conditions` | 実施の条件の決定にあたり参考にしました。 | Referenced when deciding the administration conditions. |
| `symmetrySpanTask` | 対称スパン課題の手順の設計にあたり参考にしました。 | Referenced when designing the procedure of the symmetry span task. |
| `symmetrySpanParameters` | 対称スパン課題の項目パラメータと基準にした集団の推定にあたり参考にしました。 | Referenced when estimating the item parameters and the reference population of the symmetry span task. |
| `mentalRotationTask` | 心的回転課題の手順の設計にあたり参考にしました。 | Referenced when designing the procedure of the mental rotation task. |
| `mentalRotationParameters` | 心的回転課題の項目パラメータと基準にした集団の推定にあたり参考にしました。 | Referenced when estimating the item parameters and the reference population of the mental rotation task. |
| `symbolCodingTask` | 符号置換課題の手順と誤差の見積もりにあたり参考にしました。 | Referenced for the procedure and the error estimate of the symbol coding task. |
| `symbolCodingNorm` | 符号置換課題の基準にした集団の表を作るにあたり参考にしました。 | Referenced when building the reference population table of the symbol coding task. |

- 項目ごとの自由記述欄はありません。そのため、このページが資料の内容を説明・要約することは構造上できません。資料の内容についての議論は `docs/reference/research-notes.md` にだけ書きます。
- 一覧の下に固定の注記（`sources.note`）を置き、これらの資料の画像や文章を転載していないこと、問題の構造と項目パラメータは資料の一つとともに公開された MIT ライセンスのデータ（ds-001）から導いたこと、図形はすべて NORYTHIA が描画していることを示します。
- 一覧が空のときは `sources.empty`（「掲載している資料はまだありません」）を表示します。
- **掲載の条件**: DOI（または出版社のページ）を実際に確認し、著者、年、題名、掲載誌（書籍）がすべて一致した資料だけを加えます。確認の記録は `docs/reference/research-notes.md` に残します。確認できない資料は一覧に入れず、調査ノートで「要確認」のままにします。
- **掲載しない資料**: ICAR（International Cognitive Ability Resource）はライセンス上ここでは使えないため掲載しません。テストで拒否します。
- 書誌情報は他者の論文名などなので文言チェックの対象外です。用途の定型文と第 2 部の説明文は対象です。

### 第 2 部: スコアの計算方法

- このページは「NORYTHIA Gf θ（暫定）」と、基準にした集団ごとの推定値の計算方法を説明します（`sources.method.intro`。基準の名前は入れません）。
- あわせて `disclaimer.estimate` を表示し、推定 IQ（参考値）は基準の名前を添えて示す推定値で、公開データをつなげて求めたもので、知能検査で測った値ではなく、保証もないことを明示します。
- 説明文はカタログの `method.*` に、節ごとに 1 キーで置きます（ja と en）。

| キー | 説明する内容 |
|---|---|
| `method.items` | MaRs-IB の問題構造を元に自前で描画した図形行列課題、色が必ず塗りと一緒に変わること、項目バンクの大きさ（`{bankSize}` 問 = `{standardCount}` 構造 × 誤答の作り方 2 種）、1 回の測定で同じ構造の問題は 1 問までであること |
| `method.model` | 3PL の回答モデルと、a・b・c の意味（c は固定の当て推量） |
| `method.estimation` | 求積点上で事前分布 N(0,1) を使う EAP と、版ごとのシミュレーションの表（EAP の平均）による補正、推定にはすべての回答を使い、どの問題が出るかはそれまでの回答で決まること |
| `method.interval` | 版ごとのシミュレーションの表（EAP の中央の 95% の範囲）から作る区間、左右で幅が違うことと端が開くこと、約 95% の性質の範囲（モデルが正しく、時間内に全問に回答し、版を最初から受けた場合）、範囲の外の結果は「目安の区間」と示すこと |
| `method.order` | 通常版の問題数（`{standardCount}`）と、出題の規則のやさしい言い方（その時点の推定値、まだ出していない構造と誤答の種類のうち能力をよく見分けられるもの、上位 `{topK}` 問からの無作為の選択）、易しい問題から始まるとは限らないこと、通常版の終わりは推定値に合いにくい残りの問題になること、無作為の選択は正答が公開されているので問題を秘密にしないこと |
| `method.short` | 短縮版が同じ規則の最初の `{shortCount}` 問で終わること、短縮版の表で補正すること、区間が広くなること、結果が残っている間は残りを同じ規則で選んで続け、`{standardCount}` 問の結果にできること、続けた結果は通常版の表で求めるが区間は目安であること、通しで回答した場合と条件が完全には同じでないこと |
| `method.timing` | 1 問ごとの制限時間、警告の時点、時間切れを不正解とすること |
| `method.reference` | 項目パラメータの出どころ（オンラインで募集した米国の成人による較正）、近似として当てはめていること、同等性を確かめていないこと、標準化していないこと、推定値は参考値として別に示すこと |
| `method.notScored` | 図形の課題では、反応時間と練習問題は採点しないこと（心的回転課題の時間の扱いは下の `mrot.method.timeCounts`） |
| `method.status` | パラメータが近似値で、尺度を標準化していないこと、推定値は参考値であること |
| `method.norms` | 基準集団ごとの推定値の求め方の全体（一般的な説明）: 値は基準の名前を添えて示すこと、区間は θ の区間と各段階の誤差と見込み幅を左右それぞれ近似的に合わせること。基準の名前、数値、プレースホルダーは入れない |
| `method.normsScale` | 尺度の式（平均と標準偏差）、表示の範囲（`{zMin}`・`{zMax}`）、区間に含めるもの（θ の区間を左右それぞれ合わせること、θ の区間の端が開いているときの示し方）。用語は入れない。推定値があるときは常に表示 |
| `method.normsUs` | 米国の成人の基準: 較正の標本の除外の基準と人数、能力の分布の確認、年齢と学歴による補正で米国の成人（CPS の年と年齢の範囲）に合わせること、標本の選ばれ方の見込み幅、米国の基準の限界。用語は入れない。`us` の基準があるときだけ表示 |
| `method.normsJp` | 日本の成人の基準: PIAAC の 3 領域の平均による日米の差と標準偏差の比、日本の年齢層の位置、二つの見込み幅とその和、日本の基準の限界。用語は入れない。`jp` の基準があるときだけ表示 |
| `method.normsDeviation` | 推定偏差値（参考値・日本の成人基準）が何か。プレースホルダーは入れない |
| `method.normsDeviationScale` | 上の値の尺度の式（平均と標準偏差）。用語は入れない。`method.normsDeviation` と同じ節に置き、日本語の表示で `jp` の基準があるときだけ表示 |
| `method.normsLimits` | 一般的な限界: 問題の同等性を確かめていないこと、EAP の縮みは版ごとに補正しているが、その補正はパラメータとモデルが正しいことと時間内に全問に回答したことを前提にすること、どちらの版の表も人によって違う問題の組をならしたものであること、平均から離れた値ほど不確かなこと、偶然の水準や全問正答に近いときは「以下」「以上」でしか示せないこと、見込み幅は検証していない判断の値であること、標準化ではないこと。用語は入れない |

- 説明文の数値はすべてプレースホルダーで、読み込んだデータから埋めます: `{itemSeconds}`、`{warningSeconds}`、`{gridMin}`、`{gridMax}`、`{gridPoints}`、`{bankSize}`（項目バンクの問題数。`method.items` だけで使う）、`{standardCount}`（通常版の問題数。`formLength(data, "standard")`）、`{shortCount}`（短縮版の問題数。`formLength(data, "short")`）、`{topK}`（無作為に選ぶ候補の数。`model.cat.topK`）、`{guess}`（項目バンクの `c` の値）、`{thetaMin}`・`{thetaMax}`（補正表の節点の両端）、`{correctionReplications}`（補正表の節点ごとの反復の数。`correction.v1.json` の `method.replications`）。`method.norms*` の数値（人数、年、年齢の範囲、差と比、見込み幅など）は `scale.v1.json` の `norms`（主に `norms.chain` と `norms.references`）から埋めます。見込み幅は `{selectionAllowance}`・`{transferAllowance}`・`{jpAllowance}` です。日本の成人の値は、`jp` の基準があるときだけ埋めます。文中に数値を直接書きません（例外は `3PL`、`N(0,1)`、`95` の固定表記だけです）。
- 各節には、その段階を `usedFor` に含む掲載資料の `id` を添えます（`method.items` → `items`、`method.model` → `model`、`method.estimation` と `method.interval` → `estimation`、`method.reference` → `parameters`、`method.norms*` → `norms`）。
- 推定値の節の見出しは `sources.section.norms`（「推定値（参考値）の求め方」）、`sources.section.normsScale`・`normsUs`・`normsJp`・`normsDeviation`・`normsLimits` で、用語を含めません。基準ごとの節は、その基準があるときだけ表示します。`normsDeviation` の節は、日本語の表示で `jp` の基準があるときだけ表示します。`norms` が `null` のときは推定値の節をすべて出しません。
- 説明文は NORYTHIA 自身の説明であり、資料の要約ではありません。

**対称スパン課題の計算方法（#13）**: 対称スパン課題が登録されているときだけ、第 2 部の後ろに別の見出し（`sources.sspan.heading`）で節の組を置きます（`src/screens/symmetry-span/method.ts`）。図形の課題の節は変えません。

- 節は `task`、`scoring`、`model`、`estimation`、`interval`、`deadline`、`conditions`、`reference`、`status`、`norms`、`normsScale`、`limits` の順で、見出しは `sspan.section.*`、本文は `sspan.method.*` です。`status` は、満たさない条件があれば `sspan.method.status.missed`（条件の名前 `sspan.conditionName.*` を並べる）、すべて満たせば `sspan.method.status.met` です。`norms` が `null` のときは `norms`・`normsScale`・`limits` を出しません。
- 数値はすべて対称スパン課題のファイルから埋めます（格子、セットの大きさ、出現の数、出題の順、時間、求積の格子、補正表の節点の両端、制限時間の式と範囲、処理の印のしきい値、推定し直しの人数、基準集団の人数・平均・標準偏差・年齢・見込み幅、表示の範囲）。やり直しの上限 `{maxAttempt}` はコードの定数 `MAX_ATTEMPT`（保存の上限で、測定の値ではない）、`{retakeDays}` は `RETAKE_DAYS` です。数値を直に書くのは `N(0,1)`、`95`、`n − 1` の固定表記だけで、カタログのテストが確かめます。
- `task` の節には `symmetrySpanTask`、`reference` と `norms` の節には `symmetrySpanParameters` の資料を添えます。`reference` の節には `items.v1.json` の `parameterSource.attribution` をそのまま示します。

**心的回転課題の計算方法（#13）**: 心的回転課題が登録されているときだけ、対称スパン課題の組の後ろに 3 つ目の組を別の見出し（`sources.mrot.heading`、`data-method-group="mental-rotation"`）で置きます（`src/screens/mental-rotation/method.ts`）。ほかの課題の節は変えません。

| キー | 説明する内容 |
|---|---|
| `mrot.method.task` | 立方体をつないだ図、NORYTHIA の生成器で作った図の数、鉛直の軸のまわりの回転、選択肢の半分が回転させた図で残りが鏡像であること、選択肢の数と並べ方の組ごとのブロック、ブロックの順・図・角度を記録された度数に従ってシードから引くこと、練習 |
| `mrot.method.scoring` | 試行の得点（選んだ正しい選択肢の数、正しい選択肢の数より多くは選べない）、ブロックの得点、元の研究とは採点が違い、基準もこの採点で数え直したこと |
| `mrot.method.timeCounts` | ブロックの制限時間、時間内に答えた分だけが得点になること、届かなかった試行と締め切りの時点の試行の扱い、この課題に限り時間内に解けた量を採点する理由（元の研究と基準が時間を区切って測ったこと）、反応時間そのものは採点しないこと |
| `mrot.method.model` | ブロックの得点を多値の項目とする GPCM と、まれなカテゴリをまとめる規則 |
| `mrot.method.estimation` | N(0,1) の事前分布の EAP と、すべての得点の組み合わせを数え上げた表による補正（シミュレーションは使わない） |
| `mrot.method.interval` | 同じ数え上げからの区間、図の見込み幅（`{sdTheta}`）で分布を混ぜること、見込み幅が系統的な違いを含まないこと、約 95% の性質の範囲 |
| `mrot.method.conditions` | 3 つの印（正答の割合、中断と時計のずれと短すぎる間隔、再受検）とそのしきい値。`{clockTolerance}` と `{minStep}` はデータに基づかない値であること、時間を確かめられないこと |
| `mrot.method.reference` | 項目パラメータを ds-010 から事前に決めた方法で推定し直したこと、元の研究の図での値を NORYTHIA の図に当てはめていること |
| `mrot.method.status.missed`・`.met` | 満たさない条件の名前（`mrot.conditionName.*`）か、すべて満たしたこと |
| `mrot.method.norms` | 推定 IQ（参考値・ドイツ語圏のオンライン標本基準）が何か。数値とプレースホルダーは入れない |
| `mrot.method.normsScale` | 尺度の式、区間に含めるもの、表示の範囲 |
| `mrot.method.limits` | 基準集団の限界、標本全体の値を使う外れ値の手続きを当てられないこと、端末で値が変わること、ほかの課題の推定値と比べられないこと |

- 節の順は `task`、`scoring`、`timeCounts`、`model`、`estimation`、`interval`、`conditions`、`reference`、`status`、`norms`、`normsScale`、`limits` で、見出しは `mrot.section.*` です。`norms` が `null` のときは `norms`・`normsScale`・`limits` を出しません。
- 数値はすべて心的回転課題のファイルから埋めます（立方体と図の数は `figures.v1.json`、選択肢の数・試行の数・ブロックの数は `items.v1.json`、制限時間・練習・格子・印のしきい値・時間の許容は `model.v1.json`、節点の両端と図の見込み幅は `correction.v1.json`、基準集団の値は `scale.v1.json`）。ブロックの得点の上限 `{blockMax}` はコードの定数 `BLOCK_MAX`、`{retakeDays}` は `RETAKE_DAYS` です。数値を直に書くのは `N(0,1)` と `95` の固定表記だけで、カタログのテストが確かめます。
- `task` と `timeCounts` の節には `mentalRotationTask`、`reference` と `norms` の節には `mentalRotationParameters` の資料を添えます。`reference` の節には `items.v1.json` の `parameterSource.attribution` をそのまま示します。

**符号置換課題の計算方法（#13）**: 符号置換課題が登録されているときだけ、心的回転課題の組の後ろに 4 つ目の組を別の見出し（`sources.scode.heading`、`data-method-group="symbol-coding"`）で置きます（`src/screens/symbol-coding/method.ts`）。ほかの課題の節は変えません。

| キー | 説明する内容 |
|---|---|
| `scode.method.task` | 数字と記号の対応表、NORYTHIA の生成器で作った記号の数、組み合わせと順をシードから引くこと、同じ記号を続けないこと、練習 |
| `scode.method.scoring` | どの回答でも進み本番では正誤を示さないこと、得点は時間内に正しく答えた数で誤りは引かないこと、入力の方法、保存の上限が得点の上限ではないこと |
| `scode.method.timeCounts` | 本番の制限時間、締め切りより前の回答だけを数えること、時間内の数を採点する理由（元の研究と基準が時間を区切って測ったこと） |
| `scode.method.interval` | 数の両側に同じ点数をとって整数にし、両端を同じ表で読むこと、点数の幅の式（`{zCrit}`、`{semRaw}`、`{rounding}`）、誤差がどの得点でも同じという仮定、平均の側に寄せないこと、約 95% の性質の範囲 |
| `scode.method.conditions` | 5 つの印（正答の割合、中断と時計のずれと短すぎる間隔、上限、画面のボタン、再受検）とそのしきい値。割合とミリ秒の値はデータに基づかないこと、時間を確かめられないこと |
| `scode.method.reference` | 項目の単位のモデルを使わないこと、誤差を古い版の再検査の相関（`{published}`）と年齢層の中の得点の広がり（`{sdRef}`）から求めたこと、その相関の得点の定義と訓練の違い |
| `scode.method.status.missed`・`.met` | 満たさない条件の名前（`scode.conditionName.*`）か、すべて満たしたこと。誤差の大きさの確かめはこの課題の信頼性を測ったものではないこと |
| `scode.method.norms` | 推定 IQ（参考値・英語圏のオンライン標本基準）が何か。数値とプレースホルダーは入れない |
| `scode.method.normsScale` | 得点ごとの人数の累積の割合から表を作る方法、尺度の式、区間の両端を同じ表で読むこと、表の端の示し方、表示の範囲、見込み幅 |
| `scode.method.ageBands` | 年齢層の表で読んだ値を結果の詳細で示すこと、区間が年齢層でどう変わるか、選べない年齢層、選んだ年齢層を保存も共有もしないこと |
| `scode.method.limits` | 基準集団の限界、年齢による得点の差、記号・入力・誤りの扱いが元の研究と違うこと、端末で値が変わること、ほかの課題の推定値と比べられないこと |

- 節の順は `task`、`scoring`、`timeCounts`、`interval`、`conditions`、`reference`、`status`、`norms`、`normsScale`、`ageBands`、`limits` で、見出しは `scode.section.*` です。`norms` が `null` のときは、表を読む `interval`・`reference`・`norms`・`normsScale`・`ageBands`・`limits` を出しません。
- 人数（基準集団、年齢層）は 1,000 以上のとき 3 桁ごとにコンマで区切って埋めます（`formatInteger`。日本語と英語で同じ）。数値はすべて符号置換課題のファイルから埋めます（制限時間・練習・保存の上限・印のしきい値・時間の許容は `model.v1.json`、誤差・人数・年齢・表示の範囲・年齢層の数・見込み幅は `scale.v1.json`）。記号の数 `{digits}` は `DIGITS`、`{zCrit}`・`{rounding}` は `table.ts` の `INTERVAL`、`{retakeDays}` は `RETAKE_DAYS` です。数値を直に書くのは `95` の固定表記だけで、カタログのテストが確かめます。
- `task`・`timeCounts`・`reference` の節には `symbolCodingTask`、`norms`・`normsScale` の節には `symbolCodingNorm` の資料を添えます。

**語彙の課題の計算方法（#13）**: 語彙の課題が登録されているときだけ、符号置換課題の組の後ろに 5 つ目の組を別の見出し（`sources.vocab.heading`、`data-method-group="vocabulary"`）で置きます（`src/screens/vocabulary/method.ts`）。ほかの課題の節は変えません。

- 節の順は心的回転課題と同じ `task`、`scoring`、`timeCounts`、`model`、`estimation`、`interval`、`conditions`、`reference`、`status`、`norms`、`normsScale`、`limits` で、見出しは `vocab.section.*` です。`norms` が `null` のときは `norms`・`normsScale`・`limits` を出しません。
- 内容は、英語の見出しの語と選択肢、英語を母語とする人向けの英語の課題であること、決まった順と注視点と練習（`task`）、どの回答でも進み時間切れは誤りに数えること（`scoring`）、語ごとの制限時間と残り時間を見せ始める時点（`timeCounts`）、当て推量を固定した 3PL（`model`）、合計点からの EAP と正確な表による補正（`estimation`・`interval`）、4 つの印（`conditions`）、推定し直した項目パラメータの出どころ（`reference`。`parameterSource.attribution` をそのまま示す）、基準集団の限界と比べられないこと（`limits`）です。
- 数値はすべて語彙の課題のファイルから埋めます（語・選択肢・練習の数と当て推量は `items.v1.json`、制限時間・注視点・残り時間の時点・格子・印のしきい値・所要時間は `model.v1.json`、節点の両端は `correction.v1.json`、基準集団の値は `scale.v1.json`）。`{retakeDays}` は `RETAKE_DAYS` です。
- `task`・`timeCounts`・`conditions` の節には `vocabularyTask`、`reference`・`norms` の節には `vocabularyParameters` の資料を添えます。

## 5. データスキーマ

実行時データは `public/data/` に置き、読み込み時に valibot で検証します。すべてのファイルが `schemaVersion` と `dataVersion` を持ちます。

- 版は課題ごとに持ちます。図形の課題は `public/data/manifest.json` とその 5 つのファイル（下の表。`schemaVersion` は 1、`dataVersion` は `tools/items/generate.ts` の `DATA_VERSION`）です。あとから足す課題は `public/data/<id>/manifest.json` に自分の `schemaVersion` と `dataVersion` を持ち、ある課題を足したり変えたりしても、ほかの課題のファイル、保存済みのセッション、公表した数値には触れません。
- ディレクトリは課題の定義から決まるので、マニフェストのファイル名は今の `FILE_NAME_PATTERN` のまま（スラッシュなし）です。マニフェストの共通の項目は `manifestBaseEntries(schemaVersion)`、ファイルの版の項目は `versioned(schemaVersion)`（`src/core/data/schemas.ts`）です。

| ファイル | 内容 | 作成方法 |
|---|---|---|
| `manifest.json` | `dataVersion`、各ファイル名（`items`・`practice`・`model`・`scale`・`correction`）、`provisional: true` | `tools/items/cli.ts` |
| `items.v1.json` | 本番用 128 問（64 構造 × 誤答の種類 2）と、パラメータの出どころ（`parameterSource`。ds-001 の著作権表示と許諾表示を含む） | `tools/items/cli.ts` |
| `practice.v1.json` | 練習用 2 問（id は `p1`、`p2`）。項目と同じ図形の形に `explainKey` を加え、パラメータは持たない | `tools/items/cli.ts` |
| `model.v1.json` | 測定の定数 | 手書き |
| `scale.v1.json` | 尺度の種類（θ、標準化していない）と、基準集団ごとの推定値の値（`norms`） | 生成（`tools/norms/cli.ts`、`npm run gen:norms`） |
| `correction.v1.json` | 版ごとの EAP の縮みの補正表（真の θ の節点ごとの EAP の平均と、下側・上側 2.5% 点） | 生成（`tools/correction/cli.ts`、`npm run gen:correction`） |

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

- `id` は `tNN-md` と `tNN-pd`（`NN` は構造の番号）で、構造の番号の順に、各構造の MD、PD の順に並べます。
- `ItemsFileSchema` は id の重複に加え、（`template`, `distractor`）の組が二度現れないことを確かめます。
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
- `answerIndex` は誤答の種類ごとに、シード付きの均等な山から配ります（各種類 64 問で 0〜3 が 16 回ずつ）。表示位置はセッションごとに `optionOrder` でさらに並べ替えます。

#### パラメータ

- ジェネレーターは `DATASET_DIR = docs/reference/datasets/ds-001` から CSV と `NOTICE.md` を読みます。
- 1 構造につき MD と PD の 2 問（128 問）です。2 問は同じ構造のシード（`templateSeed`）から描くので、8 マスは同じで、選択肢だけが違います。パラメータはそれぞれの誤答の種類の値で、2 問で別の値です。1 回の受検で出すのは、各構造からどちらか 1 問だけです（「出題順（適応型）」）。
- `a` は、その構造・その誤答の種類の 3 つの図形違い（clone）の α の平均、`b` は同じ 3 つの `β/α` の平均で、どちらも小数 3 桁に丸めます。`c = 0.25` です。`β/α` への変換の根拠は `docs/reference/research-notes.md` に記録しています。
- 例外は、ds-004 と ds-007 の回答から推定し直した 5 単位（36-pd、42-pd、46-pd、54-pd、73-pd）です（#51）。推定し直した clone（7 つ）の (a, b) は `tools/items/reestimated-clones.json`（`npm run gen:reestimate` の生成物）にあり、`tools/items/override.ts` の `validateOverride` が ds-001 と `tools/reestimate/rule.ts` に照らして確かめます。その単位では、3 つの clone を `item_id` の順に丸めない (α, β/α) で並べ、推定し直した clone をその値に置き換えてから平均し、平均を 1 回だけ小数 3 桁に丸めます（`bankParams`）。ほかの単位は `cloneMean` のままです。`parameterSource` は ds-001 のままにしています（ds-004 と ds-007 も同じ MIT の表示です）。方法と値は `docs/reference/research-notes.md` の「ずれの大きい 5 単位の再推定（#51）」にあります。
- 各項目は `structure` と `source { template, distractor, cloneIds }` を持ちます。
- `parameterSource.license` は ds-001 の `NOTICE.md` の囲み（著作権表示と MIT の許諾表示）を、ジェネレーターがそのまま写したものです。囲みがなければ例外を投げます。配信されるのは `dist/` だけなので、データとともに表示を配ります。
- パラメータは近似なので、`provisional: true` と「（暫定）」の表記を残します。

#### 練習問題

- 本番の 64 構造のどれとも違う、手書きの 2 構造です（軸は固定）。p1 は要素 1 つで形が行の中で変わる（MD）、p2 は要素 1 つで形が行の中、塗りが列の中で変わる（PD）。採点せず、パラメータを持ちません。

#### その他

- **生成**: `tools/items/` が ds-001 と練習問題の仕様から生成し（`npm run gen:items`、Node のネイティブ TypeScript 実行）、生成物をコミットします。コミット済みのファイルと生成結果が一致することをテストします。
- **正答の扱い**: 正答はデータにそのまま含め、難読化しません。リポジトリもバンドルも公開されるので、秘匿はできないためです。
- **選択肢の順序**: 位置の偏りを避けるためだけに、セッションごとにシードで並べ替えます。`optionOrder(seed, itemId)` が表示順を返し、保存する `optionIndex` は常に項目バンク上の番号です。`correct` は `optionIndex === answerIndex` です。

### `model.v1.json`

```
{
  schemaVersion, dataVersion,
  quadrature: { min: -4, max: 4, points: 81 },
  cat:        { shortItems: 24, topK: 5 },
  timing:     { itemSeconds: 30, warningSeconds: 25 },
  conditions: {
    rapid:        { seconds: 3, count: 4, of: 16 },
    unanswered:   { count: 4, of: 16 },
    samePosition: { maxFalseFlag: 1e-6 }
  }
}
```

- `warningSeconds` は `itemSeconds` より小さくなければなりません（スキーマで確かめます）。
- `conditions` は回答のパターンの規則の定数です（[実施条件](./administration-conditions.md)）。`seconds`・`count`・`of` は 1 以上の整数で、`count` は `of` 以下、`seconds` は `timing.itemSeconds` より小さく、`maxFalseFlag` は 0 より大きく 1 より小さくなければなりません（スキーマで確かめます）。補正表の `inputsHash` には入らないので、値を変えても補正表の値とハッシュは変わりません（`dataVersion` は上げます）。
- `cat.shortItems` は短縮版の問題数、`cat.topK` は無作為に選ぶ候補の数で、どちらも 1 以上の整数です（スキーマで確かめます）。`shortItems` は項目バンクの構造の数（通常版の問題数）より小さくなければなりません（ローダーで確かめます）。
- 通常版の問題数は項目バンクの構造の数です（`formLength(data, "standard")`）。短縮版は `formLength(data, "short")` = `shortItems` です。

### `scale.v1.json`

```
{ schemaVersion, dataVersion, type: "theta", normed: false, norms: Norms | null }

Norms = {
  status: "estimated",
  scores: { iq: { mean, sd }, deviation: { mean, sd } },  // 100/15 と 50/10
  display: { zMin, zMax },                                // これ以上・以下は境界の文で示す
  references: Reference[],                                // 空でない。jp と us のどちらか、または両方
  defaultReference: { ja: "jp" | "us", en: "jp" | "us" }, // 表示の言語ごとの既定の基準
  chain: {
    calibration: { dataset: "ds-004", recruited, excluded, n, marginalMean, marginalSd },
    us: { dataset: "ds-005", year, ageMin, ageMax } & Group,   // 段階 2 の結果。見込み幅を含まない
    bridge: { dataset: "ds-006", year,
              domains: { id, gap, sdRatio }[],
              gap: { mean, domainSd, se }, sdRatio: { mean, domainSd, se } },
    allowances: { selection, transfer }                   // 見込み幅の内訳（θ の単位）
  },
  attribution: string        // ds-006 の NOTICE.md の囲みを写したもの
}
Reference = {
  id: "jp" | "us",
  population: { country: "JP" | "US", ageMin, ageMax },  // jp は 16〜65、us は 18〜64
  allowance,                                              // その基準の見込み幅 δ（θ の単位）
  overall: Group,                                         // その集団の全体
  ageGroups: ({ id, ageMin, ageMax } & Group)[]           // jp は 5 つの年齢層、us は空
}
Group = { mean, sd, meanSe, sdRelSe, corr }  // θ の単位、小数 4 桁。corr は −1〜1
```

- `normed` は `false` のままです。`norms` は公開データからの推定で、標本を集めて作った基準表ではないためです。
- `mean`・`sd` はその集団の θ の平均と標準偏差、`meanSe` は平均の標準誤差、`sdRelSe` は ln σ の標準誤差、`corr` はその 2 つの誤差の相関です。
- `allowances.selection` は較正の標本の選ばれ方に対する見込み幅、`allowances.transfer` は結果を日本へ当てはめる分の追加の見込み幅です。どちらも検証していない判断の値です。米国の成人の `allowance` は `selection`、日本の成人の `allowance` は二つの和です。
- 見込み幅は、どの集団でも平均の分散に δ² として入っています（誤差の共分散はそのまま）。そのため、どの集団の `meanSe` も、その基準の `allowance` を下回りません。
- 米国の成人の `overall` は `chain.us` から作ります: `mean`・`sd`・`sdRelSe` は同じ値、`meanSe` = √(chain.us.meanSe² + δ²)、`corr` は `corr·meanSe` が `chain.us` と同じになる値です。
- スキーマ（`NormsSchema`・`NormReferenceSchema`）は次を確かめます。`norms` は `null` も許し、そのとき画面は推定値の表示をすべて隠します。
  - 標準偏差が正であること、`corr` が −1〜1 にあること、`zMin < zMax`。
  - `references` が空でなく、`id` が `jp`・`us` のどれかで重複せず、`population.country` が `id` の大文字と一致すること。
  - `defaultReference` が `ja` と `en` だけを持ち、どちらも `references` にある `id` を指すこと（基準が一つだけなら両方がその基準）。
  - `ageGroups` は空でもよく、あるときは重複せず、昇順で隙間なく続き、全体の年齢の範囲にちょうど一致すること。
  - 米国の成人の `allowance` が `selection` に、日本の成人の `allowance` が `selection + transfer` に一致すること。
  - どの基準でも、全体とすべての年齢層で `meanSe ≥ allowance` であること（丸めの余裕 `ROUNDING_TOLERANCE`）。誤差に収まらない見込み幅は、読み込みの時点で拒否します。
  - 米国の成人の年齢の範囲と `mean`・`sd`・`sdRelSe` が `chain.us` と同じで、`meanSe` と `corr·meanSe` が上の式と丸めの余裕の中で一致すること。余裕は小数 4 桁の丸めの分だけで、それより大きくずれた見込み幅は拒否します。
- ファイル全体が `npm run gen:norms` の生成物で、手で直しません。コミット済みのファイルと生成結果の一致は `tools/norms/generate.test.ts` で確かめます（時間のかかる bootstrap を 1 回の実行で 1 度だけ行うため、比較はここだけで行います）。計算の手順と仮定は `docs/reference/research-notes.md` の「日本の成人を基準にした推定値（#26）」と「米国の成人を基準にした推定値（#22）」にあります。
- 区切り値やバンドは持ちません。パーセンタイルも持ちません。

### `correction.v1.json`

```
{ schemaVersion, dataVersion,
  method: { seed, replications, tail: 0.025, inputsHash, tablesHash },
  theta: number[],                          // 真の θ の節点（昇順）
  forms: { standard: Form, short: Form } }
Form = { items, mean: number[], lower: number[], upper: number[] }   // 小数 4 桁
```

- 版（通常版と短縮版）ごとに、真の θ の節点 θ_k で受検をシミュレーションしたときの EAP の分布を持ちます。`mean` は平均 m_k、`lower` と `upper` は下側と上側の `tail` 点（ℓ_k、u_k）です。`items` はその版の問題数です。
- **作り方**（`tools/correction/generate.ts`）:
  - 入力はコミット済みの `items.v1.json` と `model.v1.json` で、スキーマで検証し、版が `DATA_VERSION` と一致しなければ止まります。
  - 節点は `model.v1.json` の求積の範囲を 0.1 刻みにしたもの（今は −4〜4 の 81 点）です。
  - 反復の数は `CORRECTION_REPLICATIONS`（80,000）、シードは `CORRECTION_SEED` です。反復 r は `rngFor(CORRECTION_SEED, "table:" + r)` から、32 ビットのセッションのシードを 1 つ引き、続けて項目バンクの問題ごとに一様乱数を 1 つ引きます（問題の id 順）。
  - 1 回の反復は、各節点で通常版の受検を 1 回、ブラウザと同じ出題の規則（`src/core/irt/cat.ts`）でシミュレーションしたものです。短縮版の値はその受検の最初の `shortItems` 問の EAP、通常版の値は全問の EAP なので、1 回のシミュレーションで両方の表ができます。
  - 同じ一様乱数をすべての節点で使います（u_j < P_j(θ_k) なら正答）。節点は θ の昇順に進め、前の節点と回答が変わらない問題までの手順を使い回し、最初に回答が変わった問題から規則で続けます。出題の道筋はシードと回答だけで決まるので、使い回しても作り直しても同じ結果です（`tools/correction/parity.test.ts`）。
  - 適応型の出題では出す問題が回答で変わるので、反復ごとの EAP は θ について単調とは限りません。そのため、反復ごとの単調性は確かめず、表の曲線を丸める前に単調にそろえます（下の「単調化」）。
  - EAP は `estimateEap` と同じ計算（問題の id 順の和、同じ格子と事前分布 N(0,1)）で、各問題の `logP`・`logQ` を格子の上で先に求めておきます。結果が `estimateEap` と一致することをテストで確かめます。
  - 分位点は、数値として並べた値の t = floor(tail·R) 番目と R − 1 − t 番目です（0 から数える）。
  - 反復は `worker_threads` に分けて計算します（`tools/correction/worker.ts`。既定は `availableParallelism()`、`--workers n` で指定）。反復ごとに乱数の流れが決まっているので、出力はスレッドの数によらずバイト単位で同じです。
- **単調化**: 丸める前に、平均の曲線を pool-adjacent-violators で、下側の曲線を右からの累積最小で、上側の曲線を左からの累積最大で単調にします。分位点の直し方は区間を広げる向きだけです。直した値がその節点のモンテカルロ標準誤差の 3 倍（`REPAIR_SE_LIMIT`）を超えて動くとき、または直したあとにどこかの節点で ℓ_k < m_k < u_k が成り立たないときは止まります。今の表では、どの曲線も直した節点はありません（`generation-record.json`）。
- **丸め**: `mean` は小数 4 桁に四捨五入し、`lower` は切り下げ、`upper` は切り上げます。外向きに丸めるので、EAP が分位点の値にちょうど重なる受検（たとえば全問正答）も、丸めのあとの範囲から外れません。
- **`inputsHash`**（`"correction-inputs-v2"`）: 表が依存するものの 64 ビット FNV-1a（16 桁の 16 進数）です。対象は、問題の id 順の `id`・`a`・`b`・`c`・`source.template`、`quadrature`（`min`・`max`・`points`）、`cat`（`shortItems`・`topK`）、出題の規則の版 `CAT_RULE_VERSION`（`src/core/irt/cat.ts`、今は `"cat-1"`）です。ブラウザが求め直すのはこれだけです。規則そのものの変更は、ブラウザでは `CAT_RULE_VERSION` を通してしか見つけられません。
- **`tablesHash`**: `seed`・`replications`・`tail`・`theta` と、版ごとの `items` と 3 つの曲線の FNV-1a です。
- 二つのハッシュは `src/core/irt/correction.ts` の `correctionInputsHash`・`correctionTablesHash` が求めます。食い違いと手で直したことを見つけるためのもので、改ざんを防ぐものではありません。ジェネレーター自身のコードはハッシュに入らないので、ジェネレーターや規則を変えたら `npm run gen:correction -- --check`（`npm run check:data` に含み、手で実行する）で全体を作り直して比べます（構造、版、`method` の定数、`inputsHash`、節点、問題数は完全に一致、表の値は 1e-3 以内。生成の記録も比べる）。
- **生成の記録**（`tools/correction/generation-record.json`。生成物でコミットするが、配信しない）:
  - `ruleVersion`: `CAT_RULE_VERSION`。
  - `pathDigest`: 200 のシード × 3 つの回答の型（全問正答、全問誤答、シード付きの無作為）の、通常版の出題の道筋（600 本の id の並び）の FNV-1a です。シードは 0、1、4294967295 と、`floor(rngFor(CORRECTION_SEED, "fingerprint:" + i)() × 2³²)`（i = 0〜196）、無作為の型は `rngFor(seed, "fingerprint-answers")() < 0.5` を手順ごとに引きます。
  - `repairs`: 版と曲線ごとに、単調化で変わった節点の番号と直す前の値（小数 6 桁）、違反の数です。
  - `npm run gen:correction` が書き、`--check` は Node で作り直して、`ruleVersion`・`pathDigest`・直した節点の番号は完全に一致、直す前の値は 1e-3 以内であることを確かめます。
  - これは抜き取りの検査です。600 本のどれも変えず、表のどの値も 1e-3 より動かさない規則の変更は通ります。
- **スキーマ**:
  - 数値はすべて有限。`theta` は 2 点以上で狭義の増加。
  - 3 つの曲線は `theta` と同じ長さで、減らず、すべての節点で `lower ≤ mean ≤ upper`、どの曲線も最初の値が最後の値より小さい。
  - `items` と `replications` は正の整数、`seed` は 0 以上の 32 ビットの整数、`tail` は 0 より大きく 0.5 より小さい、二つのハッシュは 16 桁の小文字の 16 進数。
- ファイル全体が `npm run gen:correction` の生成物で、手で直しません。`tools/correction/generate.test.ts` は、コミット済みのファイルの構造とハッシュ、同梱のファイルでのローダー、`method` がジェネレーターの定数と一致することを確かめ、10 点ごとの節点（−4, −3, …, 4）を同じ乱数の流れの先頭 4,000 反復で（単調化をせずに）作り直して、平均と両側の割合が表（直した節点では直す前の値）と合うことを確かめます。生成の記録の `ruleVersion`・`pathDigest` が作り直した値と一致すること、スレッドの数（1 と 2）で出力が変わらないことも確かめます（1 と 3 は `generate.slow.test.ts`）。
- 作り直す順は、`npm run gen:items`、`model.v1.json` の `dataVersion` を手でそろえる、`npm run gen:correction`、`npm run gen:norms`、`npm run sim:baseline` です。推定し直した clone の値（`tools/items/reestimated-clones.json`）を作り直すときは、その前に `npm run gen:reestimate` を実行します。

#### ブラウザでの換算（`src/core/norms/norms.ts`）

- `estimateNormed(corrected, group, norms)` は、結果に示す補正した θ\* とその区間 [θ_L, θ_U]（`computeResult` の `corrected`）を受けます。θ\* は常に有限の数です。
- z = (θ\* − μ_g)/σ_g。集団の不確かさは V_n = meanSe²/σ_g² + z²·sdRelSe² + 2z·corr·meanSe·sdRelSe/σ_g（負なら 0）です。
- 左右それぞれ、θ の区間の幅と二乗和で合わせます（Z = 1.96）: h_lo = √(((θ\* − θ_L)/σ_g)² + Z²·V_n)、h_hi = √(((θ_U − θ\*)/σ_g)² + Z²·V_n)。区間は [z − h_lo, z + h_hi] で、`NormedEstimate` の `zLo`・`zHi` です。θ の区間が θ\* ± Z·se の対称な形なら、#38 より前の z ± Z·√((se² + meanSe²)/σ_g² + z²·sdRelSe² + 2z·corr·meanSe·sdRelSe/σ_g) に一致します。
- **開いた端**: θ の区間の下端が `atOrBelow` なら `zLo` は −∞、上端が `atOrAbove` なら `zHi` は +∞ で、分岐で扱い、無限大で計算しません。閉じた端は、θ の幅が 0 のとき（全体が θ_0 以下、または θ_K 以上のとき）も Z²·V_n を含みます。
- 値は M + S·z（`scores` の平均と標準偏差）で、値と区間の両端を換算のあとで整数に丸めます。±∞ と表示の境界の外の値は、境界の値と旗（`atOrBelow`・`atOrAbove`）になるので、表示する値はいつも有限の整数です。
- `referenceById(norms, id)` は `id` の基準を、なければ `undefined` を返します。`defaultReference(norms, locale)` は表示の言語の既定の基準を返し、その `id` がなければ最初の基準を返します。
- `showsDeviation(reference, locale)` は、日本語の表示で日本の成人の基準のときだけ真です。
- `groupFor(reference, id)` は年齢層の id でその年齢層を、`null`、未知の id、年齢層のない基準では全体を返します。
- `withoutAllowance(group, δ)` は、集団の誤差から見込み幅を除いたものを返します（meanSe' = √max(0, meanSe² − δ²)、corr' = corr·meanSe/meanSe' を −1〜1 に収めたもの、meanSe' が 0 なら 0）。
- `sensitivity(corrected, group, δ, norms)` は、`withoutAllowance(group, δ)` の平均を −δ と +δ ずらした換算の結果を `meanLower`・`meanHigher` として返します。どちらも区間を持ち、その区間に見込み幅は入りません。開いた端も同じ分岐を通ります。ずらした区間がもとの区間より狭いとは限りません（θ の区間が左右で違うため）。

### 対称スパン課題のファイル（`public/data/symmetry-span/`、#13）

対称スパン課題のファイルは、図形の課題とは別の版（`schemaVersion` 1、`dataVersion` は `tools/symmetry-span/generate.ts` の `DATA_VERSION`）を持ちます。課題は `symmetry-span` として登録してあり、アプリは起動時に `loadSspanData`（`src/core/symmetry-span/load.ts`）でこのディレクトリを読み込みます。どのファイルも `npm run gen:symmetry-span`（`tools/symmetry-span/generate.ts`）の生成物で、項目パラメータと基準集団の値は `tools/symmetry-span/estimates.json`（`npm run gen:symmetry-span:estimate`）から取ります。方法と結果は [調査ノート](../reference/research-notes.md) の「対称スパン課題のパラメータ推定（#13）」にあります。

| ファイル | 内容 |
|---|---|
| `manifest.json` | `dataVersion`、各ファイル名（`items`・`model`・`scale`・`correction`・`status`）、`provisional: true` |
| `items.v1.json` | セットの大きさ 2〜5 ごとの GPCM のパラメータ（`k`、元の得点 0..k からモデルのカテゴリへの対応 `categoryOf`、`a`、閾値 `b`）と、出どころ（`parameterSource`。ds-009、オンラインの実施、人数、方法の版、ライセンス、引用、変更の説明） |
| `model.v1.json` | 測定と手順の定数（格子、出現の数、出題の順、四角の重なり、飛ばす応答、格子とパターンの定数、時間、練習、所要時間の見込み、制限時間の式と収める範囲、処理の印のしきい値）。値は `tools/symmetry-span/rule.ts` の定数から書きます |
| `scale.v1.json` | 尺度の種類（θ、標準化していない）と、基準集団（`pl-young-adults`。オンラインの実施で選んだ人。見込み幅 0）の平均・標準偏差と誤差。表示の上限と下限は図形の課題の `norms.display` を写したもの |
| `correction.v1.json` | 正確な補正表（`method.exact: true`。真の θ の節点ごとの EAP の平均と、下側・上側 2.5% 点。12 試行の 1 つの形式） |
| `status.v1.json` | 受け入れの条件 A1〜A4 の値、しきい値、向き、推定し直しの数、判定 `met` |

- 検証は `src/core/symmetry-span/schemas.ts` にあります。どの形も厳密なオブジェクトで、数はすべて有限です。`checkSymmetrySpanFiles` が、ファイルごとの検証に加えて、版がマニフェストとそろうこと、補正表の `inputsHash`（項目、格子、出現の数、節点、裾の割合、表の規則の版から求める）と `tablesHash` が読み込んだファイルから求め直した値と一致すること、表の節点が基準集団の表示の境界まで届くことを確かめます。ジェネレーターは書き出す前に同じ関数を呼びます。
- `status.v1.json` は、A1〜A4 がちょうど一度ずつこの順にあり、しきい値、向き、`maxFailedShare` が `src/core/symmetry-span/acceptance.ts` の定数と同じで、`met` が `conditionMet` で求め直した値と同じときだけ通ります。しきい値を書き換えたファイルは、`met` がそれに合っていても拒否します。試験的かどうか（`experimental`）はどれかの条件を満たさないことから求め、ファイルには持ちません。
- 項目は、セットの大きさがちょうど 2、3、4、5 で、`categoryOf` が 0 から始まり、減らず、1 ずつまでしか増えず、`b` の数で終わることを確かめます。

### 心的回転課題のファイル（`public/data/mental-rotation/`、#13）

心的回転課題のファイルは、ほかの課題とは別の版（`schemaVersion` 1、`dataVersion` は `tools/mental-rotation/generate.ts` の `DATA_VERSION`）を持ちます。どのファイルも `npm run gen:mental-rotation`（`tools/mental-rotation/generate.ts`）の生成物で、項目パラメータ、基準集団、図の見込み幅の値は `tools/mental-rotation/estimates.json`（`npm run gen:mental-rotation:estimate`）から取ります。課題は `mental-rotation` として登録してあり、アプリは起動時に `loadMrotData`（`src/core/mental-rotation/load.ts`）でこのディレクトリの 7 つのファイルを読み込み、`checkMentalRotationFiles` で確かめます。方法と結果は [調査ノート](../reference/research-notes.md) の「心的回転課題のパラメータ推定（#13）」にあります。

| ファイル | 内容 |
|---|---|
| `manifest.json` | `dataVersion`、各ファイル名（`items`・`figures`・`model`・`scale`・`correction`・`status`）、`provisional: true` |
| `items.v1.json` | 4 つのブロック（`2-mixed`・`2-paired`・`8-mixed`・`8-paired`）ごとの GPCM のパラメータ（選択肢の数、並べ方、試行の数、1 試行の満点、ブロックの得点 0..24 からモデルのカテゴリへの対応 `categoryOf`、`a`、閾値 `b`）と、出どころ（`parameterSource`。ds-010、人数、方法の版、ライセンス、引用、変更の説明） |
| `figures.v1.json` | NORYTHIA の生成器で作った 12 の図（`f01`〜`f12`。10 個の立方体の整数の座標）と、生成器の版と salt。描画は `src/core/mental-rotation/projection.ts` がこの座標から行い、画像は持ちません |
| `model.v1.json` | 測定と手順の定数（格子、ブロックの制限時間、集計のセルの最小の人数、ブロックの順と角度の度数（`design-summary.json` から。`minCell` 人に満たずにまとめたものは引かない）、図の使い方、回答の確定、回転の軸、配置、練習、所要時間の見込み、印のしきい値）。値は `tools/mental-rotation/rule.ts` の定数と `design-summary.json` の度数から書きます。所要時間の見込み（`estimatedMinutes`）だけは `tools/mental-rotation/generate.ts` の `ESTIMATED_MINUTES`（論文の 15〜20 分の上の端）から取り、凍結したファイルではないので事前の登録の固定の外にあります。画面の時間の許容 `minStepMs`（続けて記録した二つの試行の最短の間隔、300 ミリ秒）と `clockToleranceMs`（端末の時計とページの時計のずれの許容、2,000 ミリ秒）も、`generate.ts` の `MIN_STEP_MS`・`CLOCK_TOLERANCE_MS` から取ります。この二つは NORYTHIA が決めた値で、データに基づいてはいません |
| `scale.v1.json` | 尺度の種類（θ、標準化していない）と、基準集団（`de-online-sample`。ドイツ語圏のオンライン標本で選んだ人。女性と男性の数、年齢の範囲。見込み幅 0）の平均・標準偏差と誤差。表示の上限と下限は図形の課題の `norms.display` を写したもの |
| `correction.v1.json` | 正確な補正表（`method.exact: true`。真の θ の節点ごとの EAP の平均と、図の見込み幅 `method.figureMargin.sdTheta` で混ぜた下側・上側 2.5% 点。60 試行の 1 つの形式） |
| `status.v1.json` | 受け入れの条件 A1〜A4 の値、しきい値、向き、推定し直しの数、判定 `met` |

- 検証は `src/core/mental-rotation/schemas.ts` にあります。どの形も厳密なオブジェクトで、数はすべて有限です。`checkMentalRotationFiles` が、ファイルごとの検証に加えて、版がマニフェストとそろうこと、表の形式の試行の数がブロックの試行の和と同じこと、補正表の `inputsHash`（項目、格子、節点、裾の割合、図の見込み幅、表の規則の版から求める）と `tablesHash` が読み込んだファイルから求め直した値と一致すること、曲線が下がらないこと、表の節点が基準集団の表示の境界まで届くことを確かめます。ジェネレーターは書き出す前に同じ関数を呼びます。
- `status.v1.json` の確かめは対称スパン課題と同じ形で、しきい値と向きは `src/core/mental-rotation/acceptance.ts` の `ACCEPTANCE` から取ります。試験的かどうか（`experimental`）はどれかの条件を満たさないことから求め、ファイルには持ちません。
- 項目は、ブロックがちょうど 4 つこの順にあり、id が選択肢の数と並べ方に合い、試行の数と 1 試行の満点の積が 24 で、`categoryOf` が 0..24 を対応させ、0 から始まり、減らず、1 ずつまでしか増えず、`b` の数で終わることを確かめます。図は、ちょうど 12 で id が重ならず、どれも 10 個の違う立方体が面でつながることを確かめます。あわせて、どの図も回転で自分の鏡像に重ならないこと、12 の図とその鏡像の 24 の形が回転で互いに重ならないことを確かめます（鏡像の選択肢が目標の回転と同じになる試行を作らないため）。
- `model.v1.json` の順は 4 つのブロックの並べ替えで重ならず、順と角度の度数はどれも `minCell` 以上です。`minStepMs` と `clockToleranceMs` は正の整数です（足したときに `DATA_VERSION` を `2026.12.08-2` に上げ、生成をやり直しました。補正表と生成の記録は版のほかに変わっていません）。

### 符号置換課題のファイル（`public/data/symbol-coding/`、#13）

符号置換課題のファイルは、ほかの課題とは別の版（`schemaVersion` 1、`dataVersion` は `tools/symbol-coding/generate.ts` の `DATA_VERSION`）を持ちます。どのファイルも `npm run gen:symbol-coding`（`tools/symbol-coding/generate.ts`）の生成物で、ds-011 と、記号の見直しのファイル `tools/symbol-coding/glyph-review.json` から作ります。アプリは定義の `load`（`src/core/symbol-coding/load.ts` の `loadScodeData`）でこのディレクトリを読み込み、検証の `checkSymbolCodingFiles`（`src/core/symbol-coding/schemas.ts`）に通します。方法と結果は [調査ノート](../reference/research-notes.md) の「符号置換課題の基準の推定（#13）」にあります。

| ファイル | 内容 |
|---|---|
| `manifest.json` | `dataVersion`、各ファイル名（`glyphs`・`model`・`scale`・`status`）、`provisional: true` |
| `glyphs.v1.json` | 生成器の版と salt（`generator`）と、9 つの記号（`g1`〜`g9`。3 × 3 の点の格子の上の線分の端の組）。どの 2 つも、すべての対称で 4 本以上違います。描画は `src/screens/symbol-coding/Glyph.tsx` がこの線分から SVG の `line` の属性で行い、画像は持ちません |
| `model.v1.json` | 手順の定数（ブロックの秒数、練習の試行の数、受け付ける回答の上限、所要時間の見込み）と、所有者が決めた 3 つの値（2026-12-10）: 短すぎる間隔 `minStepMs`（300）、時計のずれの許容 `clockToleranceMs`（2,000）、正答の割合の下限 `conditions.accuracy.min`（0.80）。どれも所有者の範囲（`withinBound`）の内で、検証もこの範囲で確かめます。上限は `tools/symbol-coding/rule.ts` の定数から、3 つの値と所要時間の見込み（`estimatedMinutes`）は `generate.ts` の `MIN_STEP_MS`・`CLOCK_TOLERANCE_MS`・`ACCURACY_MIN`・`ESTIMATED_MINUTES` から書きます（凍結したファイルではありません）。3 つの値を足したときに `DATA_VERSION` を `2026.12.10-1` に上げました |
| `scale.v1.json` | 方法の版（`method`）、尺度の種類（`rank-z`、標準化していない）と、基準（`norms`）。`norms` は、推定値の尺度（`scores`。平均と標準偏差）、表示の上限と下限（z の ±3）、全体の表（`table`）、誤差（`error`）、全体の信頼性（`reliability`）、基準集団（`reference`。`en-online-sample`。人数、性別と国の人数、年齢の範囲と中央値、見込み幅 0）と、6 つの年齢層（`ageBands`）を持ちます |
| `status.v1.json` | 受け入れの条件 A1〜A3 の値、しきい値、向き、判定 `met` |

- **表**（`table`。年齢層の `table` も同じ形）: 下の端 `floor` と上の端 `ceiling`、端の z の境界 `zLow`・`zHigh`、`floor < x < ceiling` の各数 x の z の並び `z`。x ≤ `floor` は「`zLow` 以下」、x ≥ `ceiling` は「`zHigh` 以上」の開いた端です。z は小数 4 桁で、減らず、どれも `zLow` と `zHigh` の間にあり、端の境界は表示の上限と下限の内にあります。
- **誤差**（`error`）: 移した再検査の相関 `published`、SD_ref（`sdRef`）とその出どころ `sdRefSource`、粗点の誤差 `semRaw`、区間の半幅 `halfWidth`。区間は、数 x から [max(0, ⌊x − h⌋), ⌈x + h⌉] を求め、両端を同じ表に通したものです（`src/core/symbol-coding/table.ts` の `read`）。
- **信頼性**: 全体と各年齢層に、頑健な標準偏差 `robustSd` と信頼性 `value`（1 − (semRaw / robustSd)²）を持ちます。年齢層は、年齢の範囲、人数、表、信頼性と、選べるかどうか `offered`（信頼性が 0 より大きいとき）を持ちます。
- 値は丸めずに書き、検証は同じ式で `semRaw`・`halfWidth`・信頼性を求め直して一致を確かめます。あわせて、年齢層が 6 つで、id が順に並び、年齢の範囲が隙間なくつながり、人数の和が基準集団の人数と同じことを確かめます。
- `status.v1.json` は、A1〜A3 がちょうど一度ずつこの順にあり、しきい値と向きが `src/core/symbol-coding/acceptance.ts` の `ACCEPTANCE` と同じで、`met` が `conditionMet` で求め直した値と同じときだけ通ります。試験的かどうか（`experimental`）はどれかの条件を満たさないことから求め、ファイルには持ちません。
- 記号を変える、基準の内容を変えるときは、2 つのハッシュ（9 つの記号と、`dataVersion` を除いた `scale.v1.json`）を `tools/symbol-coding/golden.test.ts` が固定しているので、テストが失敗します。手順の定数だけを変えるときは、`DATA_VERSION` を上げ、2 つのハッシュは変わりません。

### 語彙の課題のファイル（`public/data/vocabulary/`、#13）

語彙の課題のファイルは、ほかの課題とは別の版（`schemaVersion` 1、`dataVersion` は `tools/vocabulary/generate.ts` の `DATA_VERSION`）を持ちます。どのファイルも `npm run gen:vocabulary`（`tools/vocabulary/generate.ts`）の生成物で、項目パラメータと基準集団の値は `tools/vocabulary/estimates.json`（`npm run gen:vocabulary:estimate`）から取ります。アプリは `src/core/vocabulary/schemas.ts` で検証して読み込み（`loadVocabData`）、項目から求め直した `inputsHash` と表の `tablesHash` が一致しなければ拒否します（同じハッシュの関数 `vocabInputsHash`・`vocabTablesHash` をジェネレーターも使います）。あわせて、版、正解が選択肢にあること、語と選択肢の重複、節点が表示の上限と下限に届くこと、`status.v1.json` のしきい値と向きが `ACCEPTANCE` と同じで `met` が `conditionMet` と同じことを確かめます。方法と結果は [調査ノート](../reference/research-notes.md) の「語彙の課題のパラメータ推定（#13）」にあります。

| ファイル | 内容 |
|---|---|
| `manifest.json` | `dataVersion`、各ファイル名（`items`・`model`・`scale`・`correction`・`status`）、`provisional: true` |
| `items.v1.json` | 当て推量 `guessing`、30 語（出す順。見出しの語、4 つの選択肢、正解、`a`、`b`）、練習の 2 問（Big と Woman。選択肢と正解は ds-012 の元の実験 2 のファイルの行から取ったもの）、出どころ（`parameterSource`。ds-012、人数、方法の版、ライセンス、引用、変更の説明） |
| `model.v1.json` | 測定と手順の定数（格子、採点の方法 `summed-score-eap`、語と選択肢の順、注視点、1 問の制限時間、残り時間を見せ始める時点、選択肢の並べ方、練習の知らせと時間、印のしきい値 `conditions`、所要時間の見込み）。値は `tools/vocabulary/rule.ts` の定数から書きます。所要時間の見込み（`estimatedMinutes`）だけは `generate.ts` の `ESTIMATED_MINUTES` から取り、NORYTHIA が置いた上の見込みで、測っていません |
| `scale.v1.json` | 尺度の種類（θ、標準化していない）と、基準集団（`uk-online-sample`。英国のオンライン標本の 230 人。女性と男性の数、年齢の範囲、見込み幅 0）の平均・標準偏差と誤差。表示の上限と下限は図形の課題の `norms.display` を写したもの |
| `correction.v1.json` | 正確な補正表（`method.exact: true`、`method.scoring: summed-score-eap`）。合計点 0..30 ごとの EAP `scoreEap` と、真の θ の節点ごとの EAP の平均と下側・上側 2.5% 点。`inputsHash` と `tablesHash` を持ちます |
| `status.v1.json` | 受け入れの条件 A1〜A4 の値、しきい値、向き、推定し直しの数（A1・A2）、判定 `met` |

### 対称スパン課題のセッションと画面（#13）

**保存の形**（`norythia.session.symmetry-span.v1`。共通の項目に足すもの。`src/core/symmetry-span/definition.ts`、`engine.ts`）:

| 項目 | 内容 |
|---|---|
| `form` | `"standard"` だけ |
| `processingLimitMs` | 判断の制限時間（ミリ秒の整数）。判断だけの練習の終わりに一度だけ決め、そのあと変えない。決まるまでは `null` で、そのあいだは試行を `ready` から進められない |
| `trials` | 終えた試行の並び。各試行は `index`、`attempt`、`forfeited`、`setSize`、`recalled`（位置ごとのマス。飛ばした位置は −1）、`score`、`processing`（`correct`・`timedOut`・`total`） |
| `current` | 今の試行の `index`、`attempt`、`phase`（`ready`・`presenting`・`recall`）。終えたら `null` |

- 内容（試行の順、四角、模様）はすべてシードから作ります（`src/core/symmetry-span/content.ts`。試行 `i` のやり直し `a` は `rngFor(seed, "trial:i:a")` から四角、模様の順に引く）。内容の銀行はありません。作り方を変えたら、見る内容が変わるので `DATA_VERSION` を上げます（`content.test.ts` が出力を固定）。
- 出題の順は `model.trialOrder` に従い（今は `fixed`）、四角は `squaresDistinct` のとき重ならない。思い出すときに同じマスを選び直せるかは `recallRepeats` に従います（今は `true`。計画では「四角が重ならないなら思い出しも重ならない」としていたが、ファイルの定数に合わせた）。
- 試行の得点は位置ごとの一致の数で、飛ばした位置は点にならず後ろをずらしません。保存の値は確認のときに目標から求め直し、合わなければ拒否します。
- **確認**（`checkSspanSession`）: 形式、試行の数、制限時間（`null` は試行がなく `ready` のときだけ、それ以外は収める範囲の整数）、各試行の位置と大きさ（順の規則から）、やり直しの番号、判断の数の範囲、思い出しの長さとマスの範囲（−1 は `allowBlank` のときだけ）、`recallRepeats` が偽なら重なりがないこと、得点の求め直し、得点なしの試行の形、終了と `current` の対応。
- **進み**（`keepsProgress`）: 前の試行は変えない、決まった制限時間は変えない、（試行、やり直し、段階）の位置は戻らない。`head` は `t<index>.a<attempt>.<phase>` と試行の数と、制限時間と試行の並びのハッシュです。時計は持ち越しません（`elapsed` の範囲は `step`、値は常に 0）。
- **中断とやり直し**: 段階は、試行を始めたときに `presenting`、思い出しを開いたときに `recall` を保存します。判断と四角の進みはその画面の中だけにあり、保存しません。本番の画面を開いたとき（その一度だけ）、保存された段階が `ready` でなく、その画面がその試行を始めたものでなければ、次のやり直し（`attempt + 1`、別の内容、`ready`）にします。やり直しの番号が `MAX_ATTEMPT`（99）の試行は、得点 0、すべての位置を飛ばし、すべての判断を遅れとして記録して次の試行へ進みます（`restartTrial`）。ほかのタブが始めた試行は、そのタブにだけ表示し、こちらには「ほかの画面で進んでいます」の注記を出します。保存の頭が合わない書き込みは `stale` になり、保存されている状態を取り込みます。
- **結果**（`computeSspanResult`）: 大きさごとの合計から GPCM の EAP を求め、正確な補正表で補正します。区間は同じ表の区間です。値は「NORYTHIA Gwm θ（暫定）」と、`norms` があるときは推定 IQ（参考値・ポーランドの若年成人基準）を区間つきで示します（`normedIq`。`estimateNormed` と同じ計算で、テストで一致を確かめる）。表示の上限と下限は `norms.display` です。この課題には、偏差値の形の表示はありません。百分位も示しません。
- **印**（`src/core/symmetry-span/conditions.ts`）: 判断の正答率が `conditions.processing.minAccuracy` より低い（遅れた判断は誤り。判断がないときも当たる）、やり直しか得点なしの試行がある、再受検（`retake`）。どれかに当たれば、値はすべて示したまま区間を「目安の区間」にして注記します。採点は変えません。
- **試験的な課題**: `status.v1.json` のどれかの条件が `met: false` なら、トップ、開始前の確認、結果、結果の詳細、共有の文に試験的な課題であることを示し、結果と詳細には満たさない条件とその値を並べます。
- **画面**: 開始前の確認（成人であることと、手助けや道具を使わないことの 2 つの確認と、静かな環境の文）→ 練習（四角だけ、判断だけ、両方。正誤は練習でだけ示す）→ 本番（試行ごとに「試行を始める」）→ 結果 → 結果の詳細。図形はすべて SVG の属性で描き、色は `--item-*` の変数から取ります（四角は `--item-warm`）。思い出す格子は行ごとのボタンで、一つのタブ位置（roving tabindex）、矢印キーと Home・End で移り、Enter か Space で選びます。
- **共有**（`src/core/symmetry-span/share.ts`、`src/screens/symmetry-span/result.ts`）: 最初の行（課題と試行の数、選べば θ）、選べば基準の名前のある推定値の行（値と区間）、その行があるときは基準の限界と図形の課題とは比べられないこと、試験的なら試験的であることを、一つの行にまとめて添えます。長さが上限を超えるときは、最初の行を短い形に、次に θ を外し、最後に最初の行そのものを外します（限界の行が課題の名前を含む）。推定値の行と添え書きは外しません。届くすべての結果で上限に収まることをテストで確かめています。

### 心的回転課題のセッションと画面（#13）

**保存の形**（`norythia.session.mental-rotation.v1`。共通の項目に足すもの。`src/core/mental-rotation/definition.ts`、`engine.ts`）:

| 項目 | 内容 |
|---|---|
| `form` | `"standard"` だけ |
| `blocks` | 始めたブロックの並び（4 つまで）。各ブロックは `index`（位置）、`id`（シードの順でのブロックの種類）、`startedAt`・`deadlineAt`（始めたときに一度だけ書く。`deadlineAt` は常に `startedAt` + 制限時間）、`hidden`・`clock`（中断と時計のずれを数えた回数。上限 99）、`trials`（記録した試行ごとの選択のビット列 `selected` と、ブロックの始まりからの時間 `atMs`）、`open`（答えている途中の試行の選択。選んでいなければ `null`） |
| `current` | 今のブロックの `block` と `phase`（`ready`・`running`）。終えたら `null` |

- **内容**（`src/core/mental-rotation/content.ts`）: ブロックの順、図、角度、選択肢はすべてシードと `model.v1.json` の度数から作ります。内容の銀行はありません。引き方:
  - ブロックの順は `orderScheme.orders` から度数に比例して引きます（`rngFor(seed, "order")`）。
  - 位置 `i` のブロックは `rngFor(seed, "block:" + i)` から引きます。図は `figureScheme` に従い、`each-twice` なら 12 の図を 2 回ずつ並べ替え、`distinct` なら 12 の図の並べ替えの最初の試行の数だけを使います。目標の角度は `targetAngleSets` から度数に比例して組を一つ引き、試行ごとに、その図がそのブロックでまだ使っていない角度から一様に引きます（同じ図を 2 回出すときは別の角度になる）。
  - ばらばらの並べ方では、回転させた図と鏡像を半分ずつ置き、それぞれの目標からの角度の差を `alternativeAngles` のその種類の項目から度数に比例して、試行の中で重ならないように引き、選択肢を並べ替えます。
  - 対の並べ方では、選択肢が 2 個なら `pairs` から対を一つ度数に比例して引きます。8 個なら `pairSets` から左の角度の組を度数に比例して引き、左の角度ごとに、その左の角度を持つ `pairs` の項目から度数に比例して対を引きます。そのとき、同じ試行の前の対が示した絵（角度と鏡像かどうか）を繰り返す項目は外します。対は対のまま並べ替えます。まとめた（`pooled`）セルは引きません。
  - 練習はブロックの 4 つの条件を 1 問ずつ、シードから並べ替えた順で出し、図は一様に引きます（`rngFor(seed, "practice:order")`、`"practice:" + i`）。
  - 作り方を変えたら、見る内容が変わるので `DATA_VERSION` を上げます（`content.test.ts` が出力を固定）。
- **採点**: 試行の得点は選んだ選択肢のうち正しいものの数で、正しい選択肢の数（選択肢の半分）より多くは選べません。ブロックの得点は記録した試行と、締め切りの時点で答えている途中の試行（`open`）の得点の和で、届かなかった試行は 0 です。
- **時間**: ブロックの始まりと締め切りは書き換えません。ページは、走っているブロックを最初に見たときの端末の時計（`Date.now()`）とページの時計（`performance.now()`）と経過時間を覚え（`seeBlock`）、経過時間を「端末の時計での始まりからの時間」と「最初に見たときの経過時間 + ページの時計の進み」の大きいほうにします（`blockElapsed`）。経過時間が制限時間に届くと、ブロックを終えて次のブロックを `ready` にします（`endBlock`）。選択と確定は制限時間より前でだけ受け付けます。時計の規則、中断、短すぎる間隔の扱いは [監督のない受検の条件](./administration-conditions.md) の「心的回転課題」です。
- **確認**（`checkMrotSession`）: 形式、ブロックの数、各ブロックの位置と種類（シードの順と同じ）、`startedAt` が整数で、前のブロックの最後の記録より前でないこと（保存の時刻とは比べない。端末の時計が戻されても、保存を破棄しないため）、`deadlineAt` = `startedAt` + 制限時間、回数の範囲、試行の数、選択のビット列の幅と選んだ数の上限、`atMs` が整数で減らず制限時間より短いこと、`open` の形、終了と `current` の対応。合わない保存は読み込みのときに破棄します。
- **進み**（`keepsProgress`）: 始めたブロックの `id`・`startedAt`・`deadlineAt` と記録した試行は変えない、終えたブロックの `open` は変えない、`hidden`・`clock` は減らさない、（ブロック、段階）の位置は戻らない。`head` は `b<block>.<phase>.t<試行の数>` と記録した試行の数と、ブロックの並びのハッシュです。時計は持ち越しません（`elapsed` の範囲は `step`、値は常に 0。時刻はブロックの中に絶対の時刻で持つ）。
- **結果**（`computeMrotResult`）: ブロックの得点から GPCM の EAP を求め、正確な補正表で補正します。区間は同じ表の区間（図の見込み幅で混ぜたもの）です。値は「NORYTHIA Gv θ（暫定）」と、`norms` があるときは推定 IQ（参考値・ドイツ語圏のオンライン標本基準）を区間つきで示します（`normedIq`。`estimateNormed` と同じ計算で、テストで一致を確かめる）。表示の上限と下限は `norms.display` です。偏差値の形の表示と百分位はありません。
- **印**（`src/core/mental-rotation/conditions.ts`）: 正答の割合（`accuracy`）、中断（`interrupted`）、再受検（`retake`）。どれかに当たれば、値はすべて示したまま区間を「目安の区間」にして注記します。採点は変えません。
- **試験的な課題**: 今は A1・A2 を満たさないので、トップ、開始前の確認、結果、結果の詳細、共有の文に試験的な課題であることを示し、結果と詳細には満たさない条件とその値を並べます。
- **画面**: 開始前の確認（2 つの確認、静かな環境の文、端末で値が変わることの説明）→ 練習（4 問。採点せず、時間を区切らず、答えると選んだ選択肢の正誤と正しく選ばなかった選択肢を文字で示す）→ 本番（ブロックごとに「ブロックを始める」。残り時間とブロックの進みを `<progress>` で示す）→ 結果 → 結果の詳細。図は `src/core/mental-rotation/projection.ts` の多角形を SVG の属性で描き（`src/screens/mental-rotation/figures.tsx`）、面の向きごとに `--item-paper`・`--item-accent`・`--item-warm`、辺を `--item-ink` で塗ります。どれも明暗で同じ値です。選択肢は行ごとのネイティブのボタン（`aria-pressed`）で、Tab で移り、Enter か Space で選ぶか外します。選んだ選択肢は太い枠と印で示し、色だけに頼りません。対の並べ方の 2 つの選択肢は同じ行に並べます。
- **結果の画面の注記**: 時間がこの端末の時計で測ったもので確かめられていないこと（`mrot.result.selfTimed`）、端末で値が変わること（`mrot.result.device`）、図はまだ誰も答えていないことと図の見込み幅（`mrot.result.referenceNote`、`mrot.details.figures`、`mrot.details.interval.body`）、選択肢が 8 個の試行の採点が元の研究と違うこと（`mrot.details.scoring`）、試験的な課題であること、ほかの課題の推定値と比べられないこと（`mrot.result.norm.limits`、`mrot.details.notComparable`）を示します。
- **共有**（`src/core/mental-rotation/share.ts`、`src/screens/mental-rotation/result.ts`）: 対称スパン課題と同じ組み立てと短くする順です。添え書きは、基準の限界、ほかの課題とは比べられないこと、試験的であることです。日本語と英語のどちらでも、届く結果と選び方の組み合わせで上限に収まることをテストで確かめています。

### 符号置換課題のセッションと画面（#13）

**保存の形**（`norythia.session.symbol-coding.v1`。共通の項目に足すもの。`src/core/symbol-coding/definition.ts`、`engine.ts`）:

| 項目 | 内容 |
|---|---|
| `form` | `"standard"` だけ |
| `phase` | `practice`・`ready`・`running`・`finished` の順に進む。`finished` のときだけ `status` も `finished` |
| `block` | 本番を始めるまでは `null`。始めたあとは `startedAt`・`deadlineAt`（始めたときに一度だけ書く。`deadlineAt` は常に `startedAt` + 制限時間）、`hidden`・`clock`（中断と時計のずれを数えた回数。上限 99）、`responses`（回答ごとの数字 `digit`、始まりからの時間 `atMs`、入力 `via`。`k` はキーボード、`p` は画面の数字のボタン） |

- 年齢と年齢層の項目はありません。厳密なオブジェクトなので、年齢を持つ保存は読み込みのときに拒否します。
- **内容**（`src/core/symbol-coding/content.ts`）: 数字と記号の組み合わせ（`mapping`。`rngFor(seed, "mapping")` の並べ替えで、数字 d の記号は `glyphs[mapping[d − 1]]`）、出る数字の並び（`sequence`。`rngFor(seed, "sequence")` から一様に引き、同じ数字は続けない）、練習の並び（`practiceDigits`。`rngFor(seed, "practice")` の並べ替え）はすべてシードから作ります。作り方を変えたら、見る内容が変わるので `DATA_VERSION` を上げます（`content.test.ts` が出力を固定）。
- **入力**（`digitOfKey`）: `1`〜`9` と全角の数字は `key` で、日本語入力の変換中（`key` が `Process` か `isComposing`）は `code`（`Digit1`〜`Digit9`、`Numpad1`〜`Numpad9`）で読みます。Ctrl・Alt・Meta を押したままのキーとキーの繰り返しは読みません。本番の画面は `keydown` を聞き、読んだ数字のときだけ既定の動作を止めます。画面の数字のボタンは 3 × 3 に並べ、どれもタッチの大きさ（`--touch-target`）以上です。
- **採点**: どの回答でも次の記号に進みます。得点は、出た数字と同じ数字で答えた回答の数で、保存した回答から求め直します（`correctCount`）。
- **時間**: 時計の規則は心的回転課題と同じで、`src/core/symbol-coding/clock.ts` にこの課題の写し（`PageClock`、`blockElapsed`）と、保存した回答の最後の時間を下限にする `seeBlock` を持ちます。写しは心的回転課題の関数と同じ結果になることを `clock.test.ts` で確かめます（ほかの課題の `src/core/` は読み込みません）。回答は丸める前の経過時間が制限時間より短いときだけ記録し（`respond`）、経過時間が制限時間に届くと本番を終えます（`endBlock`）。画面は `pagehide` のあとに届く「隠れた」を数えないので、1 回の再読み込みは 1 と数えます。
- **確認**（`checkScodeSession`）: 形式、整数のシード、段階と状態の対応、本番を始める前は `block` がなく始めたあとはあること、`deadlineAt` = `startedAt` + 制限時間、回数の範囲、回答の数が `maxResponses` 以下、数字が 1〜9、入力が `k` か `p`、`atMs` が整数で減らず制限時間より短いこと（`blockOk`）。短すぎる間隔は拒否せず、印にします。
- **進み**（`keepsProgress`）: 段階は戻らない、`startedAt`・`deadlineAt` と記録した回答は変えない、`hidden`・`clock` は減らさない。`head` は `<phase>.r<回答の数>`（終えたら `null`）と回答の数と、本番のハッシュです。時計は持ち越しません（`elapsed` の範囲は `step`、値は常に 0）。
- **結果**（`computeScodeResult`）: 数を全体の表で読み（`pooledReading`）、区間の両端も同じ表で読みます。値は「NORYTHIA Gs z（暫定）」と、`norms` があるときは推定 IQ（参考値・英語圏のオンライン標本基準）を区間つきで示します。表示の上限と下限は表の端の境界です。偏差値の形の表示と百分位はありません。
- **年齢層**: 結果の詳細の `<select>` で、選べる（`offered`）年齢層から一つを選ぶと、その年齢層の表で読んだ推定値の行を `aria-live="polite"` の中に示します（`bandResult`）。選べない年齢層は選択肢に出さず、名前を注記します。信頼性が条件 A3 のしきい値より低い年齢層では、精度が低いことを添えます。区間の両端が年齢層の表の同じ端を越えるとき（`bothOpen`）は、値が定まらないことを、基準の名前を添えた同じ文の中で、表の端の値と区間（両端とも同じ端の値）とあわせて示します。選んだ年齢層は React の状態の中だけにあり、セッション、localStorage、URL、`history.state`、共有の文には入れません。
- **印**（`src/core/symbol-coding/conditions.ts`）: 正答の割合（`accuracy`）、中断（`interrupted`）、上限（`capped`）、画面のボタン（`pointer`）、再受検（`retake`）。どれかに当たれば、値はすべて示したまま区間を「目安の区間」にして注記します。採点は変えません。
- **試験的な課題**: 今は A2・A3 を満たさないので、トップ、開始前の確認、結果、結果の詳細、共有の文に試験的な課題であることを示し、結果と詳細には満たさない条件とその値を並べます。
- **画面**: 開始前の確認（2 つの確認、静かな環境の文、半角の数字、端末で値が変わることの説明）→ 練習（採点せず、時間を区切らず、正誤を示し、数字として受け付けたときだけ進む。受け付けないキーが続くと半角入力の案内を示す。終えたときに `phase` を `ready` にする）→ 本番（「本番を始める」。残り時間を `<progress>` で示す）→ 結果 → 結果の詳細。対応表は 9 つの組を一つの行に並べ（320 px の幅でも一行）、記号は SVG の `line` を `--item-ink`、紙面を `--item-paper` で塗ります。どちらも明暗で同じ値です。
- **共有**（`src/core/symbol-coding/share.ts`、`src/screens/symbol-coding/result.ts`）: 心的回転課題と同じ組み立てと短くする順です。推定値の行は全体の表の値だけで、年齢層の値は入れません。添え書きは、基準の限界、ほかの課題とは比べられないこと、当たった印の短い語、試験的であること（満たさない条件を id で示す）です。最長の場合（5 つの印、A1〜A3 のすべてを満たさない、最も大きい数と最も広い値）でも上限に収まるよう、推定値の行の表の端は「≥145」「≤55」の短い形で書きます。日本語と英語で上限に収まることをテストで確かめています。

### 語彙の課題のセッションと画面（#13）

**保存の形**（`norythia.session.vocabulary.v1`。共通の項目に足すもの。`src/core/vocabulary/definition.ts`、`engine.ts`）:

| 項目 | 内容 |
|---|---|
| `form` | `"standard"` だけ |
| `phase` | `practice`・`ready`・`running`・`finished` の順に進む。`finished` のときだけ `status` も `finished` |
| `responses` | 記録した語ごとの選択 `choice`（選択肢の位置 0〜3、時間切れは `null`）と反応時間 `rtMs`（整数。時間切れは制限時間）。30 件まで |
| `shown` | 示している語。示していないときは `null`。示したときに `index`・`startedAt`・`deadlineAt` を一度だけ書く（`deadlineAt` は常に `startedAt` + 制限時間） |
| `hidden`・`clock` | 語を示している間の中断と時計のずれを数えた回数。上限 99 |

- **内容**: 語と選択肢は `items.v1.json` の順のままで、シードからは何も引きません。
- **注視点**: 各語の前に `fixationMs` の注視点を出します。保存せず、離れて戻るともう一度出します。
- **採点**: どの回答でも次の語に進みます。得点は正解の位置を選んだ語の数で、保存した回答から求め直します（`correctCount`）。
- **時間**: `src/core/vocabulary/clock.ts` が、語を示した時刻からの端末の時計の経過と、ページを開いてからのページの時計の経過の大きいほうを経過時間とします（`wordElapsed`）。許容のずれは置かず、端末の時計が語を示した時刻より前を指したときだけ時計のずれとして一度数えます。選択は丸める前の経過時間が制限時間より短いときだけ記録し、届いたときは時間切れとして記録します（`choose`・`timeOut`）。残り時間は `countdownShownMs` 以下になってから示します。
- **中断**: このページが示したのではない語を最初に見たとき（再読み込み、ほかのタブ）と、語を示している間にページが隠れるたびに一つ数えます。`pagehide` のあとに届く「隠れた」は数えないので、1 回の再読み込みは 1 と数えます。離れている間に締め切りを過ぎた語は、見たときに時間切れとして記録します。
- **確認**（`checkVocabSession`）: 形式、整数のシード、段階と状態の対応、本番の前は回答も示した語もないこと、示した語が次の語であること、`deadlineAt` = `startedAt` + 制限時間、時間切れの `rtMs` が制限時間でちょうどあること、選択の `rtMs` が制限時間より短いこと、回数の範囲。
- **進み**（`vocabKeepsProgress`）: 段階は戻らない、記録した回答と示した語の時刻は変えない、`hidden`・`clock` は減らさない。`head` は `<phase>.r<回答の数>`（語を示しているときは `.shown` を足し、終えたら `null`）です。時計は持ち越しません（`elapsed` の範囲は `step`、値は常に 0）。
- **結果**（`computeVocabResult`）: 合計点の EAP を `correction.v1.json` の `scoreEap` から取り、正確な表で補正します（`correctEstimate`）。値は「NORYTHIA Gc θ（暫定）」と、`norms` があるときは推定 IQ（参考値・英国のオンライン標本基準）を区間つきで示します（`normedIq` は図形の課題の `estimateNormed` と同じ計算で、`norms.test.ts` が一致を確かめます）。偏差値の形の表示と百分位はありません。
- **印**（`src/core/vocabulary/conditions.ts`）: 時間切れの割合が `maxTimeoutShare` を超える（`timeouts`）、時間内に答えた語の反応時間の平均が `minMeanRtMs` より短い（`fast`。時間内に答えた語がなければ立たない）、中断（`interrupted`）、再受検（`retake`）。どれかに当たれば、値はすべて示したまま区間を「目安の区間」にして注記します。採点は変えません。
- **試験的な課題**: 今は A1・A2・A3 を満たさないので、トップ、開始前の確認、結果、結果の詳細、共有の文に試験的な課題であることを示し、結果と詳細には満たさない条件とその値を並べます。
- **言語**: 日本語の表示でも一覧に出し、トップ、開始前の確認、結果、詳細で、英語を母語とする人向けの英語の課題だと注記します。語と選択肢は英語のまま `lang="en"` で示します。
- **画面**: 開始前の確認 → 練習（2 語。採点せず、時間を区切らず、答えると意味のいちばん近い語に太い枠と文字を付け、選んだ語にも文字を付ける。終えたときに `phase` を `ready` にする）→ 本番（「本番を始める」）→ 結果 → 結果の詳細。選択肢はネイティブのボタンで横に並べ、狭い画面では折り返します。語が出るとフォーカスを最初の選択肢に移します。ページ単位のキーの処理は持ちません。語と選択肢は `--item-ink`・`--item-paper` で塗り、明暗で同じ値です。
- **共有**（`src/core/vocabulary/share.ts`、`src/screens/vocabulary/result.ts`）: 心的回転課題と同じ組み立てと短くする順です。添え書きは、基準の限界、ほかの課題とは比べられないこと、試験的であることです。日本語と英語で、0 点と満点（区間の端が開く場合）でも上限に収まることをテストで確かめています。

### ローダー

- 起動時に `cache: "no-cache"` で全ファイルを取得し、メモリに保持します。読み込み後はオフラインでも受検できます。
- 図形の課題は `App` の `loadData`（既定は `loadAllData`）で、ほかの課題は定義の `load` で読み込みます。読み込みは全部か無しか（`loadTests`）で、どれか一つが失敗すれば全体が失敗します。ファイルはコードと一緒に配信されるためです。共通の部品として `fetchJson`（ディレクトリを引数に取る）、`parse`、`checkVersions` を `src/core/data/load.ts` から使えます。
- 次の場合は `DataLoadError` を投げ、エラー画面を表示します。
  - JSON でない応答（SPA のリライトにより、存在しないファイルにも `index.html` が 200 で返るため）。
  - マニフェストのファイル名が `/^[a-z0-9.-]+\.json$/` に一致しない（その名前では fetch しません）。
  - `dataVersion` または `schemaVersion` がマニフェストと異なる。
  - スキーマ検証に失敗した。
  - `model.cat.shortItems` が項目バンクの構造の数以上（理由は `schema`、ファイルは `model.v1.json`。ファイルをまたぐ検査なので、各ファイルの検証のあとに `loadAllData` が行います）。
  - 補正表がほかのファイルと合わない（理由は `schema`、ファイルは `correction.v1.json`。同じく `loadAllData` が行います）。
    - `inputsHash` が、読み込んだ項目バンクと `model.v1.json` から求め直した値と違う。
    - `tablesHash` が、読み込んだ表から求め直した値と違う。
    - `forms.standard.items` と `forms.short.items` が、それぞれの版の問題数（`formLength(data, mode)`）と違う。
    - `norms` があるとき、ある基準のある集団（全体と年齢層）について、その基準の見込み幅 δ でずらした表示の境界まで節点が届かない。つまり θ_0 ≤ μ_g − δ + zMin·σ_g と θ_K ≥ μ_g + δ + zMax·σ_g のどちらかが成り立たない。これにより、表の端に張り付いた θ は、感度の計算でも必ず表示の境界の外に換算されます。

## 6. 測定仕様

定数はすべて `model.v1.json` と項目バンクから読みます。以下の数値は現在の値です。

### モデル

- 3PL: `P(θ) = c + (1 − c) / (1 + exp(−a(θ − b)))`、ロジスティック尺度（D = 1）。全項目 `c = 0.25`（4 択）です。
- 対数確率は数値的に安定に計算します。`log P` は log-sum-exp、`log Q = log(1 − c) − softplus(a(θ − b))` です。
- 情報量は `a²·(Q/P)·((P − c)/(1 − c))²` です。

### 推定

- EAP。θ ∈ [−4, 4] を等間隔の 81 点で区切り、事前分布は N(0,1) です。
- 対数尤度は項目 id の順に並べた回答で合計します。同じ回答なら、出した順によって値は変わりません（どの問題が出るかは、それまでの回答で決まります）。
- `exp` の前に最大値を引き、重みを正規化します。
- SE は事後分布の標準偏差です。EAP、SE、`EAP ± 1.96·SE` を格子に収めた区間は `computeResult` の `eap` に残しますが、画面に示すのは結果の詳細の補正前の EAP だけです。
- **補正**（#38）: EAP を、その版の表（`correction.v1.json`）で補正します（`correctEstimate`、`src/core/irt/correction.ts`）。表は版ごとの真の θ の節点 θ_k での EAP の平均 m_k と、2.5% 点 ℓ_k・97.5% 点 u_k です。
  - 補正した θ\* は、m を節点の間で直線でつないだ m(θ) が EAP 以上になる最小の θ です。EAP が m_0 以下なら θ_0（「以下」）、m_K 以上なら θ_K（「以上」）です。
  - 区間の上端は ℓ_k ≤ EAP となる最後の節点の次の節点、下端は u_i ≥ EAP となる最初の節点の前の節点です（節点に外向きにそろえる）。最後の節点まで ℓ_k ≤ EAP なら上は開き（`atOrAbove`）、最初の節点で u_0 ≥ EAP なら下は開きます（`atOrBelow`）。どの節点でも ℓ_k > EAP なら全体が θ_0 以下、どの節点でも u_k < EAP なら全体が θ_K 以上です。
  - 表は `session.mode` で選びます。続きを受けた結果は `mode: "standard"` なので通常版の表です。
  - `computeResult` は例外を投げません。回答数が版の問題数（`formLength(data, session.mode)`）と違うとき（続きを始めた直後）と、EAP が有限でないときは、`correctEstimate` を呼ばずに `corrected: null` にします。
  - `outsideClaim` は `{ extended, timedOut, rapid, unanswered, samePosition, retake }` です。`extended` は `session.extended`、`timedOut` は時間切れの回答があるか、`retake` は `session.retake` です。`rapid`・`unanswered`・`samePosition` は回答のパターンの規則で（[実施条件](./administration-conditions.md)）、下の `patterns` の数としきい値の比べから導きます。どれか一つでも真なら、区間は約 95% の性質の範囲の外で、画面では「目安の区間」と示します（`isOutsideClaim`）。
  - `patterns` は `{ rapid: { count, threshold }, unanswered: { count, threshold }, samePosition: { run, threshold } }` です。`src/core/session/conditions.ts` の `detectPatterns` が、回答、シード、`model.conditions` と、版の問題数 n = `formLength(data, session.mode)` から一度だけ求めます。続きを受けた結果は通常版として、すべての回答を通常版のしきい値で判定します。しきい値は、`rapid` と `unanswered` が ceil(n × `count` / `of`)（24 問で 6、64 問で 16）、`samePosition` が L(n)（24 問で 13、64 問で 14）です。
    - `rapid.count` は、時間切れでなく `rtMs` が `conditions.rapid.seconds` × 1000 より短い回答の数です（2999 ミリ秒は数え、3000 ミリ秒は数えない）。時間切れは `rtMs` がいくつでも数えません。
    - `unanswered.count` は時間切れの数です。`unanswered` が真なら `timedOut` も真です。
    - `samePosition.run` は、選択肢の画面の位置（`optionOrder(seed, itemId).indexOf(optionIndex)`）が同じだった最長の長さです。時間切れでランが切れます。
    - 画面は `patterns` の値を文言に入れ、規則を計算し直しません。
  - 結果の画面に出す注記とその順は、`claimNotes(outsideClaim)` が返します（`extended`、`timeout` か `unanswered`、`rapid`、`samePosition`、`retake`）。`unanswered` が真なら `timeout` は出しません。
  - `rtMs` は `useItemTimer` が記録する、問題を表示してから回答を確定するまでの時間です。タブが裏にある間も進み、`/test` を離れている間とページを閉じている間は止まります（[実施条件](./administration-conditions.md) の「回答時間（`rtMs`）の測り方」）。
  - これらの印は、ブラウザに保存したデータからブラウザの中で求めるもので、使う人が変えたり消したりできます。正答を公開しているのと同じく、参考として示すもので、改ざんを防ぐものではありません。
- **約 95% の性質の範囲**: モデルの上（3PL と同梱のパラメータが正しく、すべての問題に時間内に回答する）で、短縮版か通常版を最初から受けた結果についてのものです。確かめ方は、コミット済みの表について、両端と節点の間を含む固定の θ で、事前に決めた基準と照らすことです（`docs/reference/research-notes.md` の「EAP の縮みの補正（#38）」）。続きを受けた結果、時間切れのある結果、回答のパターンか再受検の規則に当たった結果は範囲の外です。

### 出題順（適応型）

- 長さを固定した適応型の出題（CAT）です（#44）。通常版は 64 問で、64 の構造のそれぞれから MD か PD のどちらか 1 問を出します。短縮版は同じ規則の最初の 24 問（`cat.shortItems`）で終わります。続きを受けると、25 問目からも同じ規則で選び、64 問で終わります。標準誤差による終了判定はありません。
- 規則は `src/core/irt/cat.ts` の一か所にあり、ブラウザのエンジン、補正表のジェネレーター、検証のシミュレーションが同じ関数を呼びます。どれも手順を作り直していません。
- **項目バンクの準備**（`makeCatBank(items, quadrature)`）: 問題を id の順（コード単位の順）に並べ、`source.template` で構造にまとめます。求積の格子の上の各問題の P と Q = 1 − P、求積の範囲を `INFO_STEP` = 0.01 刻みにした 801 点の情報量の表を先に求めます（約 0.8 MB）。
- **n 問に回答したあとの状態**: 事後の重み `w[g]` は `exp(−θ_g²/2)` から始め、回答を出した順に、その問題の P（正答）または Q（誤答）を掛けて、最大の重みで割ります。時間切れは誤答として扱います。
- **n 問目のあとの手順**（n は 0 から数えた回答の数。次の 1 問を選ぶ）:
  1. θ̂ₙ = Σ w_g·θ_g / Σ w_g。
  2. `l = round((θ̂ₙ − min)/INFO_STEP)` を表の範囲に収める。
  3. まだ出していない構造ごとに、2 問のうち表の `l` の値が大きいほうを候補にする（同じ値なら id の小さいほう）。
  4. 候補を表の値の大きい順（同じ値なら id の小さい順）に並べ、先頭の k′ = min(`topK`, 候補の数) 個を残す。
  5. `floor(rngFor(seed, "cat:" + n)() × k′)` 番目を出す。
- **性質**: 出題の道筋は（シード、回答の並び）だけで決まります。乱数の塩が回答の数なので、再読み込みしても同じ次の問題になります。同じシードと回答なら、通常版の最初の 24 問は短縮版と同じです。
- 無作為に選ぶのは、出題を多くの構造に散らすためです。正答は公開しているので、問題を秘密にする効果はありません。
- 最初の問題は、回答のない状態（θ̂ = 0 付近）で情報量の大きい上位 5 問から選ばれるので、易しい問題から始まるとは限りません。通常版の終わりには、推定値に合いにくい残りの構造が出ます。
- 最後の採点は変わりません。`estimateEap` が id の順に合計し、`correctEstimate` がその版の表で補正します。
- `nextItemId(data, seed, mode, responses)`（`src/core/session/engine.ts`）は、保存した回答を出した順に再生して規則を呼びます。準備した項目バンクは `data.items` ごとに `WeakMap` で使い回します。新しい保存項目はありません。
- 規則のどこかを変えたら `CAT_RULE_VERSION` を上げ、補正表を作り直します（「`correction.v1.json`」）。
- 選択肢の表示順は `(seed, itemId)` から導きます。

### 時間

- 1 問あたり 30 秒です（ds-001 の較正の条件に合わせています）。時間切れは `timedOut` として記録し、不正解として採点します。`/start` で事前に知らせます。
- 経過 25 秒（`warningSeconds`）で、文字の警告（色だけに頼らない）を表示し、スクリーンリーダーに 1 回だけ「残り 5 秒です」と伝えます。読み上げはこの 1 回だけです。警告の文の場所は最初から空けておき（`visibility` で隠し、読み上げの対象からも外す）、表示しても行列の図と選択肢の位置が動かないようにします（#45）。
- **所要時間**: 本番は最大で、通常版が 64 問 × 30 秒 = 32 分、短縮版が 24 問 × 30 秒 = 12 分です。トップと `/start` の表示はこの上限を `maxFormMinutes(data, mode)`（`src/core/session/engine.ts`）で、続きの残り時間は `maxMinutes(data, 残りの問題数)` で計算し、数値を文言に直接書きません。途中に休憩はありません（短縮版のあとに続きを受ける場合は、その間に間が空きえます）。
- 経過時間は 2 秒ごと、`pagehide` のとき、`/test` から別の画面に移ったときに保存し、再開時はそこから続けます。再読み込みで取り戻せる時間は最大 2 秒です（1 問あたり約 15 回の書き込み）。
- 回答の確定時にも経過時間を確かめ、制限時間に達していれば時間切れとして記録します。
- **経過時間は戻らない**: `useItemTimer` は、セッションの `currentElapsedMs` が自分の経過時間より大きくなったら、その値に合わせます（小さい値には合わせません）。`commitSession` は、下の「複数のタブ」の検査をすべて通ったあとで、保存済みのセッションが同じセッションで、版（`mode`）、回答数、表示中の問題（`currentItemId`）も同じなら、保存済みと新しい値の大きいほうを書きます（`peekSession` が `mode`、`currentItemId` と `currentElapsedMs` を返します）。経過時間は 1 つの問題のものなので、表示中の問題が違えば引き継ぎません。終了した短縮版と、続きを始めた直後の状態は回答数が同じでも問題が違うので、版も比べます。同じ問題を開いた 2 つのタブは大きいほうの値にそろい、再読み込みもその値から始まります。
- **既知の制限（時計が止まる場合）**: タブを閉じている間と、ブラウザの戻る操作やアドレスの入力で `/test` 以外の画面に移っている間は時計が止まります（受検中のヘッダーとフッターにはほかの画面へのリンクを置きません）。再開すると残り時間は離れた時点の値から続くので、時間の条件は厳密にはそろいません。制限時間が 30 秒なので、この影響は相対的に大きくなります。
- **複数のタブ**: セッションは `storage` イベントでタブ間に同期します。別のタブで削除されたセッション、別のセッションに置き換えられたセッション、別のタブで先に進んだセッションへの書き込みは拒否し、保存済みの状態を読み直します（`stale`）。
  - 同じセッションかどうかはシードと `dataVersion` で見ます（続きを受けても同じセッションなので、選んだ年齢層は残ります）。
  - 進み具合は、このタブが最後に書いた（または読んだ）状態の版・状態（`status`）・回答数・回答の道筋の鍵（`pathKey`）・表示中の問題（`currentItemId`）（`storedHeadRef`）と、保存されている状態の同じ 5 つを比べます。どれかが違えば、別のタブが書いたものとして拒否します。続きを始めても回答数は変わらず、適応型の出題では回答数が同じでも別の道筋（別の問題）になりうるので、回答数だけでは見分けられないためです。
  - `pathKey` は、回答の `itemId`・`optionIndex`・`timedOut` の並びに対する 64 ビットの FNV-1a です（`src/core/session/storage.ts`）。同じ問題での時間切れと誤答は次の問題が同じでも別の履歴（`outsideClaim` が違う）なので、鍵も違います。`peekSession` が計算する回答の数は、保存の形の上限（`MAX_STORED_RESPONSES`）で抑えられます。
  - `peekSession` が返す値は形だけを確かめたもので、項目バンクとは照らしていません。そのため参考にだけ使います。このタブが最後に書いた（または読んだ）状態と違えば `stale` にして、`loadSession`（`checkAgainstBank` を通る）で読み直します。経過時間（上の規則で上限をかけたもの）のほかは、どの値もセッションに写しません。
  - 書こうとする状態がこのタブの状態より遅れているとき（回答数が少ない、または通常版から短縮版に戻る）も拒否します。書こうとする状態の回答が、このタブの状態の回答で始まらないとき（同じ位置で `itemId`・`optionIndex`・`timedOut` のどれかが違う）も拒否します。書き込みに失敗したタブがメモリの中で問題 Y に進んだあと、回答数が同じで問題 X の別のタブの状態を取り込み、問題 Y の古いタイマーが外れるときの保存で Y の道筋を書き戻す、という場合をこれで防ぎます。
  - 結果（終了したセッション）を途中の状態に戻す書き込みは、そのタブの結果が期限切れなら拒否します。続きの書き込みに失敗して、メモリは続きの状態、保存は結果のままになっているときも、保存されている結果が期限切れなら、続きの途中でも最後の問題で終えたときでも同じく拒否します。保存を読み直し、期限切れの結果はそこで消えます。別のタブがすでに続きを始めていれば、その状態を取り込みます。期限切れが理由で消えたときは `resultExpired` を立て、トップに `notice.resultExpired` を示します。
  - 書き込みに失敗したときは、メモリの中のセッションだけを進め（`failed`）、`storedHeadRef` は保存に残っている状態のままにします。次の書き込みはそれと比べるので、ストレージが戻れば進んだ状態を保存します。
  - 本番の画面で回答や時間切れが `stale` になると、その問題のタイマーはすでに止まっているので、読み直した状態の問題を新しいタイマーで表示し直します。読み直した状態が、拒否された書き込みの前と同じ進み具合（版、シード、状態、回答の `itemId`・`optionIndex`・`timedOut` の並び、表示中の問題）なら、新しいタイマーは止まったタイマーの経過時間と保存の経過時間の大きいほうから始めます。別のタブが同じ履歴を経過時間 0 で書いていても、その問題の制限時間が最初からやり直しにならないようにするためです（時間切れが拒否されたときは、次の刻みでまた時間切れになります）。進み具合が違えば、保存の経過時間から始めます。

| 状況 | 結果 |
|---|---|
| 結果の保存期間内に続きを押す | `saved`。`/test` に移る |
| 保存期間を過ぎてから続きを押す（タブを開いたままだった） | `stale`。保存してある結果を消し、ガードで `/` に戻り、`notice.resultExpired` を示す |
| 別のタブが続きを始めたあと、このタブが終了した短縮版の状態を書く | `stale`。別のタブの状態を読み直す |
| 二つのタブで続きを押す | 後のほうが `stale` になり、先のほうの状態を取り込む |
| `/result` のタブが `storage` イベントを受ける | 読み直し、ガードで `/test` に移る |
| 書き込みが失敗する状態で続きを押す | `failed`。メモリの中で続きを始め、`/test` に移る |
| 書き込みに失敗してメモリの中で問題 Y に進んだあと、回答数が同じで問題 X の別のタブの状態を取り込む | 問題 Y のタイマーが外れるときの保存は `stale`。保存は X の道筋のまま |
| 同じ問題で、このタブは時間切れ、別のタブは誤答を記録する | 道筋の鍵が違うので、後からのこのタブの書き込みは `stale` |
| 保存が、回答数は同じで `currentItemId` が違う形の正しい状態に書き換えられる | `stale`。読み直しで `loadSession` が破棄し、経過時間は引き継がない |
- 3 秒未満の回答も通常どおり採点します。除くと難しい問題を飛ばすことが有利になるためです（較正の条件との違いです）。

### 反応時間

- 1 問ごとに記録し、結果の詳細画面に中央値を採点外の参考値として示します。
- 採点に使わない理由は、端末と入力の遅延に差があること、較正済みの反応時間モデルがないこと、速さと正確さのトレードオフが推定を乱すことです。
- **例外（心的回転課題、#13）**: 心的回転課題は、ブロックの制限時間までに答えた分だけを得点にします。元の研究とその基準集団が時間を区切って測ったもので、項目パラメータも基準も、時間内に解けた量で推定しているためです。その場合も、反応時間そのもの（試行ごとの時間の長さ）は採点に使わず、時間は制限時間の内か外かを決めるのと、中断の印（短すぎる間隔）にだけ使います。端末と入力の遅延の差は値を変えるので、開始前の確認、結果、結果の詳細でそう示します（`mrot.start.notice.device`、`mrot.result.device`、`mrot.details.device`）。説明は `/sources` の `mrot.method.timeCounts` です。図形の課題の `method.notScored` は変えません。
- **例外（符号置換課題、#13）**: 符号置換課題は、制限時間までに正しく答えた数を得点にします。元の研究とその基準が 90 秒で正しく答えた数で測ったもので、速さが得点そのものになります。回答ごとの時間は、制限時間の内か外かを決めるのと、中断の印（短すぎる間隔）にだけ使います。端末と入力の差が値を変えることは、開始前の確認、結果、結果の詳細で示します（`scode.start.notice.device`、`scode.result.device`、`scode.details.device`）。説明は `/sources` の `scode.method.timeCounts` です。

### 結果の表示

- 名称は「NORYTHIA Gf θ（暫定）」です。示す θ は補正した θ\* で、符号付きの小数 2 桁で示し、区間と、測定の版と回答した問題数を添えます。θ と区間の端が表の端に当たるときは「以上」「以下」の形で示します。区間のラベルは、範囲の内の結果では「約 95% 区間」、範囲の外の結果では「目安の区間」です。
- 補正前の EAP は結果の詳細の θ の節にだけ、補正した θ と並べて示します。
- あわせて、基準にした集団についての 1 行（`result.referenceNote`）を示します。項目パラメータはオンラインで募集した米国の成人による較正から近似として当てはめたもので、NORYTHIA の問題での同等性は確かめておらず、尺度も標準化していないことを書きます。
- バンドや区切り値は示しません。借りた尺度の上の区切り値は、書かれていない母集団の範囲として読まれてしまうためです。
- θ の次に、既定の基準の推定 IQ（参考値）を、基準の名前を添えて区間つきで示します。日本語の表示で日本の成人を基準にしたときは、推定偏差値（参考値）も同じように示します（「ルートと UX フロー」の節の `/result`）。
- 較正標本の上での位置を θ から直接換算した値（平均と標準偏差を決めて θ を伸ばしただけの値）は、3 つ目の数として誤って読まれやすいので示しません。
- パーセンタイルは表示しません。知能指数という名前も表示しない。
- 丸めは表示のときだけ行います。

### 測定の精度

次の表は、64 の構造のそれぞれで MD と PD のうち真の θ で情報量の大きいほうを足した Σ max(I_md, I_pd) と、それから求めた SE（`1/√(1 + Σ)`、事前分布 N(0,1) の情報量 1 を含む）です。どちらの問題を出すかを真の θ で決めた場合の上限（オラクルの上限）で、推定値で選ぶ出荷の規則はこれに届きません。実際の精度は、出荷の規則での `npm run sim:correction` の結果だけから引きます（`docs/reference/research-notes.md` の「適応型の出題（#44）」）。`tools/items/generate.test.ts` が、情報量を `P′²/(P·Q)` の数値微分で計算し直し、Σ をこの値に固定しています。パラメータを意図して変えたときは更新します。

| θ | Σ max(I_md, I_pd) | SE の下限 |
|---|---|---|
| −2 | 4.205062 | 0.438 |
| 0 | 13.797515 | 0.260 |
| 2 | 9.432270 | 0.310 |

結果に示す、補正した θ\* とその区間の値は、出荷の規則での `npm run sim:correction -- --record` の記録（`tools/correction/precision-record.json`。丸める前の値）から引いた次のとおりです（表とは別のシードで θ を固定して 20,000 回ずつ。手順は `docs/reference/research-notes.md` の「適応型の出題（#44）」、今のバンクでの値は「ずれの大きい 5 単位の再推定（#51）」の「今の値」）。被覆率は、開いた端がその先をすべて含むとして数えます。

| 版 | 問題数 | 最大時間 | θ* の平均の偏り（θ = −2 / −1 / 0 / 1 / 2） | 被覆率（θ = −2 / 0 / 2） | 平均の幅（θ = −2 / 0 / 2、有限の区間） | 下が開く割合（θ = −2） |
|---|---|---|---|---|---|---|
| 短縮版 | 24 | 12 分 | −0.098 / −0.002 / −0.005 / 0.008 / 0.029 | 0.963 / 0.971 / 0.970 | 2.34 / 1.71 / 2.01 | 0.527 |
| 通常版 | 64 | 32 分 | −0.079 / −0.007 / −0.001 / 0.003 / 0.015 | 0.967 / 0.981 / 0.975 | 2.07 / 1.20 / 1.50 | 0.424 |

- 被覆率は、両版とも検証したすべての θ（−4〜4 の 23 点）で 0.95 以上です。そのかわり、区間は左右で幅が違い、表の両端の近くでは片側が開くことが多くなります。
- θ ~ N(0,1) での周辺信頼性は、誤差分散の形（1 − E[(推定値 − θ)²]/Var(θ)）で、補正した θ\* が通常版 0.894・短縮版 0.809、EAP が 0.913・0.851 です。二乗相関 corr(推定値, θ)² は θ\* で 0.907・0.846 です。θ\* の RMSE は 0.327・0.436 です。縮みを戻すと推定値のばらつきが増えるので、誤差分散の形は下がります。
- 出題の規則を変えるときは、事前に決めた精度の基準（#38 の固定の形式の θ\* の信頼性 0.859・0.583 と RMSE 0.376・0.645 を比べる元にする）を `sim:correction` が確かめます（`docs/reference/research-notes.md` の「適応型の出題（#44）」の「精度の基準」）。
- どの値も、項目パラメータが正しく、回答が 3PL に従い、時間内にすべての問題に回答するという仮定の上のものです。CAT は識別力が大きく見積もられた問題を選びやすいので、実際の精度はこれより低い見込みです。
- 固定の形式だったときの値（#28 と #38）は、`docs/reference/research-notes.md` の「短縮版の精度（#28）」と「EAP の縮みの補正（#38）」に記録として残しています。

### 既知の制限

- **同等性を確かめていない**: パラメータは元の問題（別の図形）の較正値で、NORYTHIA の描画に近似として当てはめています。同じ構造でも図形の違いで困難度は変わりえます。問題と正答は公開されています。
- **MD と PD の作り方は近似**: NORYTHIA の誤答の作り方は論文の説明を読んだ解釈で、元の問題の作り方とは違いうるものです（`docs/reference/research-notes.md`）。
- **標準化していない**: θ は ds-001 の較正尺度の上の値で、母集団との比較ではありません。基準集団ごとの推定値は、公開データをつないだ推定で、その集団の標本で測った基準ではありません。仮定と限界は `docs/reference/research-notes.md` にあります。
- **推定値の区間は広い**: 推定のつながりの不確かさ（特に基準ごとの見込み幅 δ）を含めるので、区間は 10 点を大きく超える幅になります。狭く見せるために削りません。
- **長さ**: 通常版は 64 問で最大 32 分、休憩はありません。途中でやめると結果は出ません。短縮版は 24 問で最大 12 分ですが、区間は広くなります。
- **縮みの補正の前提**: EAP の縮みは版ごとの表で補正しますが、表は項目パラメータと 3PL が正しいことを前提にしています。どちらの版の表も、人によって違う問題の組についての平均で、組ごとの被覆率は保証しません。表の両端の近くでは m がほぼ平らなので θ\* の偏りが残り、偶然の水準に近い結果は「以下」の形で示されることが多くなります（「測定の精度」）。
- **区間の端は節点にそろう**: 区間の端は表の節点（0.1 刻み）に外向きにそろえるので、正確な逆転より各端が最大 0.1 広くなります。節点の間の θ でも被覆率を保つためです。
- **時間切れ**: 表は時間切れがないことを前提にしています。時間切れの問題（誤答として採点）が一つでもある結果は約 95% の性質の範囲の外で、区間を「目安の区間」と示し、結果の画面と結果の詳細でそのことを書きます。
- **続きを受けた結果**: 短縮版と残りの問題の間に間を空けられるので、通しで受けた場合と条件が完全には同じではありません。また、続けるかどうかを短縮版の結果を見てから選ぶので、選ばれた結果の区間は約 95% の性質の範囲の外です。区間を「目安の区間」と示し、結果の画面と結果の詳細でそのことを書きます。
- **適応型の出題の精度はモデルの上の値**: CAT は識別力が大きく見積もられた問題を選びやすいので、パラメータが近似である以上、実際の精度の向上はシミュレーションより小さい見込みです。構造どうしが規則を共有することによる局所独立の崩れも扱っていません。
- **正答は公開されている**: 出題の規則と正答が公開されているので、出題の道筋は意図して作れます。上位 `topK` 問からの無作為の選択は、問題を秘密にしません。
- **通常版の終わり**: 通常版は 64 構造をすべて使うので、終わりのほうでは推定値に合いにくい残りの構造の問題が出ます。
- パラメータが近似なので、θ の意味は緩やかなものにとどまります。
- `Math.exp` の最終桁はブラウザごとに異なりうるため、ブラウザ間でビット単位に同じ θ になることは保証しません。出題の規則の僅差の判断が入れ替わると、そのブラウザでは保存した途中のセッションが `mismatch` として破棄されえます。同梱の項目バンクで測った判断の余裕と、確かめていないエンジン（Firefox と Safari）は `docs/reference/research-notes.md` の「僅差の検査」にあります。

## 7. 保存、プライバシー、セキュリティ

### 保存するもの（localStorage だけ）

| キー | 内容 |
|---|---|
| `norythia.session.v1` | `{schemaVersion, dataVersion, seed, consent, status, mode, extended, updatedAt, responses[{itemId, optionIndex, correct, rtMs, timedOut}], currentItemId, currentElapsedMs, retake, completedDay}`。`mode` は `"standard"` か `"short"`、`extended` は短縮版から続きを受けたかどうか、`retake` は始めたときに期間内の完了日の記録があったかどうか、`completedDay` はこのセッションが最初に終わった UTC の日の番号（終わる前は `null`） |
| `norythia.prefs.v1` | `{locale}` |
| `norythia.history.v1` | 完了日の記録 `{schemaVersion: 1, last: {day, mode}}`。最後に終えた検査の UTC の日の番号と版だけで、時刻、回答、結果は持ちません（[実施条件](./administration-conditions.md) の「完了日の記録」） |
| `norythia.session.<id>.v1` | あとから足す課題 `<id>` のセッション。今は対称スパン課題の `norythia.session.symmetry-span.v1`（形は「対称スパン課題のセッションと画面」）、心的回転課題の `norythia.session.mental-rotation.v1`（形は「心的回転課題のセッションと画面」）、符号置換課題の `norythia.session.symbol-coding.v1`（形は「符号置換課題のセッションと画面」）、語彙の課題の `norythia.session.vocabulary.v1`（形は「語彙の課題のセッションと画面」） |
| `norythia.history.<id>.v1` | あとから足す課題 `<id>` の完了日の記録。形は上と同じで、`mode` はその課題の `forms` のどれか |

- キーは課題ごとです（`sessionKey(id)`・`historyKey(id)`、`src/core/battery/keys.ts`）。図形の課題（`matrix`）は例外として今の `norythia.session.v1` と `norythia.history.v1` を使い、`norythia.session.matrix.v1` の形は使いません。言語の設定は共通です。知っているキーは、言語の設定と、登録した課題ごとに 2 つです（今は 11 個）。
- **セッションの共通の形**: フレームが `baseSessionEntries(schemaVersion)` として `schemaVersion`（その課題の値）、`dataVersion`（64 文字まで）、`seed`、`consent: true`、`status`、有限の `updatedAt`、`retake`、`completedDay`（`null` か 0 以上の整数）を持ちます。課題は自分の項目を足すだけで、共通の項目を省いたり別のスキーマに替えたりすると `buildRegistry` が例外を投げます。項目の順だけは課題が決めるので、図形の課題は今の順のままで、読み込みと保存のバイト列は変わりません。全体は厳密なオブジェクトにします。
- **長さの上限**: `peek`・読み込み・起動時の削除では、パースの前に保存された文字列の長さを確かめ、上限（セッションは `MAX_STORED_SESSION_LENGTH` = 1,048,576 文字、完了日の記録は `MAX_STORED_HISTORY_LENGTH` = 1,024 文字）を超えたものは形が合わないもの（`invalid`）として扱います。セッションの上限は、図形の課題のスキーマが受け付ける最大のセッション（1024 件の回答、64 文字の id、`MAX_STORED_DATA_VERSION_LENGTH` = 64 文字の `dataVersion`、すべての数が最長の JSON の形）より上にあり、テストで固定しています。`dataVersion` の上限はフレームの共通の項目にあり、どの課題のセッションにも掛かります。同じ上限（`MAX_DATA_VERSION_LENGTH`、`src/core/data/schemas.ts`）をデータのファイルの読み込みにも掛けるので、読み込めた版のセッションが保存のあとで読めなくなることはありません。配列と文字列の上限は、今までどおり課題のスキーマが決めます。

- 結果は保存した回答から毎回計算し直します。結果そのものは保存しません。
- 回答も結果もサーバーには送りません。
- 結果の画面で選んだ年齢層（`useAppState()` の `ageGroupId`・`setAgeGroupId`）と、結果の詳細で選んだ基準はメモリの中だけに置き、保存も送信もしません。
- `retake` と `completedDay` はどちらも必須で、`SessionSchema` は厳密です。どちらかのないセッションは、`dataVersion` が今の版でも `invalid` として破棄し、値を補いません。
- **再受検の印**: `beginSession` だけが立てます。始める前に `recentCompletion(now)` で完了日の記録を読み、呼び出し側が渡した値にかかわらず `retake` をその結果にします。続きを受けても（`extendSession`）変わりません。保存から読み込んだセッション（起動時と `storage` イベント）は、保存されている値をそのまま使います。
- **完了日の記録を書く**: `commitSession` で、`reopensExpired` と `stale` の確認を通ったあと、メモリの中のセッションが途中で `next` が終了のときだけです。`next.completedDay` が `null` ならその日の番号を入れ（一度入れた値は変えません）、`recordCompletion(completedDay, next.mode, now)` を呼びます。セッションの保存が失敗しても書き、記録の書き込みが失敗しても `commitSession` の結果は変わりません。`recordCompletion` は、保存されている正しい記録の日のほうが後なら書きません。

### 保存期間

- 終了していないセッションは、`updatedAt` から 24 時間で期限切れです（`SESSION_TTL_MS`）。
- 終了したセッション（結果）は 1 時間で期限切れです（`RESULT_TTL_MS`）。
- `updatedAt` が未来の時刻になっているセッションは期限切れとして扱います。
- 完了日の記録は、today = floor(今の時刻のミリ秒 / 86,400,000) として、0 ≤ today − `day` ≤ `RETAKE_DAYS`（90）の間だけ残し、期間内に終えた検査として扱います。today − `day` > `RETAKE_DAYS` のとき、`day` が today より後のとき、形が正しくないときは削除します。日だけを持つので、記録は `day` + 91 日目の始まりの UTC の午前 0 時に消えます。終えた時刻から 90 日を過ぎてから 91 日までの間で、90 日より前には消えません。期間内にもう一度終えると、記録は新しい日に置き換わり、期間はそこから数え直します。
- セッションと結果の保存期間は `/privacy` にだけ書きます（`SESSION_TTL_MS` と `RESULT_TTL_MS` から計算して表示します）。`/result` には書きません。完了日の記録の期間（`RETAKE_DAYS`）は規則の一部なので、`/privacy`（`privacy.storage.retake`）のほか、結果の詳細の再受検の注記（`details.interval.retake`）と `/sources`（`method.conditions`）にも、`RETAKE_DAYS` から埋めて示します。
- 短縮版の続きを受けられるのも、その結果が残っている間だけです。続きを始めると `updatedAt` が更新され、以後は途中のセッションとして 24 時間の期限になります。期限を過ぎた結果を、開いたままのタブから続けることはできません（期限切れの結果を途中のセッションとして書き戻すと、回答をさらに 24 時間残すことになるため）。

### 起動時の削除

- `main.tsx` が最初の描画の前に `purgeExpired(now, tests)`（登録した課題を渡す）を実行します。登録した課題のキーには、長さの上限、セッションの期限、その課題の完了日の記録の形を当てます。
- 判定には、`status` と有限の `updatedAt` だけを見る外側の形（`EnvelopeSchema`）を使います。
  - 削除するもの: JSON として読めないもの、外側の形に合わないもの、期限切れのもの。
  - 残すもの: 期限内で、外側の形には合うが全体の形（`SessionSchema`）に合わないもの（たとえば `mode` のない、前の版のセッション）。データの読み込みのあとで `loadSession` が `invalid` として破棄し、通知を出します。
- 完了日の記録（`norythia.history.v1`）は、形（`HistorySchema`。厳密）に合わないもの、`day` が今日より後のもの、今日 − `day` が `RETAKE_DAYS` を超えるものを削除します。
- `norythia.(session|history).<id>.v1` の形で、登録していない課題のキーは、次のすべてを満たすときだけ残します。新しいビルドのデータを、このビルド以降は消さないためです。
  - id が id の形（32 文字以内）に合い、登録した id でない。
  - 値が長さの上限の内にある。
  - 緩い確認に通る。セッションは外側の形と期限、記録は今日から `RETAKE_DAYS` の内の整数の日。
- `norythia.session.matrix.v1` と `norythia.history.matrix.v1` は削除します（`matrix` は登録していて、今のキーを使うため）。
- そのほかの知らない `norythia.*` キーは、今までどおり削除します。`clearAll` は今までどおりすべてを消します。
- 前のビルド（このビルドより前の配信）が動くタブや、前のビルドに戻したときは、知らないキーをすべて削除するので、あとから足す課題のセッションと記録が消えます。図形の課題のデータは影響を受けません。このビルドが、最初の新しい課題より前に配信されていれば、この影響は終わります。

### 読み込み時の確認

データの読み込み後、`loadSession(now, data)` は次のいずれかに当たるセッションを、通知を出したうえで破棄します。

- 形が合わない（`invalid`）。`SessionSchema` は大きさの上限も持つので、上限を超えたものは再生にもハッシュにも届きません。
  - `responses` は最大 `MAX_STORED_RESPONSES` = 1024 件、`itemId` と `currentItemId` は最大 64 文字です。超えたものは `loadSession` が `invalid` として破棄し、`peekSession` は `null` を返します。
- 項目バンクと合わない（`mismatch`、`checkAgainstBank`）。次の順に確かめ、規則の再生は最後です。
  1. `dataVersion` が一致する（項目バンクを入れ替えたときの古いセッションと結果は、これで破棄されます）。
  2. `seed` が 0 以上 0xFFFFFFFF 以下の整数。
  3. `currentElapsedMs` が有限の非負の数で、制限時間を超えていない。
  4. `extended` が真なら、版が通常版で、回答数が短縮版の問題数以上。
  5. 回答数が版の問題数（`formLength(data, session.mode)`）以下。
  6. どの回答も、`itemId` が項目バンクにあり、`rtMs` が有限の非負の数で、`timedOut`・`optionIndex`（0〜3）・`correct` が食い違わず、同じ構造が二度現れない。
  7. 規則の再生（例外は `mismatch`）: i 番目の回答が、0〜i − 1 番目の回答のあとに規則が選ぶ問題である。
  8. 終了したセッションはすべての回答があり `currentItemId` が `null`、途中のセッションは `currentItemId` が規則の次の問題である。
- 再生は（シード、版、回答）だけによります。`extended` は再生に入らず、手順 4 だけで確かめます。`extended` が偽の通常版と真の通常版は同じように再生されます。

### 保存の失敗

- ストレージの呼び出しはすべて try/catch で包みます。
- 読み込みで例外が出たら `loadSession` は `null` を返します。
- `saveSession` は例外を投げず、失敗したら `false` を返します。課題画面は「このブラウザでは進捗を保存できません」という通知を 1 回だけ表示し、受検は続けられます。
- 結果の画面で続きを押したときに書き込みが失敗しても、メモリの中で続きを始めて `/test` に移ります（`/start` や課題画面と同じ扱い）。保存できるようになれば、次の書き込みで続きの状態を保存します。

### 削除の操作

- 「保存データを削除」は 3 か所にあります。`/privacy`（`deleteAll`。メモリの中のセッションも消します）、受検中のフッター（`deleteAll` のあと `/` へ移します。「受検中のフレーム」）、読み込みエラーの画面（`clearAll`。この状態ではメモリの中にセッションがありません）です。
- 読み込みエラーの画面に置くのは、アプリを読み込めず `/privacy` を表示できないときにも、保存データを消せるようにするためです。
- どちらの「保存データを削除」も `norythia.*` のすべてのキーを消すので、完了日の記録も消します。
- トップの「破棄」（`discardSession`）は途中のセッションだけを消し、完了日の記録は残します。トップの画面（`top.resume.body`）と `/privacy` にそう書きます。
- 受検中でないときのフッターと `/result` には削除の操作を置きません。
- データの読み込み中は削除の操作を出しません。この状態は、アプリの表示か読み込みエラーの画面のどちらかで終わります。

### サーバーに送信しないことの表明

- 「回答と結果はブラウザ内で処理され、サーバーに送信されない」ことは、トップ（`top.intro`）、`/start`（`start.notice.local`）、`/privacy`（`privacy.local.body`）に書きます。

### 正直に書いておく制限

- 期限切れの削除は、サイトを開いたときにしか動きません。二度とサイトを開かないブラウザでは、データがディスクに残り続けます。`/privacy` では、期限切れのデータは次にこのサイトを開いたときに削除されることを書き、サイトを再び開かなければデータが残り続けることはこの資料に書きます。

### ホスティングのログ

- サイトは Firebase Hosting で配信します。ホスティング事業者は、IP アドレスを含む通常のアクセスログを受け取ります。
- NORYTHIA 自身はアクセス解析を入れず、回答や結果をログに送りません。
- `/privacy` でこのことを知らせます。

### HTTP ヘッダー（`firebase.json`）

- `public: "dist"`、`!/assets/**`（`/assets/` の下を除くすべてのパス）を `/index.html` にリライトします（#74）。リライトはファイルがないときにだけ当たるので、なくなったチャンクは `index.html` ではなく 404 になり、画面の読み込みの失敗として扱えます。`/data/` の下はリライトのままで、ローダーが JSON でない応答を拒否します。`/assets`（末尾の `/` なし）、`/assetsfoo`、`/.well-known/x` のような点で始まる区切りはリライトされます（`tools/hosting.test.ts` が minimatch で評価して確かめます。Firebase 自身の読み方はデプロイ後の確認が正です）。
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
- **既知の制限**: `/assets/**` のヘッダーの規則は、ないファイルにも当たります。そのため、なくなったチャンクの 404 にも `immutable` の長いキャッシュが付くことがあります。問題になるのは、同じハッシュの名前がまた現れるとき（ロールバックのあとなど）だけです。リライトしていたときの `index.html` の応答も同じ条件でした。デプロイ後に確かめ、付いていたら制限として受け入れます（所有者の決定、2026-12-10）。
- 課題の画面とカタログのチャンクは同じオリジンの `import()` で読み込み、`script-src 'self'` で許されます。前もって読み込むための `<link rel="modulepreload">` と `<link rel="stylesheet">` は Vite の補助関数が DOM で足すもので、インラインのスクリプトとスタイルはありません。ビルドした `index.html` にインラインのスクリプトとスタイルがないことは `npm run check:build` が確かめます。

## 8. 共有と OGP

### 共有

- `buildShareText` は `"{line}\n{url} #NORYTHIA"` を作ります。任意で 2 行目（推定値の行）を受け取ります。
- 1 行目（`result.share.line`・`result.share.lineWithTheta`）には、θ の有無にかかわらず版と問題数を入れます（`{version}`・`{count}`）。文面はくだけた調子にします（#46）。例: 「NORYTHIA で図形の推理に挑戦してみた（短縮版・24 問）。」、英語は "Tried the NORYTHIA figural reasoning challenge (Short, 24 items)."。ほかの 3 つの課題の 1 行目も同じ調子にそろえます。
- 「θ を含める」チェックボックスは初期状態でオフです。
- 二つ目のチェックボックス（`norm.share.include`、「推定 IQ（参考値・{reference}基準）を含める」）は初期状態でオンで、`norm.share.line` を次の行に加えます。チェックボックスと文面のテキストエリアは投稿の前に見える位置に置き、利用者は中身を確かめてから外せます。
- ほかの課題の推定値のチェックボックスも初期状態でオンです（#46）。
- `norm.share.line` の文面: 推定 IQ（参考値・{reference}基準）: {iq}（約 95% 区間 {lo}〜{hi}）
- 範囲の外の結果（続きを受けた結果と時間切れのある結果）では `norm.share.line.outside` を使います: 推定 IQ（参考値・{reference}基準）: {iq}（目安の区間 {lo}〜{hi}）
- 1 行目の `{theta}` は補正した θ で、表の端に当たるときは「以上」「以下」の形です（`formatThetaBound`）。英語で θ と推定値の行がどちらも端の形になっても重みの上限に収まるように、英語の 1 行目は短くしています（`share.test.ts` が最長の形で確かめます）。
  - この行は、結果の画面の既定の基準を使い、年齢層を選んでいても常にその基準の全体（`groupFor(reference, null)`）の値を使います。年齢の範囲は入れません。年齢層を持つ基準では、そのことをチェックボックスの横に `norm.share.scope` で示します。
  - 外に出る文なので、基準の名前を入れた形、その値、区間の三つを必ず含めます。「保証はありません」の文は置かず、前提と限界は「参考値」の語、区間、文に付くサイトの URL で伝えます（#46）。表示の上限と下限に当たる端は「55 以下〜145 以上」のような上限と下限の形で書き、文言の検査もこの形を区間の端として受け付けます。
  - θ と推定値の両方を含め、値が最も長いときでも、両方の版の名前と問題数で文字数の上限に収まることをテストします。
- 投稿の文は、表示している言語のカタログで作ります。
- 共有の画像（#47。4 つの課題とも）:
  - 結果の画面の共有の節に、画像の見本と「画像を保存」を置きます。ファイル付きの Web Share が使える環境（`navigator.canShare({ files })`。主にスマートフォン）では「画像と文を共有」も置き、`navigator.share({ files: [png], text })` で画像と投稿の文をほかのアプリに渡します。共有の画面を閉じただけのとき（`AbortError`）は何も示さず、ほかの失敗では保存して添付するよう示します。
  - 画像は 1200×675 の PNG で、ブラウザの canvas で描き、データ URL にします（CSP の `img-src 'self' data:` の範囲で、外部にも同じオリジンにも何も送りません）。保存は `<a download>` のデータ URL で、ファイル名は `norythia-result.png` です。X の投稿画面は URL から画像を添付できないので、保存した画像を投稿画面で添付するよう、ボタンの下に短く示します。
  - 画像の中身は投稿の文と同じチェックボックスに従います。推定値をオンにすると、結果の画面と同じ名前を入れた形の見出し、値、区間の文と、表示の範囲の上の数直線を描き、θ（符号置換課題は Gs z）をオンにするとその行を足します。推定値がないときは θ を大きく示します。結果の画面のほかの値は入れません。文面を編集しても画像は変わりません。
  - 試験的な課題では、推定値の行と一緒に投稿の文と同じ注記（基準の限界、比べられないこと、回答の印、試験的であること）を画像にも書き、上限のない画像では省きません。θ も文字数の都合で外しません。
  - 描く内容は `src/core/share/card.ts`（DOM なし）で決め、各課題の `cardFor` と `src/screens/shareCard.ts` が結果の画面の文言から組み立てます。描画は `src/components/share/drawCard.ts`、ボタンと見本は `ShareImage.tsx` です。色は `--card-*`（両テーマで同じ）を読みます。
- 文面はテキストエリアで編集できます。文字数は重み付きで数え（CJK は 2、URL は 23）、280 を超えると投稿ボタンを無効にします。
- `buildIntentUrl` は `https://x.com/intent/tweet?text=` に `encodeURIComponent(text)` をつなげて返します。文面は `text` パラメータ 1 つにまとめるので、編集した内容がそのまま投稿されます。
- リンクは `<a target="_blank" rel="noopener noreferrer">` です。
- サイトの URL は `src/config.ts` の定数 `SITE_URL` 1 つだけです。値はカスタムドメイン `https://norythia.tk3.biz` です（Firebase プロジェクト `norythia-2453c`。既定のドメイン `https://norythia-2453c.web.app` でも同じ内容を配信します）。デプロイのジョブは、`SITE_URL` が期待する URL（環境 `production` の変数 `SITE_URL`、なければ `https://<FIREBASE_PROJECT_ID>.web.app`）と一致しない限りデプロイしません。

### OGP

- `index.html` に静的なメタタグを置きます: title、description、`og:title`、`og:description`、`og:url`（`SITE_URL` と同じ文字列。テストで一致を確認）、`twitter:card=summary`。
- description と `og:description` は同じ日本語の文で、今の位置づけを書きます: 流動性推理を測る成人向けの認知測定サービスであること、結果には表示の言語に応じて推定 IQ（参考値・日本の成人基準）または推定 IQ（参考値・米国の成人基準）を区間とともに示すこと、標準化と妥当性の検証は済んでおらず参考としての推定値であること、回答と結果はブラウザ内で処理され送信されないこと。
- メタ情報は一般的な説明文ではないので、基準の名前を入れた形で書き、数と目標は書きません。値を示す文としてブロック全体で検査し、二つが同じ文であること、名前を入れた二つの形と「区間」を含むこと、短い形と数字を含まないことをテストします。タイトルと `og:title` は変えません。
- **`og:image` は MVP では設定しません。** X は SVG のカードを表示せず、PNG はまだないためです。
- `public/og-image.svg` は、将来 PNG を作るための元データとして同梱します。
- **結果ごとのカード画像は作れません。** 静的な SPA ではクローラーに結果ごとのメタタグを返せないためです。共有されるカードは常にサイト共通のものです。

## 9. アクセシビリティ

- 選択肢はネイティブのラジオグループで、4 つを 1 行に並べ、狭い画面では 2×2 にします（図形の課題と練習では、縦の画面で 1 行、2 列で高さが 36rem 以上のときに右の列で 2×2。「図形の課題のレイアウト」）。矢印キーで移動でき、数字キー 1〜4（選択肢の数。ヒントの文言もデータから埋める）で選び、Enter で確定します。それ以外の数字キーは無視します。キー操作の案内は `(hover: hover) and (pointer: fine)` のときだけ表示します。キー操作そのものはどの端末でも受け付けます。
- 図形の課題と練習の見出しは進み具合（`test.progress`・`practice.progress`）で、次の問題でもフォーカスは見出しに移ります。そのとき見出しへのスクロールはせず、行列の上端が見える位置へ最小限だけ動かします（アニメーションなし）。練習で回答したあとの正しい選択肢は、色の枠に加えて文字の印（`practice.correctMark`）で示します。
- フォーカスは常に見えるようにし、タッチ対象は 44px 以上にします。
- 行列の図は `role="img"` で、ラベルには位置と進捗だけを入れます。選択肢のラベルは「選択肢 n」です。図形の言葉による説明は正答を漏らすか、課題を不正確に伝えてしまうため付けません。
- **制限**: 課題は視覚的なもので、スクリーンリーダーだけでは受検できません。`/start` とこの資料で明示します。
- **色だけに依存しない（WCAG 1.4.1）**: 色の違いは必ず塗りの違いを伴います（`tone` は `fill` から一意に決まる）。図形はテーマに関係なく固定の紙色と固定の配色で描くので、ダークモードでも刺激は同じです。テストで、すべての図形で `tone` が塗りから決まること、同じ色のまま 3 種の塗りの描画が互いに違うことを確認します。
- **時間制限（WCAG 2.2.1）**: 1 問ごとの制限は測定に不可欠な時間制限（例外）として扱います。終わる 5 秒前に文字の警告と 1 回の読み上げで知らせます。ただしタブを閉じたときや `/test` 以外の画面に移ったときに時計が止まるという制限があり、この主張は弱まります。
- `prefers-reduced-motion` を尊重し、動きはフォーカスと進捗の表示に限ります。
- **受検中のフレーム（#20）**: 削除の確認はネイティブのモーダルの `<dialog>` で、開いている間は後ろの画面を操作できず、課題のキーも受け付けません。キャンセルのあとは開いたボタンへ、そのボタンがなくなっていれば今の画面の見出しへフォーカスを戻します。削除を伝える `role="status"` の行は、削除が起こりうる間（受検中とダイアログを開いている間）だけ空で置くので、文が入ったときに読み上げられます。
- 狭い画面（幅 30rem 以下）では、`<main>` の余白、画面の部品の間、見出しの文字を小さくします。高さは `100vh` に続けて `100dvh` を書き、ブラウザのバーが出入りする端末でも見えている高さに合わせます。
- **読み込み中と読み込みの失敗（#74）**: 課題の画面を読み込む間は `role="status"` の行をすぐに空で置き、約 300 ms 後に「読み込んでいます。」を入れるので、読み上げられるのは待つときだけです。行の箱は高さを決めてあり、文が入ってもレイアウトは動きません。言語の切り替えでは、読み込み中のボタンに `aria-busy` を付け、読み込みが始まったときにヘッダーへ空の `role="status"` の行を置き、失敗したらそこに文を入れます。何もしていないときのヘッダーの DOM は変わりません。画面の読み込みの失敗と起動の失敗の画面は、どちらも見出しから始まる普通の画面で、ボタンとリンクで操作できます。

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
| `minimatch` | `firebase.json` の glob をテストで評価する（Hosting のオープンソースのサーバーが使う照合。#74） |

- Prettier は入れません。
- バージョンは導入時点の最新安定版を使い、`package-lock.json` で固定します。

## 11. テスト計画

`npm test`（Vitest）で実行します。主なテストは次のとおりです。パスは `src/` からの相対で、`tools/` で始まるものはリポジトリのルートからです。

| 対象 | テスト | 確認すること |
|---|---|---|
| IRT | `core/irt/model.test.ts` | 3PL の既知の確率値（下の漸近線が c、c = 0 で 2PL と一致）、極端な θ での `logP`・`logQ` の有限性と確率との一致、情報量の既知の値と数値微分との一致 |
| | `core/irt/eap.test.ts` | 事前分布だけの場合、対称性、正答数に対する単調性、回答順に依存しないこと、独立な Simpson 積分との照合（3PL を含む）と Stein の恒等式、固定の回答での θ と SE の値、区間とその範囲制限 |
| | `core/irt/rng.test.ts` | 固定シードでの乱数列 |
| データ | `core/data/schemas.test.ts` | 同梱の項目・練習・モデル・マニフェストがスキーマを満たすこと、不正なデータ（選択肢 8 つ、`c` の欠落と範囲外、`a ≤ 0`、範囲外の `b`、塗りと色の対応の崩れ、空の `license`、範囲外のコード・要素数・座標、`warningSeconds ≥ itemSeconds`、`bands` を持つ尺度）を拒否すること。尺度は fixture（`scaleFileFixture`）で、基準の id の重複、存在しない既定の基準、国と id の不一致、年齢層のない基準、片方だけの基準、見込み幅の内訳との一致、`meanSe ≥ allowance`、米国の基準と `chain.us` の一致とその余裕の境界を確かめる |
| | `core/data/load.test.ts` | HTML の応答、版の不一致、不正なファイル名、構造の数以上の `shortItems`（問題の数ではなく構造の数で数えること）と（`template`, `distractor`）の重複を拒否すること、マニフェストに `resultTexts` がないこと、補正表の版と問題数の不一致、版を変えずに項目の `b`・構造・`shortItems`・`topK`・規則の版を変えたときの `inputsHash` の不一致、表の値を 1 つ直したときの `tablesHash` の不一致、見込み幅のずれだけで表示の境界に届かない表を拒否すること（尺度は fixture） |
| | `core/irt/correction.test.ts` | FNV-1a の既知の値、`inputsHash` が項目の順に依存せず、パラメータ・id・構造・求積・`cat` の定数・規則の版で変わること、`tablesHash` が定数・節点・表の値で変わり、ハッシュ自身を含まないこと、コミット済みの表と一致すること |
| | `core/irt/cat.test.ts` | fixture の項目バンクで、通常版が各構造をちょうど 1 回使うこと（k′ が 4, 3, 2, 1 に減る最後まで）、選ぶ問題が並べた候補の先頭 k′ 個にあること、手順 n の乱数が `rngFor(seed, "cat:" + n)` であること、θ̂ がどの段階でも `estimateEap` と一致すること、短縮版が通常版の先頭であること、`topK = 1` と同点の扱い、異常系（範囲外の問題の番号と使った構造への回答、事後分布が消える回答、`truncateCatWalk` の範囲外と整数でない値、すべての構造を使ったあとの -1、NaN と ±∞ の θ̂ での表の行）。同梱の項目バンクで、道筋を固定したときのバンクであること（`PINNED_DATA_VERSION` と `PINNED_INPUTS_HASH`）、固定した 9 本の道筋（シード 0・1・4294967295 × 全問正答・全問誤答・交互）、最初の問題に上位 5 問がすべて現れること、300 本の受検での僅差の検査（相対 1e-9。5,000 本は `core/irt/cat.slow.test.ts`） |
| 生成 | `tools/items/dataset.test.ts` | `β/α` による困難度の変換、MD と PD の項目（構造 11 と 10）と `cloneMean(11, "pd")` の `a`・`b`・`cloneIds` の値 |
| | `tools/items/layout.test.ts` | footprint の割り当てと重なりの検出 |
| | `tools/items/generate.test.ts` | コミット済みのファイルと生成結果の一致、項目バンクの形（128 問、各構造に MD と PD が 1 問ずつ、同じ構造の 2 問は 8 マスが同じ、`c = 0.25`、`cloneIds`）、ライセンスの表示、構造コードどおりの変化、正答が 1 つだけであること、MD と PD の形、正答の位置の均等（種類ごとに各位置 16 回）、塗りから決まる色、練習問題、推定し直した 5 単位（#51）以外の 123 問が `cloneMean` と一致すること、5 単位の値が上書きのファイルから 4 つの手順で作った値と、別に求めた値の両方と一致し、`cloneMean` と違い、`cloneIds` が変わらないこと、オラクルの上限 Σ max(I_md, I_pd) の値 |
| | `tools/items/override.test.ts` | コミット済みの上書きのファイルを受け入れること、対象の外の id、載っていない単位、欠けた clone、`a ≤ 0`、有限でない値、小数 5 桁以上、探す範囲の外、違う `template`・`distractor`、ds-001 と違う `from`、ds-007 の回答がない clone、`EXPECTED_N` と違う数、`rule.ts` と違う方法の定数を拒否すること、上書きがなければ 128 問すべてで `bankParams` が `cloneMean` と一致すること、1 つと 2 つの clone を置き換えたときの値（46-pd で 1.214・0.153、36-pd で 1.360・0.589）、`from` を計算に使わないこと |
| | `tools/reestimate/rule.test.ts` | 事前に決めた定数とその凍結、研究ノートの定数と数の表との一致、対象の単位が #49 の判定と一致し、対象の clone が ds-007 に出た clone であること、群ごとの回答の数が元のファイルから数えた値と一致すること |
| | `tools/reestimate/estimate.test.ts` | 回答がないとき（â が α、b̂ が端、E2 で止まる）、尤度が λ について平らなとき、正規の尤度での最大点と SE、5,000 人の合成データからの復元、3 つの群の目的関数を群ごとの事前分布で書き下した値と 1e-10 以内で一致し、共通の事前分布や群を 1 つ除いた値と違うこと、実データの群ごとの回答の数、ds-007 の回答がない対象で E1 で止まること、空欄の `accuracy` が誤答と同じになること、ds-004 の重みを 15 試行の積で書き下した値との一致（1e-12）、ds-004 だけで a を固定した b̂ と 0.001 刻みの格子の最大との一致、ds-007 だけで a を固定した b̂ と #49 の `bHat` との一致（`CROSS_CHECK_TOL`）、E1〜E4 の検出、コミット済みの上書きのファイルと作り直した値の一致 |
| | `tools/reestimate/baseline.test.ts` | コミット済みの固定の形式の比べる元のファイルの形、`dataVersion` と `inputsHash` が同梱のバンクのものであること、シードと回数が `rule.ts` と一致すること、固定の形式（構造ごとに 1 問、偶数番目は MD、奇数番目は PD）、小さな実行が決定的でシードで変わること |
| | `core/series/form.test.ts`、`core/series/score.test.ts` | 数列の課題（#13、登録していない）: 1 周の順番（b の小さい順、同じ値はモデルの番号の順）、k 周の繰り返し、モデルごとに k 個の重複のない問題がシードで決まること、バンクを超える k の拒否、`countEap` が同じ回答の `estimateEap` と θ・SE で一致すること、答えない問題を誤答 1 つと同じに数えること、問題のない形式で事前分布（平均 0、SD ほぼ 1）を返すこと、問題数を超える・負の・整数でない正答の数とモデルの数の合わない数の並びを `RangeError` で拒むこと、形式の (a, b, c) と表のダイジェスト |
| | `tools/series/reml.test.ts` | 手で解いた釣り合いの取れた一元配置で ANOVA の推定と一致すること、本当の Q 行列の上の合成データから τ と σ_w を取り戻し、自由度 10 の単純な分散分析より大きく出ること、σ_w が探す範囲の下端か上端に、τ が上端に当たると D3 で止まること、最適値が確かめの格子の最大から許す幅より下なら止まり、ちょうどなら通ること、τ が 0 のときは止めずに印を立てること、Table 8 の当てはめが範囲の内側で確かめの格子の最大以上であること、τ のプロファイルの上限と、探す範囲の上端までに届かないときの `atBound`、階数の足りない計画と行のない群での例外 |
| | `tools/series/simulate.test.ts` | 誤差がすべて 0 のとき表が #38 の素朴な手順と一致すること、v が Q の行ごと・u がモデルごと・e が問題ごとに引かれ反復ごとに変わること、同じ Q の行のモデルが同じ v を使うこと、報告だけの誤差のモデルが同じ正規の値を替えるだけであること、回答は誤差を足した難しさで決まり採点は b_m だけを使うこと、上限の場面で最後の問題が誤答になること（数え直した数と一致し、最後の正答の分だけ減ること。`simulateSessions` の上限の場面の EAP も同じ数から求めたものであること） |
| | `tools/series/criteria.test.ts` | P1〜P5 の各節がしきい値のちょうどで通り、すぐ外で一つだけ失敗すること（θ = ±2 の節と 0.015〜0.985 の節を含む）、θ = ±4・中央・±2 の行がないときにその条件が失敗すること、NaN の値で失敗すること、表の節点の行だけで P4 を見ること、僅差の印、いちばん小さい通った k を選ぶこと（通る段が飛び飛びのときも）、どの段も通らなければ「満たさない」 |
| | `tools/series/design.test.ts` | 小さな実行がスレッドの数（1 と 2）によらないこと、5,200 回（2 つの塊）の実行が 1 つの塊の実行と小さな塊の実行と同じ記録になること、記録の形（23 の θ、報告だけの 4 つの場面、上限の場面の両方の割合）、記録の判定が行から求め直した判定と一致すること、表が単調で補正できること、記録した表の `tablesHash` が表から求め直した値と段の値に一致すること、τ を大きくしたときと下限に届かないときに「満たさない」・k なし・表なしになること、D1〜D3 で何も求めずに止まること、有限でない値を `null` で記録し、書き出した記録と比べて違いがないこと、記録の比べ方 |
| | `tools/series/tasks.test.ts` | スレッドで仕事が例外を投げたときと、スレッドが仕事の途中で終了コード 0 で止まったときに、止まらずに失敗すること |
| | `tools/series/cli.test.ts` | `sim:series` の引数（`--workers` の不正な値での終了コード 2、`--record`）、`--check` で記録がない・壊れている・`prereg` がないときに何も求めずに終了コード 1 で止まること、`--check` が記録を書き換えないこと、`--check` なしで書き出すこと |
| | `tools/series/lock.test.ts`、`tools/series/record.test.ts` | 凍結したファイルのハッシュが記録と調査ノートの行に一致し、どのファイルの 1 バイトの変更でも（調査ノートを合わせても）失敗すること、`git diff` が事前の登録のコミットとの違いがないことと、ファイルのないコミットとの違いを見つけること、記録の出どころ（方法の版、シード、回数、難しさ、分散成分、ダイジェスト）、判定の一貫性、調査ノートの表と文中の数値（D2 の差、REML、当てはめ直した重み、P2〜P5 の値、不足の幅）が記録と一致すること |
| | `core/symmetry-span/content.test.ts` | 対称スパン課題の内容: 出題の順の規則（`fixed` はシードによらない、`blocked` はそろいごとに大きさを一つずつ、`shuffled` は大きさごとの数）、四角が重ならないこととマスの範囲、模様（左右対称、非対称は `asymPairs` のどれかの組だけ違う、左半分の黒の数と行の混ざり）、左右対称の割合（二項分布の 4 SD）、シードからの再現とやり直し・試行・シードで内容が変わること、本番と練習の内容の固定（変えたら `DATA_VERSION` を上げる）、位置ごとの採点（飛ばした位置、重ねて選んだマス） |
| | `core/symmetry-span/engine.test.ts` | 制限時間の式（`sample` と `population`）と収める範囲、一度だけ決まること、制限時間がなければ `ready` を出られないこと、得点の求め直し、全試行での終了、やり直しと上限での得点なし、確認（長さ、範囲、`allowBlank`、`recallRepeats`、得点、大きさと位置、判断の数、上限より前の得点なし、制限時間、状態）、セッションのスキーマ、`head` と `keepsProgress`、印（35/42 で当たり、36/42 と 0.85 ちょうどでは当たらず、判断がなければ当たる、やり直しか得点なしで当たる、注記の順）、結果（全試行で補正、得点が増えれば EAP が下がらない、印と再受検）、`normedIq` と `estimateNormed` の一致 |
| | `core/symmetry-span/load.test.ts` | 出荷したファイルをこの課題のディレクトリから読み込むこと、版の食い違い、`met` を書き換えた状態、パターンに合わないファイル名（取りに行かない）をそれぞれ拒否すること |
| | `screens/symmetry-span/screens.test.tsx` | 2 つの確認がそろうまで始められないこと（静かな環境は文で示す）、練習の 3 つの部分と制限時間が判断の時間から一度だけ決まること、制限時間がなければ本番から練習へ移すこと、試行の実行（遅れた判断、飛ばした位置、得点と判断の数の保存）、`presenting`・`recall` で開いたときだけ一度やり直し、`ready` ではやり直さないこと、上限での得点なし、ほかのタブが始めた試行に注記を出し、こちらではやり直さないこと、`stale` で保存された状態を取り込むこと、最後の試行で完了へ移ること、結果（θ と基準の名前のある推定値の区間、試験的な課題と満たさない条件、印の注記と目安の区間、`norms` が `null` のときに推定値を隠すこと）、詳細の「比べられない」の注記 |
| | `screens/symmetry-span/result.test.ts` | 共有の文: 届くすべての結果（大きさごとの合計のすべての組み合わせ）と θ・目安の区間の組み合わせで、日本語と英語のどちらも上限に収まり、推定値の行と添え書きがすべて入ること、試験的なときだけ試験的の行があること、推定値を含めないときは名前のある値と添え書きがないこと、短くする順（1 行目の短い形、θ を外す、1 行目を外す）の境目 |
| | `screens/symmetry-span/sources.test.tsx` | `/sources` の対称スパン課題の節の順、満たさない条件の名前、出典表示、資料の id、プレースホルダーがすべてデータから埋まること、`norms` が `null` のときに推定値の節を出さないこと、すべて満たしたときの文、登録していないときに節がないこと |
| | `core/symmetry-span/eap.test.ts` | 対称スパン課題（#13）: GPCM の確率が元の式と一致し和が 1 になること、カテゴリの対応の検査、EAP が、テストの中で元の式から組み立てた格子の上の事後分布（まとめのある項目とない項目）と一致すること、3 点の格子での 2 試行の手計算の値、大きさごとの合計が同じ得点の並びで EAP が同じになること |
| | `core/symmetry-span/schemas.test.ts` | コミット済みのファイルが読み込めること、項目（大きさの欠けと順番、対応の誤り、閾値の数）、モデル、尺度、補正表（単調でない曲線、増えない θ、`tail` の範囲、長さ、形式の試行の数、2 つのハッシュとその範囲に入る求積の格子、表示の境界に届かない節点。`norms` が `null` のときは境界を見ないこと）、状態（手で書き換えた `met`、`met` を合わせてもしきい値を書き換えたもの、`maxFailedShare`、条件の欠けと順番、推定し直しの数）、版の食い違いをそれぞれ、ほかの検査で代わられないように決まった文言で拒否すること。設計の値（大きさ、出現の数、格子、パターンの大きさ）を直に書かず、ほかの値でもそろっていれば読み込み、ファイルの間で食い違えば（固定の順と項目の大きさ、試行の数と大きさ × 出現の数）拒否すること |
| | `tools/symmetry-span/collapse.test.ts` | まれなカテゴリの規則: 空の下の端、ほとんど空の上の端、内側の 1 つ、隣り合う内側（`[10, 6, 6, 10]` が `[0, 0, 0, 1]`）、まとめのないもの、2 つより少なく残るときの H3 |
| | `tools/symmetry-span/estimate.test.ts` | 4 つの大きさと 3 つの出現のシミュレーションでのパラメータの回復、解析的な勾配と数値の勾配の一致と最適点での勾配、事前分布のない当てはめ、EM を打ち切ったときの H2、合わない 2 つの設計のシミュレーション、カテゴリの対応での応答の組み立て |
| | `tools/symmetry-span/fit.test.ts` | 手計算の観測の相関、浮動小数点の平均が正確でないときも得点が全員同じ試行で `ZeroVarianceStop` になること、`inDataset` がデータの名前を足しほかの例外は変えないこと、A2 の統計量、SRMSR、p の数え方（同点を含み、失敗した推定し直しを除く） |
| | `tools/symmetry-span/tasks.test.ts` | 1 と 2 のスレッドで同じ答えが仕事の順に返ること、スレッドの中の例外と途中で終わるスレッドで止まらずに失敗すること、分散のない試行が数える失敗にならず、どちらのスレッドの数でも試行とデータの salt を示す `ZeroVarianceStop` になること、検出力の 2 つの設計とその例外 |
| | `tools/symmetry-span/calibration.test.ts` | 確認の仕事の順と salt、答えを群に分けて最初の当てはめの失敗を除き、設計ごとに自分の p を使うこと、当てはめが H2 を外すときに何も始めず何も書かないこと、分散のない試行で名前を添えて止まり 1 で終わり何も書かないこと |
| | `tools/symmetry-span/calibration.slow.test.ts` | 小さな大きさでの記録の書き出し（形、`codeHash`、1 つずつ求めた値との一致）。オンラインの標本を当てはめるので `npm run test:slow` で実行する |
| | `tools/symmetry-span/cli.test.ts` | コマンドを起動して、`--workers` の不正な値と値の欠け、`calibration --check`、知らない副コマンドで終了コード 2、`generate --check` で 0 になること（`estimate --check` は `estimate.slow.test.ts` がコマンドから実行する） |
| | `tools/symmetry-span/tables.test.ts` | 正確な数え上げ: まとめのないときの 14,560 通り、どの節点でも確率の和が 1、大きさ 2 と 3 の設計で順序つきの得点の並びをすべて数えた値と畳み込みの一致、θ = −2・0・2 での 200,000 回のモンテカルロとの一致、恒等の表で A4 が外れること |
| | `tools/symmetry-span/retest.test.ts` | 手計算の Pearson の相関とパーセンタイル点、両方の回で選ばれた id だけを使うこと、シードからの区間の再現、ds-002 の列の読み方と 12 試行の合計の照合、報告だけの値がどの `met` もデータのファイルも変えないこと |
| | `tools/symmetry-span/estimates.test.ts` | H1〜H6 をそれぞれ起こしたとき（H3 は推定の入り口から）と分散のない試行で止まったときに、0 以外で終わり、条件の id か試行とデータを示し、記録も `public/data` のファイルも書かないこと、コミット済みの `estimates.json` の入力のハッシュ・定数・人数・カテゴリの対応・判定、`--check` の許容差（定数はすべて正確に、勾配と再出発の差は許容の値のどちら側か、EM の回数は比べず、目的関数は 1e-4） |
| | `tools/symmetry-span/generate.test.ts` | コミット済みのデータのファイルと生成の記録の作り直しとの一致、モデルのファイルが `rule.ts` の定数を持つこと、A1〜A4 を一つずつ外したときにその条件だけが外れて読み込めること、失敗の割合が 1% を超えるときと境界の値、恒等の表での A4、狭すぎる表で H7 が何も書かずに止まること、`--check`（書き換えた値とハッシュの場所を示すこと、コミット済みのファイルがないこと）、`compareGenerated` の許容差のちょうどの値とその外、形・文字列・真偽値の正確な比べ方 |
| | `tools/symmetry-span/prereg-check.test.ts`、`calibration-record.test.ts` | 事前の登録の固定（このブランチで通り、`rule.ts` の 1 バイトの変更や「事前に決めた条件」の変更で失敗し、調査ノートのほかの場所の変更では失敗しないこと）、ブートストラップの確認の記録の定数・入力のハッシュ・確認が実行するコードのハッシュ（改行を LF にそろえ、どのファイルの変更でも変わる）・2 つの限界 |
| | `core/mental-rotation/totals.test.ts`、`exact.test.ts` | 心的回転課題（#13）: ブロックの得点からの事後分布と EAP が元の式から組み立てた値と一致すること、ブロックを入れ替えると値が変わること、数え上げの EAP がアプリの道と一致し確率の和が 1 になること、裾の点を総当たりと比べること、見込み幅の混ぜ方（σ = 0 で 1 点） |
| | `core/mental-rotation/figures.test.ts` | 図の生成器: 腕の長さの組（40 通り）、道の数、24 の回転と鏡像、自分に触れる図・平面の図・鏡像と同じになる図・隠れる立方体のある図を除くこと、選んだ 12 の図の固定、描画の多角形 |
| | `core/mental-rotation/schemas.test.ts` | コミット済みのファイルが読み込めること、条件を一つずつ外すと試験的になること、状態（手で書き換えた `met`、しきい値、`maxFailedShare`、条件の欠け）、項目（ブロックの欠けと順、対応の誤り、ブロックの形、ライセンス）、図（重なる立方体、つながらない図、数、id）、モデル、尺度、補正表（曲線、形式の試行の数、2 つのハッシュと見込み幅）、表示の境界に届かない節点、版の食い違いをそれぞれ決まった文言で拒否すること |
| | `core/mental-rotation/content.test.ts` | 心的回転課題の内容: シードからの再現、ブロックごとの試行と選択肢の数、図の使い方（2 回ずつか、重ならない）、同じ試行で同じ絵を繰り返さないこと、正しい選択肢が回転で鏡像の選択肢が鏡像であること（形の正規の鍵で）、角度の規則と対の規則、ブロックの順の度数（4,000 のシードで 4 SD の内）、練習、内容の固定（変えたら `DATA_VERSION` を上げる）、試行の採点 |
| | `core/mental-rotation/engine.test.ts` | 通しの受検、締め切りの前後（制限時間 − 1、ちょうど、+ 1。再読み込みや隠れたあとも）、選んだ数の上限、`auto` と `confirm`、確認が拒むもの（`atMs`、選択のビット列、保存より後の始まり、始まりの順、締め切りのずれ、入れ替えたブロックの id）、締め切りの時点の試行の採点、時計の規則（端末の時計が戻ったとき、ずれの許容）、短すぎる間隔、`keepsProgress`、`head` の段階の id、`normedIq` と `estimateNormed` の一致 |
| | `core/mental-rotation/load.test.ts` | 出荷したファイルをこの課題のディレクトリから読み込むこと、版の食い違い、`met` を書き換えた状態、時間の許容のないモデル、パターンに合わないファイル名（取りに行かない）をそれぞれ拒否すること |
| | `screens/mental-rotation/screens.test.tsx` | 2 つの確認と静かな環境の文と端末の説明、文言の値がデータから埋まること、再受検の印（ほかの課題の記録では立たない）、練習（正誤を文字で示し、保存を変えない、正しい選択肢の数より多く選べない）、図が SVG の多角形で `style`・`fill` の属性を持たないこと、対が同じ行に並ぶこと、本番（始まりの時刻を一度だけ書く、試行の時間の記録、締め切りでブロックを終え途中の選択を残す、再読み込みで中断を一度数え時計は止まらない、離れている間に締め切りを過ぎたブロック、隠れるたびに数える、時計を戻すと一度だけ数え時間どおりに終わる、落ち着いた受検では印がない、ほかのタブが始めたブロックを取り込む、最後のブロックで完了へ）、結果（θ と推定値と区間、選んだ数、時間と端末の注記、試験的な課題と満たさない条件、印の注記と目安の区間、`norms` が `null` のとき、表示の境界）、詳細（図の見込み幅、時間、端末、図、採点、比べられないこと、印の値）、共有の文が両言語で上限に収まること、`/sources` の 3 つ目の組、レジストリと起動時の削除で 11 個のキーが残ること |
| | `tools/mental-rotation/collapse.test.ts`、`estimate.test.ts`、`fit.test.ts`、`figure-margin.test.ts`、`tables.test.ts` | まれなカテゴリの規則と H3、シミュレーションでのパラメータの回復と勾配、H9、相関と和の分布の統計量、p の数え方、図の効果と τ̂²・σ_Δ（τ̂² = 0 で σ_Δ = 0、H8）、正確な表（節点と中点、丸め、H7 の 0.9499 と 0.95、σ_Δ = 0 で見込み幅のない表と同じこと、見込み幅で区間が狭くならず平均の曲線と A3・A4 が変わらないこと、二重に混ぜると違う表になること、恒等の表で A4 が外れること、3 つの θ でのモンテカルロとの一致） |
| | `tools/mental-rotation/tasks.test.ts` | 1 と 2 のスレッドで同じ答え、乱数がすべてシード 132027 とこの課題の salt から取られること、スレッドの失敗で止まらずに失敗すること、分散のないブロックが失敗した推定し直しになること、検出力の 2 つの設計 |
| | `tools/mental-rotation/estimates.test.ts`、`generate.test.ts`、`calibration-record.test.ts`、`cli.test.ts`、`core.test.ts`、`notes.test.ts` | H1〜H6・H8・H9 をそれぞれ起こしたときに何も書かずに止まること、コミット済みの記録の入力と定数と判定、`--check` の許容差、データのファイルと生成の記録の作り直しとの一致、図のファイルと `DATA_VERSION` の対応、一度だけ混ぜた表、合成の外れと失敗の割合の境界、狭すぎる表で `status.v1.json` も書かずに H7 で止まること、書き出す先がこの課題のディレクトリだけであること、確認の記録の割合の求め直しと `codeHash`、コマンドの引数、`src/core` の定数と `rule.ts` の一致、調査ノートの結果の数値。全体の推定の求め直し、シードを固定した 1 組の判定、小さな検出力の確認は CI では行わず、手で実行する `npm run sim:mental-rotation:heavy` の記録を `heavy-record.test.ts` が確かめる |
| | `tools/mental-rotation/heavy-record.test.ts` | 手で実行する重い確認の記録（`heavy-record.json`）の `codeHash` が今のファイルと一致すること、3 つの確認がすべて合格したこと、`estimates.json` と `calibration-record.json` と重なる値の一致、ハッシュするコードが読み込むファイルの範囲、確認を差し替えた実行での書き出しと終了コード |
| | `tools/mental-rotation/lock-order.test.ts` | 事前の登録の固定が外れたとき、推定、生成、確認、重い確認のどのコマンドも、何かを求めたり書いたりする前に止まること |
| | `tools/mental-rotation/prereg-check.test.ts` | 事前の登録の固定（凍結したファイルの 1 バイトの変更や「事前に決めた条件」の変更で失敗し、節の外の変更では失敗しないこと、見出しの重複、`CODEOWNERS` の範囲）、CI が実行するコマンドの終了コード（この枝で 0、コミットが読めないとき 1） |
| | `core/symbol-coding/table.test.ts`、`schemas.test.ts` | 符号置換課題（#13）: 表の引き方（開いた端、両端が同じ開いた端に入る区間、0 での下の端）、誤差と信頼性の式、表の形の確かめ、ファイルごとの検証（記号の族と違いの数、上限の範囲、年齢層の順とつながりと人数、求め直した誤差と信頼性との一致、`offered`、条件の `met`、版の食い違い）をそれぞれ決まった文言で拒否すること |
| | `tools/symbol-coding/norm.test.ts`、`reliability.test.ts`、`interval.test.ts`、`glyph-draw.test.ts`、`generate.test.ts` | 表の作り方（中央の順位、丸め、減らないそろえ）と H2、誤差のモデルと H3、正確な被覆率と H4、記号の引き方と見直しのファイルと H5、H1〜H5 をそれぞれ起こしたときに何も書かずに止まること、合成の外れ、信頼性が 0 以下の年齢層を選ばないこと、退けた引きのあとの受け入れ、`--check` と `--preview` |
| | `tools/symbol-coding/golden.test.ts`、`shipped-data.test.ts`、`lock-order.test.ts`、`prereg-check.test.ts` | 2 つの固定したハッシュ、書いたファイルが読み込めて記録のハッシュと一致し判定が A2・A3 を外した試験的なものであること、事前の登録の固定が外れたとき生成が何かを求めたり書いたりする前に止まること、固定の確かめ（凍結した 11 のファイルと「事前に決めた条件」） |
| | `core/symbol-coding/clock.test.ts`、`content.test.ts`、`engine.test.ts`、`load.test.ts`、`norms.test.ts` | 時計の写しが心的回転課題の関数と同じ結果になること、内容のシードからの再現と固定（同じ数字が続かないこと、練習の並べ替え）、キーの読み取り（上の段とテンキー、全角、変換中、修飾キー、繰り返し）、通しの受検、締め切りの前後（制限時間 − 1、ちょうど、+ 1）、上限で受け付けないこと、確認が拒むもの（年齢の項目、`atMs` の順、締め切りのずれ、数の上限、入力の種類）、5 つの印とその境界、`keepsProgress`、出荷したファイルの読み込みと版の食い違い、全体と年齢層の読み（開いた端、両端が開いた区間、選べない年齢層） |
| | `screens/symbol-coding/screens.test.tsx` | 2 つの確認と静かな環境の文と注記、文言の値がデータから埋まること、練習（キー、変換中、全角、画面のボタン、半角入力の案内）、記号が SVG の `line` で `style` の属性を持たないこと、本番（始まりの時刻を一度だけ書く、再読み込みで中断を一度数え時計は止まらない、隠れたとき、時計を戻したとき、上限、保存の失敗）、結果（z と推定値と区間、試験的な課題、印の注記と目安の区間）、詳細（年齢層の選択と行、選べない年齢層、目安の区間、画面を開き直すと選択が消えること、両端が開いた行と精度の低い年齢層、年齢層が保存・URL・`history.state` に入らないこと）、共有の文（最長の場合、印を一つずつ、推定値なし）、`/sources` の 4 つ目の組、レジストリ |
| | `core/vocabulary/schemas.test.ts`、`engine.test.ts`、`clock.test.ts`、`load.test.ts`、`norms.test.ts`、`share.test.ts` | 語彙の課題（#13）: 出荷したファイルが通り A1〜A3 を外した試験的なものであること、条件を一つずつ外した合成の判定、`met`・しきい値・版・正解・重複・`inputsHash`・`tablesHash`・表の単調さ・表示の上限の拒否、受検の進行（注視点の前後、締め切りちょうどの選択は時間切れ、示していない語への選択）、確認が拒むもの、`vocabKeepsProgress`、4 つの印とその境界、補正、時計（逆戻り、大きいほう）、読み込みと版の食い違い、`normedIq` が `estimateNormed` と一致すること、投稿文の短くする順 |
| | `tools/vocabulary/imports.test.ts`、`generate.test.ts` | `src/core/vocabulary/` が `tools/`・Node のモジュール・ほかの課題の `src/core/` を読み込まないこと（凍結した `acceptance.ts` の丸めの関数だけは例外）、アプリが写した定数が `rule.ts` と一致すること |
| | `screens/vocabulary/screens.test.tsx` | 2 つの確認と英語の課題の注記（日本語の表示でも）、文言の値がデータから埋まること、再受検の印、練習（意味のいちばん近い語の文字、答えたあとは選択肢が反応しないこと、終わりだけを保存）、本番（ボタンで始める、注視点のあとに語の時刻を一度だけ書く、選択と時間の記録、終わりの数秒だけの残り時間、締め切りでの時間切れ、最後の語で結果へ、再読み込みで中断を一度数え時間は止まらない、離れている間に締め切りを過ぎた語、隠れるたびに数え語の間は数えない、時計を戻すと一度だけ数え時間どおりに終わる、保存の失敗）、結果（θ と推定値と区間、数、言語の注記、試験的な課題、印の注記と目安の区間、`norms` が `null` のとき）、詳細（印の値、比べられないこと）、共有の文が両言語で上限に収まること、`/sources` の 5 つ目の組、レジストリ |
| | `tools/correction/generate.test.ts` | 分位点の取り方（0〜39 で 1 と 38、0〜40 で 1 と 39、数値としての並べ替え、切れ目の同点）、外向きの丸め、節点、速い EAP が `estimateEap` と一致すること、シミュレーションの EAP が規則で選んだ問題での `estimateEap` と一致すること（前の節点の使い回しを含む）、単調化（作った曲線、記録、3 SE を超えたときの失敗）、コミット済みの表の構造・ハッシュ・定数とローダー、10 点ごとの節点の作り直し（直した節点では直す前の値と比べる）、生成の記録の一致と `--check` の比べ方（壊れた形の記録を、直した節点がない曲線でも報告すること）、スレッドの数（1 と 2。501 回で、500 回の塊と 1 回の塊を 2 つのスレッドが受け持つ。1 と 3 は `generate.slow.test.ts`）で出力が変わらないこと、スレッドが失敗したときに止まらずに失敗すること、構造の数を超える長さでの `advanceWalk` の例外、`--workers` の不正な値での終了コード 2 |
| | `tools/correction/parity.test.ts` | 50 本の受検（無作為な回答と時間切れ）を、エンジン、検証の `drawSession`、ジェネレーターの再生（最初から、と節点の使い回し）の 3 通りで行い、64 問の id と最後の EAP が一致すること |
| | `tools/correction/validate.test.ts` | 検証の乱数の流れが表と分かれていること、事前に決めた基準（被覆率の下限は R = 40,000 のまま）、小さな実行（200 回）の行の形と割合が 0〜1 にあること、`precisionFailures` の厳しい基準と下限（3 つ目の引数で別の比べる元を渡したときを含む。既定は `PRECISION_BASELINE`）、時間切れの扱い。基準を満たすかどうかは `validate.slow.test.ts` |
| | `tools/correction/precision-record.test.ts` | 精度の記録（`precision-record.json`）の形、出どころ（`dataVersion`、`inputsHash`、`tablesHash`、`ruleVersion` と `CAT_RULE_VERSION`、求め直した `pathDigest`、シード、θ の並び、回数、組の数）が今のファイルと定数に一致すること、出どころが一つでも違えば報告すること、固定の θ の行が両版のすべての θ にあること、`iq-readiness.md`・この資料の「測定の精度」・調査ノートの #51 の「今の値」の数値が記録と `PRECISION_BASELINE` を丸めた文字列と一致すること、#44 の実行の古い値（丸めた値が記録と違うもの）が #44 の節と CHANGELOG の #44 の項目のほかに残っていないこと |
| 推定値 | `core/norms/norms.test.ts` | 平均の θ で 100 と 50 になること、z = ±1・−2 での値、区間の式（`corr` の項を含む）、整数への丸め、境界（`zMin`・`zMax`）の扱い、極端な θ、言語ごとの既定の基準とその代わり、`showsDeviation`、`groupFor`、`withoutAllowance`、基準ごとの見込み幅でずらす感度（年齢層でも、誤差から見込み幅を除くこと、NaN にならないこと）。すべて fixture（`normsFixture`・`normsFixtureWith`） |
| | `tools/norms/*.test.ts` | 除外の人数（70・8・7、和集合 83、残り 1,501）、能力の分布の確認と固定した μ・σ、潜在回帰が σ ≠ 1 を取り戻すこと、CPS の表のセルと合計、事後層化と bootstrap、PIAAC の集計（重み付きの平均と標準偏差、反復重みの数、推算値の結合、年齢の絞り込み）、日本の基準の平均と標準偏差と誤差、米国の基準の式（平均の分散だけに δ² を足すこと）、見込み幅と構造の値、見込み幅を除くと見込み幅なしで計算した集団に戻ること、見込み幅が負や有限でない値と 2×2 でない共分散を拒否すること。コミット済みのファイルを読むのは、生成結果との一致を見る `generate.test.ts` の 1 件だけ |
| | `tools/shipped-scale.test.ts` | コミット済みの `scale.v1.json` がスキーマを満たし版がそろうこと、決まった定数、同梱のファイルでのローダー、`attribution` と ds-006 の囲みの一致、推定のつながりの記録、二つの基準と既定の基準、米国の基準が見込み幅を含むこと、日本の基準の値が変わらないこと、日本の基準の感度（全体とすべての年齢層） |
| | `screens/shipped-scale.test.tsx` | すべての表示の言語に既定の基準があること、コミット済みのデータで結果・詳細（基準ごと）・`/sources` が基準の名前を示し、埋まらないプレースホルダーがないこと |
| 参照資料 | `core/sources/sources.test.ts` | 各項目の形と DOI、使わなくなった段階がないこと、ICAR が含まれないこと |
| セッション | `core/session/engine.test.ts` | `catBankFor` が同じ項目と求積で同じバンクを返し、求積か項目が変わると作り直すこと（値が同じで別の求積のオブジェクトでも作り直すこと）、規則の次の問題に従って 64 の構造を 1 問ずつ出して終わること、次の問題が回答で変わること、再生できない回答での例外、短縮版が同じシードと回答の通常版の先頭 24 問で終わること、`extendSession` が規則の 25 問目から再開して 64 問で終わり、通しの通常版と同じ結果になること、それ以外のセッションを変えないこと、`shortItems` を変えたときの問題数と時間、再開、各段階（0〜63 問）で保存して読み直したときに同じ `currentItemId` になり、保存したシードと回答から `nextItemId` がそれを返すこと、続きの途中で時間切れのあとに再開しても次の問題が同じになること、並べ替えた選択肢での正誤、時間切れが誤答として再生されること、再計算と実行時の結果の一致、当て推量が推定値に効くこと |
| | `core/session/conditions.test.ts` | しきい値の計算（16 → 4、24 → 6、64 → 16）、`rapid` の境界（2999 ミリ秒は数え、3000 ミリ秒は数えない、しきい値の 1 つ手前と、ちょうど）、`rtMs` の短い時間切れを速すぎる回答に数えないこと、`unanswered` の境界、L(n) が 24 問で 13、64 問で 14 であること、長さ L − 1 と L のラン、時間切れで切れるラン、画面の位置で数え項目バンクの番号で数えないこと、ランの長さについての動的計画法で求めた正確な確率が L(n) で p 以下かつ和の上界以下、L(n) − 1 で p を超えること（L が最小で、規則が当たりうること）、固定した回答での `patterns` の値、`claimNotes` のすべての 2 つの組での順と、`unanswered` のときに `timeout` を出さないこと |
| | `core/session/engine.test.ts`（実施条件） | `step` で答えた受検が両方の版で範囲の内であること、`retake` の既定・引数・`extendSession` での保持と `completedDay` の保持、速すぎる回答・回答の欠け・同じ位置の連続の `patterns`、続きを受けた短縮版が通常版のしきい値で判定されること（6 では当たらず 16 で当たる）、重なった印（時間切れと回答の欠け、続きと再受検、速すぎる回答と同じ位置） |
| | `core/session/storage.test.ts` | 保存と読み込み、期限（24 時間と 1 時間の前後 1 ms）、起動時の削除（外側の形での判定と、前の版のセッションを読み込み時の通知まで残すこと）、古い `dataVersion` のセッションと結果の破棄、規則の再生による検査（規則が選ばない問題、違う `currentItemId`、同じ構造の重複、整数でないシードと 0xFFFFFFFF を超えるシード、23 問での `extended`、24 問の回答から導けない 25 問目、再生が例外を投げる場合）、大きさの上限（`invalid`、`peekSession` が `null` で道筋の鍵を計算しないこと）、`peekSession` の返す値（`currentItemId` と `pathKey` を含む）、道筋の鍵（時間切れと誤答、選択肢、順序で違い、時間と正誤は含まないこと）、版の問題数を超える回答と同じ構造の重複を規則を呼ばずに拒否すること、時間切れを含む受検・24・40・64 問の続き・`extended` が偽の 10 問の通常版・シードが 0 と 4294967295 の受検を受け入れること、ストレージが例外を出す場合。`retake` か `completedDay` のないセッションを今の版でも `invalid` として破棄すること。完了日の記録: UTC の日 D の最初と最後のミリ秒に終えた記録が D + 90 の最初と最後のミリ秒まで残り、D + 91 の最初のミリ秒に消えること、形の崩れたもの・未来の日付・余計な項目を持つものの削除、`recordCompletion` が前の日を上書きし後の日を残し、なければ作ること、書き込みの失敗で `false` を返し例外を投げないこと、`clearAll` で消えること |
| | `screens/AppState.test.tsx`（完了日の記録） | 初めての受検で `retake` が偽で、終えると記録を 1 回だけ書き `completedDay` がその日になること、期間内の 2 回目は呼び出し側が渡した値にかかわらず `retake` が真になること、後の日に終えると記録の日と版が新しくなること、`stale` の書き込みと終わったセッションの書き直しで書かないこと、書き込みの失敗で結果とメモリのセッションが変わらないこと、破棄で残り削除で消えること、続きを受けた短縮版が後の日に終わっても記録の日が短縮版を終えた日で版が `standard` になること、記録がないときと古い記録が残ったときの続きの書き込み |
| 共有 | `core/share/share.test.ts` | URL のエンコード、初期の文面、両方の版と θ の有無で版と問題数が入ること、重み付きの文字数（両方の版で上限に収まること）、両方の基準と両言語の推定値の行（表示の上限と下限の形を含む）が値を示す文の検査を通ること、名前のない形が拒否されること（fixture） |
| 文言 | `i18n/catalog.test.ts` | ja と en のキーとプレースホルダーの一致、`method.*` に数値を直書きしていないこと、基準の名前と検査の定数の一致、カタログ全体が規則を満たすこと、一般的な説明文が名前を添えることを書いていること、決まった文面、値の後ろの区間、新しいキー（`details.interval.sets`、`norm.details.limits.sets`）と `method.*` のプレースホルダー（`{standardCount}`、`{topK}`、`method.conditions` の値）、日数を数字で書いたキーがないこと、`{retakeDays}` が `privacy.storage.retake`・`details.interval.retake`・`method.conditions`・`sspan.method.conditions`・`mrot.method.conditions` だけにあること、`sspan.*` と `mrot.*` の数値がすべてプレースホルダーであること、`privacy.storage.retake` と `privacy.storage.body` にプレースホルダーの外の数字がないこと、完了日の記録を 5 つのキーで同じ言い方で呼ぶこと |
| | `i18n/index.test.tsx` | 言語の判定、`format`、`<html lang>` の更新、カタログの読み込み（求めた言語だけを一度だけ読み込むこと、失敗した読み込みを忘れて次に読み込み直すこと、カタログがないとプロバイダーが例外を投げること、プロバイダーの既定が `initialLocale()` であること（形の崩れた設定を含む））、切り替え（届くまで言語を変えず設定も保存しないこと、`aria-busy` が読み込みの間だけ付くこと、失敗で言語と設定を変えずに文を示し次の切り替えで消すこと、新しい切り替えのあとに届いた古い読み込みを使わないこと）、画面の読み込み中の切り替えで読み込み中の文と画面が新しい言語になること、練習の解説が切り替えのあとも残ること |
| | `i18n/catalog.test.ts`（起動の失敗の文） | `i18n/boot.ts` の 3 つの文が両言語にあり、カタログと同じ文言の検査を通り、再読み込みのボタンの文がカタログと同じであること |
| | `i18n/claims.test.ts` | 許可する言い方の範囲ごとの合格と不合格、値の規則（否定で許されないこと、二つの範囲、文の区切り、値に数えないもの、コードスパン、名前を入れた形の後ろの値と区間、区間の端の形、形ごとの一組）、検査の限界の固定、名前を添えることを書いた文、ブロックの分け方、伏せても位置が変わらないこと、カタログのキーの範囲、基準の組（`NORM_FAMILIES`。別名が最初の組と同じこと、組の形を自分のキーと資料でだけ完全な呼称に数えること、二つの群の並びをどの組み合わせでも許可したキーの外で拒むこと） |
| | `tools/repo-claims.test.ts` | `index.html` のタイトルとメタ（値を示す文、ブロック全体）、`AGENTS.md`、`README.md`・`README.ja.md`、`docs/**/*.md`（`docs/reference/datasets/` を除く。ブロックごと、前後の文）が文言ルールを満たすこと、メタ情報が今の位置づけを書いていること、一般的な説明文が名前を添えることを書いていること、`og:url` と `SITE_URL` の一致、`og:image` がないこと、練習問題の解説キーの存在、呼称の基準の固定した行（「信頼性の条件」の行と内的一貫性の行を含む）、固定の形式の古い言い方がカタログ・README・`AGENTS.md`・この資料・`iq-readiness.md` に残っていないこと。`docs/reference/technical-report.md` も `docs/**/*.md` として同じ検査を受ける |
| | `tools/technical-report.test.ts` | 技術資料の「主な数値」の各行が出どころ（精度の記録、`analyse()`、`reestimated-clones.json`、`scale.v1.json`、項目と形式）から作った行と行全体で一致し、ラベルが一度ずつであること、表の外に数字が残らないこと（決まった言い方を除く）、判定の 4 つの表の行が `iq-readiness.md` の表と同じ名前・同じ順で一行ずつあり、判定が決まった対応と一致すること、データで決まる判定（見込み幅、区間、縮み、再現、尺度、標準化）、段階の状態と 2 つの「今の状態」の引用、「中間版」と `dataVersion`、順位や優劣の言葉とメールアドレスの形がないこと、README の決まった要約の段落、相対リンクと索引からのリンク |
| 配信 | `tools/hosting.test.ts` | `firebase.json` のリライト（`!/assets/**` の 1 件だけ）と 2 件のヘッダー、リライトと `/assets/**` のヘッダーの glob を minimatch で評価した結果（`/`・`/about`・課題のパス・`/data/missing.json`・`/assetsfoo`・`/assets`・`/.well-known/x` はリライトされ、`/assets/` の下はリライトされずヘッダーが当たる。ないアセットにも当たるのは既知の制限）、`index.html` にインラインのスクリプトと `style` 属性がないこと |
| | `tools/build/boundary.test.ts` | `src/main.tsx` と `SourcesScreen.tsx` から静的な値の import でたどれるファイルに、課題の画面（`*.screens.tsx` とそれが読み込む `*Screen.tsx`）、カタログ（`i18n/messages/*`）、`NormScores.tsx`、課題の `result.ts`、投稿文（`core/share/*`、`core/<id>/share.ts`）、`components/matrix/*` がないこと（#74） |
| 配色 | `styles/tokens.test.ts` | 両テーマのコントラスト比と、項目の配色の紙色に対するコントラスト比 |
| 描画 | `components/matrix/MatrixFigure.test.tsx` | 8 マスと空欄、ラベルに図形の言葉がないこと、同じデータから同じ SVG、`xs` と格子上の位置の描画 |
| | `components/matrix/shapes.test.tsx` | 同じ色のまま 3 種の塗りの描画が違うこと、同梱の全図形がマスに収まり互いに重ならないこと |
| 画面 | `screens/*.test.tsx` | `/sources` の一覧・空の場合・設定値からの数値・固定の文、練習が採点されず時間制限もないこと、課題画面のキー操作（1〜4）・タイマー（25 秒の警告と 1 回の読み上げ、30 秒の時間切れ）・2 秒ごとの保存と `pagehide`・再開時の経過時間・別のタブが先に進んだときの経過時間・保存失敗、経過時間が戻らないこと（`AppState`）、年齢層がメモリの中だけにありセッションとともに消えること（`AppState`）、同意のゲート、結果の基準の 1 行と詳細の節、言語ごとの既定の基準ともう一方の基準への案内、詳細の基準の切り替え（名前つきの `group` とラジオ、値の領域、保存しないこと、引き継いだ年齢層、基準ごとの感度）、基準が片方だけのときと `norms` が `null` のとき、埋まらないプレースホルダーがないこと、トップの文、`/about` の限界の文、`/sources` の基準ごとの節、`/privacy` での削除（保存とメモリの両方）、読み込みエラーの画面での削除、設定値からの保存期間、受検中でないときのフッターと結果に削除ボタンがないこと、本番を終えると結果へ移ること（4 つの課題とも）、同意のチェックが 3 つ、受け直しの案内が正しい完了日の記録があるときだけ出ること、画面の大きさと繰り返しの注意、トップの破棄で完了日の記録が残ること、`/privacy` の完了日の記録の段落が `RETAKE_DAYS` の値を示し削除で記録が消えること、回答のパターンと再受検の印が一つだけ立った結果（`testing.tsx` の `rapidSession`・`unansweredSession`・`samePositionSession`・`retakeSession`、両言語）で θ の区間・推定値の行（年齢層の行を含む）・詳細の θ の行と感度・共有の文が目安の形になり、その印の注記だけが出て、詳細の段落が `patterns` の値を示すこと、重なった印の注記の順と詳細の段落の数（続きは `data-interval-extended` が 1 つ、時間切れは `data-interval-timeout` が 1 つ、回答の欠けは `data-interval-timeout` がなく `data-interval-note="unanswered"` が 1 つ）、`testing.test.tsx` で固定データが範囲の内であることと、印の固定データがそれぞれ自分の印だけを立てること、トップと受検前の画面の表明が 1 回ずつ、共有リンク・θ のオプトイン・文字数の上限。版について: トップの 2 つの入口と注記、開始前の確認・練習・本番の問題数と時間、結果と詳細の版の行（3 種類のセッションと両言語）、詳細の問題の組についての段落（`data-interval-sets`・`data-norm-limits-sets` はどの版にもあり、`data-interval-short`・`data-norm-limits-short` は短縮版だけ、`data-interval-extended` は続きを受けた結果だけ）、短縮版の詳細で `norms` が `null` のとき、続きのボタン（短縮版だけ、期限の前後、書き込みの失敗、別のタブが先に続けたとき）、`notice.resultExpired`、`AppState` のタブ間の規則（続きのあとの古い書き込み、通常版から短縮版への書き戻し、二つのタブでの続き、`storage` イベントでの取り込み、版をまたいだ経過時間の引き継ぎがないこと、期限切れの結果、書き込みの失敗、書き込みの失敗のあとに期限を過ぎた結果、回答数が同じ別の道筋: 書き込みに失敗したタブが取り込んだ別のタブの道筋をタイマーの保存で書き戻さないこと、時間切れと誤答の道筋の区別、`currentItemId` だけを変えた保存が `stale` で破棄され経過時間を引き継がないこと、別の問題の経過時間を引き継がないこと、今の回答で始まらない書き込みの拒否）、回答や時間切れが `stale` で拒否されて同じ問題の別の道筋（または同じ道筋）を取り込んだあとも、その問題に答えられ、タイマーが動いて時間切れになること。尺度はすべて fixture |
| 課題のレジストリ | `core/battery/store.test.ts` | 図形の課題の保存・記録・`peekSession` が固定したバイト列と一致し、今の版のセッションが読み込めて同じ問題から再開し同じバイト列に書き戻ること（登録が 1 つと 2 つ）、`matrix` が今のキーだけに対応すること、共通の形（`consent: false`、有限でない `updatedAt`）、長さの上限（読み込み・`peek`・起動時の削除、記録、図形の課題の最大のセッションが上限の内）、fixture のセッションと記録の起動時の削除、登録していない課題のキーを残す条件と消すもの、`matrix` の形のキーとそのほかの知らないキーの削除、課題ごとの完了日の記録（版の名前が同じでも混ざらないこと、ほかの課題の版の名前の記録の削除）、fixture の `dataVersion` の変化で fixture のセッションだけを破棄すること |
| | `core/battery/load.test.ts` | `schemaVersion` が 2 の fixture が図形の課題と並んで読み込めること、版の違うファイルの拒否、一つの失敗で全体が失敗すること |
| | `battery/registry.test.ts` | 予約した id、重複、形の合わない id（33 文字を含む）、共通の項目を替えたり省いたりした項目（項目ごとに 1 件）、自分のパスの外のパスと二度書いたパスを拒否すること、使わなくなったアドレスがパスと重なるとき・自分のパスの外にあるとき・二度書かれたとき（フレームやほかの課題のパスと重なるときを含む）・移す先が自分のパスでないときに拒否すること、4 つの課題の完了の画面のアドレスが結果へ移すだけでパスにないこと、`complete` を予約したままであること、レジストリを作るときに画面を読み込まないこと、登録したどの課題でも読み込んだ画面のキーが `paths` と一致すること |
| | `battery/screens.test.tsx` | 課題の画面の読み込み（#74）: 読み込み中の行がすぐは空で、遅れて文が入り、早く届けば文が出ないこと、届いたあと移動なら見出しにフォーカスが移り、直接開いたときは動かないこと、失敗で読み込みの失敗の画面を示し、再読み込みは押したときだけで、保存データのバイト列が変わらないこと、離れてまた開くともう一度読み込むこと、ある課題の失敗がほかの課題に及ばないこと、画面が投げたほかのエラーは外に伝わること、ガードがトップへ移すときとフレームのパス（途中のセッションがあってもなくても）では読み込まないこと、起動したアプリでトップの「続ける」を押したときに一度だけ読み込むこと、`/sources` を読み込まずに表示すること、使わなくなったアドレスが起動時に何も読み込まず、セッションがなければ何も読み込まず、終了したセッションがあればその課題の画面だけを一度読み込むこと |
| フレーム | `frame.sitting.test.tsx` | 4 つの課題の練習と本番で、途中のセッションがあるとヘッダーと フッターが減り削除のボタンがあること、短縮版の続きの途中の `/test` も同じこと、セッションがないときと本番で終了したときは削除のボタンが一度も現れずいつものフレームになること、データの読み込み中はヘッダーを減らし削除のボタンがないこと、読み込みエラーはいつものフレームであること、`/`・`/start`・`/about`・`/result` にダイアログとフレームの状態の行がないこと。受検中の削除（4 つの課題）: 移動が `/` への 1 回だけで、時計・時間切れ・`pagehide` のあとも保存データが空で、`common.deleted` を `/` で示し、`/` を離れると消え戻っても出ないこと、キャンセルでセッションが残りフッターのボタンにフォーカスが戻ること。ダイアログを開いている間に図形の課題と符号置換課題のキーが何も変えないこと |
| 起動 | `boot.test.tsx` | 何かを読み込む前に保存データを削除すること、カタログとデータの読み込みを最初の描画の前に始めること、保存した言語のカタログだけを読み込み、切り替えたあとの起動では保存した言語を読み込むこと、カタログの失敗で決めた言語の起動の失敗の画面を示し保存データを変えないこと、カタログを待つ間のデータの失敗がカタログのあとに読み込みエラーの画面になること、両方の失敗で起動の失敗の画面になること、課題のパスを直接開いたときにその課題の画面の読み込みを起動時に始め、フレームと知らないパスでは始めないこと |
| | `battery/frame.test.tsx` | fixture のスロット（開始、保存、読み直し、`storage` イベント、古い書き込み、回答数が同じ別の道筋、別のタブでの版の変化、`session` の時計の引き継ぎと上限、全削除のあとのアンマウントの保存）で図形の課題のキーのバイト列とスロットが動かないこと、ルートの表のすべてのセル、二つの途中のセッションでの再開と破棄、二つの課題のトップ（各状態のリンクとボタンの名前、id の重複がないこと、DOM のスナップショット、通知の位置）、`test.matrix.name` の表示、短縮版の続きを出さないこと、`App` の `tests` と `loadData`、全削除 |
| | `screens/frame.pin.test.tsx` | 登録が 1 つのときのトップ（何もない、途中、終了、完了日の記録あり、2 つの通知）と結果（通常版、続きのある短縮版）の `container.innerHTML` が、リファクタの前に取った文字列（`screens/frame.pins.ts`）と一致すること（両言語。トップはあとから読み込む説明を除く） |
| | `screens/TopScreen.test.tsx`・`screens/top/examples.test.ts` | トップの紹介の 3 つの点（課題の数と名前がレジストリに従うこと）、説明があとから届き、登録した課題ごとに能力の文、例、進み方があること、図形の課題だけのときの節、すべての図の名前、対称スパン課題の例のマスがデータに従うこと、進み方の問題数と時間がデータに従うこと（データを変えると表示も変わる）、保存期間が設定に従うこと、結果の見本が補正表と基準集団の推定値から求めた値で `norms` が `null` なら θ だけになること、最後の入口（セッションがないとき `/start` へのリンクが 2 つ、途中のときは開始の入口がなく続けると破棄が 2 か所、ほかの課題が途中のときはその課題の続き、終了のときは結果へのリンクが 2 つ）、説明の文言の検査（#19）。例の図が本番・練習の内容と一致しないこと |
| | `components/layout/Page.test.tsx` | 同じパスで `focusKey` が変わると、`scrollTargetRef` があれば見出しに `focus({ preventScroll: true })`、続けて対象に `scrollIntoView({ block: "nearest" })`（`behavior` なし）を呼ぶこと、`scrollTargetRef` がなければ引数のない `focus()` だけで、パスの移動ではどちらでも引数のない `focus()` だけであること、直接開いた最初の描画では何も呼ばないこと（#20） |
| | `screens/PracticeScreen.test.tsx`・`TestScreen.test.tsx` | 練習の見出しが「練習 n / N」で説明が 1 問目だけにあること、回答の前には印がなく、回答のあと正しい選択肢だけに `data-correct` と `practice.correctMark` が付き、解説と次へのボタンのまとまりが `scrollIntoView({ block: "nearest" })` で見える位置へ移ること。本番では最初の描画、回答のあと、時間切れのあとのどれにも `data-correct` がないこと（#20） |
| ルーター | `router/router.test.tsx` | ガードによるリダイレクト（続きの途中のセッションは結果の画面から `/test` へ、終了したセッションの `/test` は結果へ）、4 つの使わなくなったアドレス（セッションがなければ `/`、終了していれば結果、図形の課題の続きの途中なら `/test`。NotFound にならないこと）、`/start/short`、`/sources` がセッションなしで表示されること |
| 全体 | `app.flow.test.tsx` | トップから 64 問を経て結果を見て、`/privacy` で削除するまでの一連の流れ、`/privacy` と受検中のフッター以外に削除ボタンがないこと、読み込み中に削除ボタンがないこと、読み込みエラーの画面の再読み込みと削除、短縮版から続きを受けて 64 問の結果になる流れ、前の版のセッションが通知つきで破棄されること、`/sources` への 3 つのリンク |

- ビルド後のファイルは `npm run check:build`（`tools/build/check.ts`。CI ではビルドの後）で確かめます。メモリの中でもう一度ビルドし、出力した JS がすべて同じ名前と大きさで `dist/assets` にあること、500 kB を超えるファイルがないこと、最初に読み込む量（入口、その静的な import、大きいほうのカタログ）が予算（`FIRST_LOAD_BUDGET`）の内であること、5 つの `*.screens.tsx` と 2 つのカタログが動的な入口で、入口から静的にたどれないこと、React DOM が入口の外の自分のチャンクにあること、ビルドした `index.html` にインラインのスクリプトとスタイルがないことを確かめ、チャンクごとの大きさ（gzip を含む）を出力します（`-- --modules` でモジュールごと）。CSP を適用した本番での確認は、デプロイ後に手で行います（[`deployment.md`](../development/deployment.md)）。

### 長いシミュレーションのテスト

`npm run test:slow`（設定は `vitest.slow.config.ts`、ファイルは `*.slow.test.ts`）で実行します。`npm test` とは分け、遅い環境でも既定の実行が時間の上限に近づかないようにしています。CI では実行せず、生成物を作り直して比べる確認とあわせて `npm run check:data` にまとめ、関係するものを変えたときに手で実行します。数の多さそのものが目的の実行だけを置き、同じコードの小さな実行は `npm test` に残します。数列の課題（#13）の全体の求め直しはここに置かず、`npm run sim:series -- --check`（`check:data` に含む）だけで行います（同じ計算を 2 度しないため）。心的回転課題（#13）の推定の全体の求め直し、シードを固定した 1 組、小さな検出力の確認も、GitHub の 4 コアのランナーでは時間の上限を超えるのでここに置かず、`npm run sim:mental-rotation:heavy` で手で実行して `heavy-record.json` に記録します（所有者の決定、2026-12-08）。

| 対象 | 確認すること |
|---|---|
| `src/core/irt/cat.slow.test.ts` | 同梱の項目バンクで、5,000 本の受検と固定した 9 本の道筋での僅差の検査（相対 1e-9） |
| `tools/correction/generate.slow.test.ts` | スレッドの数（1 と 3。1,500 回で 500 回ずつの 3 つの塊を 3 つのスレッドが 1 つずつ受け持つ）で表と生成の記録が変わらないこと |
| `tools/correction/validate.slow.test.ts` | 回帰の実行（各版・各 θ で 4,000 回）が事前に決めた基準を満たすこと、短縮版の θ = −2 で補正した区間が下限以上を覆い、元の区間より多く覆うこと、精度の回帰の下限（θ ~ N(0,1) で各版 20,000 回、#38 の固定の形式の信頼性と RMSE を上回ること） |
| `tools/reestimate/baseline.slow.test.ts` | コミット済みの `fixed-form-baseline.json` が作り直した値と一致すること、同じ関数を ds-001 の clone の平均のバンクで実行すると 4 つの値が `PRECISION_BASELINE` と `BASELINE.ANCHOR_TOL` 以内であること（#51） |
| `tools/symmetry-span/estimate.slow.test.ts` | コミット済みの `estimates.json` が、すべての当てはめ、再出発、ブートストラップを求め直した値と、事前に決めた `--check` の許容差の内で一致すること（#13） |
| `tools/mental-rotation/calibration.slow.test.ts` | 実データの当てはめから小さな大きさで確認の記録を書き出し（形、`codeHash`）、各 p が自分の salt と設計のデータで 1 つずつ求めた値と一致すること（#13。手元で 40 秒ほど） |

### 実ブラウザテスト

`npm run test:browser`（設定は `vitest.browser.config.ts`、Playwright の Chromium）で実行します。`npm test` とは分け、jsdom では確かめられないものだけを置きます。初回は `npx playwright install chromium` が必要です。

| 対象 | テスト | 確認すること |
|---|---|---|
| `screens/TestScreen.browser.test.tsx` | 実際のキー入力 | 数字キーで選び Enter で確定すると次の問題に進み、フォーカスが見出しに移る |
| `screens/TestScreen.browser.test.tsx` | 図形のレイアウト | 行列と 4 つの選択肢が大きさを持って描かれる |
| `screens/TestScreen.layout.browser.test.tsx` | 図形の課題のレイアウト（#20） | フレームの中の `/test` で、375×667 では両言語の 1 問目と次の問題で行列・選択肢・残りの秒数・回答のボタンが画面に収まり文書がスクロールしないこと、320×640 でも同じで選択肢の幅がタッチの大きさ以上であること、667×375・768×1024・1024×768 で選択肢が行列の右にあること（768×1024 は 2×2、667×375 は 1 行）、警告が出ても行列と選択肢が動かないこと、375×400 で行列が 12rem で止まり `<main>` がスクロールしフッターがその下にあること、`<main>` を下までスクロールして回答すると見出しがフォーカスを持ち行列の上端が見え、`focus({ preventScroll: true })` と `scrollIntoView({ block: "nearest" })` が 1 回ずつ呼ばれること、キー操作の案内がタッチの端末（`(hover: none)` を先に確かめる）で隠れること、ダークの配色でも収まり `--item-*` の塗りが変わらないこと |
| `screens/PracticeScreen.layout.browser.test.tsx` | 図形の練習のレイアウト（#20） | 4 つの画面の大きさと両言語で、回答のあと解説・「次の練習問題へ」・正しい選択肢が画面に収まること、明暗どちらの配色でも正しい選択肢の枠の色がほかの選択肢と違い薄くならないこと |
| `frame.layout.browser.test.tsx` | ほかの課題の受検中の包み（#20） | 対称スパン課題と心的回転課題の練習と本番を 320×640 のフレームで開くと、`<main>` ではなく文書がスクロールし、図が大きさを持ち、フッターが内容の下にあること |
| `screens/ResultScreen.browser.test.tsx` | 年齢層の選択 | 日本語の表示で、キーボードで年齢層を選ぶと年齢層の行が加わる |
| `screens/ResultScreen.browser.test.tsx` | 基準のラジオ | Tab で選択中のラジオに届き、矢印キーで基準が替わり、値の領域が更新される |
| `core/irt/cat.browser.test.ts` | ブラウザの JavaScript エンジンでの出題の規則 | 固定した 9 本の道筋（シード 0・1・4294967295 × 全問正答・全問誤答・交互）をエンジンで受けると、Node と同じ問題の id になる。Chromium だけで、Node と JavaScript エンジンが同じなので、確かめるのはブラウザ向けのバンドル。Firefox と Safari では実行しない |
| `styles/theme.browser.test.ts` | 配色の切り替え | `prefers-color-scheme: dark` で画面の色が変わり、課題の図形の色（`--item-*`）は変わらない |
| `screens/symmetry-span/figures.browser.test.tsx` | 思い出す格子のキー操作 | 格子が一つのタブ位置で、矢印キーと Home・End で移り、Enter と Space で選び、フォーカスの輪が見え、Tab で一度に抜けること。マスがファイルの列の数ごとに行に並ぶこと |
| `screens/symmetry-span/figures.browser.test.tsx` | 模様と格子の描画 | SVG が大きさを持って描かれ、塗りが明暗どちらの配色でも同じであること |
| `screens/mental-rotation/figures.browser.test.tsx` | 心的回転課題の試行のキー操作 | 試行を示すと最初の選択肢にフォーカスが移り、Tab で選択肢を移り、Space と Enter で選ぶか外し、フォーカスの輪が見え、最後の選択肢の次に確定のボタンへ移ること。選択肢がファイルの行の数に並ぶこと |
| `screens/mental-rotation/figures.browser.test.tsx` | 立方体の図の描画 | 図と鏡像が大きさを持って描かれ、形が違い、面ごとの塗りと線が明暗どちらの配色でも同じであること |
| `frame.sitting.browser.test.tsx` | 受検中の削除のダイアログ（#20） | 図形の課題の最後の問題、心的回転課題の最後のブロック、符号置換課題のブロックの時間がダイアログを開いている間に切れても、結果の画面でダイアログが開いたままフォーカスを保つこと、キャンセルで結果の見出しにフォーカスが移りダイアログと状態の行がなくなること、削除で保存データが空になり `/` で `common.deleted` を示すこと。4 つの課題の練習と本番で、ダイアログを開いている間の数字・Enter・Space・矢印キーが何も変えないこと |
| `app.lazy.browser.test.tsx` | 必要になったときの読み込み（#74） | `boot` で起動し、4 つの課題それぞれについて、開始のパスを直接開いたときと、トップの開始のリンクから移ったときに開始の画面が出て、読み込んだカタログが表示する言語の 1 つだけであること、保存したセッションで `/symmetry-span/test` を直接開けること、言語の切り替えでもう一方のカタログを一度だけ読み込むこと、読み込み中の行に遅れて文が入ってもフッターが動かないこと。開発サーバーで動くので、本番のチャンクと CSP は確かめない |
| `screens/symbol-coding/symbol-coding.browser.test.tsx` | 符号置換課題の入力と描画 | 実際の数字キーと画面のボタンで回答が記録されること、320 px の幅で対応表が一つの行に収まり数字のボタンがタッチの大きさ以上であること、記号の塗りと線が明暗どちらの配色でも同じであること、結果の詳細で矢印キーで年齢層を選ぶと行が加わること |
| `screens/vocabulary/vocabulary.browser.test.tsx` | 語彙の課題の操作と描画 | 語が出ると最初の選択肢にフォーカスが移り、Tab で移って Enter で選んだ選択肢が記録されること、フォーカスの輪が見えること、広い画面では選択肢が一行に並び 320 px の幅では折り返して画面からはみ出さないこと、語と選択肢の色が明暗で同じであること |

## 12. リリースと較正のパイプライン

### CI とデプロイ

- ワークフローは `.github/workflows/ci.yml` の 1 本で、`pull_request` と `push` で動きます。Node 24 を使い、コマンドはリポジトリのルートで実行します。
- すべてのアクションをコミット SHA で固定し、バージョンのコメントを付けます。Dependabot（npm とアクション、週 1 回）が更新します。
- 最上位の権限は `contents: read` です。
- ジョブ `verify`: `npm ci` → `npm run typecheck` → `npm run lint` → `npm test` → 3 つの事前の登録の固定（`prereg-check.ts`）→ Chromium の導入 → `npm run test:browser` → `npm run build` → `npm run check:build` → `dist` をアーティファクトとしてアップロード。長いシミュレーションと生成物の作り直しは CI では実行せず、`npm run check:data` で手で実行します。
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

- いまの尺度のファイルの `norms` は、公開データをつないだ推定（`status: "estimated"`）で、`normed` は `false` です。
- 画面は推定値を、基準の名前を添えて「推定 IQ（参考値・日本の成人基準）」のように、区間、前提と限界、算出方法とともに示すだけです。
- 標本を明示した研究で標準化（母集団の基準表）を行うまでは、`normed: true` にしません。行う場合は、標本、収集期間、方法を記録できるよう `norms` の形を見直し、新しい `dataVersion` として公開します。
- この別の研究として集める道は、[呼称の受け入れ基準](./iq-readiness.md) の道筋 A にあたります。どの集め方でも、収集を始める前に #11 を決め直します。
- 項目と正答は公開されているため、露出は大きくなります。較正済みの、より大きな項目バンクが必要です。

## 13. ロードマップ

MVP は Gf だけを測りました。ほかの能力は、同じ「独自の課題、ブラウザ内での処理、暫定であることの明示」という方針で足しています。

| 段階 | 能力 | 課題の方向性 | 今の状態 |
|---|---|---|---|
| 1 | Gf（流動性推理） | MVP。図形行列の独自課題 | 図形の課題（`matrix`）。数列の課題は精度の条件を満たさず、載せない（#13） |
| 2 | Gv（視覚処理） | 心的回転、図形の構成 | 時間を区切った心的回転課題（`mental-rotation`）を試験的な課題として足した（#13） |
| 3 | Gwm（作業記憶） | 位置や系列の保持と操作 | 対称スパン課題（`symmetry-span`）を試験的な課題として足した（#13） |
| 4 | Gc（結晶性知能） | 語彙や一般知識。言語ごとに別の項目と較正が必要 | 英語の語彙の課題（`vocabulary`）を試験的な課題として足した（#13。英語を母語とする人向け）。日本語の課題は、使える公開データが見つからず、ない |
| 5 | Gs（処理速度） | 時間内の単純な判断。端末の遅延の扱いを先に設計する | 90 秒の符号置換課題（`symbol-coding`）を試験的な課題として足した（#13。時計の規則は心的回転課題と同じで、入力の方法と端末の差は区間に含めず注記する） |

- 課題ごとの推定値は基準集団が違い、互いに比べられません。領域を合わせた得点（合成得点）は、同じ人が複数の課題を受けたデータで重み付けや因子構造を決めるまで作りません（#13）。

- どの段階でも、較正と標準化が済むまでは暫定の θ を中心に示します。母集団を基準にした値は、Gf と同じく公開データからの推定であることを名前と区間で示せる場合に限ります。

### 次の候補と、進めるのに要るもの

5 つの領域に課題を置いたあとの候補です（2026-12-17 に見直し、#18）。どれも、今の方針（人から回答を集めない #11、利用条件が合いパラメータか基準値が公開されたデータに限る）のままでは進められず、要るものがそろったときに Issue を立てて決めます。

| 候補 | 進めるのに要るもの | 関係する Issue |
|---|---|---|
| 日本語の Gc の課題 | 利用条件が合い、日本の成人の項目の値か基準値が公開されたデータ。確かめた候補（LexJP、JALEX、単語親密度、WikiVocab）はどれも使えない（[調査ノート](../reference/research-notes.md) の「Gc の候補の確認」） | #13 |
| 試験的な課題の受け入れの条件を満たすこと | 条件と方法は値を求める前に固定していて、結果を見て変えません。満たすには、別の公開データで推定し直すか、回答が要ります | #13 |
| 領域を合わせた得点と、領域どうしの比較 | 同じ人が複数の課題を受けたデータ。重み付けと因子構造はそのデータで決めます | #13・#11 |
| 処理速度の課題の端末と入力の方法による差 | 端末ごとの差を確かめるデータ。それまでは区間に含めず注記します | #13 |
| 日本の成人の年齢別の基準 | 日本の成人を代表する標本 | #14 |
| 信頼性と妥当性の検証 | NORYTHIA の問題を受けた人の回答（公開データとシミュレーションの範囲の中間版は [技術資料](../reference/technical-report.md)） | #15 |
| 呼称の解禁 | [呼称の受け入れ基準](./iq-readiness.md) を満たすこと | #17 |
| 過去の結果との比較 | 保存の方針（期間、端末の中だけに置くこと）を決め直すこと。今は結果を 1 時間で消し、完了日の記録は日付と版だけを持ちます | ― |

企画にあった機能のうち、認知能力のトレーニング、子ども向けのクイズ、広告、百分位と順位の表示は、対象（成人の測定）か方針（外部のスクリプトを足さない、順位や優越を表す言葉を使わない）に合わないので、候補にしません（#18）。
