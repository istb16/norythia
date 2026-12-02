# ds-004 の出典とライセンス

## 内容

| ファイル | 内容 |
|---|---|
| `data.csv` | MaRs-IB の較正調査の試行ごとの回答。1,584 人 × 16 試行（25,344 行）。列は `subject`（調査用の参加者コード）、`trial`（1〜16）、`item_set`、`item_id`（ds-001 の `item_id` と同じ番号）、`item`（問題構造の番号）、`dimension`、`test_form`（1〜3）、`shape_set`（1〜3）、`distractor`（`pd` / `md`）、`choice`（選んだ選択肢の番号。`0` が正答）、`accuracy`（1 = 正答、0 = 誤答）、`rt`（反応時間、秒）、`minimum_resolution`（1 = 画面の大きさが条件を満たした、0 = 満たさなかった）、`browser_interactions`（記録されたブラウザ操作の回数） |
| `metadata-reduced.tsv` | 同じ 1,584 人の `subject`、`age`（年齢。空欄は無回答）、`education`（最終学歴）の 3 列だけ。元の `metadata.tsv` から作った（下の「列を減らしたファイルの作り方」） |

`data.csv` は取得したまま変更していない。`item_id`・`item`・`shape_set`・`distractor` の組は、全行で ds-001 の `stats.csv` と一致する。`choice`・`accuracy`・`rt` の 3 列がそろって空欄の行が 477 行あり、回答がなかった試行を表す（`rt` の最大は 29.997 秒）。

## 出典

- 取得元: https://github.com/ndawlab/mars-irt の `03_Calibration/data/data.csv` と `03_Calibration/data/metadata.tsv`（後者は保存していない）、ライセンスは同じリポジトリの `LICENSE`
- コミット: `04eecdaf77d0ee657c65351eab5ed9e744b1ce14`
- 取得日: 2026-11-30
- 論文: Zorowitz, S., Chierchia, G., Blakemore, S.-J., & Daw, N. D. (2023). An item response theory analysis of the Matrix Reasoning Item Bank (MaRs-IB). *Behavior Research Methods*, 56(3), 1104–1122. https://doi.org/10.3758/s13428-023-02067-8（2026-11-30 に Crossref で書誌情報を確認）

## 標本と除外の基準

- 米国在住の 18 歳以上を Prolific で募集した、ds-001 の項目パラメータを推定した較正調査の回答。`data.csv` には除外前の 1,584 人がそのまま入っている。論文の分析対象は 1,501 人。
- 次の 3 つの基準のどれかに当てはまる参加者を除くと、論文の 1,501 人になる。NORYTHIA は参加者ごとに、その 16 試行について次のように判定する（2026-11-30 に `data.csv` で確認）。

| 基準 | 判定 | 該当 |
|---|---|---|
| 速すぎる回答 | `rt` が空欄でなく 3 秒未満の試行が 4 つ以上 | 70 人 |
| 回答の欠け | `choice` または `accuracy` が空欄の試行が 4 つ以上 | 8 人 |
| 画面が小さい | `minimum_resolution` が `0` の試行が 1 つでもある | 7 人 |
| どれかに該当（和集合） | | 83 人 |
| 残り | | 1,501 人 |

- 残った 1,501 人の年齢は平均 28.75 歳（年齢の空欄 5 人を除く 1,496 人）、18〜74 歳で、論文の記述（平均 28.7 歳、18〜74 歳）と合う。
- 残った 1,501 人の `education` の内訳: Less than high school 7、High school 192、Some college 367、Associate degree 104、Bachelor degree 507、Master degree or higher 322、Rather not say 2。
- 論文は、時間切れなどで回答がなかった試行の採点の仕方を書いていない。NORYTHIA での扱いは `docs/reference/research-notes.md` に書く。

## 列を減らしたファイルの作り方

- 元の `metadata.tsv` は、画面の解像度、所要時間、性別（選択と自由記述）、民族、人種、自由記述の感想などの列を持つ。NORYTHIA が使うのは `subject`・`age`・`education` の 3 列だけなので、自由記述や個人の属性の列をリポジトリに入れないよう、元のファイルは保存していない。
- `metadata-reduced.tsv` は、取得した `metadata.tsv` を次のコマンドに 1 回通して作った。

  ```bash
  node tools/norms/reduce-metadata.ts <取得した metadata.tsv のパス>
  ```

- `tools/norms/reduce-metadata.ts` は、見出しの行が元の 11 列（`subject`, `screen_resolution`, `total_time`, `image_load`, `age`, `gender-categorical`, `gender-free-response`, `ethnicity`, `race`, `education`, `free-response`）と順番まで一致することを確かめ、どの行も 11 列であること、`subject` が英小文字と数字の 24 文字で重複しないこと、`age` が整数か空欄であること、`education` が既知の 7 つの値のどれかであることを確かめてから、3 列だけを同じ順番で書き出す（区切りはタブ、改行は LF）。値は書き換えない。
- 書き出した行は 1,584 人分で、`data.csv` の参加者と過不足なく一致する。`age` の空欄は 6 人（うち 5 人は除外の基準に当てはまらない）。

## 保存する前に確かめたこと（2026-11-30）

- `subject` は 1,584 人とも英小文字と数字の 24 文字で、すべて `g`〜`z` の文字を含む。Prolific の参加者 ID（16 進数の 24 文字）の形ではなく、調査用に振られたコードである。
- `data.csv` に自由記述の列はない。`subject` 以外の列は、数値、空欄、または `distractor` の 2 つの記号（`pd` / `md`）だけである。
- `metadata-reduced.tsv` の列は `subject`・`age`・`education` だけで、自由記述の列や、性別・民族・人種・画面の列は含まない。

## 使い方の注意

- 年齢と学歴は参加者の自己申告。標本はオンラインで募集した若く学歴の高い米国の成人で、米国の成人全体を代表しない。NORYTHIA は、この偏りを米国の人口統計（ds-005）で補正して使う。その方法と限界は `docs/reference/research-notes.md` に書く。
- ずれの大きい 5 単位の再推定（#51）では、ds-007 と合わせて、除外の後の 1,501 人の回答を使う。ds-001 のパラメータはこの回答から推定されたものなので、ここで使う回答は新しい情報ではない。方法と限界は `docs/reference/research-notes.md` の「ずれの大きい 5 単位の再推定（#51）」に書く。
- 個々の参加者を特定しようとしない。参加者ごとの値を画面や資料に載せない。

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
