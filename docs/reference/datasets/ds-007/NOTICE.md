# ds-007 の出典とライセンス

## 内容

MaRs-IB の検証調査（Zorowitz et al., 2023 の Validation Study）の回答。ds-001 の項目パラメータで組んだ固定の検査を、較正調査（ds-004）に参加していない米国の成人に出したもの。標本は 2 つあり、それぞれ別のディレクトリに置く。

- `shortform/`: 標本 1（2021 年 11 月）。12 問の検査 3 種のどれか 1 つを受けた 347 人。
- `longform/`: 標本 2（2022 年 9 月）。24 問の検査 2 種のどれか 1 つを受けた 360 人。

どちらの標本も、MaRs-IB のあとに Raven のマトリックス検査の 9 問の短縮版（RPM form A。論文は Bilker et al., 2012 を引いている）を受けている。

| ファイル（両方のディレクトリにある） | 内容 |
|---|---|
| `mars.csv` | MaRs-IB の試行ごとの回答。取得したまま変更していない。標本 1 は 341 人 × 12 試行（4,092 行）、標本 2 は 352 人 × 24 試行（8,448 行） |
| `reject.csv` | 参加者ごとの除外の判定。取得したまま変更していない。標本 1 は 347 人、標本 2 は 360 人で、募集した全員の行がある |
| `metadata-reduced.tsv` | 参加者の `subject`・`age`・`education` の 3 列だけ。元の `metadata.csv` から作った（下の「列を減らしたファイルの作り方」）。標本 1 は 345 人、標本 2 は 360 人 |
| `rpm-reduced.csv` | Raven の 9 問の試行ごとの `subject`・`trial`・`test_form`・`stimulus`・`accuracy` の 5 列だけ。元の `rpm.csv` から作った。標本 1 は 332 人 × 9 試行（2,988 行）、標本 2 は 350 人 × 9 試行（3,150 行） |

列の意味は下の「個人の情報の確認」の「列の一覧」にある。

## 出典

- 取得元: https://github.com/ndawlab/mars-irt の `04_Validation/data/shortform/` と `04_Validation/data/longform/`。ライセンスは同じリポジトリの `LICENSE`
- コミット: `04eecdaf77d0ee657c65351eab5ed9e744b1ce14`
- 取得日: 2026-12-01
- 除外の式の確認に使ったもの（保存していない）: 同じコミットの `04_Validation/02_Screening.ipynb`
- 論文: Zorowitz, S., Chierchia, G., Blakemore, S.-J., & Daw, N. D. (2023). An item response theory analysis of the Matrix Reasoning Item Bank (MaRs-IB). *Behavior Research Methods*, 56(3), 1104–1122. https://doi.org/10.3758/s13428-023-02067-8（書誌情報は ds-004 と同じ）。本文の引用は、同じコミットの `manuscript/main.tex` による
- 取得したファイルの SHA-256（`tools/validation/schema.ts` の `UPSTREAM_SHA256` と同じ値。`mars.csv` と `reject.csv` は置いたファイルも同じ値になる）

| ファイル | SHA-256 |
|---|---|
| `shortform/mars.csv` | `eb22235965b5e331e7376f113edbb0bd09be6ddc3bc03f75460e691684cbf6d5` |
| `shortform/metadata.csv` | `4080c52947e9155515df3fed48d25fff489494a1e94261acdbf629dacc12b30f` |
| `shortform/reject.csv` | `41970bc59168068733bbbee1afe69c05db22f36b30564398f5cabc3e57f4a27b` |
| `shortform/rpm.csv` | `0f71f42a8f4d07ace64026a4e4177c009c1d35aa91b6ea9797d86cff3baf5a3f` |
| `longform/mars.csv` | `f684692507e095418d1bb135d3711a05d45da8e8ba88c9e44c2bb5e9c1ca5869` |
| `longform/metadata.csv` | `b4d8fbdf23292896e20aaa73549bfaaa3ad9addcc25db02c223576409029d4ae` |
| `longform/reject.csv` | `5477475c7c3198cb3f9516ba0346b79a6b8b89eaf01bea8f5ba05bfa6133dda7` |
| `longform/rpm.csv` | `294252cfdcfdf757da74d82751160c415a963afe6e965b214c7cf48f58d5f8e2` |
| `manuscript/main.tex`（引用の確認に使った。保存していない） | `dfcd199dcdc95a5e27cd43ad5570cdbfa36588545d0cb03d2f47d95e7eb19386` |

