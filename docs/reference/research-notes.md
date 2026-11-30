# 調査ノート

NORYTHIA の設計の根拠を、(a) 確立した知見、(b) 仮説、(c) 開発上の提案に分けて記録します。参照資料の内容に触れるのはこの資料だけです。`/sources` ページは資料の書誌情報と定型の用途文だけを表示し、内容を説明しません。

- 「要確認」は、書誌情報か主張の根拠をまだ一次資料で確認していないことを表します。
- 書誌情報が要確認の資料は `src/core/sources/sources.ts` に載せません。

## 文献の確認記録

`/sources` への掲載は、DOI リゾルバー、出版社のページ、または DOI の登録機関である Crossref の記録で、著者、年、題名、掲載誌（書籍）がすべて一致することを確かめてから行います。

| 確認日 | 資料 | 確認したこと | 結果 |
|---|---|---|---|
| 2026-11-30 | 下の候補 5 件すべて | DOI リゾルバー（doi.org）と出版社のページへの照会を試みた | doi.org と出版社のページには接続できず、照会できなかった。そのため、続く行のとおり Crossref の REST API（`api.crossref.org`）で照会した |
| 2026-11-30 | Carpenter, Just & Shell 1990 | Crossref（`https://api.crossref.org/works/10.1037/0033-295X.97.3.404`）で著者、年、題名、掲載誌・巻号・ページを照合 | 一致。`sources.ts` に掲載 |
| 2026-11-30 | Matzen et al. 2010 | Crossref（`https://api.crossref.org/works/10.3758/BRM.42.2.525`）で著者 6 名、年、題名、掲載誌・巻号・ページを照合 | 一致。`sources.ts` に掲載 |
| 2026-11-30 | Bock & Mislevy 1982 | Crossref（`https://api.crossref.org/works/10.1177/014662168200600405`）で著者、年、題名、掲載誌・巻号・ページを照合 | 一致。`sources.ts` に掲載 |
| 2026-11-30 | Kingsbury & Zara 1989 | Crossref（`https://api.crossref.org/works/10.1207/s15324818ame0204_6`）で著者、年、題名、掲載誌・巻号・ページを照合し、DOI を特定 | 一致。いったん掲載したが、適応型の出題をやめたため `sources.ts` から外した（#12） |
| 2026-11-30 | Schneider & McGrew 2012 | DOI も出版社のページも確認できなかった | 要確認のまま。`sources.ts` には載せない |
| 2026-11-30 | Chierchia et al. 2019 | Crossref で著者 6 名、年、題名、掲載誌・巻号・論文番号を照合（ds-001 の `NOTICE.md` に記録） | 一致。`sources.ts` に掲載（#12） |
| 2026-11-30 | Zorowitz et al. 2023 | Crossref で著者 4 名、年、題名、掲載誌・巻号・ページを照合（ds-001 の `NOTICE.md` に記録） | 一致。`sources.ts` に掲載（#12） |

確認済みで掲載している資料: Carpenter, Just & Shell 1990、Matzen et al. 2010、Bock & Mislevy 1982、Chierchia et al. 2019、Zorowitz et al. 2023 の 5 件（2026-11-30 に Crossref で確認）。Kingsbury & Zara 1989 は確認済みですが、使わなくなったため掲載していません。Schneider & McGrew 2012 は要確認です。

### 候補の資料

