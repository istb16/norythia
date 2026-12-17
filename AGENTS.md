# AGENTS.md

このリポジトリで作業するときの共通ルール。Claude Code（`CLAUDE.md` から取り込む）、Codex など、どのツールで作業してもこのファイルを正とする。

NORYTHIA は、成人の流動性推理（Gf）を図形行列課題で測る Web サービス。バックエンドを持たない完全クライアントサイドの SPA（React + TypeScript + Vite）で、Firebase Hosting から静的に配信する。採点・能力推定はすべてブラウザ内で行い、回答や結果を外部に送らない。

## 資料

作業の前に、関係する資料を読むこと。

| 作業 | 読む資料 |
| --- | --- |
| 画面の文言、コピー、配色、ロゴ | [docs/design/brand-design.md](docs/design/brand-design.md)（特に「文言チェック」） |
| 呼称、推定値の目標、標準化の基準 | [docs/design/iq-readiness.md](docs/design/iq-readiness.md) |
| 監督のない受検の条件、回答のパターンと再受検の注記、完了日の記録 | [docs/design/administration-conditions.md](docs/design/administration-conditions.md) |
| 構成、画面遷移、データ形式、測定仕様、プライバシー、共有、アクセシビリティ | [docs/design/implementation-design.md](docs/design/implementation-design.md) |
| 参照資料、研究上の根拠、較正の計画 | [docs/reference/research-notes.md](docs/reference/research-notes.md) |
| 今の証拠で呼称の基準の各行を判定した技術資料（中間版、#15） | [docs/reference/technical-report.md](docs/reference/technical-report.md) |
| 概要（英語。日本語版は `README.ja.md`） | [README.md](README.md) |
| セットアップ、コマンド、テスト、項目データの再生成 | [docs/development/guide.md](docs/development/guide.md) |
| デプロイの設定、サイトの URL、アクションの固定 | [docs/development/deployment.md](docs/development/deployment.md) |
| 実機での確認（心的回転課題のブロックの時間） | [docs/development/device-checks.md](docs/development/device-checks.md) |
| 変更履歴 | [CHANGELOG.md](CHANGELOG.md) |

## コマンド

すべてリポジトリのルートで実行する。Node 24 以上（CI は 24、ローカルは 26 でも動く）。

```bash
npm ci                 # 依存関係のインストール
npm run dev            # 開発サーバー
npm run typecheck      # 型チェック（tsc -b --noEmit）
npm run lint           # ESLint
npm test               # 単体テスト（Vitest。node / jsdom）
npm run test:watch     # 監視モード
npm run test:coverage  # カバレッジ（coverage/）
npm run test:slow      # 長いシミュレーションのテスト（*.slow.test.ts。npm test には小さな実行だけを残す）
npm run test:browser   # 実ブラウザテスト（Playwright の Chromium。初回は npx playwright install chromium）
npm run test:all       # 単体テスト + 長いシミュレーション + 実ブラウザテスト
npm run check:data     # 長いシミュレーションと、生成物を作り直して比べる確認（test:slow と 6 つの --check）。CI では実行しないので、関係するものを変えたら手で実行する
npm run build          # 本番ビルド（dist/）
npm run check:build    # ビルドしたチャンクの大きさと、必要になったときに読み込むものの境界の確認（build のあと。-- --modules でモジュールごと。#74）
npm run gen:items      # public/data/ の項目ファイルを再生成
npm run gen:correction # public/data/correction.v1.json（版ごとの EAP の補正表）を再生成。-- --check で作り直して比べるだけ
npm run sim:correction # 補正表の検証（被覆率・偏り・信頼性の表を出力し、事前に決めた基準か精度の基準を外れたら失敗）。-- --record で精度の記録 tools/correction/precision-record.json も書く（#15）
npm run gen:norms      # public/data/scale.v1.json を ds-004・ds-005・ds-006 から再生成
npm run gen:piaac -- <prgjpnp2.csv> <prgusap2.csv>  # ds-006 の集計値を PIAAC の個票から作り直す（ローカルだけ。個票はコミットしない）
npm run report:validation  # ds-007 での項目パラメータの安定性・信頼性・Raven との相関の表を出力する（#49。結果は docs/reference/research-notes.md）
npm run report:conditions  # ds-004・ds-007 で回答のパターンの規則に当たる人数の表を出力する（#16。結果は docs/reference/research-notes.md）
npm run gen:reestimate # ずれの大きい 5 単位の clone を ds-004・ds-007 から推定し直し、tools/items/reestimated-clones.json に書く（#51）。-- --check で比べるだけ
npm run sim:baseline   # 今のバンクで固定の形式の精度の比べる元を求め直し、tools/reestimate/fixed-form-baseline.json に書く（#51）。-- --check で比べるだけ
node tools/series/extract.ts <記事の XML>  # ds-008 の 5 つの CSV を論文の XML から書き写す（一度だけ、ローカル。XML はコミットしない。#13）
node tools/series/prereg.ts                # 数列の課題の凍結したファイルのハッシュを出力する（#13）
npm run sim:series     # 数列の課題の受け入れの条件を求め直し、tools/series/design-record.json を書く（#13）。-- --check で求め直して比べるだけ
node tools/symmetry-span/extract.ts <書庫> [--check]  # ds-009 の symspan-trials.csv を RODBUK の生データの書庫から抜き出す（ローカルだけ。書庫はコミットしない。#13）
node tools/symmetry-span/prereg-check.ts  # 対称スパン課題の凍結したファイルと「事前に決めた条件」を事前の登録のマージコミットと比べる（#13）
npm run gen:symmetry-span:estimate  # 対称スパン課題のパラメータと基準集団を推定し直し、tools/symmetry-span/estimates.json を書く（#13）。-- --check で比べるだけ
npm run gen:symmetry-span  # public/data/symmetry-span/ と tools/symmetry-span/generation-record.json を estimates.json から作り直す（正確な補正表と受け入れの判定。#13）。-- --check で比べるだけ
npm run sim:symmetry-span:calibration  # 対称スパン課題のブートストラップそのものの確認を求め、tools/symmetry-span/calibration-record.json を書く（手で実行。#13）
node tools/mental-rotation/extract.ts <フォルダ> [--check]  # ds-010 の得点と集計を PsychArchives の元のファイルから抜き出し、ゲートの記録を書く（ローカルだけ。元のファイルはコミットしない。#13）
node tools/mental-rotation/prereg-check.ts  # 心的回転課題の凍結したファイルと「事前に決めた条件」を事前の登録のマージコミットと比べる（#13）
npm run gen:mental-rotation:estimate  # 心的回転課題のパラメータ、基準集団、図の見込み幅を推定し直し、tools/mental-rotation/estimates.json を書く（#13）。-- --check で比べるだけ
npm run gen:mental-rotation  # public/data/mental-rotation/ と tools/mental-rotation/generation-record.json を estimates.json から作り直す（図、見込み幅で混ぜた正確な補正表、受け入れの判定。#13）。-- --check で比べるだけ
npm run sim:mental-rotation:calibration  # 心的回転課題のブートストラップそのものの確認を求め、tools/mental-rotation/calibration-record.json を書く（手で実行。#13）
npm run sim:mental-rotation:heavy  # 心的回転課題の CI に重すぎる 3 つの確認（estimate --check、シードを固定した 1 組、小さな検出力）を求め、tools/mental-rotation/heavy-record.json を書く（手で実行。#13）
node tools/symbol-coding/extract.ts <フォルダ> [--measure | --check]  # ds-011 の得点と集計を Zenodo の元のファイルから抜き出し、ゲートの記録を書く（--measure は数を出すだけ。ローカルだけ。元のファイルはコミットしない。#13）
node tools/symbol-coding/prereg-check.ts  # 符号置換課題の凍結したファイルと「事前に決めた条件」を事前の登録のマージコミットと比べる（#13）
npm run gen:symbol-coding  # public/data/symbol-coding/ と tools/symbol-coding/generation-record.json を ds-011 と記号の見直しのファイルから作り直す（得点の分布にもとづく表、誤差、受け入れの判定。#13）。-- --check で比べるだけ、-- --preview <リポジトリの外のファイル> で記号の見直しの表を書くだけ
node tools/vocabulary/extract.ts <フォルダ> [--check]  # ds-012 の 30 語の正誤の行列と集計を OSF の 2 つの試行のファイルから抜き出し、ゲートの記録を書く（ローカルだけ。元のファイルはコミットしない。#13）
node tools/vocabulary/prereg-check.ts  # 語彙の課題の凍結したファイルと「事前に決めた条件」を事前の登録のマージコミットと比べる（#13）
npm run gen:vocabulary:estimate  # 語彙の課題のパラメータと基準集団を推定し直し、tools/vocabulary/estimates.json を書く（#13）。-- --check で比べるだけ
npm run gen:vocabulary  # public/data/vocabulary/ と tools/vocabulary/generation-record.json を estimates.json から作り直す（合計点からの正確な補正表と受け入れの判定。#13）。-- --check で比べるだけ
npm run sim:vocabulary:calibration  # 語彙の課題のブートストラップそのものの確認を求め、tools/vocabulary/calibration-record.json を書く（手で実行。#13）
```

