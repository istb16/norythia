# 開発ガイド

NORYTHIA の開発環境、コマンド、テスト、データの再生成など、開発に必要な細かな情報をまとめます。概要はリポジトリ直下の [`README.md`](../../README.md)（日本語版は [`README.ja.md`](../../README.ja.md)）、デプロイと運用は [`deployment.md`](./deployment.md) にあります。

## 技術スタック

| カテゴリ | ライブラリ / バージョン |
|---|---|
| UI フレームワーク | React 19 |
| ビルドツール | Vite 8 |
| 言語 | TypeScript 7（ESLint だけ 6） |
| データ検証 | valibot 1 |
| フォント | Inter Variable（@fontsource で同梱。日本語はシステムフォント） |
| テスト | Vitest 5（jsdom / Playwright の Chromium） |
| ホスティング | Firebase Hosting |

## 構成

Vite のプロジェクトルートはリポジトリのルートです。

| パス | 内容 |
|---|---|
| `src/` | アプリのコード（`core/` は React と DOM に依存しないロジック、`battery/` と `core/battery/` は課題のレジストリ） |
| `public/` | ロゴなどの静的ファイル |
| `public/data/` | 実行時に読み込むデータ（項目、モデルの定数、尺度、結果の文面） |
| `tools/` | 開発用の Node コード（`items/` 項目ジェネレーターと、較正していない候補の問題（`items/candidates/`、#18）、`norms/` 推定値のジェネレーターと PIAAC の集計、`validation/` 検証調査のデータ（ds-007）の列を減らすツールと項目パラメータの安定性の確認、`reestimate/` ずれの大きい 5 単位の再推定と、固定の形式の精度の比べる元の求め直し（#51）、`series/` 数列の課題の事前に決めた方法と生成器の仕様、論文の表の書き写し、受け入れの条件のシミュレーションとその記録（#13）、`symmetry-span/` 対称スパン課題の事前に決めた方法、生データの書庫からの抜き出し、パラメータの推定、正確な補正表とデータの生成（#13）、`mental-rotation/` 心的回転課題の事前に決めた方法、元のファイルからの抜き出し、パラメータと図の見込み幅の推定、正確な補正表とデータの生成（#13）、`contribution/` 回答の保存先の規則の確認、集まった回答の集計、期限を過ぎた回答の削除（#11）、`build/` ビルドの確認と、必要になったときに読み込むものの境界のテスト（#74）、リポジトリ単位のテスト）。バンドルしません |
| `contribution-store/` | 同意した人の回答の保存先（Firestore）の規則と設定（#11。手順は [`contribution-store.md`](./contribution-store.md)） |
| `docs/` | 設計資料（日本語） |
| `firebase.json` | Hosting の設定（リライトとセキュリティヘッダー） |
| `.github/` | CI とデプロイのワークフロー、Dependabot |

## セットアップ

Node 26 以上が必要です。コマンドはすべてリポジトリのルートで実行します。

```bash
npm ci
```

## 開発

```bash
npm run dev
```

## ビルド

```bash
npm run build
```

ビルド結果は `dist/` に出力されます。確認は `npm run preview`。

```bash
npm run check:build                 # ビルドしたチャンクの大きさと、必要になったときに読み込むものの境界を確かめる
npm run check:build -- --modules    # チャンクごとに、モジュールごとの大きさも出力する
```

`check:build`（`tools/build/check.ts`、#74）は `npm run build` のあとに実行します。メモリの中でもう一度ビルドし、`dist/assets` のファイルと名前と大きさが同じことを確かめてから、500 kB を超えるファイルがないこと、最初に読み込む量（入口、その静的な import、大きいほうのカタログ）が `FIRST_LOAD_BUDGET` の内であること、課題ごとの画面（`src/battery/<id>.screens.tsx`）とカタログが別のチャンクで入口から静的にたどれないこと、React が自分のチャンクにあること、ビルドした `index.html` にインラインのスクリプトとスタイルがないことを確かめます。CI ではビルドの後に実行します。予算を上げるときは、理由をコミットに書きます。

## 型チェック・Lint

```bash
npm run typecheck
npm run lint
```

### TypeScript 6 を残している理由

型チェックとビルドの前の確かめは TypeScript 7 の `tsc` で行う。`typescript-eslint` の peerDependencies が `typescript >=4.8.4 <6.1.0` で 7 系を含まないため、`typescript` は 6.0 系（`~6.0.3`）を残し、7 系は `@typescript/native` という別名で並べて入れている。Dependabot でも `typescript >=6.1` は上げない。

- `typescript-eslint` が 7 系に対応したら、`typescript` を 7 系に上げて `@typescript/native` と Dependabot の除外を外し、スクリプトを `tsc` に戻す
- 確認方法: `npm view typescript-eslint peerDependencies`

## テスト

```bash
npm test               # 単体テスト（Vitest。node / jsdom）
npm run test:watch     # 変更を監視して実行
npm run test:coverage  # カバレッジ（coverage/ に HTML も出力）
npm run test:slow      # 長いシミュレーションのテスト（*.slow.test.ts）
npm run test:browser   # 実ブラウザテスト（Playwright の Chromium）
npm run test:all       # 単体テスト、長いシミュレーション、実ブラウザテストのすべて
```

- 長いシミュレーションのテスト（`*.slow.test.ts`、設定は `vitest.slow.config.ts`）は、5,000 本の受検での僅差の検査、補正表の回帰の実行、精度の回帰の下限のように、数の多さそのものが目的のものです。`npm test` には同じコードの小さな実行だけを残しています。
- 実ブラウザテスト（`*.browser.test.ts(x)`、設定は `vitest.browser.config.ts`）は、初回だけ `npx playwright install chromium` が必要です。対象は、実際のキー入力とフォーカスの移動、図形のレイアウト、`prefers-color-scheme` での配色の切り替え、ブラウザの JavaScript エンジンで動かす出題の規則（固定した 9 本の道筋）のように、jsdom では確かめられないものに限っています。
- CI（`.github/workflows/ci.yml` の `verify`）は、型チェック、Lint、単体テスト、対称スパン課題と心的回転課題と符号置換課題の事前の登録の固定（`node tools/symmetry-span/prereg-check.ts`、`node tools/mental-rotation/prereg-check.ts`、`node tools/symbol-coding/prereg-check.ts`）、実ブラウザテスト、ビルド、ビルドの確認（`npm run check:build`）を実行します。事前の登録の固定を、そのマージコミットと比べて確かめるので、チェックアウトは履歴をすべて取ります（`fetch-depth: 0`）。
- めったに変わらないデータを作り直して比べる確認は、CI では毎回実行しません。長いシミュレーションのテスト（`npm run test:slow`）と、補正表（`npm run gen:correction -- --check`）、数列の課題の記録（`npm run sim:series -- --check`）、対称スパン課題と心的回転課題と符号置換課題と語彙の課題のデータのファイル（`npm run gen:symmetry-span -- --check`、`npm run gen:mental-rotation -- --check`、`npm run gen:symbol-coding -- --check`、`npm run gen:vocabulary -- --check`）の作り直しによる検査は、`npm run check:data` にまとめてあります。出題の規則、補正表、検証、課題のデータの生成、そのジェネレーターやシミュレーションのコードを変えたときに、手で実行します（手元の 24 コアで数分）。
- 1 ファイルだけ: `npx vitest run src/core/irt/eap.test.ts`

