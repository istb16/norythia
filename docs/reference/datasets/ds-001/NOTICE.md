# ds-001 の出典とライセンス

## 内容

| ファイル | 内容 |
|---|---|
| `features.csv` | 行列推理の 384 問（80 の問題構造 × 図形違いなど）それぞれの構造。要素の数と、要素ごとの色・形・位置・大きさの変わり方（0 = 変わらない、1 = 行または列に沿って変わる、2 = 両方に沿って変わる）、誤答の種類 |
| `stats.csv` | 同じ 384 問の項目パラメータ（3PL。`beta` 困難度、`alpha` 識別力、`gamma` 当て推量。4 択のため `gamma` は 0.25 に固定） |

ファイルは取得したまま変更していない。

## 出典

- 取得元: https://github.com/ndawlab/mars-irt の `tutorials/features.csv` と `tutorials/stats.csv`
- コミット: `04eecdaf77d0ee657c65351eab5ed9e744b1ce14`
- 取得日: 2026-11-30
- 論文: Zorowitz, S., Chierchia, G., Blakemore, S.-J., & Daw, N. D. (2023). An item response theory analysis of the Matrix Reasoning Item Bank (MaRs-IB). *Behavior Research Methods*, 56(3), 1104–1122. https://doi.org/10.3758/s13428-023-02067-8（2026-11-30 に Crossref で書誌情報を確認）
- 問題バンクの原典: Chierchia, G., Fuhrmann, D., Knoll, L. J., Pi-Sunyer, B. P., Sakhardande, A. L., & Blakemore, S.-J. (2019). The matrix reasoning item bank (MaRs-IB): novel, open-access abstract reasoning items for adolescents and adults. *Royal Society Open Science*, 6(10), 190232. https://doi.org/10.1098/rsos.190232（同上）

## 較正標本（論文の原稿 `manuscript/main.tex` より）

- 米国在住の 18 歳以上を Prolific で募集。分析対象は 1,501 人（男性 670、女性 811、ノンバイナリー・その他 13、無回答 2）。平均 28.7 歳（標準偏差 9.9、18〜74 歳）。
- 3PL の多層の項目構造モデルで推定。当て推量は 0.25 に固定。
- 別の標本（600 人）で、短縮版レーヴン漸進的マトリックス検査（9 問）との相関は、短い版で r = 0.470、長い版で r = 0.598。

## 使い方の注意

- 問題の画像（OSF に置かれた MaRs-IB の図）は非商用に限る条件で配布されており、NORYTHIA では使わない。NORYTHIA の問題は、`features.csv` の構造を元に自前の描画で作る。
- 同じ構造でも図形の違いで困難度が変わる（論文は、図形違いの問題は心理測定的に同等とは限らないとしている）。NORYTHIA で使うパラメータは近似であり、その扱いは `docs/design/implementation-design.md` に書く。
- `dataVersion` 2026.12.01-4 から、5 単位（36-pd、42-pd、46-pd、54-pd、73-pd）の 7 つの clone（`item_id` 154、156、178、180、197、238、341）は、`stats.csv` の値ではなく、ds-004 と ds-007 の回答から推定し直した値（`tools/items/reestimated-clones.json`）を平均に入れる。このファイルの値は変えていない。方法と結果は `docs/reference/research-notes.md` の「ずれの大きい 5 単位の再推定（#51）」に書く。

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