- 1 ファイルだけ: `npx vitest run src/core/irt/eap.test.ts`
- 変更を終えたら、少なくとも `npm run typecheck`、`npm run lint`、`npm test` を通す。画面の操作やスタイルに触れたら `npm run test:browser` も、出題の規則・補正表・検証・課題のデータの生成とそのコードに触れたら `npm run check:data` も通す。CI（`.github/workflows/ci.yml` の `verify`）は型チェック、Lint、`npm test`、実ブラウザテスト、ビルドと、4 つの事前の登録の固定（`node tools/symmetry-span/prereg-check.ts`、`node tools/mental-rotation/prereg-check.ts`、`node tools/symbol-coding/prereg-check.ts`、`node tools/vocabulary/prereg-check.ts`）だけを実行する。めったに変わらないデータを毎回作り直して比べることはしない（長いシミュレーション `test:slow` と、`gen:correction`・`sim:series`・`gen:symmetry-span`・`gen:mental-rotation`・`gen:symbol-coding`・`gen:vocabulary` の `-- --check` は `check:data` にまとめ、関係するものを変えたときに手で実行する）。

## アーキテクチャ

- Vite のプロジェクトルートはリポジトリのルート。アプリのコードは `src/`、開発用の Node コード（`items/` 項目ジェネレーター、`correction/` 版ごとの EAP の補正表のジェネレーター、`norms/` 基準集団ごとの推定値のジェネレーターと PIAAC の集計、`precision/` 出題の形を比べるシミュレーション（#42。結果は `docs/reference/research-notes.md`）、`validation/` 検証調査のデータ（ds-007）の列を減らすツールと、項目パラメータの安定性の確認（#49）、`reestimate/` ずれの大きい 5 単位の再推定と、固定の形式の精度の比べる元の求め直し（#51）、`conditions/` 公開データで回答のパターンの規則に当たる人数の集計（#16）、`series/` 数列の課題（#13）の事前に決めた方法と生成器の仕様、凍結したファイルのハッシュ、論文の表を ds-008 に書き写すツール、受け入れの条件のシミュレーションとその記録、`symmetry-span/` 対称スパン課題（#13）の事前に決めた方法の定数、生データの書庫から ds-009 を抜き出すツール、ds-009 の読み込みと選び方と入力の確認、事前の登録の固定とその確かめ（`prereg-check.ts`）、パラメータの推定と正確な補正表とデータの生成とブートストラップの確認、`mental-rotation/` 時間を区切った心的回転課題（#13）の事前に決めた方法の定数、元のファイルから ds-010 を抜き出すツール、ds-010 の読み込みと入力の確認、凍結したファイルのハッシュ、リポジトリ単位のテスト、事前の登録の固定とその確かめ（`prereg-check.ts`）、パラメータと図の見込み幅の推定と正確な補正表とデータの生成とブートストラップの確認、`symbol-coding/` 90 秒の符号置換課題（#13）の事前に決めた方法の定数、元のファイルから ds-011 を抜き出すツール（端の符号化、ゲート、一意に結び付けられる割合、派生する人数）、ds-011 の読み込みと入力の確認、記号の形の一覧を見直す表を書くツール、事前の登録の固定とその確かめ（`prereg-check.ts`）、CODEOWNERS の確かめ、基準の表と誤差と信頼性、記号の引き方と見直し、データの生成、`vocabulary/` 英語の語彙の課題（#13）の事前に決めた方法の定数、元のファイルから ds-012 を抜き出すツール、ds-012 の読み込みと入力の確認、事前の登録の固定とその確かめ（`prereg-check.ts`）、2 群の周辺事後最頻値の推定と適合の統計量と合計点からの正確な補正表とデータの生成とブートストラップの確認）は `tools/`、実行時に読み込むデータは `public/data/`、資料は `docs/`（`design/` 設計、`development/` 開発と運用の手順、`reference/` 参照資料、外部データ、技術資料。分け方は `docs/README.md`）。
- `src/core/` は React と DOM に依存しない純粋なロジック（`irt/` 能力推定と出題、`session/` 受検の進行と保存、`share/` 投稿文と共有の画像の内容、`data/` データの検証と読み込み、`norms/` θ から基準集団ごとの推定値への換算、`sources/` 参照資料の一覧、`series/` 登録していない数列の課題の出題の形と採点、`symmetry-span/` 対称スパン課題の受け入れの条件と判定、GPCM、EAP、データの検証と読み込み、内容の生成と採点、受検の進行、回答のパターンの印、基準集団の推定値、投稿文、`mental-rotation/` 心的回転課題の受け入れの条件と判定、ブロックの得点からの EAP、得点の組み合わせの正確な数え上げ、図の生成器と描画、データの検証と読み込み、内容の生成と採点、受検の進行と時計の規則、回答のパターンの印、基準集団の推定値、投稿文、`symbol-coding/` 符号置換課題の受け入れの条件と判定、定数の範囲、記号の族と対称、正規分布の関数、基準の表の引き方と区間、データの検証と読み込み、内容の生成とキーの読み取り、受検の進行と時計の規則、回答のパターンの印、基準集団と年齢層の推定値、投稿文、`vocabulary/` 英語の語彙の課題の受け入れの条件と判定、データの検証と読み込み、受検の進行と時計の規則、回答のパターンの印、基準集団の推定値、投稿文）。ロジックはここに切り出し、コンポーネントをマウントせずにテストする。
- 画面は `src/screens/`、共通部品は `src/components/`、ルーターは自前の History API 実装（`src/router/`）。Firebase Hosting は `!/assets/**`（`/assets/` の下を除くすべて）を `/index.html` にリライトするので、なくなったチャンクは 404 になる。起動は `src/boot.tsx`（`main.tsx` はこれを呼ぶだけ）で、保存データの削除、言語の決定、カタログとデータの読み込み（課題のパスを直接開いたときはその課題の画面も）を始め、カタログが届いてから描画する。
- 測定に使う数値（短縮版の問題数、無作為に選ぶ候補の数、制限時間と警告の時点、回答のパターンの規則の定数（`conditions`）、格子、基準集団ごとの推定値の平均・標準偏差・誤差と見込み幅、表示の上限と下限、補正表の節点と反復の数など）の正は `public/data/model.v1.json`、`scale.v1.json`、`correction.v1.json`。項目バンク `items.v1.json` は 64 構造 × 誤答の種類 2（MD・PD）の 128 問で、出題は長さを固定した適応型（CAT）。規則は `src/core/irt/cat.ts` の一か所にあり、エンジン、補正表のジェネレーター、検証が同じ関数を呼ぶ。通常版の問題数（64）は構造の数で、各構造から 1 問を出す。短縮版は同じ規則の最初の `cat.shortItems` 問で、問題数と時間は `formLength(data, mode)`・`maxFormMinutes(data, mode)`（`src/core/session/engine.ts`）で求める。規則のどこかを変えたら `CAT_RULE_VERSION` を上げて補正表を作り直す。回答のパターン（速すぎる回答、回答の欠け、同じ位置の連続）の判定は `src/core/session/conditions.ts` にあり、`computeResult` が `patterns` と `outsideClaim` に入れる。どれか、または再受検（`retake`）が立った結果は、値はすべて示したまま区間を「目安の区間」にして注記する。採点と出題の規則は変えない（`docs/design/administration-conditions.md`）。版の呼び方は「通常版」「短縮版」（英語は "Standard" / "Short"）。コードや文言に数値を直に書かず、読み込んだ値を使う（`/sources` の測定方法の説明もプレースホルダーで埋める）。
- `public/data/` のファイルはすべて `schemaVersion` と `dataVersion` を持ち、読み込み時に valibot で検証し、`manifest.json` と版がそろわなければ拒否する。版は課題ごとに持つ。図形の課題の項目や形式を変えたら、その `dataVersion`（`tools/items/generate.ts` の `DATA_VERSION`）を上げる。あとから足す課題は `public/data/<id>/manifest.json` に自分の `schemaVersion` と `dataVersion` を持ち、ある課題の変更でほかの課題の版、ファイル、保存済みのセッションには触れない。版が違う保存済みセッションは、その課題のものだけ破棄される。
- 課題はレジストリ（`src/battery/registry.ts` の `TESTS`。純粋な部分 `TestCore` は `src/core/battery/`、UI の部分 `TestDefinition` は `src/battery/`）に登録する。今の登録は図形の課題（`matrix`）、対称スパン課題（`symmetry-span`）、心的回転課題（`mental-rotation`）、符号置換課題（`symbol-coding`）、英語の語彙の課題（`vocabulary`）。図形の課題は例外として今のルート（`/start`、`/test`、`/result` など）、`public/data/manifest.json`、キー（`norythia.session.v1`・`norythia.history.v1`）を保ち、あとから足す課題は `/<id>/...`、`public/data/<id>/`、`norythia.session.<id>.v1`・`norythia.history.<id>.v1` を使う。セッションの共通の項目（`baseSessionEntries`）はフレームが持ち、課題は自分の項目を足すだけ。途中の課題は一度に一つだけで、開始のときにだけ確かめる。本番を終えると結果のパスへ移り、完了の画面は置かない（前のアドレスは定義の `retiredPaths` で結果へ移す。#20）。練習と本番の間はフレーム（`App.tsx` の `Frame`）がヘッダーとフッターを減らし、確認のダイアログつきの削除のボタンだけを置く。足し方は `docs/development/guide.md` の「課題を足す」。課題の画面は必要になったときに読み込む（#74）: 定義はパスの一覧 `paths` と `loadScreens`（`src/battery/<id>.screens.tsx` を動的に import する）を持ち、`AppRoutes` がガードを通したパスでだけ呼ぶ（`src/battery/screens.tsx` が読み込み中の行と、読み込めなかったときの画面を持つ）。起動時に読み込むコード（`main.tsx` から静的にたどれるもの。定義、トップの入口、ガード、`/sources`）は、課題の画面、`*.screens.tsx`、カタログ、`NormScores.tsx`、課題の `result.ts`、投稿文、`components/matrix/*` を静的に import しない（`tools/build/boundary.test.ts` と `npm run check:build` が確かめる）。課題を続けて受ける形（#18、所有者の決定 2026-12-17）は、トップの節から `/battery`（フレームの画面。`src/screens/BatteryScreen.tsx`）へ進み、登録の順に一つずつ受け、全部を終えるとそれぞれの値を並べた「まとめ」になる。合成得点、合計、平均、課題どうしの比較は作らず、比べられないという注記（`run.notComparable`）をいつも示す。図形の課題の版は受ける人が選ぶ。値の部品は定義の `loadSummary`（`*.screens.tsx` の `Summary`）が必要になったときに読み込み、時間の合計は定義の `runMinutes` から求める。結果のパスでは、フレームの `RunNext` が次の課題か「まとめを見る」への導線を出す。
- `items.v1.json`・`practice.v1.json`・`manifest.json` は `npm run gen:items` の生成物。本番の 128 問は `docs/reference/datasets/ds-001` の構造コードと 3PL のパラメータ（`b = β/α`）から作り（同じ構造の MD と PD は 8 マスが同じで、選択肢とパラメータが違う）、ds-001 の著作権表示と許諾表示を `items.v1.json` の `parameterSource.license` に写す。例外は 5 単位（36-pd、42-pd、46-pd、54-pd、73-pd）で、ds-007 に出た 7 つの clone を `tools/items/reestimated-clones.json`（`npm run gen:reestimate` の生成物。方法と条件は値の前に `tools/reestimate/rule.ts` に固定し、結果を見て変えない）の値に置き換えてから平均する（`tools/items/override.ts`、#51）。練習問題は `tools/items/specs.ts` にある。手で直さず `tools/items/` を直して再生成し、生成物もコミットする（一致はテストで確かめている）。
- `scale.v1.json` は `npm run gen:norms`（`tools/norms/`）の生成物。ds-004（較正の回答）、ds-005（米国の人口統計）、ds-006（PIAAC の自前の集計）から、基準集団ごとの推定値（日本の成人 16〜65 歳と、米国の成人 18〜64 歳）の値を計算する。手順と仮定は `docs/reference/research-notes.md`。`normed` は `false` のまま（標準化していない）。`norms` が `null` のときは推定値の表示を隠す。
- `correction.v1.json` は `npm run gen:correction`（`tools/correction/`）の生成物。コミット済みの `items.v1.json` と `model.v1.json` から、アプリと同じ出題の規則で、版ごとに真の θ の節点での EAP の平均と 2.5%・97.5% 点をシミュレーションで求める（曲線は丸める前に単調にそろえる）。読み込み時に、項目と `model.v1.json` から求め直した `inputsHash`（規則の版を含む）と、表の `tablesHash` が一致しなければ拒否する。手で直さず、項目や `model.v1.json` や規則を変えたら作り直してコミットする。同時に書かれる生成の記録 `tools/correction/generation-record.json`（規則の版、600 本の出題の道筋の digest、単調化で直した節点）もコミットする。ジェネレーターや規則のコードの変更はハッシュで見つからないので、それらを変えたら `npm run gen:correction -- --check`（`npm run check:data` に含む）を手で実行して表と記録を確かめる。
- `model.v1.json` は手書き。`DATA_VERSION` を上げたら、`gen:items`、`model.v1.json` の `dataVersion` を手でそろえる、`gen:correction`、`gen:norms`、`sim:baseline`、`sim:correction -- --record` の順に行う（推定し直した値を作り直すときは、その前に `gen:reestimate`）。精度の記録 `tools/correction/precision-record.json` は丸める前の精度の値と出どころ（`dataVersion`、`inputsHash`、`tablesHash`、規則の版、`pathDigest`）を持ち、資料に引く精度の値の正になる。CI ではシミュレーションをやり直さず、`precision-record.test.ts` が出どころと資料の値を確かめる。`tools/reestimate/fixed-form-baseline.json` は項目と `model.v1.json` の `inputsHash` を持ち、`sim:correction -- --baseline` で #44 の精度の基準をこの値にも当てはめる。
- ds-006 の `piaac-aggregates.json` は `npm run gen:piaac` の生成物で、PIAAC の個票をローカルで読んで作る。個票（`prgjpnp2.csv`・`prgusap2.csv`）とその行単位の抜き出しはコミットしない。CI は個票を持たないので、`gen:piaac` は実行しない（集計値の検査だけをする）。
- 数列の課題（#13）の `tools/series/rule.ts`（測定の方法と受け入れの条件）、`gen-rule.ts`（問題の生成器の仕様）、ds-008 の 5 つの CSV は、値を求める前に決めた凍結したファイルで、結果を見て直さない。`tools/series/prereg.ts` がこの 7 つのファイルのハッシュを求め、`rule.test.ts` が調査ノートの「数列の課題（#13）」のハッシュの行と定数に一致することを確かめる。ds-008 は `tools/series/extract.ts` が論文の XML（SHA-256 を固定）から書き写したもので、手で直すのは、元の論文と比べて書き写しの誤りだと示せたときだけ。`npm run sim:series` は、凍結したファイルのハッシュと `git diff --quiet <事前の登録のマージコミット> -- <凍結したファイル>`（`tools/series/lock.ts`）を確かめてから条件を求め、判定と値と出どころを `tools/series/design-record.json` に書く（`-- --check` は `npm run check:data` に含み、手で実行する）。出題の形と採点は `src/core/series/` にあり、アプリには登録も import もしていない。記録した判定は「満たさない」（66 問でも精度の下限に届かない）で、課題は登録しない。
- 対称スパン課題（#13）の `tools/symmetry-span/rule.ts`（方法の定数）、`src/core/symmetry-span/acceptance.ts`（受け入れの条件と判定 `conditionMet`）、ds-009 の `symspan-trials.csv` は、値を求める前に決めた凍結したファイルで、結果を見て直さない。`tools/symmetry-span/prereg.test.ts` がこの 3 つと調査ノートの「対称スパン課題のパラメータ推定（#13）」の「事前に決めた条件」の SHA-256 を固定し、`rule.test.ts` が定数と調査ノートの値の一致を確かめる。`symspan-trials.csv` は、RODBUK の生データの書庫 `Data_raw_Online-Lab.zip`（約 104 MB、CC0 1.0。手元にだけ置き、コミットしない）から `node tools/symmetry-span/extract.ts <書庫>` で抜き出した本番の試行ごとの行で、手で直さない。ツールは書庫と中の 3 つのファイルのハッシュを確かめ、`tools/norms/xlsx.ts` の zip の読み取りで書庫の中の xlsx をメモリの上で開き、シートを展開しながら行ごとに読む。`--check` で作り直して比べるのは手元だけで、CI は書庫を持たないので、`tools/symmetry-span/dataset.ts` が CSV の SHA-256、形、選び方の人数（入力の確認 H1）だけを確かめる。`tools/symmetry-span/prereg.json` は事前の登録のマージコミットを持ち、`prereg-check.ts` が凍結したファイルと「事前に決めた条件」の節をそのコミットと比べる（推定、生成、確認のコマンドは何かを求める前にこれを確かめ、CI も実行する）。`tools/symmetry-span/estimates.json`（`npm run gen:symmetry-span:estimate`）、`public/data/symmetry-span/*` と `generation-record.json`（`npm run gen:symmetry-span`。`model.v1.json` も `rule.ts` の定数から書く）、`calibration-record.json`（`npm run sim:symmetry-span:calibration`。確認が実行するコードのハッシュ `codeHash` を持ち、`calibration-record.test.ts` が今のファイルと比べるので、そのコードを変えたら実行し直す）は生成物で、手で直さない。止める条件 H1〜H7 に当たると何も書かずに止まり、受け入れの条件 A1〜A4 を外したときは `status.v1.json` に書いて試験的なものとする。課題は `symmetry-span` として登録し（画面は `src/screens/symmetry-span/`、定義は `src/battery/symmetry-span.tsx`）、`/symmetry-span/...` で受ける。中断した試行は、テストの画面を開いたときに一度だけ、別の内容で最初からやり直す（`restartTrial`。上限の回数で得点なし）。示す値は「NORYTHIA Gwm θ（暫定）」と、基準の名前を添えた「推定 IQ（参考値・ポーランドの若年成人基準）」だけで、図形の課題の推定値とは比べられないと注記する。文言の検査では、この基準の名前は `sspan.*` のキーと資料でだけ完全な呼称として扱い（`SPAN_NORM_FULL`）、成人の基準の呼称と同じ文には、比べられないと述べるキー（`SPAN_JUXTAPOSITION_KEYS`）でだけ書く。今の判定は A3・A4 を満たさないので、試験的な課題として示す。
- 心的回転課題（#13）の `tools/mental-rotation/rule.ts`（方法の定数）、`src/core/mental-rotation/acceptance.ts`（受け入れの条件と判定 `conditionMet`）、ds-010 の `mr-scores.csv`・`figure-cells.json`・`design-summary.json`・`sample-totals.json`・`gate-record.json` は、値を求める前に決めた凍結したファイルで、結果を見て直さない。`tools/mental-rotation/prereg.test.ts` がこれらと調査ノートの「心的回転課題のパラメータ推定（#13）」の「事前に決めた条件」の SHA-256 を固定し、`rule.test.ts` が定数と調査ノートの値の一致を確かめる。ds-010 のファイルは、PsychArchives の元のファイル（生データ 2 つと処理済みの `datasetFull.csv`。CC BY 4.0。年齢・性別・学歴を人ごとに持つので手元にだけ置き、コミットしない。`Codebook.txt` だけはそのまま置く）から `node tools/mental-rotation/extract.ts <フォルダ>` で抜き出したもので、手で直さない。ツールは元のファイルの大きさとハッシュを確かめ、生データと処理済みの行を結び付け、ゲート G1〜G8 を求め、1 つでも外れたら `gate-record.json` だけを書いて止まる。`--check` で作り直して比べるのは手元だけで、CI は元のファイルを持たないので、`tools/mental-rotation/dataset.ts` が形、人数、記録の出力のハッシュと入力のピンと `codeHash`（抜き出しのツールとそれが読み込むファイル）を確かめる（入力の確認 H1）。抜き出しのコードを変えたら、手元で抜き出しをやり直す。`tools/mental-rotation/prereg.json` は事前の登録のマージコミットを持ち、`prereg-check.ts` が凍結したファイルと「事前に決めた条件」の節をそのコミットと比べる（推定、生成、確認のコマンドは何かを求める前にこれを確かめ、CI も実行する）。`tools/mental-rotation/estimates.json`（`npm run gen:mental-rotation:estimate`）、`public/data/mental-rotation/*`（項目、図、モデル、基準集団、見込み幅で混ぜた正確な補正表、受け入れの状態）と `generation-record.json`（`npm run gen:mental-rotation`。`model.v1.json` も `rule.ts` の定数、`design-summary.json` の度数、`generate.ts` の `ESTIMATED_MINUTES`（所要時間の見込み。凍結していない）から書く）、`calibration-record.json`（`npm run sim:mental-rotation:calibration`。`codeHash` を持ち、`calibration-record.test.ts` が今のファイルと比べるので、そのコードを変えたら実行し直す）、`heavy-record.json`（`npm run sim:mental-rotation:heavy`。CI に重すぎる推定の全体の求め直し、シードを固定した 1 組、小さな検出力の確認を手で実行した記録。所有者の決定（2026-12-08）で CI と `test:slow` から外した。`codeHash` を持ち、`heavy-record.test.ts` が今のファイル、3 つの合格、`estimates.json`・`calibration-record.json` との一致を確かめる）は生成物で、手で直さない。止める条件 H1〜H9 に当たると何も書かずに止まり、受け入れの条件 A1〜A4 を外したときは `status.v1.json` に書いて試験的なものとする。今の判定は A1・A2 を満たさないので、試験的な課題になる。図は 12 個とも自前の生成器（`src/core/mental-rotation/figures.ts`）で作り、元の研究の図は使わない。課題は `mental-rotation` として登録し（画面は `src/screens/mental-rotation/`、定義は `src/battery/mental-rotation.tsx`）、`/mental-rotation/...` で受ける。4 つのブロックはそれぞれボタンで始め、始めたときに `startedAt` と `deadlineAt` を一度だけ保存し、ページを離れても時間は止まらない。経過時間は端末の時計とページの時計の大きいほうで求め、中断、時計のずれ、短すぎる間隔は印にする（許容の `minStepMs`・`clockToleranceMs` は `generate.ts` の定数で、データに基づかない）。時間内に答えた分だけを採点するのはこの課題だけの例外で、反応時間そのものは採点しない。示す値は「NORYTHIA Gv θ（暫定）」と、基準の名前を添えた「推定 IQ（参考値・ドイツ語圏のオンライン標本基準）」だけで、ほかの課題の推定値とは比べられないと注記する。基準の組は `src/i18n/claims.ts` の `NORM_FAMILIES` にあり、この基準の名前は `mrot.*` のキーと資料でだけ完全な呼称として扱い、ほかの課題の呼称と同じ文には、比べられないと述べるキー（`mrot.details.notComparable`）でだけ書く。
- 符号置換課題（#13）の `tools/symbol-coding/rule.ts`（方法の定数、所有者の 2 つの上限、記号の除外の一覧）、`src/core/symbol-coding/acceptance.ts`（受け入れの条件と判定 `conditionMet`、あとで所有者が決める 3 つの定数の範囲 `withinBound`）、記号の族と正準形と違いの数え方の `src/core/symbol-coding/glyphs.ts`、Φ と Φ⁻¹ の `src/core/symbol-coding/normal.ts`、ds-011 の `sc-scores.csv`・`score-counts.json`・`sample-totals.json`・`gate-record.json`・`linkage-gate.json`・`battery50_norms.csv`・`battery39_norms.csv` は、値を求める前に決めた凍結したファイルで、結果を見て直さない。`tools/symbol-coding/prereg.test.ts` がこれらと調査ノートの「符号置換課題の基準の推定（#13）」の「事前に決めた条件」の SHA-256 を固定し、`rule.test.ts` が定数と調査ノートの値の一致を確かめる。固定したハッシュを変えるのは、所有者の確認と記録した理由があるときだけで、`.github/CODEOWNERS` が `tools/symbol-coding/`、`acceptance.ts`・`glyphs.ts`・`normal.ts`、値を求める段階で足した `src/core/symbol-coding/schemas.ts` とそのテスト、表の引き方と区間の規則と誤差・信頼性の式の `src/core/symbol-coding/table.ts` とそのテスト（H4 の被覆率と、示す区間が使う）、ds-011 を所有者のものにする（`codeowners.test.ts`）。ds-011 のファイルは、Zenodo の元のファイル（2 つの `*_df.csv`。CC BY 4.0。年齢・性別・学歴・国・時刻を人ごとに持つので手元にだけ置き、コミットしない。2 つの基準のファイルだけはそのまま置く）から `node tools/symbol-coding/extract.ts <フォルダ>` で抜き出したもので、手で直さない。人ごとの行は年齢層ごとの両端で符号化した得点と年齢層だけで、どのセルも 10 人以上にする。ツールは元のファイルの大きさとハッシュを確かめ、ゲート G1〜G9 を求め、1 つでも外れたら `gate-record.json` だけを書いて止まる。`--measure` は数を出すだけで何も書かない。`--check` で作り直して比べるのは手元だけで、CI は元のファイルを持たないので、`tools/symbol-coding/dataset.ts` が形、人数、ファイルどうしの一致、記録の出力のハッシュと入力のピンと `codeHash`（抜き出しのツールとそれが読み込むファイル）を確かめる（入力の確認 H1）。抜き出しのコードを変えたら、手元で抜き出しをやり直す。`tools/symbol-coding/prereg.json` は事前の登録のマージコミットを持ち、`prereg-check.ts` が凍結したファイルと「事前に決めた条件」の節をそのコミットと比べる（生成のコマンドは何かを求める前にこれを確かめ、CI も実行する）。`public/data/symbol-coding/*`（記号、手順の定数、基準の表と誤差と年齢層、受け入れの状態）と `tools/symbol-coding/generation-record.json` は `npm run gen:symbol-coding` の生成物で、手で直さない。止める条件 H1〜H5 に当たると何も書かずに止まり、受け入れの条件 A1〜A3 を外したときは `status.v1.json` に書いて試験的なものとする。記号は salt で引き、所有者が見直して `tools/symbol-coding/glyph-review.json`（退けた引きと受け入れた salt。手で書く記録）に書いた salt だけを使う（今は最初の引き `glyphs` を 2026-12-09 に受け入れた）。`tools/symbol-coding/golden.test.ts` が 9 つの記号と基準の内容の 2 つのハッシュを固定する。今の判定は A2・A3 を満たさないので、試験的な課題になる。課題は `symbol-coding` として登録し（画面は `src/screens/symbol-coding/`、定義は `src/battery/symbol-coding.tsx`）、`/symbol-coding/...` で受ける。本番は 1 つで、ボタンで始め、時計の規則は心的回転課題と同じ（この課題の `src/core/symbol-coding/clock.ts` に写しを持ち、ほかの課題の `src/core/` は読み込まない）。所有者が決めた `minStepMs`・`clockToleranceMs`・`conditions.accuracy.min`（2026-12-10）は `generate.ts` の定数で、データに基づかない。どの回答でも次へ進み、時間内に正しく答えた数を採点する。印は正答の割合、中断、上限、画面のボタン、再受検。記号は SVG の `line` で描き、`--item-ink`・`--item-paper` で塗る。示す値は「NORYTHIA Gs z（暫定）」と、基準の名前を添えた「推定 IQ（参考値・英語圏のオンライン標本基準）」だけで、ほかの課題の推定値とは比べられないと注記する。結果の詳細で選ぶ年齢層は画面の React の状態の中だけに持ち、保存、URL、`history.state`、共有の文には入れない。この基準の名前は `scode.*` のキーと資料でだけ完全な呼称として扱い（`NORM_FAMILIES`）、ほかの課題の呼称と同じ文には、比べられないと述べるキー（`scode.details.notComparable`）でだけ書く。
- 英語の語彙の課題（#13）は、WORDS（Chen et al. 2024、doi:10.5334/joc.391、OSF のデータは CC BY 4.0）の 30 語を使う課題。`tools/vocabulary/rule.ts`（方法の定数）、`src/core/vocabulary/acceptance.ts`（受け入れの条件と判定 `conditionMet`）、ds-012 の `words-responses.csv`・`words-items.csv`・`sample-totals.json`・`gate-record.json` は、値を求める前に決めた凍結したファイルで、結果を見て直さない。`tools/vocabulary/prereg.test.ts` がこれらと調査ノートの「語彙の課題のパラメータ推定（#13）」の「事前に決めた条件」の SHA-256 を固定し、`rule.test.ts` が定数と調査ノートの値の一致を確かめる。ds-012 のファイルは、OSF の 2 つの試行のファイル（手元にだけ置き、コミットしない）から `node tools/vocabulary/extract.ts <フォルダ>` で抜き出したもので、手で直さない。人ごとの行は標本の番号と 30 語の正誤だけ（所有者の決定、2026-12-15）。ツールは元のファイルの大きさとハッシュを確かめ、ゲート G1〜G4 を求め、1 つでも外れたら `gate-record.json` だけを書いて止まる。`--check` で作り直して比べるのは手元だけで、CI は元のファイルを持たないので、`tools/vocabulary/dataset.ts` が形、人数、ファイルどうしの一致、記録の出力のハッシュと `codeHash` を確かめる（入力の確認 H1）。`tools/vocabulary/prereg.json` は事前の登録のマージコミットを持ち、`prereg-check.ts` が凍結したファイルと「事前に決めた条件」の節をそのコミットと比べる（推定、生成、確認のコマンドは何かを求める前にこれを確かめ、CI も実行する。`.github/CODEOWNERS` が `tools/vocabulary/`、`acceptance.ts`、ds-012 を所有者のものにする）。`tools/vocabulary/estimates.json`（`npm run gen:vocabulary:estimate`）、`public/data/vocabulary/*`（項目、手順と練習の定数、基準集団、合計点からの EAP の正確な補正表、受け入れの状態）と `generation-record.json`（`npm run gen:vocabulary`）、`calibration-record.json`（`npm run sim:vocabulary:calibration`。`codeHash` を持ち、`calibration-record.test.ts` が今のファイルと比べる）は生成物で、手で直さない。止める条件 H1〜H8 に当たると何も書かずに止まり、受け入れの条件 A1〜A4 を外したときは `status.v1.json` に書いて試験的なものとする。今の判定は A1・A2（推定し直しの失敗の割合）と A3 を満たさないので、試験的な課題になる。アプリは `src/core/vocabulary/schemas.ts` でデータを読み込み、項目の `inputsHash` と表の `tablesHash` を求め直して確かめる（同じハッシュの関数をジェネレーターも使う）。課題は `vocabulary` として登録し（画面は `src/screens/vocabulary/`、定義は `src/battery/vocabulary.tsx`）、`/vocabulary/...` で受ける。完了の画面をなくしたあとに足したので、`retiredPaths` は持たない。30 語を決まった順に、選択肢も決まった並びで出し、各語の前に注視点（保存しない）を出す。語を示したときに `startedAt` と `deadlineAt` を一度だけ保存し、ページを離れても時間は止まらない。経過時間は端末の時計とページの時計の大きいほうで求め（許容のずれは置かない）、締め切りを過ぎた語は時間切れとして記録して誤りに数える。印は時間切れの割合、時間内に答えた語の反応時間の平均、中断（語を示している間に離れたか再読み込みした、時計が語を示した時刻より前を指した）、再受検で、採点は変えない。答えはボタンだけで受け、ページ単位のキーの処理は持たない。示す値は「NORYTHIA Gc θ（暫定）」と、基準の名前を添えた「推定 IQ（参考値・英国のオンライン標本基準）」だけで、ほかの課題の推定値とは比べられないと注記する。この基準の名前は `vocab.*` のキーと資料でだけ完全な呼称として扱い（`NORM_FAMILIES`）、ほかの課題の呼称と同じ文には、比べられないと述べるキー（`vocab.details.notComparable`）でだけ書く。日本語の表示でも一覧に出し、英語を母語とする人向けの英語の課題だと注記し、語は英語のまま示す（所有者の決定、2026-12-15）。
- まとめモードの合成（#18）は `src/core/composite/` にある純粋な計算で、手書きの `public/data/composite/`（`manifest.json` と `model.v1.json`。合成する課題、課題どうしの相関 ρ とその感度の範囲、基準集団のずれ τ）を読み込む。合成は所有者の決定（2026-12-17）で、仮定を示した参考値として示し、呼称の解禁には数えない。仮定は値を見る前に決めたもので、変えるときは所有者の決定と理由を調査ノートに書き、`dataVersion` を上げる。各課題の基準の中での位置 z と区間から Z = Σz/√D（D = k + k(k−1)ρ）を求め、区間は ρ の範囲の外側をとる。
- 保存は localStorage だけ（キーは `norythia.` で始まり、言語の設定、課題を続けて受ける記録 `norythia.run.v1`、登録した課題ごとのセッションと完了日の記録。今は 12 個）。起動時の削除は、登録していない課題のキー（`norythia.(session|history).<id>.v1`）を、id の形、長さの上限、期限か期間の内であることを満たすときだけ残し、そのほかの知らないキーは消す。途中のセッションは 24 時間、結果は 1 時間で期限切れになり、起動時に削除する（`src/config.ts`）。続けて受ける記録（`src/core/battery/run.ts`）は始めた時刻・最後に動いた時刻・最後の課題を終えた時刻と、続けて受けている間に始めた課題ごとの seed と版だけを持ち、最後の課題を終えるまでは 24 時間、終えたら 1 時間で期限切れになる。期限内の記録に載った終えたセッションは、自分の期限ではなく記録の期限で消える（`isExpired` の `keptByRun`）。完了日の記録（`norythia.history.v1`）は最後に終えた検査の UTC の日と版だけを持ち、再受検の印に使う。終えた日から 90 日（`RETAKE_DAYS`。日の番号の差で数える）を過ぎると起動時に削除し、トップの「破棄」では消さず、「保存データを削除」で消す（`docs/design/administration-conditions.md`）。
- 文言は `src/i18n/messages/ja.ts`（`MessageKey` の定義元）と `en.ts` に置き、キーとプレースホルダーを両言語でそろえる。カタログは表示する言語の分だけを読み込む（`src/i18n/catalogs.ts` の `loadCatalog`。#74）ので、アプリのコードはカタログを型としてだけ import する（値として読むのは `catalogs.ts` とテストとツールだけ）。言語の切り替えは、カタログが届いてから表示を変えて設定を保存し、読み込めなければ言語を変えずにヘッダーに `header.locale.failed` を示す。カタログを読み込めなかったときの起動の失敗の画面だけは、カタログの外の 3 つの文（`src/i18n/boot.ts`。カタログと同じ文言の検査を通す）で示す。
- 色は `src/styles/tokens.css` の変数から取り、コンポーネントに色の値を直に書かない。課題の図形の色（`--item-*`）は明暗どちらでも同じ値にする（刺激をテーマで変えない）。ダークモードは `prefers-color-scheme` に従い、切り替えボタンは置かない。
- CSP は `style-src 'self'` で `'unsafe-inline'` を使わない。そのため JSX の `style` 属性と `dangerouslySetInnerHTML` は ESLint でエラーにしている。動的な大きさは `<progress>` や SVG の属性で表す。