## 標本と除外の基準

### 分析の対象

- 分析の対象は、`reject.csv` の `reject` が `0` の参加者とする（著者の判定をそのまま使う）。標本 1 は 347 人のうち 47 人を除いて 300 人、標本 2 は 360 人のうち 60 人を除いて 300 人で、合わせて論文の 600 人と一致する。
- `reject` は 8 つの規則の列の和（0〜3）で、どれかの規則に当てはまるときだけ 0 以外になる。両標本の全員で確かめた（テストで固定）。
- 分析の対象の全員が、MaRs-IB の全試行（12 または 24）、Raven の 9 試行、`metadata-reduced.tsv` の行を持つ。
- 分析の対象の年齢は、標本 1 が平均 35.0 歳（標準偏差 13.2、300 人）、標本 2 が平均 38.3 歳（標準偏差 12.9、年齢の空欄 1 人を除く 299 人）。論文は 2 つの標本を合わせて平均 36.6 歳（sd 13.1、範囲 18〜76）としている。
- 分析の対象の `education` の内訳（標本 1 / 標本 2）: Less than high school 2 / 6、High school 31 / 59、Some college 74 / 68、Associate degree 26 / 30、Bachelor degree 121 / 106、Master degree or higher 45 / 31、Rather not say 1 / 0。論文の人数（Bachelor 227、Master 以上 76、Some college 142、High school 以下 98、回答しない 1）と合う。

### 規則（`reject.csv` の列）

式は上流の `04_Validation/02_Screening.ipynb` による。どの規則も参加者ごとに判定する。

| 列 | 意味と式 | 標本 1 | 標本 2 |
|---|---|---|---|
| `incomplete` | 調査の 3 つの部分（質問紙、MaRs-IB、Raven）のどれかの記録がない | 17 | 10 |
| `infreq` | 質問紙に埋め込んだ注意の確認の項目に 1 つ以上当てはまる | 21 | 28 |
| `mars_load` | MaRs-IB の画像がすべて読み込まれた試行（`all_loaded` = 1）が全試行より少ない | 11 | 7 |
| `rpm_load` | Raven の画像がすべて読み込まれた試行が 9 より少ない | 2 | 0 |
| `mars_missing` | MaRs-IB の `accuracy` が空欄の試行が 4 つ以上 | 1 | 1 |
| `rpm_missing` | 上流のコードでは `mars_missing` と同じ値（下の「上流のコードの誤り」） | 1 | 1 |
| `mars_rapid` | MaRs-IB の `rt` が 3 秒未満の試行が 4 つ以上 | 3 | 21 |
| `rpm_rapid` | 上流のコードでは `mars_rapid` と同じ値（下の「上流のコードの誤り」） | 3 | 21 |
| どれかに当てはまる（和集合、`reject` > 0） | | 47 | 60 |
| 残り（分析の対象） | | 300 | 300 |

規則の重なり（当てはまった規則の組ごとの人数。テストで固定）:

| 当てはまった規則 | 標本 1 | 標本 2 |
|---|---|---|
| `incomplete` だけ | 13 | 9 |
| `incomplete` + `infreq` | 3 | 1 |
| `incomplete` + `mars_load` | 1 | 0 |
| `infreq` だけ | 16 | 22 |
| `infreq` + `mars_load` | 0 | 2 |
| `infreq` + `mars_load` + `rpm_load` | 1 | 0 |
| `infreq` + `mars_rapid` + `rpm_rapid` | 1 | 3 |
| `mars_load` だけ | 8 | 4 |
| `mars_load` + `rpm_load` | 1 | 0 |
| `mars_load` + `mars_rapid` + `rpm_rapid` | 0 | 1 |
| `mars_missing` + `rpm_missing` | 1 | 1 |
| `mars_rapid` + `rpm_rapid` | 2 | 17 |
| 計 | 47 | 60 |

`minimum_resolution`（画面の大きさ）は上流では除外に使われていない。値はすべての行で `1` である。

### 作り直した規則と `reject.csv` の違い

分析の対象は `reject.csv` のまま変えない。違いはここに記録するだけとする。

- **作り直して一致したもの**: `mars_load`・`mars_missing`・`mars_rapid` は、置いた `mars.csv` から上の式で作り直すと、両標本の全員で `reject.csv` と一致する（違いは 0 人。`tools/validation/dataset.ts` の `rederivedExclusions` とそのテストで確かめる）。
- **作り直していないもの**: `incomplete` と `infreq` は、保存していない `surveys.csv` などから作られているので、作り直していない。`reject.csv` の値をそのまま使う。
- **上流のコードの誤り**: ノートブックの Raven の節は、`rpm_missing` と `rpm_rapid` を Raven の回答ではなく MaRs-IB の回答（`mars`）から計算している。そのため、この 2 列は全員で `mars_missing`・`mars_rapid` と同じ値である（テストで固定）。論文の「速すぎる回答 24 人」「無回答 2 人」も、MaRs-IB の回答だけによる値になる。
- **Raven の回答から作り直した値**: 列を減らす前の `rpm.csv` から、Raven の 3 つの規則を同じ式で一度だけ作り直し、`reject.csv` と比べた（`tools/validation/reduce.ts` の `compareRavenRules`。列を減らしたあとは作り直せない）。

| 規則 | 標本 | `reject.csv` | 作り直した値 | 両方 | `reject.csv` だけ | 作り直した値だけ | うち `reject.csv` で残っている人 |
|---|---|---|---|---|---|---|---|
| `rpm_load` | 標本 1 | 2 | 2 | 2 | 0 | 0 | 0 |
| `rpm_load` | 標本 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| `rpm_missing` | 標本 1 | 1 | 0 | 0 | 1 | 0 | 0 |
| `rpm_missing` | 標本 2 | 1 | 0 | 0 | 1 | 0 | 0 |
| `rpm_rapid` | 標本 1 | 3 | 9 | 2 | 1 | 7 | 7 |
| `rpm_rapid` | 標本 2 | 21 | 5 | 3 | 18 | 2 | 1 |

  Raven の回答で作り直すと、分析の対象のうち 8 人（標本 1 の 7 人、標本 2 の 1 人）が Raven の速すぎる回答の規則に当てはまる。分析の対象は変えない。

### 論文の人数との照合

論文（`manuscript/main.tex` 315 行目）は、除外の理由ごとの人数を 2 つの標本を合わせて挙げている。

| 論文の理由 | 論文の人数 | 対応する列 | 標本 1 + 標本 2 |
|---|---|---|---|
| 3 つの部分を終えていない | 27 | `incomplete` | 17 + 10 = 27 |
| 注意の確認に当てはまる | 49 | `infreq` | 21 + 28 = 49 |
| 技術的な問題 | 24 | `mars_load` と `rpm_load` の和集合 | 11 + 7 = 18 |
| 4 問以上の速すぎる回答 | 24 | `mars_rapid` | 3 + 21 = 24 |
| 4 問以上の無回答 | 2 | `mars_missing` | 1 + 1 = 2 |
| 合計（和集合） | 107 | `reject` > 0 | 47 + 60 = 107 |

