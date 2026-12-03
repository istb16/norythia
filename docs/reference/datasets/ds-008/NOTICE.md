# ds-008 の出典とライセンス

## 内容

数列の推理の問題を規則から作る生成器 ANSIG を評価した論文（Loe, Sun, Simonfy & Doebler, 2018）の表 5 つを、CSV に書き写したもの。13 の問題のモデル（規則）の説明、標本の構成、5 つの認知の操作の Q 行列、LLTM の重み、較正した 49 問の難しさがある。数列の課題（#13）の難しさの予測、予測の誤差、標本の基準、生成器の規則の元にする。

| ファイル | 元の表 | 内容 |
|---|---|---|
| `item-models.csv` | Table 2 | 13 の問題のモデルの、例の問題、課題のねらい、規則の説明、例の説明（英語、原文のまま）。13 行 |
| `sample.csv` | Table 3 | 2 つの形式（Form A 396 人、Form B 174 人）ごとの、性別・国籍・学歴の人数と印刷された割合。24 行 |
| `q-matrix.csv` | Table 4 | 13 の問題のモデルごとの、5 つの認知の操作の有無（0 / 1）。13 行 |
| `lltm-weights.csv` | Table 6 | LLTM と LLTM + ε の固定効果（容易さの重み、SE、有意の印）と変量効果（分散、標準偏差）。15 行 |
| `item-difficulties.csv` | Table 8 | 49 問の問題のモデル、Rasch の難しさとその SE、LLTM と LLTM + ε の難しさとその bootstrap の SE。49 行 |

列:

- `item-models.csv`: `item_model`（1〜13）、`sample_item`（例の問題。括弧の中が答え）、`task_objective`、`item_logic`、`example`（「Example: 」で始まる）
- `sample.csv`: `form`（`A` / `B`）、`form_n`（形式の人数）、`group`（`Gender` / `Nationality` / `Education`）、`category`、`n`、`percent`（印刷された割合。% の記号を除いた）
- `q-matrix.csv`: `item_model`、`AOS`（Apprehension of Succession）、`PS`（Parallel Sequences）、`CF`（Cluster Formation）、`NPCP`（Non-Progressive Coefficient Patterns）、`PCP`（Progressive Coefficient Patterns）。略号は Table 6 の注による
- `lltm-weights.csv`: `model`（`lltm` / `lltm_e`）、`effect`（`fixed` / `random`）、`parameter`（`constant`・`AOS`・`PS`・`CF`・`NPCP`・`PCP`、または `person`・`item`）、`estimate`・`se`・`significance`（固定効果だけ）、`variance`・`sd`（変量効果だけ）
- `item-difficulties.csv`: `item`、`item_model`、`rasch`、`rasch_se`、`lltm`、`lltm_bootstrap_se`、`lltm_e`、`lltm_e_bootstrap_se`

## 出典

- 論文: Loe, B. S., Sun, L., Simonfy, F., & Doebler, P. (2018). Evaluating an Automated Number Series Item Generator Using Linear Logistic Test Models. *Journal of Intelligence*, 6(2), 20. https://doi.org/10.3390/jintelligence6020020
- 取得元: DOI のページ（https://doi.org/10.3390/jintelligence6020020 ）と、PubMed Central の記事のページ（https://pmc.ncbi.nlm.nih.gov/articles/PMC6480725/ ）。書き写しには、PubMed Central の記事の XML（PMCID PMC6480725、PMID 31162447）を使った
- 取得日: 2026-12-03
- 記事の XML の SHA-256（`tools/series/extract.ts` の `ARTICLE_SHA256` と同じ値）: `4896fe7a9145c6a0f32d8c78613f1c3d26d073ac77fdc2fc3c184b1770a7e103`
- 記事の XML は保存していない。CC BY 4.0 で再配布はできるが、使うのは 5 つの表だけなので、表だけを置いた。

## 作り方

5 つのファイルは、取得した記事の XML を次のコマンドに 1 回通して作った。

```bash
node tools/series/extract.ts <記事の XML のパス>
```

- `tools/series/extract.ts` は、XML の SHA-256 が上の値と一致することと、5 つの表のすべてが印刷された形（見出しの文字列、行と列の数、セルの結合、数の形）を持つことを確かめてから書き出す。1 つでも外れたら何も書かない。
- セルの文字は、タグを除き、文字参照を戻し、空白をまとめて前後を削っただけで、書き換えていない。
- 書き写しで変えたのは次のことだけ。
  - 数のマイナスの記号（U+2212）を ASCII の「-」にした。
  - Table 6 の推定値の後ろの有意の印（`***`、`**`）を `significance` の列に分けた。
  - Table 3 の「124 (31.3%)」の形を、人数と割合（% の記号を除く）の 2 列に分けた。割合は印刷のまま（小数 1 桁、または「26」のように小数なし）。
  - Table 3 を形式ごとの縦長の形にした（形式 A の行、続けて形式 B の行。それぞれ印刷の順）。
  - Table 6 の LLTM の項目の変量効果は、表で「-」（このモデルにない）なので、行を置いていない。
  - Table 2 の 2 行に分かれた問題のモデルの行（例の説明が 2 行目）を 1 行にした。