| 資料 | 書誌情報 | 用途 | 状態 |
|---|---|---|---|
| Schneider & McGrew 2012 | W. J. Schneider, K. S. McGrew, "The Cattell-Horn-Carroll model of intelligence", D. P. Flanagan & P. L. Harrison (Eds.), *Contemporary Intellectual Assessment* (3rd ed.), Guilford Press. DOI なし（未確認） | `construct` | 要確認 |
| Carpenter, Just & Shell 1990 | P. A. Carpenter, M. A. Just, P. Shell, "What one intelligence test measures: A theoretical account of the processing in the Raven Progressive Matrices Test", *Psychological Review*, 97(3), 404–431. doi:10.1037/0033-295X.97.3.404 | `items` | 確認済み（2026-11-30） |
| Matzen et al. 2010 | L. E. Matzen, Z. O. Benz, K. R. Dixon, J. Posey, J. K. Kroger, A. E. Speed, "Recreating Raven's: Software for systematically generating large numbers of Raven-like matrix problems with normed properties", *Behavior Research Methods*, 42(2), 525–541. doi:10.3758/BRM.42.2.525 | `items` | 確認済み（2026-11-30） |
| Bock & Mislevy 1982 | R. D. Bock, R. J. Mislevy, "Adaptive EAP estimation of ability in a microcomputer environment", *Applied Psychological Measurement*, 6(4), 431–444. doi:10.1177/014662168200600405 | `estimation` | 確認済み（2026-11-30） |
| Kingsbury & Zara 1989 | G. G. Kingsbury, A. R. Zara, "Procedures for selecting items for computerized adaptive tests", *Applied Measurement in Education*, 2(4), 359–375. doi:10.1207/s15324818ame0204_6 | なし（出題選択の段階 `selection` を廃止） | 確認済み（2026-11-30）。固定の形式に変えたため掲載をやめた |
| Chierchia et al. 2019 | G. Chierchia, D. Fuhrmann, L. J. Knoll, B. P. Pi-Sunyer, A. L. Sakhardande, S.-J. Blakemore, "The matrix reasoning item bank (MaRs-IB): novel, open-access abstract reasoning items for adolescents and adults", *Royal Society Open Science*, 6(10), 190232. doi:10.1098/rsos.190232 | `items` | 確認済み（2026-11-30） |
| Zorowitz et al. 2023 | S. Zorowitz, G. Chierchia, S.-J. Blakemore, N. D. Daw, "An item response theory analysis of the Matrix Reasoning Item Bank (MaRs-IB)", *Behavior Research Methods*, 56(3), 1104–1122. doi:10.3758/s13428-023-02067-8 | `items`、`model`、`parameters` | 確認済み（2026-11-30） |

- 確認済みの資料は Crossref の記録と照合した書誌情報です。Schneider & McGrew 2012 の書誌情報は計画書にもとづくもので、未確認です。
- 新たに確認できた資料は `sources.ts` に加え、この表の状態を「確認済み」にし、確認記録の表に 1 行追加します。

### 使わない資料

- ICAR（International Cognitive Ability Resource）は、ライセンスの条件が本サービスでの利用を認めていないため使わない。項目、文章、データのいずれも使いません。`sources.ts` にも載せず、テストで拒否します。

## (a) 確立した知見

ここでは、設計の前提として広く受け入れられていると判断した内容を書きます。出典の確認が済んでいないものには要確認を付けます。

### 測定対象

- 流動性推理（Gf）は、CHC（Cattell-Horn-Carroll）理論の広域能力の 1 つで、新しい問題に対して規則を見つけ、帰納・演繹によって推論する力を指します。（出典: Schneider & McGrew 2012、要確認）
- 図形の行列推理課題は、Gf を測る代表的な課題形式として広く使われています。（出典: Schneider & McGrew 2012、要確認）

### 課題の設計

- 行列推理課題の正答に必要な規則は、少数の種類（行内で一定、量の漸進、図形の加算・減算、3 種の配置など）に分類できます。必要な規則の数が多いほど難しくなる傾向があります。（出典: Carpenter, Just & Shell 1990。書誌情報は確認済み、この要約と原文の照合は要確認）
- 規則から行列課題を体系的に生成でき、生成した課題の難しさは規則の数や種類とある程度対応します。（出典: Matzen et al. 2010。書誌情報は確認済み、この要約と原文の照合は要確認）
- MaRs-IB は、行列推理の問題を問題構造と図形の組み合わせで作った公開の問題集です。（出典: Chierchia et al. 2019。書誌情報は確認済み、この要約と原文の照合は要確認）
- NORYTHIA は既存の検査の項目や図版を使いません。問題の構造は ds-001（MaRs-IB の構造コード、MIT）から取り、図形はすべて `tools/items/` が自前で描画します。MaRs-IB の画像（非商用の条件で配布）は使いません。

### モデルと推定