## 項目データの再生成

```bash
npm run gen:items
```

`public/data/` の `items.v1.json`・`practice.v1.json`・`manifest.json` を `tools/items/` の仕様から生成します。5 単位のパラメータは、`tools/items/reestimated-clones.json`（下の「5 単位の再推定の作り直し」）の値を ds-001 の clone の値の代わりに入れて平均します。生成したファイルはコミットし、生成結果と一致することをテストで確かめています。

`DATA_VERSION`（`tools/items/generate.ts`）を上げたときや、項目・`model.v1.json` を変えたときは、次の順に作り直します。

1. `npm run gen:items`
2. 手書きの `model.v1.json` の `dataVersion` をそろえる
3. `npm run gen:correction`（補正表。項目と `model.v1.json` を読むので、この二つのあと）
4. `npm run gen:norms`
5. `npm run sim:baseline`（固定の形式の比べる元。項目と `model.v1.json` の `inputsHash` を記録するので、項目を変えたら作り直す）
6. `npm run sim:correction -- --record`（精度の記録。`dataVersion`・`inputsHash`・`tablesHash`・`pathDigest` を記録するので、項目、`model.v1.json`、規則、補正表のどれかを変えたら作り直し、資料の値を記録に合わせる）

## 候補の問題の再生成（#18）

```bash
npm run gen:candidates
```

足すために作った図形の問題（48 構造、96 問）を `tools/items/candidates/candidates.v1.json` に生成します。難しさをまだ決めていないので、採点には使いません。同じコマンドは、描画に要るものだけを抜き出した `public/data/candidates/items.v1.json` も書きます。これは、回答の提供を選んだ人への追加の問題（#11）でだけ読み込みます。生成結果とコミットしたファイルの一致は、`npm test` で確かめます。

- 構造の一覧は `specs.ts`、数と重ね合わせの問題の描き方は `group.ts`、答えが一つに決まるかの確認は `solve.ts` にあります。
- 問題が変わる変更をしたら `CANDIDATE_VERSION`（`generate.ts`）を上げます。回答を集めたあとは、その版の問題を変えません。
- 作り方と確かめたことは、[調査ノート](../reference/research-notes.md) の「足す図形の問題の候補（#18）」にあります。

## 5 単位の再推定の作り直し

```bash
npm run gen:reestimate             # tools/items/reestimated-clones.json を書き出す
npm run gen:reestimate -- --check  # 作り直してコミット済みのファイルと比べる（書き出さない）
npm run sim:baseline               # tools/reestimate/fixed-form-baseline.json を書き出す
npm run sim:baseline -- --check    # 作り直してコミット済みのファイルと比べる（書き出さない）
npm run sim:correction -- --baseline tools/reestimate/fixed-form-baseline.json
```

#49 で「ずれが大きい」に当たった 5 単位の、ds-007 に出た 7 つの clone の (a, b) を、ds-004 と ds-007 の回答から `tools/reestimate/` で推定し直します（#51）。方法と受け入れの条件は値を計算する前に `tools/reestimate/rule.ts` に固定したもので、結果を見て変えません。手順と結果は [調査ノート](../reference/research-notes.md) の「ずれの大きい 5 単位の再推定（#51）」にあります。

- ネットワークは使わず、乱数も使わないので、同じ入力からは同じファイルになります。手元の実行で約 2 秒です。条件 E1〜E4 のどれかを満たさなければ、何も書かずに止まります。止まったときに範囲や定数を変えたり、ほかの方法に切り替えたりはしません。
- 推定し直した値を作り直したら、上の「項目データの再生成」の順に作り直します（`DATA_VERSION` も上げる）。
- `sim:baseline`（`tools/reestimate/baseline-cli.ts`）は、今のバンクで #38 の固定の形式の精度（信頼性と RMSE）を求め直し、同じ関数で ds-001 の clone の平均のバンクの値も求めて、`PRECISION_BASELINE` から `BASELINE.ANCHOR_TOL` 以内であること（錨）を確かめます。手元の実行で約 21 秒です。`sim:correction -- --baseline <file>` は、その値に対しても #44 の厳しい精度の基準を当てはめ、2 つ目の表を出します。ファイルの `dataVersion` と `inputsHash` が今のバンクと違えば止まります。
- `tools/reestimate/estimate.test.ts` が上書きのファイルと作り直した値の一致を、`baseline.test.ts` が比べる元のファイルの形と版を確かめます。比べる元の値そのものの一致と錨は `baseline.slow.test.ts`（`npm run test:slow`）です。

## 補正表の再生成

```bash
npm run gen:correction                         # correction.v1.json と生成の記録を書き出す
npm run gen:correction -- --check              # 作り直してコミット済みのファイルと比べる（書き出さない）
npm run gen:correction -- --check --workers 4  # スレッドの数を指定する（既定は使えるコアの数）
npm run sim:correction                         # コミット済みの表を検証し、結果の表を出力する
npm run sim:correction -- --record             # 同じ検証のあと、精度の記録 tools/correction/precision-record.json を書き出す
```

`public/data/correction.v1.json`（版ごとの EAP の縮みの補正表）と `tools/correction/generation-record.json`（生成の記録。配信しない）を、コミット済みの `items.v1.json` と `model.v1.json` から `tools/correction/` のシミュレーションで作ります。シミュレーションはアプリと同じ適応型の出題の規則（`src/core/irt/cat.ts`）で受検を進めます。形と作り方は [`implementation-design.md`](../design/implementation-design.md) の「`correction.v1.json`」にあります。