「技術的な問題 24 人」だけが合わない。読み込みの規則の和集合は 18 人で、2 列の単純な和でも 20 人である。合計の 107 人と残りの 600 人は合う。

### `rt` の上限

論文（`manuscript/main.tex` 89 行目）と上流のコードは、1 問の制限時間を 30 秒としている。ところが標本 1 の `mars.csv` に `rt` が 30.576 秒の試行が 1 件ある（`choice` は記録されている）。ブラウザの計時の遅れとみられる。ファイルを取得したまま置くため、`rt` の値の規則の上限は 31 秒とし、30 秒を超える値がこの 1 件だけであることをテストで固定する。ほかの 3 つのファイル（標本 2 の `mars.csv` と、両標本の `rpm.csv`）の `rt` はどれも 30 秒未満である。

### 回答のない試行

- `choice`・`accuracy`・`rt` が空欄の試行は、制限時間内に答えなかった試行を表す。分析の対象の空欄の `accuracy` は、MaRs-IB が標本 1 で 46 試行、標本 2 で 66 試行、Raven が標本 1 で 45 試行、標本 2 で 54 試行。
- 分析の対象の MaRs-IB の試行に `all_loaded` が `0` のものはない。
- 採点での扱いは `docs/reference/research-notes.md` の「検証調査のデータでの確認（#49）」に書く。

## 列を減らしたファイルの作り方

- 元の `metadata.csv` は、性別（選択と自由記述）、民族、人種の列を持つ。`rpm.csv` は、Raven の正答の番号（`correct`）、選んだ選択肢（`choice`）、反応時間、画像の読み込みと画面の大きさの列を持つ。NORYTHIA が使うのはそれぞれ上の 3 列と 5 列だけなので、自由記述や個人の属性の列、Raven の正答をリポジトリに入れないよう、元のファイルは保存していない。
- 8 つのファイルは、取得した `04_Validation/data/` を次のコマンドに 1 回通して作った。

  ```bash
  node tools/validation/reduce.ts <取得した 04_Validation/data のパス>
  ```

- `tools/validation/reduce.ts` は、8 つの入力をすべて確かめてから書き出し、1 つでも外れたら何も書かない。確かめる内容は次のとおり（規則は `tools/validation/schema.ts`）。
  - SHA-256 が上の値と一致すること
  - 見出しの行が元の列と順番まで一致し、どの行も同じ列数であること
  - `subject` が英小文字と数字の 24 文字で、Prolific の参加者 ID の形（16 進数の 24 文字）でないこと
  - 1 人 1 行のファイルで `subject` が、試行のファイルで `subject` と `trial` の組が重複しないこと
  - 置く列のすべての値が、列ごとの規則に収まること
  - `mars.csv` の `item_id`・`item`・`distractor`・`shape_set` の組が、ds-001 の `stats.csv` のどれかの行と一致すること
  - 試行のファイルと `metadata.csv` の参加者が `reject.csv` にいて、試行の数がそろっていること
- `metadata.csv` は引用符で囲んだ値の中にカンマや改行を含むので、RFC 4180 の形で読む。書き出しは区切りがタブ、改行は LF。値は書き換えない。
- `mars.csv` と `reject.csv` は確かめたうえで、取得したバイト列をそのまま書き出す。

## 保存していないファイル

同じディレクトリにある次のファイルは保存していない。

- `metadata.csv`（自由記述と、性別・民族・人種の列を含む）
- `rpm.csv`（Raven の正答の番号を含む）
- `surveys.csv`（質問紙の回答）
- `timing.csv`（時間の記録）
- `04_Validation/data/params.csv` と `shortform/params.csv`（検査を組むのに使ったパラメータ）

## 個人の情報の確認

### 列の一覧

置いたファイルの、人ごとの行に含まれる列のすべて。両方の標本で同じ（`mars.csv` の検査の版の列だけ、標本 1 では `short_form`、標本 2 では `long_form`）。