## 特に守ること

- **「IQ テスト」を名乗ることと、医療・臨床・診断の道具を名乗ることは禁止。** 標準化と妥当性の検証が済んでいないため。精度の高い IQ テストを目指す（#18）が、「IQ テスト」の呼称は、受け入れ基準を満たすまで使用しない。基準は `docs/design/iq-readiness.md`、解禁の作業は #17。θ のほかに示してよいのは、基準集団（`norms.references`）ごとの推定 IQ（参考値）と、日本語の表示で日本の成人基準のときの推定偏差値（参考値）、対称スパン課題の推定 IQ（参考値・ポーランドの若年成人基準）、心的回転課題の推定 IQ（参考値・ドイツ語圏のオンライン標本基準）、符号置換課題の推定 IQ（参考値・英語圏のオンライン標本基準）、語彙の課題の推定 IQ（参考値・英国のオンライン標本基準）、まとめモードの推定 IQ（参考値・課題を合成したおおよその値）と日本語の表示での推定偏差値（参考値・課題を合成したおおよその値）だけ。値は必ず基準の名前を添えて表記し（「推定 IQ（参考値・日本の成人基準）」など）、同じ文に区間を、あわせて前提と限界、算出方法への導線（結果の詳細と `/sources`）を示す。既定の基準は表示の言語で決まる。臨床・診断に使える値や、認定された値として示すことは禁止し、百分位も示さない。対象の語は、否定の文脈と文言の検査（`claims.ts`）の許可リストの言い方でだけ使う。基準の名前を省いた短い形は、一般的な説明文（`GENERAL_ESTIMATE_KEYS` と資料の文章）に限り、数値のある文やその前後の文には書かない。
- 文言は `docs/design/brand-design.md` の「文言チェック」に従う。カタログ、結果の文面、`index.html` のメタ情報、`AGENTS.md`、`README.md`・`README.ja.md`、`docs/**/*.md`（`docs/reference/datasets/` を除く）はテストで検査している。
- **知能を人の価値や優劣と結び付けない。** 順位や優越を表す言葉を使わない。
- **回答や結果を外部に送らない。** 外部 API やアナリティクスを足さない。足す必要があるときは、無料枠・利用条件・CORS・API キーの公開可否・止まったときの代替を `docs/design/implementation-design.md` に整理してから提案する。
- **`/sources` に載せるのは、書誌情報を一次情報（DOI、Crossref、出版社のページ）で確かめた資料だけ。** DOI のある資料は DOI で載せる。DOI のない資料（統計表や団体の指針など）に限り、発行者のサイトにあるページかファイルで確かめて URL で載せ、確かめたものを `docs/reference/research-notes.md` の確認記録に書き、`sources.test.ts` で URL を固定する。載せるのは書誌情報と、決まった「どの工程で参考にしたか」の文だけで、資料の中身は書かない（中身に触れるのは `docs/reference/research-notes.md` だけ。技術資料 `docs/reference/technical-report.md` は NORYTHIA が自分で計算した値だけを載せ、資料やデータの中身は調査ノートへのリンクで示す）。ICAR は利用条件が合わないので載せない（テストで拒否する）。既存の検査の問題を転載しない。
- **正答は公開される前提で扱う。** リポジトリは Public で、正答はブラウザに配られる。難読化で隠しているように見せない。
- コミット、PR、issue、コード内のコメントに、生成ツールやエージェントの名前、署名、`Co-Authored-By` などの trailer を入れない。