- ネットワークは使いません。シードを固定しているので、同じ入力からは同じファイルになります。反復は `worker_threads` に分けて計算し、出力はスレッドの数によりません。
- 所要時間（80,000 反復 × 81 節点）: 手元（24 コア）の既定の設定で約 18 秒、`--check --workers 4` で約 70 秒（シミュレーション 68.9 秒）でした（2026-12-01）。CI の `ubuntu-latest` は 4 コアなので、`--check` は同じ程度から 2 倍ほどと見込んでいます。予算は 4 スレッドで 5 分です。
- 生成したファイルはコミットします。読み込み時に、項目と `model.v1.json` から求め直した `inputsHash`（項目、構造、求積、`cat` の定数、規則の版 `CAT_RULE_VERSION`）と、表から求め直した `tablesHash` が一致しなければ拒否します。項目や `model.v1.json` を変えて作り直し忘れると、テストとアプリの読み込みが失敗します。出題の規則を変えたら `CAT_RULE_VERSION` を上げて作り直します。
- 実行すると、節点ごとの平均と分位点とそのモンテカルロ誤差（単調化の前）、表の範囲、曲線ごとの単調化の違反と直した節点、`ruleVersion`・`pathDigest`、実行時間を表示します。
- `--check` は全体を作り直し、構造、版、`method` の定数、`inputsHash`、節点、問題数が一致し、表の値が 1e-3 以内であることを確かめます。生成の記録も作り直し、`ruleVersion`、`pathDigest`（600 本の出題の道筋の FNV-1a）、直した節点の番号が一致し、直す前の値が 1e-3 以内であることを確かめます。ずれがあれば 0 以外で終わります。ジェネレーターのコードの変更はハッシュでは見つからないので、ジェネレーターや規則を変えたら、これを手で実行します（`npm run check:data` に含む）。単体テスト（`tools/correction/generate.test.ts`）は、10 点ごとの節点を先頭 4,000 反復で作り直す、短い検査だけを行います。
- `sim:correction`（`tools/correction/validate-cli.ts`）は、表とは別のシードで、アプリと同じ出題の規則で受検をシミュレーションし、コミット済みの表で補正した θ と区間の被覆率、偏り、周辺信頼性、時間切れと続けた結果の場合を表にして出力します。手元の実行で約 2 分かかります。事前に決めた基準（[調査ノート](../reference/research-notes.md) の「EAP の縮みの補正（#38）」）と精度の基準（同じく「適応型の出題（#44）」）を一つでも外れると 0 以外で終わります。表や項目や規則を変えたら実行し、調査ノートの表を出力に合わせて直します。単体テスト（`tools/correction/validate.test.ts`）は、同じ基準を各 4,000 回の短い実行で、精度は各版 20,000 回の下限（固定の形式を上回ること）だけを確かめます。精度の厳しい基準は CI では実行しません。
- `sim:correction -- --record` は、すべての基準を満たしたときだけ、固定の θ と θ ~ N(0, 1) の実行の値を丸めずに `tools/correction/precision-record.json`（精度の記録）に書きます。出どころとして `dataVersion`、`inputsHash`、`tablesHash`、規則の版、`pathDigest`、シード、θ の並び、回数も書きます。資料に引く精度の値（[呼称の受け入れ基準](../design/iq-readiness.md)、[実装設計](../design/implementation-design.md) の「測定の精度」、調査ノートの #51 の「今の値」、[技術資料](../reference/technical-report.md)）の正はこの記録です。CI でシミュレーションをやり直すことはせず、単体テスト（`tools/correction/precision-record.test.ts`）が、出どころが今のファイルと定数に一致することと、資料の値が記録を丸めた文字列と一致することを確かめます。項目、`model.v1.json`、規則、補正表を変えると、記録を書き直すまでこのテストが失敗します。

## 推定値のデータの再生成

```bash
npm run gen:norms
```

`public/data/scale.v1.json`（基準集団ごとの推定値の値。日本の成人と米国の成人）を、リポジトリにある ds-004・ds-005・ds-006 から `tools/norms/` で計算して書き出します。手順と仮定は [`research-notes.md`](../reference/research-notes.md) の「日本の成人を基準にした推定値（#26）」と「米国の成人を基準にした推定値（#22）」にあります。

- ネットワークは使いません。bootstrap はシードを固定しているので、同じ入力からは同じファイルになります。
- 生成したファイルはコミットします。`tools/norms/generate.test.ts` がコミット済みのファイルと生成結果の一致を確かめるので、CI でも検査されます（bootstrap を 1 度だけ行うため、比較はここだけにしています）。コミット済みのファイルそのものの検査は `tools/shipped-scale.test.ts` で行い、ほかのテストは、コミット済みの尺度のファイルを読まず、fixture（`src/core/norms/testing.ts`）を使います。
- 較正の標本の除外の人数（70・8・7、和集合 83、残り 1,501）や、尺度の確認（平均と標準偏差がそれぞれ 0 と 1 から 0.1 以内）を満たさなければ、ツールは例外で止まります。止まったときに幅を広げたり、ほかの標本に切り替えたりはしません。

## PIAAC の集計の作り直し（ローカルだけ）

ds-006 の `piaac-aggregates.json` は、PIAAC 第 2 サイクルの公開用個票から作る自前の集計値です。個票はリポジトリに置かないので、CI では実行せず、作り直すときだけローカルで次の手順を踏みます。

1. 日本と米国の公開用個票（CSV）を、ds-006 の `NOTICE.md` にある URL から取得し、リポジトリの外か Git で無視される場所（`.ai/` など）に置きます。ファイルの日付が `NOTICE.md` の記録と違うときは、集計の前に記録を直します。
2. リポジトリのルートで実行します。

   ```bash
   npm run gen:piaac -- <path>/prgjpnp2.csv <path>/prgusap2.csv
   ```

3. `docs/reference/datasets/ds-006/piaac-aggregates.json` が書き換わります。列の欠け、知らない年齢の符号、国の中で一定でない `VENREPS`・`VEFAYFAC`、`FAY` 以外の `VEMETHOD` があれば、ツールは例外で止まります。
4. `npx vitest run tools/norms/piaac.test.ts` で、平均が報告書の値と 1 点以内で合うこと、固定した標準偏差、反復重みの数（日本 80、米国 44）を確かめます。値が変わったときは、理由を確かめてからテストの固定値と `NOTICE.md` を直します。
5. 続けて `npm run gen:norms` を実行し、`scale.v1.json` も作り直します。
6. 個票ファイルや、その行単位の抜き出しは、コミットしません。コミットしてよいのは `piaac-aggregates.json` と `NOTICE.md` だけです。

## 検証調査のデータ（ds-007）の作り直しと報告

