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
| 2026-11-30 | Kingsbury & Zara 1989 | Crossref（`https://api.crossref.org/works/10.1207/s15324818ame0204_6`）で著者、年、題名、掲載誌・巻号・ページを照合し、DOI を特定 | 一致。`sources.ts` に掲載 |
| 2026-11-30 | Schneider & McGrew 2012 | DOI も出版社のページも確認できなかった | 要確認のまま。`sources.ts` には載せない |

確認済みの資料: Carpenter, Just & Shell 1990、Matzen et al. 2010、Bock & Mislevy 1982、Kingsbury & Zara 1989 の 4 件（2026-11-30 に Crossref で確認）。Schneider & McGrew 2012 は要確認です。

### 候補の資料

| 資料 | 書誌情報 | 用途 | 状態 |
|---|---|---|---|
| Schneider & McGrew 2012 | W. J. Schneider, K. S. McGrew, "The Cattell-Horn-Carroll model of intelligence", D. P. Flanagan & P. L. Harrison (Eds.), *Contemporary Intellectual Assessment* (3rd ed.), Guilford Press. DOI なし（未確認） | `construct` | 要確認 |
| Carpenter, Just & Shell 1990 | P. A. Carpenter, M. A. Just, P. Shell, "What one intelligence test measures: A theoretical account of the processing in the Raven Progressive Matrices Test", *Psychological Review*, 97(3), 404–431. doi:10.1037/0033-295X.97.3.404 | `items` | 確認済み（2026-11-30） |
| Matzen et al. 2010 | L. E. Matzen, Z. O. Benz, K. R. Dixon, J. Posey, J. K. Kroger, A. E. Speed, "Recreating Raven's: Software for systematically generating large numbers of Raven-like matrix problems with normed properties", *Behavior Research Methods*, 42(2), 525–541. doi:10.3758/BRM.42.2.525 | `items` | 確認済み（2026-11-30） |
| Bock & Mislevy 1982 | R. D. Bock, R. J. Mislevy, "Adaptive EAP estimation of ability in a microcomputer environment", *Applied Psychological Measurement*, 6(4), 431–444. doi:10.1177/014662168200600405 | `estimation` | 確認済み（2026-11-30） |
| Kingsbury & Zara 1989 | G. G. Kingsbury, A. R. Zara, "Procedures for selecting items for computerized adaptive tests", *Applied Measurement in Education*, 2(4), 359–375. doi:10.1207/s15324818ame0204_6 | `selection` | 確認済み（2026-11-30） |

- 確認済みの 4 件は Crossref の記録と照合した書誌情報です。Schneider & McGrew 2012 の書誌情報は計画書にもとづくもので、未確認です。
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
- NORYTHIA の課題は、規則の種類という考え方だけを設計に用い、既存の検査の項目や図版は使いません。すべて `tools/items/` で生成した独自の課題です。

### モデルと推定

- 2PL モデルは、項目ごとの識別力 a と困難度 b で正答確率を表す、標準的な項目反応モデルです。
- EAP 推定は、事後分布を求積法で数値積分して能力を推定する方法で、全問正答や全問誤答の回答パターンでも有限の推定値が得られます。事後分布の標準偏差を推定の誤差として使えます。（出典: Bock & Mislevy 1982。書誌情報は確認済み、この要約と原文の照合は要確認）
- フィッシャー情報量が最大の項目を選ぶ方法は、適応型テストの基本的な出題方法です。
- 情報量の上位数問からランダムに選ぶ方法（randomesque 法）は、測定精度をあまり損なわずに項目の露出を抑える簡単な方法として知られています。（出典: Kingsbury & Zara 1989。書誌情報は確認済み、この要約と原文の照合は要確認）

### 結果の表示

- 項目パラメータが較正されておらず、標本による標準化もしていない尺度では、パーセンタイルや T スコアのような母集団の基準を前提にした表示は根拠を持ちません。そのため NORYTHIA は θ と区間、暫定バンドだけを表示します。知能指数は算出しない。

## (b) 仮説

MVP の設計で置いている仮定です。どれも検証していません。

- **規則数による困難度**: 規則の数と種類から決めた暫定の b は、実際の困難度の順序をおおまかに表している。
- **識別力**: 全項目で a = 1.0 とする仮定は、較正までの仮の値として大きな偏りを生まない。根拠がないため項目ごとに変えていない。
- **当て推量**: 選択肢を 8 つにすれば、当て推量の影響は 2PL で扱える程度に小さい。3PL との比較で確かめる必要がある。
- **色の冗長化**: 色と塗りを常に対にしても、課題の難しさは変わらない。色覚の違いによる差も生じない。
- **項目バンクの大きさ**: 24 問の項目バンクと 16 問の上限で、MVP として意味のある範囲の θ を推定できる。暫定の a では SE は約 0.45〜0.50 にとどまる見込み。
- **時間制限**: 1 問 120 秒は、ほとんどの受検者にとって速度ではなく推理の力を測る（パワーテストとして働く）のに十分な長さである。
- **反応時間**: 端末と入力の遅延の差が大きいため、MVP の環境では反応時間を採点に使っても精度は上がらない。
- **選択肢の並べ替え**: セッションごとに選択肢の順序を変えれば、位置の偏りは推定に影響しない。

## (c) 開発上の提案

- **較正の研究**: 本サービスとは別の研究として、同意を得た回答を集め、R の `mirt` で 2PL と 3PL を当てはめる。適合度チェックと、言語・端末の間の DIF チェックを行い、新しい `dataVersion` として公開する。
- **項目バンクの拡充**: 正答が公開されているため露出が大きい。較正済みの項目を数百問の規模に増やし、露出の管理を強める。
- **3PL の検討**: 8 択の当て推量の影響を較正データで評価し、必要なら当て推量パラメータを加える。
- **標準化**: 標本を明示した研究で基準表を作るまで、基準に基づく表示は行わない。作る場合は `scale.v1.json` の `norms` に記録する。
- **時間の扱い**: タブを閉じたときや `/test` 以外の画面に移ったときに時計が止まる制限を、較正データで影響の大きさを見たうえで見直す。
- **反応時間のモデル**: 較正データがそろった段階で、反応時間を補助情報として使えるかを検討する。
- **他の能力**: Gv、Gwm、Gc、Gs の課題を、同じ方針（独自の課題、ブラウザ内での処理、暫定の明示）で設計する。Gc は言語ごとに別の項目と較正が必要になる。
- **文献の確認**: 未確認の Schneider & McGrew 2012 の書誌情報を出版社（Guilford Press）のページなどで確認し、確認できたら `/sources` に掲載する。