## テストの書き方

- 単体テストは `*.test.ts(x)` を対象のファイルの横に置く。既定の環境は `node`。DOM が要るファイルは先頭に `// @vitest-environment jsdom` を書く。
- 画面のテストは `src/screens/testing.tsx` の `renderScreen`・`shippedData`・`savedSession` などを使う。タイマーは `vi.useFakeTimers()` で進める。課題のパスを描画するファイルは `beforeAll(() => preloadScreens())` で画面を先に読み込む。カタログは `setupFiles`（`src/i18n/testing.ts`）が両方とも読み込んだことにしておく。読み込みそのものを確かめるテストは `resetScreens()`・`resetCatalogs()` で空にして呼び出しを数え、途中で止まる画面の描画と移動は `await act(async () => …)` で包む。
- 実ブラウザテスト（`*.browser.test.ts(x)`、`vitest.browser.config.ts`）は、jsdom では原理的に確かめられないもの（実際のキー入力とフォーカス、レイアウト、`getComputedStyle`、`prefers-color-scheme`、ブラウザの JavaScript エンジンで動かす出題の規則（固定した道筋））だけにする。jsdom で確かめられることを持ち込まない。配色の切り替えはカスタムコマンド `setColorScheme`（`vitest/browser` の `commands`）で行う。具体的なピクセル値やカラーコードは検証しない。
- 長いシミュレーションのテスト（`*.slow.test.ts`、`vitest.slow.config.ts`）は、数の多さそのものが目的の実行（5,000 本の僅差の検査、補正表の回帰の実行、精度の回帰の下限など）だけにする。同じコードの小さな実行は `npm test` に残す。
- 実ブラウザテストの実行時に「Assets in public directory cannot be imported from JavaScript」という警告が出るが、`testing.tsx` が `public/data/` を直接 import しているためで、動作には影響しない。
- 不具合を直したら、直す前に落ちるテストを足す。