ds-007 は、MaRs-IB の検証調査の回答です（内容と出典は ds-007 の `NOTICE.md`）。分析の方法、事前に決めた基準、結果は [調査ノート](../reference/research-notes.md) の「検証調査のデータでの確認（#49）」にあります。

- **列を減らす作業（一度だけ、ローカル）**: 上流のコミットの `04_Validation/data/` をリポジトリの外に取得し、`node tools/validation/reduce.ts <取得した 04_Validation/data のパス>` を実行します。8 つの入力の SHA-256・見出し・値をすべて確かめてから書き出し、1 つでも外れたら何も書きません。元の `metadata.csv`・`rpm.csv`・`surveys.csv`・`timing.csv` はコミットしません。
- **報告**: `npm run report:validation`（`tools/validation/cli.ts`）が、コミット済みの ds-007 だけを読み、標本ごとの事前分布、族 A と族 B の判定の表、難しさの再推定、能力による当てはまりの違い、信頼性、Raven との相関の表を Markdown で出力します。ネットワークは使わず、bootstrap はシードを固定しているので、同じ入力からは同じ出力になります。手元の実行で数秒です。
- **テスト**: `tools/validation/analysis.test.ts` と `cli.test.ts` が、判定に当たった単位、事前分布、相関、信頼性などの値を固定しています。データやコードを変えて値が動いたら、理由を確かめてから、テストの値と調査ノートの表を出力に合わせて直します。事前に決めた基準（`tools/validation/rule.ts`）は、結果を見て変えません。

## 数列の課題の事前に決めた条件（#13）

数列の課題 `series` の測定の方法、受け入れの条件、問題の生成器の仕様は、値を一つも求める前に [調査ノート](../reference/research-notes.md) の「数列の課題（#13）」に決めました。そのあとのシミュレーションでは受け入れの条件を満たさなかったので（同じ節の「基準との照合」）、課題は登録しません。

```bash
node tools/series/extract.ts <記事の XML のパス>  # ds-008 の 5 つの CSV を書き写す（一度だけ、ローカル）
node tools/series/prereg.ts                       # 凍結したファイルのハッシュを出力する
npm run sim:series                                # 条件を求め直し、tools/series/design-record.json を書き出す
npm run sim:series -- --check                     # 求め直してコミット済みの記録と比べる（書き出さない）
npm run sim:series -- --check --workers 4         # スレッドの数を指定する（既定は使えるコアの数。結果は変わらない）
npm run sim:series -- --check --record <file>     # 別の記録のファイルと比べる（テスト用。書き出すときはそのファイルに書く）
```

- **書き写し**: ds-008 は、論文（Loe et al. 2018）の PubMed Central の記事の XML から `tools/series/extract.ts` で作りました。XML の SHA-256 と 5 つの表の形をすべて確かめてから書き出し、1 つでも外れたら何も書きません。XML はコミットしません。取得元とハッシュは ds-008 の `NOTICE.md` にあります。
- **凍結したファイル**: `tools/series/rule.ts`、`gen-rule.ts`、ds-008 の 5 つの CSV です。`tools/series/prereg.ts` の `frozenFilesHash()` が改行を LF にそろえて 1 つの SHA-256 を求め、`tools/series/rule.test.ts` が調査ノートのハッシュの行と定数に一致することを確かめます。結果を見てこれらを直しません。
- **テスト**: `tools/series/dataset.test.ts` が書き写しの確認 D1・D2（表の形と、Table 4・6 からの予測と Table 8 の印刷された値の一致）を、`extract.test.ts` が、置いたファイルから組み立てた XML での書き写しの再現と、ハッシュの違う XML の拒否を確かめます。環境変数 `SERIES_ARTICLE_XML` に記事の XML のパスを入れると、元の XML からの書き写しが置いたファイルと一致することも確かめます。
- **シミュレーション**（`sim:series`、`tools/series/cli.ts`）: 事前の登録の固定を確かめたあと、D1〜D3、Table 8 への REML の当てはめ、長さの段（k = 2〜6）ごとの補正表と検証、報告だけの場面を求め、記録 `tools/series/design-record.json` に判定（`outcome`、選んだ k、`narrowPass`）と値と出どころを書きます。D1〜D3 のどれかを満たさなければ、何も書かずに止まります。ネットワークは使わず、シードを固定しているので、同じ入力からは同じ記録になります。反復は `worker_threads` に分け、記録はスレッドの数によりません。
- **事前の登録の固定**: 実行のたびに、凍結したファイルのハッシュが調査ノートの行に一致することと、`git diff --quiet <事前の登録のマージコミット> -- <凍結したファイル>` が空であることを確かめ、外れれば何も求めずに止まります。`--check` は、コミット済みの記録のハッシュとコミットも確かめ、記録のすべての値を求め直した値と 2e-6 以内で比べます。`tools/series/lock.test.ts` も同じ確かめを `npm test` で行います。
- **作り直す時**: 記録は `public/data/` を読まないので、図形の課題の `DATA_VERSION` を上げても作り直しません。`tools/series/` か `src/core/series/` の計算のコードを変えたら `sim:series` を実行し、記録と調査ノートの「結果」と技術資料の値を合わせます（`tools/series/record.test.ts` と `tools/technical-report.test.ts` が確かめます）。凍結したファイルと条件は、結果を見て変えません。
- **所要時間**: 手元（24 コア）でシミュレーションの部分が約 12 秒、`--check --workers 4` で約 30 秒（シミュレーション 27.1 秒）でした（2026-12-03）。全体の回帰は `npm run sim:series -- --check`（`npm run check:data` に含み、手で実行する）だけで行い、`npm run test:slow` では同じ計算を繰り返しません。`npm test` の `design.test.ts` は小さな実行だけで、`cli.test.ts` がコマンドの引数、固定の確かめ、`--check` が書き出さないことを確かめます。

## 対称スパン課題のパラメータの推定と生成（#13）

対称スパン課題 `symmetry-span` の方法と受け入れの条件は、値を一つも求める前に [調査ノート](../reference/research-notes.md) の「対称スパン課題のパラメータ推定（#13）」に決めました。推定と生成はその方法のまま行い、結果は同じ節の「結果」にあります。課題は `symmetry-span` として登録してあり、アプリは起動時にデータのファイルを読み込みます（画面と保存の形は [実装設計](../design/implementation-design.md) の「対称スパン課題のセッションと画面」）。内容の作り方（`src/core/symmetry-span/content.ts`）を変えたら、受検する人が見る内容が変わるので、`DATA_VERSION` を上げます。

