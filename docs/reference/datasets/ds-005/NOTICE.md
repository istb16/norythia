# ds-005 の出典とライセンス

## 内容

| ファイル | 内容 |
|---|---|
| `table-1-1.xlsx` | 米国の 18 歳以上の、年齢・性別ごとの最終学歴の人数（2022 年。単位は千人。民間の施設外に住む人口）。シートは `attain01_2022` の 1 枚 |

ファイルは取得したまま変更していない。

## 出典

- 取得元: https://www2.census.gov/programs-surveys/demo/tables/educational-attainment/2022/cps-detailed-tables/table-1-1.xlsx
- 作成: U.S. Census Bureau。Current Population Survey, 2022 Annual Social and Economic Supplement（CPS ASEC）の集計
- 表の題名（ファイルの 2 行目）: Table 1. Educational Attainment of the Population 18 Years and Over, by Age, Sex, Race, and Hispanic Origin: 2022
- 取得日: 2026-11-30

## 表に書かれている出典と注記（原文のまま）

```
(Numbers in thousands. Civilian noninstitutionalized population.1)
1 Plus armed forces living off post or with their families on post.
2 Respondents who have completed 12th grade but did not receive a diploma are included in this category.
3 Includes people who earned GEDs.
Details may not sum to totals due to rounding.
Source: U.S. Census Bureau, Current Population Survey, 2022 Annual Social and Economic Supplement (CPS ASEC).
Information on confidentiality protection, sampling error, nonsampling error, and definitions is available at <https://www2.census.gov/programs-surveys/cps/techdocs/cpsmar22.pdf>.
```

## ライセンス

- 米国連邦政府の職員が職務として作成した著作物で、米国の著作権法（17 U.S.C. § 105）により著作権の保護を受けない。ファイルに著作権表示やライセンスの記載はない。
- 出典は上のとおり U.S. Census Bureau（CPS ASEC 2022）と書く。

## 表の形と NORYTHIA が使う範囲

- 1〜6 行目が題名と見出し。5〜6 行目が列の見出しで、B 列が `Total`、C〜Q 列が最終学歴の 15 区分（`None`、`1st - 4th grade`、`5th - 6th grade`、`7th - 8th grade`、`9th grade`、`10th grade`、`11th grade2`、`High school graduate3`、`Some college, no degree`、`Associate's degree, occupational`、`Associate's degree, academic`、`Bachelor's degree`、`Master's degree`、`Professional degree`、`Doctoral degree`）。見出しの末尾の数字は注の番号。
- 7〜21 行目が男女計（`Both Sexes`）、22〜36 行目が男性（`Male`）、37〜51 行目が女性（`Female`）。人種と出身の区分はこのファイルには `All Races` しかない。52〜57 行目が注記。
- 使うのは男女計の次の行で、C〜Q 列の人数（B 列の `Total` は合計の確かめにだけ使う）。

| NORYTHIA の年齢層 | 使う行 |
|---|---|
| 18〜24 歳 | 9 行目（18 to 24 years） |
| 25〜34 歳 | 11〜12 行目（25 to 29、30 to 34 years）の和 |
| 35〜44 歳 | 13〜14 行目（35 to 39、40 to 44 years）の和 |
| 45〜54 歳 | 15〜16 行目（45 to 49、50 to 54 years）の和 |
| 55〜64 歳 | 17〜18 行目（55 to 59、60 to 64 years）の和 |
| 65 歳以上 | 使わない（重み 0）。較正の標本の 65 歳以上は別の年齢層として当てはめ、55〜64 歳の係数に混ぜない |

- 学歴は次の 5 区分にまとめる。どの見出しも、ちょうど 1 つの区分に入る。

| NORYTHIA の区分 | 使う列 |
|---|---|
| 高校卒業まで | C〜J 列（`None` から `High school graduate3` まで。12 年生を終えて卒業証書のない人と GED を含む） |
| 大学中退など（学位なし） | K 列（`Some college, no degree`） |
| 準学士 | L〜M 列（`Associate's degree, occupational`、`Associate's degree, academic`） |
| 学士 | N 列（`Bachelor's degree`） |
| 大学院 | O〜Q 列（`Master's degree`、`Professional degree`、`Doctoral degree`） |

## 使い方の注意

- 人数は千人単位に丸めた推計値で、標本誤差がある（注記の技術資料を参照）。
- 18〜64 歳の表であり、PIAAC の対象（16〜65 歳）とは年齢の範囲が少し違う。この違いの扱いは `docs/reference/research-notes.md` に書く。
- 較正標本（ds-004）の年齢と学歴の偏りを、米国の成人の構成に合わせて補正する重みとして使う。