## 依存関係の注意

- ESLint は 9 系に固定し、Dependabot でも `eslint`・`@eslint/js` の `>=10` を除外している。`eslint-plugin-jsx-a11y` の peer が `eslint <=9` のため。対応したら上げる（確認方法: `npm view eslint-plugin-jsx-a11y peerDependencies`）。
- TypeScript は 6.0 系（`~6.0.3`）に固定し、Dependabot でも `>=6.1` を除外している。`typescript-eslint` の peer が `<6.1.0` のため（`docs/development/guide.md` の「TypeScript 7 への移行条件」）。
- GitHub Actions はコミット SHA で固定し、`docs/development/deployment.md` の表と一致させる（`tools/workflow.test.ts` で検査）。`firebase-tools` は `firebaseToolsVersion` で固定している。
- 改行は `.gitattributes` で LF にそろえている。deploy ジョブの `SITE_URL` の確認は行全体の一致を見るので、`src/config.ts` が CRLF だと失敗する。
- サイトの URL はカスタムドメイン `https://norythia.tk3.biz`（既定のドメイン `https://norythia-2453c.web.app` でも同じ内容）。変えるときは `src/config.ts` の `SITE_URL`、`index.html` の `og:url`、環境 `production` の変数 `SITE_URL` の 3 つをそろえる（手順は `docs/development/deployment.md` の「カスタムドメインに移す」）。