```bash
node tools/symmetry-span/prereg-check.ts             # 事前の登録の固定を確かめる
npm run gen:symmetry-span:estimate                   # tools/symmetry-span/estimates.json を書く（推定、SE、再出発、基準集団、A1・A2 のブートストラップ、報告だけの値）
npm run gen:symmetry-span:estimate -- --check        # 求め直して、コミット済みの estimates.json と比べるだけ
npm run gen:symmetry-span                            # public/data/symmetry-span/ と tools/symmetry-span/generation-record.json を書く（正確な補正表、H7、A3・A4、状態）
npm run gen:symmetry-span -- --check                 # 作り直して、コミット済みのファイルと比べるだけ
npm run sim:symmetry-span:calibration                # ブートストラップそのものの確認を求め、tools/symmetry-span/calibration-record.json を書く
```

- **順番**: `gen:symmetry-span:estimate` → `gen:symmetry-span` → `sim:symmetry-span:calibration`。生成は `estimates.json` を入力に取り、確認は推定と同じ当てはめから始めます。どのコマンドも、最初に事前の登録の固定（`tools/symmetry-span/prereg-check.ts`。`prereg.json` のコミットと、凍結したファイルと「事前に決めた条件」の節を比べる）を確かめ、外れれば何も求めません。
- **止める条件**: H1〜H7 のどれかに当たると、条件の id を示して 0 以外で終わり、何も書きません。代わりの方法に切り替えることも、定数を変えることもしません。受け入れの条件 A1〜A4 を外したときは止めず、`status.v1.json` にそのまま書きます。
- **分散のない試行**: あるデータで 1 つの試行の得点が全員同じだと、A1 の観測の相関を求められません。事前の登録はこの場合を決めていないので、H1〜H7 にも、数える当てはめ直しの失敗にも入れず、`ZeroVarianceStop`（`tools/symmetry-span/fit.ts`）で止めます。試行の番号とデータ（salt と seed）を示して 0 以外で終わり、何も書きません。
- **スレッド**: ブートストラップと再出発は `worker_threads` に分けます（`--workers n`、既定は使えるコアの数）。どの仕事も自分の salt の乱数だけを使うので、記録はスレッドの数によりません。
- **CI**: `prereg-check.ts` を毎回実行します。データのファイルの作り直しによる検査（`gen:symmetry-span -- --check`、正確な数え上げで 1 秒ほど）と、推定の求め直し（`tools/symmetry-span/estimate.slow.test.ts`、`npm run test:slow`）は `npm run check:data` に含み、手で実行します。ブートストラップそのものの確認は手で実行し、記録の定数と入力のハッシュと 2 つの限界を `calibration-record.test.ts` が確かめます。記録は確認が実行するコード（`calibration.ts` の `CALIBRATION_CODE_FILES`。改行を LF にそろえる）のハッシュ `codeHash` も持ち、同じテストが今のファイルと比べます。推定や確認のコードを変えて失敗したら、`npm run sim:symmetry-span:calibration` をやり直し、値が変わったら調査ノートと技術資料も合わせます。コマンドの引数と副コマンドの振り分けは `cli.test.ts` が確かめます。
- **作り直す時**: `tools/symmetry-span/` か `src/core/symmetry-span/` の計算のコードを変えたら、上の順番で作り直し、調査ノートの「結果」と技術資料の値を合わせます（`tools/technical-report.test.ts` が確かめます）。データのファイルの形か内容の作り方を変えたら、`tools/symmetry-span/generate.ts` の `DATA_VERSION` を上げます。凍結したファイルと条件は、結果を見て変えません。

## 心的回転課題のパラメータの推定と生成（#13）

心的回転課題 `mental-rotation` の方法と受け入れの条件は、値を一つも求める前に [調査ノート](../reference/research-notes.md) の「心的回転課題のパラメータ推定（#13）」に決めました。推定と生成はその方法のまま行い、結果は同じ節の「結果」にあります。課題は `mental-rotation` として登録してあり、アプリは起動時にデータのファイル（`public/data/mental-rotation/`）を読み込みます（画面と保存の形は [実装設計](../design/implementation-design.md) の「心的回転課題のセッションと画面」、時間の規則は [監督のない受検の条件](../design/administration-conditions.md) の「心的回転課題」）。内容の作り方（`src/core/mental-rotation/content.ts`）を変えたら、受検する人が見る内容が変わるので、`DATA_VERSION` を上げます。画面の時間の許容（`minStepMs`・`clockToleranceMs`）は `tools/mental-rotation/generate.ts` の `MIN_STEP_MS`・`CLOCK_TOLERANCE_MS` にあり、変えたら `DATA_VERSION` を上げて `npm run gen:mental-rotation` で作り直します（凍結したファイルではありません）。

```bash
node tools/mental-rotation/prereg-check.ts            # 事前の登録の固定を確かめる
npm run gen:mental-rotation:estimate                  # tools/mental-rotation/estimates.json を書く（推定、SE、再出発、基準集団、図の見込み幅、A1・A2 のブートストラップ、報告だけの値）
npm run gen:mental-rotation:estimate -- --check       # 求め直して、コミット済みの estimates.json と比べるだけ
npm run gen:mental-rotation                           # public/data/mental-rotation/ と tools/mental-rotation/generation-record.json を書く（図、見込み幅で混ぜた正確な補正表、H7、A3・A4、状態）
npm run gen:mental-rotation -- --check                # 作り直して、コミット済みのファイルと比べるだけ
npm run sim:mental-rotation:calibration               # ブートストラップそのものの確認を求め、tools/mental-rotation/calibration-record.json を書く
npm run sim:mental-rotation:heavy                     # CI に重すぎる 3 つの確認（estimate --check、シードを固定した 1 組、小さな検出力）を求め、tools/mental-rotation/heavy-record.json を書く
```

