# ds-006 の出典と利用条件

## 内容

| ファイル | 内容 |
|---|---|
| `piaac-aggregates.json` | PIAAC 第 2 サイクル（2023 年）の公開用個票ファイル（日本・米国）から NORYTHIA が集計した値。国・領域（読解力、数的思考力、状況の変化に応じた問題解決能力）・年齢層ごとの平均、標準偏差、人数、重みの合計と、日米の差・標準偏差の比・日本の年齢層の位置からなる 12 個の統計量（領域ごと、3 領域の平均）とその共分散 |

個票（回答者ごとの値）は含まない。元の個票ファイルはリポジトリに置かず、再配布もしない。

## 出典

- 調査: OECD Survey of Adult Skills (PIAAC) Cycle 2、2023 年。報告書: OECD (2024). *Do Adults Have the Skills They Need to Thrive in a Changing World? Survey of Adult Skills 2023*. OECD Skills Studies. https://doi.org/10.1787/b263dc5d-en
- 取得元（公開用個票ファイル、CSV、ファイルの日付 2024-12-12）
  - 日本: https://webfs.oecd.org/piaac/cy2-puf-data/CSV/prgjpnp2.csv
  - 米国: https://webfs.oecd.org/piaac/cy2-puf-data/CSV/prgusap2.csv
- 取得日: 2026-11-30

## 利用条件

- 利用条件: https://www.oecd.org/en/about/terms-conditions.html の「3. Data」（OECD Terms & Conditions。ページの表示は「Last updated on 1 July 2024」）
- 利用条件の確認日: 2026-11-30（ブラウザで本文を確認）
- ライセンス: CC などの名前の付いたライセンスではなく、OECD の利用条件による。「Permitted Use」の要点は次のとおり（原文から引用）。
  - "you can extract from, download, copy, adapt, print, distribute, share and embed Data for any purpose, even for commercial use."
  - 出典表示が必要。データに決まった引用がなければ "OECD (year), (dataset name),(data source) DOI or URL (accessed on (date))" の形式で書く。
  - このデータを使った成果物を共有・許諾するときは、同じ出典表示の求めを引き継ぐ（下の文を `scale.v1.json` の `attribution` に入れ、配布物に含めている）。
- PIAAC の配布ページ（https://www.oecd.org/en/data/datasets/piaac-2nd-cycle-database.html 、2026-11-30 確認）には、公開利用ファイルに固有の追加の制限や、決まった引用の形式は書かれていない。そのため上の既定の形式で出典を書く。

出典表示と免責の文（利用条件ページの求めるとおりに写す。`scale.v1.json` の `attribution` にこのブロックの中身をそのまま写す）:

```
OECD (2024), Survey of Adult Skills 2023 (PIAAC Cycle 2) Public Use Files, OECD, https://www.oecd.org/en/data/datasets/piaac-2nd-cycle-database.html (accessed on 30 November 2026). Aggregates derived by NORYTHIA; they are not official OECD statistics. Anyone sharing or licensing work built on these aggregates must keep this acknowledgment and pass the same requirement on to further sub-licensees.
```

## 作り方

個票ファイルを置いたディレクトリを指定して、リポジトリのルートで次を実行する（個票ファイルはリポジトリの外か、Git で無視される場所に置く）。

```bash
node tools/norms/piaac-cli.ts <path>/prgjpnp2.csv <path>/prgusap2.csv
```

- 使う列: `AGEG10LFS`、`VEMETHOD`、`VENREPS`、`VEFAYFAC`、`SPFWT0`〜`SPFWT80`、`PVLIT1`〜`10`、`PVNUM1`〜`10`、`PVAPS1`〜`10`。`.n` などの欠測の符号は欠測として読み、使う列に欠測があれば止まる。
- 年齢層: `AGEG10LFS` の符号 1〜5 を 16〜24、25〜34、35〜44、45〜54、55〜65 歳として使う。両国のファイルにはこの 5 つの符号しかなく（日本 5,165 人、米国 3,765 人、全員が 16〜65 歳）、ほかの符号や欠測があれば止まる。符号の名前は第 1 回の派生変数のコードブック（Codebook for Derived Variables for PIAAC Public Database, 2015-03-16）では 1「24 or less」、2「25-34」、3「35-44」、4「45-54」、5「55 plus」で、`AGEG5LFS` の 1〜2 → 1、…、9〜10 → 5 から作られる。両国のファイルの `AGEG5LFS` は 1〜10 だけ（66 歳以上の行はない）なので、このファイルでは 1 が 16〜24 歳、5 が 55〜65 歳に当たる（2026-11-30 にファイルの符号の組み合わせを集計して確認）。
- 反復重み: `VEMETHOD` が `FAY` で、`VENREPS` と `VEFAYFAC` が国の中で一定であることを確かめる。
  - 日本: 80 個（`VENREPS` = 80、`VEFAYFAC` = 0.3）
  - 米国: 44 個（`VENREPS` = 44、`VEFAYFAC` = 0.3）。ファイルには `SPFWT45`〜`SPFWT80` もあるが `SPFWT0` と同じ値で、使わない。
  - 標本分散は Σ(est_r − est)² / (G (1 − k)²)（G = `VENREPS`、k = `VEFAYFAC`、r = 1..G）。日本の反復（米国は全体の重み）と米国の反復（日本は全体の重み）を別々に計算して足す。
- 平均と標準偏差は重み付き（標準偏差は Σw(x − 平均)² / Σw の平方根）。表の値は 10 個の推算値（plausible value）それぞれで計算して平均したもの。人数と重みの合計は `SPFWT0` による。
- 12 個の統計量（領域 d ごと）: g = (m_JP − m_US) / s_US、r = s_JP / s_US、日本の年齢層 a ごとに (m_a − m_JP) / s_JP と s_a / s_JP。順番は `statistics` のとおり。
  - `domains[].vector`: 推算値ごとの値の平均。`domains[].se`: その標準誤差（反復による分散と、推算値の間の分散の (1 + 1/10) 倍の和の平方根）。
  - `centre`: 3 領域の平均 v̄。`domainCovariance`: 3 領域の値の標本共分散（n − 1 で割る）。`samplingCovariance`: v̄ の標本誤差の共分散（推算値の番号を 3 領域でそろえて v̄ を作り、反復による共分散の推算値の平均 + (1 + 1/10) × 推算値の間の共分散）。
- 数値は有効数字 6 桁に丸める。

## 確かめたこと

- 16〜65 歳全体の平均は、日本で読解力 289.2、数的思考力 290.8、問題解決 276.3、米国で 258.2、248.8、247.5 で、報告書の値（日本 289、291、276、米国 258、249、247）と 1 点以内で一致した（`tools/norms/piaac.test.ts` で検査）。
- 回答率: 米国は加重の全体回答率 27.8%（スクリーナー 50.2%、背景質問 56.1%、評価 98.9%。NCES, PIAAC 2023 Technical Notes, https://nces.ed.gov/surveys/piaac/2023/technical_notes.asp 、2026-11-30 確認）。日本の回答率は一次資料で確認できなかったので数値を書かない（OECD の技術資料に報告されている）。

## 使い方の注意

- PIAAC は読解力・数的思考力・問題解決能力を測る調査で、行列推理は測っていない。日米の差や年齢層の位置が行列推理にも当てはまるというのは仮定であり、3 領域の値のばらつきを不確かさに含めて使う。
- 対象はそれぞれの国の 16〜65 歳。日本と米国で反復重みの数が違う（80 と 44）。
- 個票ファイルや、その一部を抜き出したものはコミットしない。