## コミットとブランチ

- `main` に直接 push しない。`feat/<issue 番号>-<短い名前>`、`fix/…`、`docs/…`、`ci/…`、`chore/…` のブランチを切り、PR を作る。
- コミットメッセージは `<種類>: <日本語の要約>` とし、issue があれば末尾に `（#123）` を付ける。種類は `feat`（機能）、`fix`（不具合の修正）、`docs`、`test`、`ci`、`refactor`、`perf`、`chore`（版番号や依存関係など）。例: `fix: 期限を過ぎてからの回答を時間切れとして記録する（#12）`
- 仕様や規約を変えたら、`docs/` の該当する資料と、この `AGENTS.md`・`README.md`・`README.ja.md` も同じ commit で直す。README は英語で主要な情報だけを書き、細かな情報は `docs/` に置く。`README.md` と `README.ja.md` の内容はそろえる。
- 利用者に見える変更は、同じ PR で `CHANGELOG.md` の `[Unreleased]` に足す（`Added`・`Changed`・`Fixed`・`Removed`・`Security` の節）。

## リリース

版番号は Semantic Versioning（`MAJOR.MINOR.PATCH`）。1.0.0 までは、データ形式や保存データのキーが変わるときもマイナー版を上げる。

1. `main` から `release/X.Y.Z` ブランチを切る。
2. `package.json` の `version` を `X.Y.Z` にし（`npm version X.Y.Z --no-git-tag-version` で `package-lock.json` もそろう）、`CHANGELOG.md` の `[Unreleased]` を `[X.Y.Z] - YYYY-MM-DD` にして、空の `[Unreleased]` を上に残す。
3. `chore: X.Y.Z を出す（版番号、CHANGELOG）` でコミットし、PR を作る。CI が通ったらマージする。
4. マージコミットにタグを付けて push する: `git tag vX.Y.Z <マージコミット>` → `git push origin vX.Y.Z`
5. GitHub Release を作る: `gh release create vX.Y.Z --title vX.Y.Z --notes-file <ノート>`。ノートは日本語で、最初に版の要約の段落、続けて「足したこと」「変えたこと」「直したこと」などの節に、CHANGELOG の項目を利用者向けに書き直して並べる。