| ファイル | 列 | 意味 |
|---|---|---|
| `shortform/mars.csv`、`longform/mars.csv` | `subject` | 調査用に振られた参加者のコード（英小文字と数字の 24 文字） |
| `shortform/mars.csv`、`longform/mars.csv` | `trial` | 試行の番号（標本 1 は 1〜12、標本 2 は 1〜24） |
| `shortform/mars.csv`、`longform/mars.csv` | `item_set` | 問題の組の番号（すべて `3`） |
| `shortform/mars.csv` | `short_form` | 受けた 12 問の検査の番号（1〜3） |
| `longform/mars.csv` | `long_form` | 受けた 24 問の検査の番号（1〜2） |
| `shortform/mars.csv`、`longform/mars.csv` | `item_id` | ds-001 の `item_id` と同じ番号 |
| `shortform/mars.csv`、`longform/mars.csv` | `item` | 問題構造の番号（ds-001 の `item`） |
| `shortform/mars.csv`、`longform/mars.csv` | `distractor` | 誤答の選択肢の種類（`md` / `pd`） |
| `shortform/mars.csv`、`longform/mars.csv` | `shape_set` | 図形の組（1〜3） |
| `shortform/mars.csv`、`longform/mars.csv` | `choice` | 選んだ MaRs-IB の選択肢の番号（`0.0`〜`3.0`、空欄は回答なし） |
| `shortform/mars.csv`、`longform/mars.csv` | `accuracy` | 正誤（`1.0` = 正答、`0.0` = 誤答、空欄は回答なし） |
| `shortform/mars.csv`、`longform/mars.csv` | `rt` | 反応時間（秒、空欄は回答なし） |
| `shortform/mars.csv`、`longform/mars.csv` | `all_loaded` | 画像がすべて読み込まれたか（1 / 0） |
| `shortform/mars.csv`、`longform/mars.csv` | `minimum_resolution` | 画面の大きさが条件を満たしたか（1 / 0） |
| `shortform/mars.csv`、`longform/mars.csv` | `browser_interactions` | 記録されたブラウザ操作の回数（`N.0` の形、標本 1 は 7 以下、標本 2 は 5 以下） |
| `shortform/reject.csv`、`longform/reject.csv` | `subject` | 参加者のコード |
| `shortform/reject.csv`、`longform/reject.csv` | `incomplete` | 規則に当てはまるか（1 / 0）。意味は上の「規則」 |
| `shortform/reject.csv`、`longform/reject.csv` | `infreq` | 同上 |
| `shortform/reject.csv`、`longform/reject.csv` | `mars_load` | 同上 |
| `shortform/reject.csv`、`longform/reject.csv` | `rpm_load` | 同上 |
| `shortform/reject.csv`、`longform/reject.csv` | `mars_missing` | 同上 |
| `shortform/reject.csv`、`longform/reject.csv` | `rpm_missing` | 同上 |
| `shortform/reject.csv`、`longform/reject.csv` | `mars_rapid` | 同上 |
| `shortform/reject.csv`、`longform/reject.csv` | `rpm_rapid` | 同上 |
| `shortform/reject.csv`、`longform/reject.csv` | `reject` | 当てはまった規則の数（0〜3。0 が分析の対象） |
| `shortform/metadata-reduced.tsv`、`longform/metadata-reduced.tsv` | `subject` | 参加者のコード |
| `shortform/metadata-reduced.tsv`、`longform/metadata-reduced.tsv` | `age` | 自己申告の年齢（整数の歳。空欄は無回答） |
| `shortform/metadata-reduced.tsv`、`longform/metadata-reduced.tsv` | `education` | 自己申告の最終学歴（7 つの値のどれか） |
| `shortform/rpm-reduced.csv`、`longform/rpm-reduced.csv` | `subject` | 参加者のコード |
| `shortform/rpm-reduced.csv`、`longform/rpm-reduced.csv` | `trial` | Raven の試行の番号（1〜9） |
| `shortform/rpm-reduced.csv`、`longform/rpm-reduced.csv` | `test_form` | Raven の検査の番号（すべて `0`） |
| `shortform/rpm-reduced.csv`、`longform/rpm-reduced.csv` | `stimulus` | Raven の問題の記号（9 種） |
| `shortform/rpm-reduced.csv`、`longform/rpm-reduced.csv` | `accuracy` | 正誤（`1.0` = 正答、`0.0` = 誤答、空欄は回答なし） |