- 3PL モデルは、項目ごとの識別力 a、困難度 b、当て推量 c で正答確率を表す項目反応モデルです。c は能力が非常に低くても正答する確率（下の漸近線）です。
- EAP 推定は、事後分布を求積法で数値積分して能力を推定する方法で、全問正答や全問誤答の回答パターンでも有限の推定値が得られます。事後分布の標準偏差を推定の誤差として使えます。（出典: Bock & Mislevy 1982。書誌情報は確認済み、この要約と原文の照合は要確認）

### 結果の表示

- 項目パラメータを NORYTHIA の問題で較正しておらず、標本による標準化もしていない尺度では、パーセンタイルや T スコアのような母集団の基準を前提にした表示は根拠を持ちません。そのため NORYTHIA は θ と区間、基準にした集団についての説明だけを表示します。区切り値によるバンドも、借りた尺度の上では書かれていない母集団の範囲として読まれるため示しません。知能指数は算出しない。

## ds-001 の使い方（#12）

項目バンクは、ds-001（Zorowitz et al. 2023 とともに公開された mars-irt の `features.csv` と `stats.csv`）から作ります。ここには、その読み方と近似の内容を記録します。

### モデルの形の確認

- Zorowitz et al. 2023（*Behavior Research Methods*, 56(3), 1104–1122, doi:10.3758/s13428-023-02067-8）のモデルの節は、3PL を切片の形 `P = γ + (1 − γ)·logit⁻¹(α·θ − β)` で書いています。`stats.csv` の `alpha`・`beta`・`gamma` はこの形の値です。（設計レビューで論文のモデルの節を確認）
- `α·θ − β = α(θ − β/α)` なので、NORYTHIA の `a(θ − b)` の形での困難度は `b = β/α`、識別力は `a = α`、当て推量は `c = γ = 0.25` です。
- 変換は `tools/items/dataset.ts` の `toDifficulty` にあり、`tools/items/dataset.test.ts` が値で固定しています。たとえば `(α 1.198, β 1.611)` は `b = 1.345` です（`b = β` と読むと 1.611 になります）。構造 11 の MD の項目は `a = 1.177`、`b = 1.585`、構造 10 の PD の項目は `a = 1.100`、`b = −0.997` です。

### 構造コードの解釈

- `features.csv` は 64 の構造（template）について、要素ごとに `color`・`shape`・`size`・`pos_row`・`pos_col`・`pos_tri` の変わり方を 0〜2 で持ちます。NORYTHIA は 0 を「一定」、1 を「行か列の一方に沿って変わる」、2 を「行にも列にも沿って変わる（ラテン方格）」と読みます。ds-001 の `NOTICE.md` の説明（0 = 変わらない、1 = 行または列に沿って変わる、2 = 両方に沿って変わる）に従った解釈です。
- 64 行を読んで確かめたこと（ジェネレーターは全 384 行で確かめます）: `n_features` は `stats.csv` の `n_elements` と等しく、変わらない要素も数えます。`size ≠ 0` は位置のコードを持たない要素 1 つの構造（6、19、22）だけです。`pos_tri` は同じ要素で `pos_row`・`pos_col` と同時に現れません。縦横の両方に動く要素は 1 構造に 1 つまで、`pos_tri` を使う要素は 2 つまでです。いくつかの構造はコードが同じなので（6 と 19 など）、描画の違いはシードで出します。
- `color` は塗り（outline / hatch / solid）と、それに対応する色で描きます。色だけが手がかりになることはありません。元の問題の色の規則を、塗りと色の組で置き換えています。

### MD と PD の定義

- ds-001 の誤答の種類は MD と PD の 2 つで、同じ構造・同じ図形の組でも、PD の項目は MD より一貫して易しく推定されています（たとえば構造 11 の `β` の平均は MD で約 +1.9、PD で約 −0.3）。そのため、MD と PD のパラメータは混ぜません。
- NORYTHIA は論文の説明を次のように読み、決まった手順で作ります。元の問題の作り方と同じとは限りません（要確認）。
  - **MD**: 3 つの誤答が、それぞれ正答と 1 か所（要素 1 つの属性 1 つ）だけ違う。
  - **PD**: 2 か所 A と B を選び、正答、A だけ違う、B だけ違う、A と B の両方が違う、の 4 つにする。A と B のどの値も 2 回ずつ現れ、最も多く現れる選択肢が正答になることはない。