デプロイは `main` への push で `deploy` ジョブが行うので、リリースのタグとは独立している（タグは「どの時点を版として出したか」の記録）。

## ライセンスと外部データ

- コードと資料は MIT（`LICENSE`）。「NORYTHIA」の名前とロゴはライセンスの対象外。
- 外部のデータは `docs/reference/datasets/ds-<番号>/` に置き、必ず `NOTICE.md`（内容、出典、取得日、元の著作権表示とライセンスの全文、使うときの注意）を添える。決まりは `docs/reference/datasets/README.md`。
- 元の著作権表示や出典を消さない。ライセンスが分からないもの、再配布が許されていないもの、画像やソフトウェアは置かない（数値が必要なら自分たちで集計し、出典を書く）。
- 元のファイルを置かずに自前の集計値だけを置くとき（ds-006 の PIAAC など）は、`docs/reference/datasets/README.md` の「元のファイルを保存しないデータの自前の集計」に従う。集計値は `tools/` のツールで作り直せるようにし、`NOTICE.md` に取得元・取得日・実行したコマンド・利用条件のページの URL と確認日・求められるクレジットと免責の文（原文のまま）を書く。利用条件で集計値の公開が許されると確かめられないものは置かない。元のファイルとその行単位の抜き出しはコミットしない。この決まりは再配布が許されていないデータに当てはめる。
- 再配布が許されていて大きすぎるだけの元のファイル（ds-009 の RODBUK の生データの書庫など）は、`docs/reference/datasets/README.md` の「再配布できる大きな元ファイルからの抜き出し」に従い、元のファイルを置かずに `tools/` のツールが書いた抜き出し（行単位でもよい）を置ける。ライセンスが再配布を条件なしか表示を条件に許すとき（CC BY-NC 4.0 は所有者の判断で CC BY 4.0 と同じに扱い、そのファイルは元のライセンスのままだと `NOTICE.md` に書く）だけで、元のファイルと中のファイルの大きさとハッシュをツールと `NOTICE.md` に固定する。元のファイルが置かないと決めた人ごとの属性を含むときも、同じ節の「置かない属性があるときの抜き出し」に従って抜き出しを置ける。元の id、時刻、試行ごとの行や並びは置かず、人ごとの行はモデルが使う値だけにし、一意に結び付けられる割合を測って、所有者が先に決めた上限以下のときだけ置く。集計のセルは人数の下限に満たなければまとめ、測った値は `linkage-gate.json` と `NOTICE.md` に書く（`tools/repo-claims.test.ts` で一致を検査する）。
- 外部の問題の画像は使わない。問題は構造データを元に、自前の描画で作る。
- 使ったデータは `/sources`（`src/core/sources/sources.ts`）にも載せる。書誌情報は DOI・Crossref などの一次情報で確かめてから載せる。

## ローカルだけのファイル

`.ai/`（開発支援ツールの作業ファイル）、`.claude/settings.local.json`、`.dev-orchestra.yaml` はコミットしない（`.ai/` は `.gitignore`、残りは各自の `.git/info/exclude` で外す）。