### 確認の結果

2026-12-01 に、置いたファイルで確かめた（`tools/validation/dataset.test.ts` で同じことを検査する）。

- Prolific の参加者 ID の形（16 進数の 24 文字）のコードは 0 件。どのコードも調査用に振られたコードである。
- ds-004 と共通のコードは 0 件。較正調査の参加者とは結び付けられない。
- 標本 1 と標本 2 で共通のコードは 0 件。
- 自由記述の列はない。`subject` 以外の列は、数値、空欄、`distractor` の 2 つの記号、`education` の 7 つの値、`stimulus` の 9 つの記号だけである。
- 性別・民族・人種、画面の解像度、所要時間、IP アドレスなどの列はない。
- 年齢 × 学歴のマス（年齢の空欄も 1 つの値として数える）の人数は次のとおり。伏せずに示す。年齢は整数の歳のまま置いている。

| 対象 | 人数 | マスの数 | 1 人だけのマス | 5 人未満のマス |
|---|---|---|---|---|
| 標本 1（`metadata-reduced.tsv` の全員） | 345 | 157 | 77 | 141 |
| 標本 2（`metadata-reduced.tsv` の全員） | 360 | 176 | 92 | 163 |
| 標本 1（分析の対象） | 300 | 142 | 70 | 129 |
| 標本 2（分析の対象） | 300 | 163 | 92 | 154 |

  1 人だけのマスは多いが、ほかの属性の列や外部の識別子を持たないので、このデータだけから個人をたどることはできない。

### 同意または倫理審査の根拠

論文の検証調査の参加者の節（`manuscript/main.tex` 305 行目、コミット `04eecdaf77d0ee657c65351eab5ed9e744b1ce14`）に、次の記述がある（原文のまま）。

```
This study was approved by the Institutional Review Board of Princeton University (\#7392), and all participants provided informed consent.
```

## 使い方の注意

- 年齢と学歴は参加者の自己申告。標本はオンラインで募集した米国の成人で、米国の成人全体を代表しない。
- MaRs-IB の回答は元の問題の画像に対するもので、NORYTHIA の描画に対するものではない。
- `rpm-reduced.csv` は Raven の問題ごとの正誤だけを持ち、正答の番号や選んだ選択肢は持たない。NORYTHIA は Raven の問題を使わず、正答も載せない。
- 個々の参加者を特定しようとしない。参加者ごとの値を画面や資料に載せない。
- 使い方と結果は `docs/reference/research-notes.md` の「検証調査のデータでの確認（#49）」に書く。
- ずれの大きい 5 単位の再推定（#51）では、ds-004 と合わせて、分析の対象（`reject` が 0）の MaRs-IB の回答を使う。対象の clone は標本 2（24 問の検査）にだけ出るので、尤度に入るのは標本 2 の回答だけ。推定した値は元の問題の画像についての値で、`items.v1.json` の 5 単位に入る。方法と結果は `docs/reference/research-notes.md` の「ずれの大きい 5 単位の再推定（#51）」に書く。

## ライセンス（原文のまま）

```
MIT License

Copyright (c) 2019-2022 Daw Lab, https://dawlab.princeton.edu/

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
documentation files (the "Software"), to deal in the Software without restriction, including without limitation
the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and
to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of
the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO
THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF
CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS
IN THE SOFTWARE.
```