- 出力は RFC 4180 の CSV（必要なときだけ引用符で囲む）、文字コードは UTF-8、改行は LF。
- `tools/series/extract.test.ts` が、置いたファイルから組み立てた XML で書き写しを再現できることと、ハッシュが違う XML を拒むことを確かめる。環境変数 `SERIES_ARTICLE_XML` に記事の XML のパスを入れると、元の XML から書き写した結果が置いたファイルとバイト単位で一致することも確かめる（2026-12-03 に確かめた）。
- 5 つのファイルは、数列の課題の事前に決めた条件の凍結したファイルに入る（`tools/series/prereg.ts`、`docs/reference/research-notes.md` の「数列の課題（#13）」）。書き写しの誤りを元の論文と比べて示せたときだけ直す。

## 表の中身について

論文の本文による。

- 問題のモデルは 13 あり、1 と 2 は成人には易しすぎるとして使われていない。モデル 3〜13 から 5 問ずつ無作為に選んで 55 問とし、2 つの形式（Form A 30 問、Form B 35 問）に分けた。モデル 3 と 8 の 5 問ずつは、両方の形式の共通の問題である。Table 8 にある問題は 49 問。
- 実施はオンライン（Concerto v5）で、時間の制限はなく、前の問題には戻れない。答え方（数を入力するか、選択肢から選ぶか）は書かれていない。
- 参加者は クラウドソーシングのサイト TurkPrime で集めた 570 人（Form A 396 人、Form B 174 人。無作為に割り当てた）。便宜的な標本で、年齢は報告されていない。
- Table 6 の重みは、問題の容易さを予測する重みである。難しさは b = −(定数 + Σ q·w) で、Table 8 の LLTM の列と合う（`tools/series/dataset.test.ts` で確かめる）。
- Table 8 の LLTM と LLTM + ε の SE は、bootstrap（1,000 回）による。同じ Q の行を持つ問題のモデル（6 と 7、9 と 11、12 と 13）は、同じ予測と SE を持つ。
- Table 3 の学歴の人数は、Form A では合計が 386 で、形式の人数 396 より 10 少ない（Form B は 174 で合う）。割合も印刷のまま置いた（たとえば Form B の「At least Primary Education」は 42 人で 23.6%）。

## クレジットと変更

CC BY 4.0 が求める表示として、次を添える。

```
Tables 2, 3, 4, 6 and 8 from: Loe, B. S., Sun, L., Simonfy, F., & Doebler, P. (2018). Evaluating an Automated Number Series Item Generator Using Linear Logistic Test Models. Journal of Intelligence, 6(2), 20. https://doi.org/10.3390/jintelligence6020020. Licensed under CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/). Changes: transcribed to CSV; Unicode minus signs replaced by ASCII hyphen-minus; significance marks, counts and percentages split into separate columns; Table 3 reshaped to one row per form and category; the two printed rows of each Table 2 item model joined into one; the "-" entries of Table 6 omitted.
```

## 個人の情報の確認

### 列の一覧

人ごとの行はない。どのファイルも、表の印刷された値だけを持つ。

| ファイル | 1 行の単位 |
|---|---|
| `item-models.csv` | 問題のモデル |
| `sample.csv` | 形式 × 属性の区分（人数の集計） |
| `q-matrix.csv` | 問題のモデル |
| `lltm-weights.csv` | モデル × パラメータ |
| `item-difficulties.csv` | 問題 |

### 確認の結果

2026-12-03 に、置いたファイルで確かめた。

- 人ごとの行を含まない。参加者の識別子、自由記述、年齢の列はない。
- 人に関わる値は `sample.csv` の集計だけで、いちばん小さい区分は「Prefer not to say」の 2 人（各形式の各属性）。区分は 1 つの属性ごとの集計で、属性を組み合わせた人数はない。このデータから個人をたどることはできない。

### 同意または倫理審査の根拠

論文の本文（記事の XML の全文）に、倫理審査の承認や参加者の同意についての記述は見つからなかった（「ethic」「consent」「IRB」「institutional review」「approv」「informed」の語で探した。当たったのは「informed decision」の 1 か所だけで、同意とは関係がない）。ここに置いたのは論文に印刷された集計と推定値だけで、人ごとのデータは置いていない。

## 使い方の注意

- 標本はオンラインの便宜的な標本で、約 85% が米国、約 69% が女性、年齢は報告されていない。日本の成人や米国の成人の代表ではない。
- 問題そのもの（49 問の数列）は公開されていない。NORYTHIA の問題は、`item-models.csv` の規則の説明から自前の生成器で作るもので、論文の問題ではない。著者の生成器のコード（`numGen`、GPL-3）は使わない。
- LLTM の重みから予測した難しさは、同じ問題のモデルの中のばらつき（Table 8 の Rasch の列）を含まない。使い方は `docs/reference/research-notes.md` の「数列の課題（#13）」に書く。
- 研究の答え方は書かれていない。NORYTHIA は 4 択にし、当て推量の確率を仮定で置く（決定 Q5）。

## ライセンス（原文のまま）

記事の XML の `permissions` にある著作権の表示とライセンスの表示。

```
© 2018 by the authors.
```

```
Licensee MDPI, Basel, Switzerland. This article is an open access article distributed under the terms and conditions of the Creative Commons Attribution (CC BY) license (http://creativecommons.org/licenses/by/4.0/).
```