- **順番**: `gen:mental-rotation:estimate` → `gen:mental-rotation` → `sim:mental-rotation:calibration` → `sim:mental-rotation:heavy`。生成は `estimates.json` を入力に取り、確認は推定と同じ当てはめから始めます。どのコマンドも、最初に事前の登録の固定（`tools/mental-rotation/prereg-check.ts`）を確かめ、外れれば何も求めません。
- **止める条件**: H1〜H9 のどれかに当たると、条件の id を示して 0 以外で終わり、何も書きません（`status.v1.json` も書きません）。受け入れの条件 A1〜A4 を外したときは止めず、`status.v1.json` にそのまま書きます。
- **分散のないブロック**: 実データでは H9 で止めます。ブートストラップと確認のデータでは推定し直さず、失敗した推定し直しとして数えます。検出力のデータでは「棄却しない」と数えます（事前に決めた扱い）。
- **スレッド**: ブートストラップと再出発は `worker_threads` に分けます（`--workers n`、既定は使えるコアの数）。どの仕事も自分の salt の乱数だけを使うので、記録はスレッドの数によりません（`tasks.test.ts` が seed と salt を確かめます）。
- **CI**: `prereg-check.ts` を毎回実行します。データのファイルの作り直しによる検査（`gen:mental-rotation -- --check`、得点の組み合わせ 123,462 通りの正確な数え上げで、手元で 6 秒ほど）は `npm run check:data` に含み、手で実行します。`npm run test:slow`（同じく `check:data` に含む）には、実データを当てはめる小さな確認の記録の書き出し（`calibration.slow.test.ts`、手元で 40 秒ほど）だけを置きます。ブートストラップそのものの確認は手で実行し、`calibration-record.test.ts` が記録の定数、入力のハッシュ、`codeHash` を確かめます。
- **手で実行する重い確認**: 推定の全体の求め直し（`estimate --check`）、シードを固定した 1 組（838 人、99 回の推定し直し）、小さな検出力の確認（`CALIBRATION.SMALL_POWER_DATASETS` 組 × `SMALL_POWER_REFITS` 回）は、GitHub の 4 コアのランナーでは時間の上限を超えるので、CI では実行せず、`npm run sim:mental-rotation:heavy`（`tools/mental-rotation/heavy.ts`）で手で実行します（所有者の決定、2026-12-08）。コマンドは最初に事前の登録の固定を確かめ、3 つの確認の値、合否、秒数、スレッドの数を `heavy-record.json` に書き、どれかが外れれば記録を書いたうえで 1 で終わります。記録は実行したコード（`heavy.ts` の `HEAVY_CODE_FILES`。改行を LF にそろえる）のハッシュ `codeHash` を持ち、`heavy-record.test.ts`（`npm test`）が今のファイルとの一致、3 つとも合格したこと、`estimates.json`・`calibration-record.json` と重なる値の一致を確かめます。推定や確認のコードを変えて失敗したら、`sim:mental-rotation:heavy` をやり直します。
- **作り直す時**: `tools/mental-rotation/` か `src/core/mental-rotation/` の計算のコードを変えたら、上の順番で作り直し、調査ノートの「結果」と技術資料の値を合わせます（`tools/mental-rotation/notes.test.ts` と `tools/technical-report.test.ts` が確かめます）。データのファイルの形、図、図の生成器を変えたら、`tools/mental-rotation/generate.ts` の `DATA_VERSION` を上げ、`generate.test.ts` の図のファイルのハッシュの行を足します。凍結したファイルと条件は、結果を見て変えません。

## 符号置換課題の基準の生成（#13）

符号置換課題の方法と受け入れの条件は、値を一つも求める前に [調査ノート](../reference/research-notes.md) の「符号置換課題の基準の推定（#13）」に決めました。生成はその方法のまま行い、結果は同じ節の「結果」にあります。課題は `symbol-coding` として登録し、アプリはデータのファイル（`public/data/symbol-coding/`。形は [実装設計](../design/implementation-design.md) の「符号置換課題のファイル」、画面は同じ資料の「符号置換課題のセッションと画面」）を読み込みます。

```bash
node tools/symbol-coding/prereg-check.ts                    # 事前の登録の固定を確かめる（CI）
npm run gen:symbol-coding -- --preview <リポジトリの外のファイル>  # 記号の見直しの表（HTML）を書き、値を出力する。ほかは何も書かない
npm run gen:symbol-coding                                   # public/data/symbol-coding/ と tools/symbol-coding/generation-record.json を書く
npm run gen:symbol-coding -- --check                        # 作り直して、コミット済みのファイルと比べるだけ（npm run check:data に含む）
```

- **固定**: どのコマンドも、最初に事前の登録の固定（`tools/symbol-coding/prereg.json` のコミットと、凍結した 11 のファイルと「事前に決めた条件」の節）を確かめ、外れれば何も求めません。`tools/symbol-coding/lock-order.test.ts` がその順を確かめます。
- **止める条件**: H1〜H5 のどれかに当たると、条件の id を示して 0 以外で終わり、何も書きません。受け入れの条件 A1〜A3 を外したときは止めず、`status.v1.json` にそのまま書きます。
- **記号の見直し**: 記号は、除外の一覧の外の正準形から salt で引きます（最初の salt は `glyphs`、退けるたびに `glyphs:1`、`glyphs:2`、…）。見直しの記録は `tools/symbol-coding/glyph-review.json`（`rejected` に退けた引き、`accepted` に受け入れた salt）にあり、生成はその記録の次の salt が受け入れられているときだけ書きます（H5）。手順:
  1. `npm run gen:symbol-coding -- --preview <ファイル>` で、次の salt の 9 つの記号を描いた表をリポジトリの外に書きます。
  2. 所有者が表を見て、使わない記号があれば、その引きを `rejected` に足し（`salt` と、表にある 9 つの記号の並び）、1 に戻ります。退けた引きの記号が、その salt の引きと違えば H5 で止まります。10 回退けると止まります。
  3. 使うと決めたら、その salt を `accepted` に書き、`npm run gen:symbol-coding` を実行します。
  - 今の記録は、最初の引き（salt `glyphs`）を所有者が 2026-12-09 に受け入れたもので、退けた引きはありません。
- **記号の組を足す・外す**: `glyph-review.json` の `extra` に salt（`glyphs:8` など）を足すか、使わない組の salt を消し、`DATA_VERSION` を上げて生成し直す。基準の表は変わらない。
- **固定したハッシュ**: `tools/symbol-coding/golden.test.ts` は、9 つの記号と、`dataVersion` を除いた `scale.v1.json` の基準の内容の 2 つのハッシュを固定しています。手順の定数を足すか変えるときは、`DATA_VERSION` を上げて作り直し、この 2 つが変わらないことを確かめます。画面を作る変更で所有者の 3 つの値（`minStepMs`、`clockToleranceMs`、`conditions.accuracy.min`。`generate.ts` の定数）を足し、`DATA_VERSION` を `2026.12.10-1` に上げました。
- **CI**: `prereg-check.ts` を毎回実行します。データのファイルの作り直しによる検査（`gen:symbol-coding -- --check`、手元で数秒）は `npm run check:data` に含み、手で実行します。`npm test` の `shipped-data.test.ts` は、書いたファイルが読み込めて記録のハッシュと一致することを確かめます。
- **作り直す時**: `tools/symbol-coding/` か `src/core/symbol-coding/` の計算のコードを変えたら、`npm run gen:symbol-coding` で作り直し（記録の `codeHash` が変わります）、値が変わったら調査ノートの「結果」と技術資料の値を合わせます（`tools/technical-report.test.ts` が確かめます）。凍結したファイルと条件は、結果を見て変えません。