- 塗りだけが違う誤答も認めます。除くと色の規則を確かめる誤答がなくなり、色の規則を無視しても正答できるようになって、借りたパラメータより易しくなるためです。

### パラメータの近似

- 1 構造につき 1 問（64 問）で、構造を番号順に並べて偶数番目を MD、奇数番目を PD にします（32 問ずつ）。パラメータを見ない規則なので、項目を選ぶときに恣意が入りません。MD は難しい側を、PD は易しい側を広げます。
- `a` と `b` は、その構造・その誤答の種類の 3 つの図形違い（clone）の平均です。NORYTHIA の図形はどの図形の組とも一致しないので、平均がいちばん恣意の少ない値と判断しました。
- 論文は、図形違いの問題が心理測定的に同等とは限らないとしています（ds-001 の `NOTICE.md`）。NORYTHIA の描画は元のどの図形とも違うので、パラメータは近似です。同等性は確かめていません。
- 較正の標本は Prolific で募集した米国在住の 18 歳以上 1,501 人です（ds-001 の `NOTICE.md`）。θ はこの較正の尺度の上の値で、標準化した基準ではありません。
- 較正の条件との違い: 1 問 30 秒は合わせていますが、3 秒未満の回答も採点に含めます。図形、端末、問題の順序（NORYTHIA は困難度で層に分けたブロック）も元と違います。

## (b) 仮説

現在の設計で置いている仮定です。どれも検証していません。

- **パラメータの転用**: 同じ構造・同じ誤答の種類から作った NORYTHIA の問題は、元の問題の clone の平均に近い難しさと識別力を持つ。
- **当て推量**: 4 択で c = 0.25 に固定した較正の値は、NORYTHIA の描画でもそのまま当てはまる。
- **色の冗長化**: 元の問題の色の規則を塗りと色の組で描いても、課題の難しさは大きく変わらない。色覚の違いによる差も生じない。
- **項目バンクの大きさ**: 64 問すべてに回答すれば、期待 SE は θ = 0 で約 0.30、θ = ±2 で約 0.34〜0.51 になる（値は `docs/design/implementation-design.md` の「測定の精度」）。
- **時間制限**: 1 問 30 秒は較正の条件と同じで、NORYTHIA の描画でも同じように働く。
- **反応時間**: 端末と入力の遅延の差が大きいため、MVP の環境では反応時間を採点に使っても精度は上がらない。
- **選択肢の並べ替え**: セッションごとに選択肢の順序を変えれば、位置の偏りは推定に影響しない。
- **出題順**: 困難度で層に分けたブロックで出題すれば、疲れや位置の影響が困難度と重ならない。

## (c) 開発上の提案

- **較正の研究**: 本サービスとは別の研究として、同意を得た回答を集め、R の `mirt` で 2PL と 3PL を当てはめる。NORYTHIA の描画での a・b・c が ds-001 の値とどれだけ違うかを確かめ、適合度チェックと、言語・端末の間の DIF チェックを行い、新しい `dataVersion` として公開する。
- **項目バンクの拡充**: 正答が公開されているため露出が大きい。較正済みの項目を増やし、露出の管理を強める。
- **標準化**: 標本を明示した研究で基準表を作るまで、基準に基づく表示は行わない。作る場合は `scale.v1.json` の `norms` に記録する。
- **時間の扱い**: タブを閉じたときや `/test` 以外の画面に移ったときに時計が止まる制限を、較正データで影響の大きさを見たうえで見直す。
- **反応時間のモデル**: 較正データがそろった段階で、反応時間を補助情報として使えるかを検討する。
- **他の能力**: Gv、Gwm、Gc、Gs の課題を、同じ方針（独自の課題、ブラウザ内での処理、暫定の明示）で設計する。Gc は言語ごとに別の項目と較正が必要になる。
- **文献の確認**: 未確認の Schneider & McGrew 2012 の書誌情報を出版社（Guilford Press）のページなどで確認し、確認できたら `/sources` に掲載する。