## 語彙の課題のパラメータの推定と生成（#13）

英語の語彙の課題の方法と受け入れの条件は、値を一つも求める前に [調査ノート](../reference/research-notes.md) の「語彙の課題のパラメータ推定（#13）」に決めました。推定と生成はその方法のまま行い、結果は同じ節の「結果」にあります。課題は試験的な課題として登録しています（データのファイルの形は [実装設計](../design/implementation-design.md) の「語彙の課題のファイル」、受検の進行と画面は同じ資料の「語彙の課題のセッションと画面」）。アプリは `src/core/vocabulary/schemas.ts` で読み込み、ジェネレーターと同じハッシュの関数で `inputsHash` と `tablesHash` を確かめるので、ハッシュの作り方を変えるときは両方が同じ関数を使ったままにします。

```bash
node tools/vocabulary/prereg-check.ts            # 事前の登録の固定を確かめる（CI）
npm run gen:vocabulary:estimate                  # tools/vocabulary/estimates.json を書く（推定、SE、再出発、基準集団、A1・A2 のブートストラップ、報告だけの値）
npm run gen:vocabulary:estimate -- --check       # 求め直して、コミット済みの estimates.json と比べるだけ
npm run gen:vocabulary                           # public/data/vocabulary/ と tools/vocabulary/generation-record.json を書く（合計点からの正確な補正表、H7、A3・A4、状態）
npm run gen:vocabulary -- --check                # 作り直して、コミット済みのファイルと比べるだけ（npm run check:data に含む）
npm run sim:vocabulary:calibration               # ブートストラップそのものの確認を求め、tools/vocabulary/calibration-record.json を書く
```

- **順番**: `gen:vocabulary:estimate` → `gen:vocabulary` → `sim:vocabulary:calibration`。どのコマンドも、最初に事前の登録の固定を確かめ、外れれば何も求めません。
- **止める条件**: H1〜H8 のどれかに当たると、条件の id を示して 0 以外で終わり、何も書きません。受け入れの条件 A1〜A4 を外したときは止めず、`status.v1.json` にそのまま書きます。
- **分散のない語**: 実データでは H8 で止めます。ブートストラップと確認のデータでは、どれかの語に分散がないか、どれかの組の両方に答えた人の中で分散がなければ推定し直さず、失敗した推定し直しとして数えます。
- **スレッド**: ブートストラップと再出発は `worker_threads` に分けます（`--workers n`、既定は使えるコアの数）。どの仕事も自分の salt の乱数だけを使うので、記録はスレッドの数によりません。
- **CI**: `prereg-check.ts` を毎回実行します。`npm test` の `estimates.test.ts` は回数を減らした推定でパラメータと基準集団が記録と同じことを、`generate.test.ts` は生成物がコミット済みのファイルと同じことを確かめます。ブートストラップそのものの確認は手で実行し、`calibration-record.test.ts` が記録の定数と `codeHash` を確かめます。
- **作り直す時**: `tools/vocabulary/` の計算のコードを変えたら、上の順番で作り直し、調査ノートの「結果」と技術資料の値を合わせます（`tools/technical-report.test.ts` が確かめます）。データのファイルの形か内容を変えたら、`tools/vocabulary/generate.ts` の `DATA_VERSION` を上げます。凍結したファイルと条件は、結果を見て変えません。
- **実行時間**（手元の 24 コア）: 推定は 150 秒ほど、生成は数秒、確認は約 2 時間 5 分（24 スレッド、2026-12-15）でした。

## 実施条件の規則の集計

回答のパターンの規則（速すぎる回答、回答の欠け）と再受検の扱いは [実施条件](../design/administration-conditions.md) にあります。定数の正は `public/data/model.v1.json` の `conditions` と、`src/config.ts` の `RETAKE_DAYS` です。

- **報告**: `npm run report:conditions`（`tools/conditions/report.ts`）が、コミット済みの ds-004 と ds-007 を読み、除外の前の全員について、割合の規則と数の規則（4）に当たる人数の表を Markdown で出力します。ネットワークは使いません。手元の実行で数秒です。結果は [調査ノート](../reference/research-notes.md) の「実施条件の規則（#16）」にあります。
- **テスト**: 数える関数は `tools/conditions/count.test.ts`（`npm test`）で、全員の人数は `tools/conditions/report.slow.test.ts`（`npm run test:slow`）で固定しています。規則と定数は数える前に決めたもので、結果を見て変えません。
- 規則そのもの（しきい値、L(n)、注記の順）は `src/core/session/conditions.ts` にあり、`computeResult` が呼びます。画面は `result.patterns` の値を使い、規則を計算し直しません。

## 課題を足す

課題は `src/battery/registry.ts` のレジストリに登録します。今は図形の課題（`matrix`）、対称スパン課題（`symmetry-span`。手本として `src/core/symmetry-span/definition.ts` と `src/battery/symmetry-span.tsx`）、心的回転課題（`mental-rotation`。`src/core/mental-rotation/definition.ts` と `src/battery/mental-rotation.tsx`）、符号置換課題（`symbol-coding`。`src/core/symbol-coding/definition.ts` と `src/battery/symbol-coding.tsx`）、語彙の課題（`vocabulary`。`src/core/vocabulary/definition.ts` と `src/battery/vocabulary.tsx`）です。基準の名前のある推定値を示す課題は、`src/i18n/claims.ts` の `NORM_FAMILIES` に基準の組（id、キーの接頭辞、名前、比べられないことを述べるキー）も足します。足すときは、次をそろえます。設計は [`implementation-design.md`](../design/implementation-design.md) の「アーキテクチャ」「課題ごとのルートと、途中の課題は一つだけ」「保存するもの」。

1. **純粋な部分**: `TestCore`（`src/core/battery/types.ts`）を作ります。id は `^[a-z][a-z0-9-]{0,31}$` で、予約した区切り（`reservedIds()`）は使えません。`schemaVersion` と `dataVersion` は課題ごとに持ちます。`sessionEntries(base)` では、`base` の項目をそのままの物で入れ、自分の項目を足し、配列と文字列の上限を決めます。`check`、`head`、`keepsProgress`、`elapsed`（1 問ごとの時間なら `step`、全体の時間と全体の上限なら `session`）を書きます。手本は `src/core/session/definition.ts` の `MATRIX_CORE` と、テスト用の `src/core/battery/testing.ts`。
2. **データ**: `public/data/<id>/manifest.json` とファイルを、自分のジェネレーターで作ります（手で直さない）。読み込みは `loadTaskFiles`（`src/core/data/load.ts`。ディレクトリ `/data/<id>/`、マニフェストの形、ファイルのキー、ファイルをまたぐ確認を渡す）と、`manifestBaseEntries(schemaVersion)`・`versioned(schemaVersion)` で書きます。ほかの課題のファイルや `DATA_VERSION` は変えません。
3. **UI の部分**: 画面は `src/battery/<id>.screens.tsx` に、パスの定数から画面への表（`export const screens`）として書きます。`TestDefinition`（`src/battery/context.ts`）には、名前（カタログのキー）、`/<id>/...` のパスの一覧（`paths`）、画面を読み込む関数（`loadScreens: () => import("./<id>.screens.tsx").then((module) => module.screens)`）、役割ごとのパス、トップの入口（`TopEntry`。id は `idPrefix` で始める）と注記を書き、`TESTS` に足します。定義とトップの入口は起動時に読み込むので、画面や、画面だけが使うコード（結果の文、投稿文、図形の描画）を静的に import しません（`tools/build/boundary.test.ts` と `npm run check:build` が確かめます）。画面は `useTestState(core)` でスロットを読みます。手本は `src/battery/testing.tsx`。あとから足す課題に共通の画面の部品は `src/screens/task/` にあります（開始の画面 `TaskStart.tsx`、θ を示す結果の画面 `ThetaResult.tsx`、結果の詳細の節 `details.tsx`、投稿の文と画像 `SharePost.tsx`、離脱の監視 `watchHidden.ts`）。起動時に読み込む定義が使うトップの入口の部品 `src/battery/TaskTop.tsx` と、`/sources` が使う値 `src/screens/methodVars.ts` は、このディレクトリの外に置きます。
4. **そのほか**: 文言のキー（`ja.ts`・`en.ts`）、結果と共有の文、基準の名前、`claims.ts` の項目、資料の節を、その課題の変更で足します。`buildRegistry` が id、共通の項目、パス、役割ごとのパス（開始のパスが一つ以上あり、どの役割のパスもその課題のパスであること。本番のパスは同意が要るパスに、結果のパスは終了が要るパスに含まれ、どのパスもいずれかの役割に入っていること。同じパスを二度書かないこと）、使わなくなったアドレス（`retiredPaths`。パスにはせず、`/<id>/` の下にあり、ほかのパスと重ならず、移す先がその課題のパスであること）を確かめます。`loadScreens` は呼びません。本番を終えた画面は結果のパスへ移します（完了の画面は置きません）。練習と本番のパス（同意が要るパス）は受検中のフレーム（ヘッダーとフッターを減らし、削除のボタンだけを置く）で示すので、課題のキーを `document`・`window` で受けるときは、`modalOpen()`（`src/components/ui/ConfirmDialog.tsx`）が真の間は何もしないようにします。`npm run check:build` の画面のチャンクの数（`SCREEN_CHUNKS`）も一つ増やします。
5. **回答時間の目安**（#18）: 定義に `runMinutes`（短い版と長い版の、練習を含むふだんの分。制限時間の合計ではなく、実際にかかる時間に近い値）を書きます。省略できますが、省略するとノーマルモードの時間の合計に数えません。ノーマルモードで受ける課題にするには、合成の `public/data/composite/` にも足します。

保存のキーは `norythia.session.<id>.v1` と `norythia.history.<id>.v1` になり、続けて受ける記録（`norythia.run.v1`）には、続けて受けている間に始めたその課題のセッションの seed と版が載ります。起動時の削除は登録した課題の規則で確かめます。

テストでは、`renderScreen` が登録したほかの課題のスロットを、出荷したデータとセッションなしで既定で用意します（`src/screens/testing.tsx`。対称スパン課題は `sspanSlot`、心的回転課題は `mrotSlot`、符号置換課題は `scodeSlot`、語彙の課題は `vocabSlot`）。フレームのテストの `SITTING_CASES` は課題ごとの進行中と終えたセッションを持ち、完了の画面をなくしたあとに足した課題は `retired` を `null` にします（前のアドレスの確かめは `RETIRED_CASES` だけを回します）。アプリ全体を読み込むテストは、ほかの課題のファイルを `fetch` で取るので、あとから足した課題すべてのファイルを返す `sspanFetch` を `vi.stubGlobal("fetch", …)` で差し込みます。登録が一つのときの画面を確かめるテストは `MATRIX_ONLY` を渡します。

課題の画面は必要になったときに読み込むので、課題のパスを描画するテストは、ファイルの初めに `beforeAll(() => preloadScreens())`（`src/screens/testing.tsx`。fixture を使うときは `preloadScreens(TWO_TESTS)` も）を置き、画面を先に読み込んでおきます。カタログは、単体テストと実ブラウザテストの `setupFiles`（`src/i18n/testing.ts`）が両方とも読み込んだことにしておきます。読み込みそのものを確かめるテスト（`src/battery/screens.test.tsx`、`src/i18n/index.test.tsx`、`src/boot.test.tsx`、`src/app.lazy.browser.test.tsx`）は、`resetScreens()`・`resetCatalogs()` で空にしてから、読み込みの呼び出しを数えます。読み込みの途中で止まる画面を描画するときは、描画と移動を `await act(async () => …)` で包みます（同期の `act` の中で止まった画面は、届いても描画し直されません）。

## 配色

色は `src/styles/tokens.css` の変数から取る。画面の色（`--color-*`）はライトとダークの値を持ち、`@media (prefers-color-scheme: dark)` で切り替える。課題の図形の色（`--item-*`）は、テーマによって刺激が変わらないよう明暗どちらでも同じ値にしている。コンポーネントに色の値を直に書かない。文字と背景のコントラストは 4.5:1 以上、入力欄の枠は 3:1 以上にし、`src/styles/tokens.test.ts` で確かめている。値の一覧は [`brand-design.md`](../design/brand-design.md)。

## 正答の公開について

リポジトリとビルド結果は公開されるため、項目の正答は `public/data/` にそのまま含めており、難読化していません。秘匿できないものを隠しているように見せないためです。その代わり、項目の露出が大きいことを前提に、将来は較正済みの、より大きな項目バンクに移る計画です（[`research-notes.md`](../reference/research-notes.md)）。

## リリース

版番号は [Semantic Versioning](https://semver.org/lang/ja/) に従い、変更は [`CHANGELOG.md`](../../CHANGELOG.md) に書きためます。手順は [`AGENTS.md`](../../AGENTS.md#リリース) にあります。
