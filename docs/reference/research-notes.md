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
| 2026-11-30 | Zorowitz et al. 2023 | Crossref で著者 4 名、年、題名、掲載誌・巻号・ページを照合（ds-001 の `NOTICE.md` に記録） | 一致。`sources.ts` に掲載（#12）。#26 で用途に `norms` を加えた（較正の回答 ds-004 の出典） |
| 2026-11-30 | OECD 2024 | Crossref（`https://api.crossref.org/works/10.1787/b263dc5d-en`）で著者（団体名 OECD）、年、題名、叢書名（OECD Skills Studies）、出版者を照合 | 一致（種類 book、刊行 2024-12-10、出版者 OECD、叢書名 OECD Skills Studies）。Crossref の題名には副題「Survey of Adult Skills 2023」がないので、`sources.ts` の題名は Crossref のとおりにした。`oecd2024`（用途 `norms`）として掲載（#26） |
| 2026-11-30 | U.S. Census Bureau 2022 | census.gov の CPS の詳細表のページで、表の題名と年（Table 1. Educational Attainment of the Population 18 Years and Over, by Age, Sex, Race, and Hispanic Origin: 2022）を確認 | 一致。ページ「Educational Attainment in the United States: 2022」（https://www.census.gov/data/tables/2022/demo/educational-attainment/cps-detailed-tables.html 、2023-02-16 公開）の Table 1 の「All Races」が ds-005 のファイルの URL を指す。`sources.ts` に URL の項目 `census2022`（用途 `norms`）として掲載（#26） |
| 2026-12-02 | ITC 2006 | Crossref で DOI 10.1207/s15327574ijt0602_4 の著者（団体名）、年、題名、掲載誌・巻号・ページを照合（下の「指針の原文の確認」） | 一致。`itc2006`（用途 `conditions`）として掲載（#16） |
| 2026-12-02 | ITC & Association of Test Publishers 2022 | DOI がないため、ITC のサイトにある PDF の奥付で発行者、年、題名、ISBN 979-8-88862-517-0、推奨の引用の形を確認（下の「指針の原文の確認」） | 一致。DOI のない資料として URL の項目 `itcatp2022`（用途 `conditions`）で掲載し、URL を `sources.test.ts` で固定（#16） |
| 2026-12-03 | Loe et al. 2018 | PubMed Central の記事の XML（PMC6480725。SHA-256 は ds-008 の `NOTICE.md`）で、著者 4 名（B. S. Loe、L. Sun、F. Simonfy、P. Doebler）、年（2018）、題名、掲載誌・巻号・論文番号（*Journal of Intelligence*, 6(2), 20）、DOI、著作権とライセンスの表示を確かめた | DOI リゾルバー、出版社のページ、Crossref での照合はまだ。`sources.ts` には載せない。数列の課題は受け入れの条件を満たさず、アプリに足さないので、載せる予定はない（#13） |
| 2026-11-30 | Wereszczyński et al. 2025 | Crossref で書誌情報を確認（ds-002 の `NOTICE.md` に記録） | 一致 |
| 2026-12-04 | Wereszczyński et al. 2025 | Crossref（`https://api.crossref.org/works/10.1016/j.dib.2025.111923`）で著者 6 名、年、題名、掲載誌・巻・論文番号（*Data in Brief*, 62, 111923）、ライセンス（CC BY 4.0）を照合し直した | 一致。`sources.ts` には対称スパン課題をアプリに足すときに載せる（#13） |
| 2026-12-04 | Wereszczyński et al. 2025 | 論文の本文（PubMed Central の版 PMC12337015 の写し。リポジトリには置かない）の記載で、著者 6 名（M. Wereszczyński、P. Chwiłka、E. Smołka、E. Ilczuk、S. Öner、K. Barzykowski）、年（2025）、題名、掲載誌・巻・論文番号（*Data in Brief*, 62, 111923）、DOI、CC BY の表示を確かめた | ds-002 の記録と一致。手順と標本の事実は「対称スパン課題のパラメータ推定（#13）」の「元の手順の確認」 |
| 2026-12-04 | RODBUK のデータセット（doi:10.57903/UJ/JXOPW3） | ファイルを取得したときの取得元の記録で、題名、版 1.1、公開日、ライセンス（CC0 1.0）を確かめ、DataCite（`https://api.datacite.org/dois/10.57903/UJ/JXOPW3`）で題名、作成者 6 名、公開者、年、版、ライセンスを照合した（ds-009 の `NOTICE.md`） | 一致。`sources.ts` には対称スパン課題をアプリに足すときに載せる（#13） |
| 2026-12-07 | Wereszczyński et al. 2025 | 対称スパン課題をアプリに足すにあたり、`sources.ts` の項目を上の 2026-12-04 の 2 つの記録（Crossref と論文の本文）と照らし合わせた。新しく外部に問い合わせてはいない | 一致。`wereszczynski2025`（用途 `symmetrySpanTask`・`symmetrySpanParameters`）として掲載（#13） |
| 2026-12-07 | RODBUK のデータセット（doi:10.57903/UJ/JXOPW3） | DataCite（`https://api.datacite.org/dois/10.57903/UJ/JXOPW3`）に問い合わせ直し、作成者 6 名を記録の順で書き残した（M. Wereszczyński、E. Smołka、E. Ilczuk、P. Chwiłka、S. Öner、K. Barzykowski）。あわせて題名、公開者（Jagiellonian University in Kraków）、年（2025）、版（1.1）、種類（Dataset）、ライセンス（CC0 1.0）を確かめた | 一致。`wereszczynski2025data`（用途 `symmetrySpanParameters`）として掲載（#13） |
| 2026-12-07 | PsychArchives のデータの記録（doi:10.23668/psycharchives.8110） | ファイルを取得したときの取得元の記録で、題名、作成者（L. Jost、1 名）、初めの公開日（2022-08-11）、4 つのファイルの公開の区分（Sharing Level 0 (Public Use)）とライセンス（CC BY 4.0）を確かめた（ds-010 の `NOTICE.md`） | DataCite での照合はまだ。`sources.ts` には、心的回転課題をアプリに足すときに照合してから載せる（#13） |
| 2026-12-08 | Jost & Jansen 2024 | 論文の本文（オープンアクセスの版。リポジトリには置かない）で、著者 2 名（L. Jost、P. Jansen）、題名、掲載誌・巻号・ページ（*Quarterly Journal of Experimental Psychology*, 77(6), 1250–1271）、DOI、ライセンス（CC BY 4.0。Crossref の記録のライセンスと同じ）を確かめた | 手順と標本の事実は「心的回転課題のパラメータ推定（#13）」の「元の手順の確認」。`sources.ts` には、心的回転課題をアプリに足すときに Crossref で照合してから載せる（#13） |
| 2026-12-08 | Jost & Jansen 2024 | Crossref（`https://api.crossref.org/works/10.1177/17470218231200127`）で著者 2 名（Leonardo Jost、Petra Jansen）、題名「The influence of the design of mental rotation trials on performance and possible differences between sexes: A theoretical review and experimental investigation」、掲載誌・巻号・ページ（*Quarterly Journal of Experimental Psychology*, 77(6), 1250–1271）、オンラインの公開 2023-10-13 と印刷の版 2024-06、ライセンス（CC BY 4.0）を照合した | 一致。上の行の本文での確認とも同じ。年は印刷の版の 2024 とし、`jost2024`（用途 `mentalRotationTask`・`mentalRotationParameters`）として掲載（#13） |
| 2026-12-08 | Jaffe et al. 2022 | 論文の本文（オープンアクセスの版。リポジトリには置かない）で、掲載誌・巻・論文番号（*Scientific Data*, 9, 758）、DOI（10.1038/s41597-022-01872-8）、課題の記述、標本、同意と倫理審査の記述を確かめた | 手順と標本の事実は「符号置換課題の基準の推定（#13）」の「元の手順の確認」。Crossref での照合は下の行（同じ日）。`sources.ts` には、符号置換課題をアプリに足すときに載せる（#13） |
| 2026-12-08 | Morrison et al. 2015 | 論文の本文（PubMed Central の版 PMC4630791。リポジトリには置かない）で、DOI（10.3389/fpsyg.2015.01652）、符号置換の課題の記述、再検査の相関とその尺度（年齢の層の中の尺度得点）、事前と事後の標本の大きさと年齢を確かめた | Crossref での照合は下の行（同じ日）。`sources.ts` には、符号置換課題をアプリに足すときに載せる（#13） |
| 2026-12-08 | Zenodo のデータの記録（doi:10.5281/zenodo.7249732） | ファイルを取得したときの取得元の記録で、版（1.1.0）、すべての版をまとめる DOI（10.5281/zenodo.6540312）、公開日（2022-06-02）、ライセンス（記録の id `cc-by-4.0` と説明の文）、4 つのファイルの MD5 を確かめた（ds-011 の `NOTICE.md`） | DataCite での照合は下の行（同じ日）。`sources.ts` には、符号置換課題をアプリに足すときに載せる（#13） |
| 2026-12-08 | Jaffe et al. 2022 | Crossref（`https://api.crossref.org/works/10.1038/s41597-022-01872-8`）で、著者 4 名（P. I. Jaffe、A. Kaluszka、N. F. Ng、R. J. Schafer）、題名、掲載誌・巻・号・論文番号（*Scientific Data*, 9(1), 758）、公開日（2022-12-08）、ライセンス（CC BY 4.0）を照合した | 上の本文での確認と一致。`sources.ts` には、符号置換課題をアプリに足すときに載せる（#13） |
| 2026-12-08 | Morrison et al. 2015 | Crossref（`https://api.crossref.org/works/10.3389/fpsyg.2015.01652`）で、著者 4 名（G. E. Morrison、C. M. Simone、N. F. Ng、J. L. Hardy）、題名、掲載誌・巻（*Frontiers in Psychology*, 6）、公開日（2015-11-03）を照合した。Crossref の記録には論文番号とライセンスの項目がない | 上の本文での確認と一致。論文番号とライセンスは、載せるときに出版社のページで確かめる（#13） |
| 2026-12-08 | Zenodo のデータの記録（doi:10.5281/zenodo.7249732） | DataCite（`https://api.datacite.org/dois/10.5281/zenodo.7249732`）で、作成者 4 名（Jaffe, Paul I.、Kaluszka, Aaron、Ng, Nicole F.、Schafer, Robert J.）、題名（A massive dataset of the NeuroCognitive Performance Test (NCPT)）、公開者（Zenodo）、年（2022）、版（1.1.0）、種類（Dataset）、ライセンス（CC BY 4.0）を照合した | 上の取得元の記録と一致。`sources.ts` には、符号置換課題をアプリに足すときに載せる（#13） |
| 2026-12-08 | PsychArchives のデータの記録（doi:10.23668/psycharchives.8110） | DataCite（`https://api.datacite.org/dois/10.23668/psycharchives.8110`）で作成者（Jost, Leonardo、1 名）、題名「Dataset for: The Influence of the Design of Mental Rotation Trials on Performance Differences Between Sexes.」、公開者（Leibniz Institute for Psychology (ZPID)）、年（2022）、種類（Dataset）、ライセンス（CC BY 4.0）を照合した | 一致。ds-010 の `NOTICE.md` の記録とも同じ。題名の最後の句点は、`/sources` が題名の後に句点を付けるため除いた。`jost2022data`（用途 `mentalRotationParameters`）として掲載（#13） |
| 2026-12-10 | Jaffe et al. 2022、Morrison et al. 2015、Zenodo のデータの記録（doi:10.5281/zenodo.7249732） | 符号置換課題をアプリに足すにあたり、`sources.ts` の 3 つの項目の著者、年、掲載誌・巻・号・論文番号、DOI を上の 2026-12-08 の記録（Crossref、DataCite、論文の本文）と照らし合わせた。新しく外部に問い合わせてはいない | 著者、年、掲載誌、DOI は一致。データセットの題名は DataCite の記録の文字列のとおり。2 つの論文の題名は、2026-12-08 に取得して手元に残した Crossref の応答の `title` と一字ずつ照合し、一致した。Morrison et al. 2015 の論文番号は Crossref の記録になく、出版社のページでまだ確かめていないので書いていない。`jaffe2022`（用途 `symbolCodingTask`・`symbolCodingNorm`）、`jaffe2022data`（用途 `symbolCodingNorm`）、`morrison2015`（用途 `symbolCodingTask`）として掲載（#13） |
| 2026-12-15 | Chen et al. 2024 | Crossref（`https://api.crossref.org/works/10.5334/joc.391`）で、著者 4 名（Po-Heng Chen、Rachael C. Hulme、Lena M. Blott、Jennifer M. Rodd）、題名「The Web-based Open-access Reliable Decision on Synonyms (WORDS) English Vocabulary Test」、掲載誌・巻・号・論文番号（*Journal of Cognition*, 7(1), 64）、年（2024）、出版者（Ubiquity Press, Ltd.）、種類（journal-article）を照合した。Crossref の記録にはライセンスの項目がない | 一致。`chen2024`（用途 `vocabularyTask`・`vocabularyParameters`）として掲載（#13） |
| 2026-12-15 | OSF のプロジェクト（https://osf.io/mgsdq/） | `doi.org` で 10.17605/OSF.IO/MGSDQ を引くと見つからず（404）、OSF の API（`https://api.osf.io/v2/nodes/mgsdq/identifiers/`）にも DOI の登録がないため、DOI のない資料として OSF の記録で確かめた。OSF の API（`https://api.osf.io/v2/nodes/mgsdq/`）で、題名（上の論文と同じ）、種類（project）、公開、作成日（2022-06-20）、更新日（2024-06-24）、ライセンス（CC-By Attribution 4.0 International）、書誌の協力者 4 名（Po-Heng Chen、Rachael Catherine Hulme、Lena Maria Blott、Jennifer M Rodd）を確かめ、OSF の引用の形（APA。年は 2024、取得元は osf.io/mgsdq、発行者は OSF）を確かめた | 一致。DOI のない資料として URL の項目 `chen2024data`（用途 `vocabularyParameters`）で掲載し、URL を `sources.test.ts` で固定（#13） |

確認済みで掲載している資料: Carpenter, Just & Shell 1990、Matzen et al. 2010、Bock & Mislevy 1982、Chierchia et al. 2019、Zorowitz et al. 2023、OECD 2024、U.S. Census Bureau 2022、ITC 2006、ITC & Association of Test Publishers 2022、Wereszczyński et al. 2025 の論文とデータセット、Jost & Jansen 2024 の論文と Jost 2022 のデータセット、Jaffe et al. 2022 の論文とデータセット、Morrison et al. 2015、Chen et al. 2024 の論文と OSF のプロジェクトの 18 件（上の表のとおり 2026-11-30、2026-12-02、2026-12-04、2026-12-07、2026-12-08、2026-12-10、2026-12-15 に確認。Chen et al. 2024 は Crossref、OSF のプロジェクトは OSF の記録。Jaffe et al. 2022 と Morrison et al. 2015 は Crossref と論文の本文、Jaffe et al. 2022 のデータセットは DataCite。Wereszczyński et al. 2025 の論文は Crossref と論文の本文、データセットは DataCite。Jost & Jansen 2024 は Crossref と論文の本文、Jost 2022 のデータセットは DataCite。OECD 2024 までと ITC 2006 は Crossref、U.S. Census Bureau 2022 は census.gov のページ、ITC & Association of Test Publishers 2022 は ITC のサイトにある PDF の奥付）。DOI のない資料は、発行者のサイトで確かめたときに限り URL で載せます。Kingsbury & Zara 1989 は確認済みですが、使わなくなったため掲載していません。Schneider & McGrew 2012 は要確認です。

### 候補の資料

| 資料 | 書誌情報 | 用途 | 状態 |
|---|---|---|---|
| Schneider & McGrew 2012 | W. J. Schneider, K. S. McGrew, "The Cattell-Horn-Carroll model of intelligence", D. P. Flanagan & P. L. Harrison (Eds.), *Contemporary Intellectual Assessment* (3rd ed.), Guilford Press. DOI なし（未確認） | `construct` | 要確認 |
| Carpenter, Just & Shell 1990 | P. A. Carpenter, M. A. Just, P. Shell, "What one intelligence test measures: A theoretical account of the processing in the Raven Progressive Matrices Test", *Psychological Review*, 97(3), 404–431. doi:10.1037/0033-295X.97.3.404 | `items` | 確認済み（2026-11-30） |
| Matzen et al. 2010 | L. E. Matzen, Z. O. Benz, K. R. Dixon, J. Posey, J. K. Kroger, A. E. Speed, "Recreating Raven's: Software for systematically generating large numbers of Raven-like matrix problems with normed properties", *Behavior Research Methods*, 42(2), 525–541. doi:10.3758/BRM.42.2.525 | `items` | 確認済み（2026-11-30） |
| Bock & Mislevy 1982 | R. D. Bock, R. J. Mislevy, "Adaptive EAP estimation of ability in a microcomputer environment", *Applied Psychological Measurement*, 6(4), 431–444. doi:10.1177/014662168200600405 | `estimation` | 確認済み（2026-11-30） |
| Kingsbury & Zara 1989 | G. G. Kingsbury, A. R. Zara, "Procedures for selecting items for computerized adaptive tests", *Applied Measurement in Education*, 2(4), 359–375. doi:10.1207/s15324818ame0204_6 | なし（出題選択の段階 `selection` を廃止） | 確認済み（2026-11-30）。固定の形式に変えたため掲載をやめた |
| Chierchia et al. 2019 | G. Chierchia, D. Fuhrmann, L. J. Knoll, B. P. Pi-Sunyer, A. L. Sakhardande, S.-J. Blakemore, "The matrix reasoning item bank (MaRs-IB): novel, open-access abstract reasoning items for adolescents and adults", *Royal Society Open Science*, 6(10), 190232. doi:10.1098/rsos.190232 | `items` | 確認済み（2026-11-30） |
| Zorowitz et al. 2023 | S. Zorowitz, G. Chierchia, S.-J. Blakemore, N. D. Daw, "An item response theory analysis of the Matrix Reasoning Item Bank (MaRs-IB)", *Behavior Research Methods*, 56(3), 1104–1122. doi:10.3758/s13428-023-02067-8 | `items`、`model`、`parameters`、`norms` | 確認済み（2026-11-30） |
| OECD 2024 | OECD, *Do Adults Have the Skills They Need to Thrive in a Changing World?*, OECD Skills Studies, OECD Publishing. doi:10.1787/b263dc5d-en | `norms` | 確認済み（2026-11-30） |
| U.S. Census Bureau 2022 | U.S. Census Bureau, "Table 1. Educational Attainment of the Population 18 Years and Over, by Age, Sex, Race, and Hispanic Origin: 2022"（CPS ASEC 2022 の詳細表）。DOI なし。URL は ds-005 の `NOTICE.md` | `norms` | 確認済み（2026-11-30） |
| Wereszczyński et al. 2025 | M. Wereszczyński, P. Chwiłka, E. Smołka, E. Ilczuk, S. Öner, K. Barzykowski, "Data from SymSPAN and OSPAN working memory capacity tasks in online and laboratory settings", *Data in Brief*, 62, 111923. doi:10.1016/j.dib.2025.111923 | `symmetrySpanTask`・`symmetrySpanParameters`（対称スパン課題のデータ ds-002・ds-009 と手順の出典。#13） | Crossref で照合（2026-11-30、2026-12-04 にやり直し） |
| RODBUK のデータセット | M. Wereszczyński, E. Smołka, E. Ilczuk, P. Chwiłka, S. Öner, K. Barzykowski, *Working memory (capacity) behavioral tasks in online and laboratory settings: data from SymSPAN and OSPAN tasks*（版 1.1）、Jagiellonian University in Kraków（RODBUK）。doi:10.57903/UJ/JXOPW3 | `symmetrySpanParameters`（ds-002・ds-009 の取得元。#13） | DataCite で照合（2026-12-04、2026-12-07 に作成者の名前を書き残した） |

- 確認済みの資料は Crossref の記録と照合した書誌情報です（DOI のない U.S. Census Bureau 2022、ITC & Association of Test Publishers 2022、OSF のプロジェクトは、発行者のサイトで照合）。Schneider & McGrew 2012 の書誌情報は計画書にもとづくもので、未確認です。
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

- 項目パラメータを NORYTHIA の問題で較正しておらず、標本による標準化もしていない尺度では、母集団の基準を前提にした値は、測った基準としての根拠を持ちません。そのため NORYTHIA は、θ と区間、基準にした集団についての説明を中心に示します。
- そのうえで、公開データをつないで推定した基準集団ごとの値を、推定 IQ（参考値）として、基準の名前を添えて、広い区間、仮定、限界、算出方法とともに示します。日本語の表示で日本の成人を基準にしたときは、推定偏差値（参考値）も同じように示します（下の「日本の成人を基準にした推定値（#26）」と「米国の成人を基準にした推定値（#22）」）。これは標準化の代わりではなく、標本で測った基準でもありません。
- パーセンタイルは示しません。区切り値によるバンドも、借りた尺度の上では書かれていない母集団の範囲として読まれるため示しません。知能指数という名前は使用しない。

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
- 例外は、#49 で「ずれが大きい」に当たった 5 単位（36-pd、42-pd、46-pd、54-pd、73-pd）です。`dataVersion` 2026.12.01-4 から、ds-007 に出た 7 つの clone を ds-004 と ds-007 の回答から推定し直した値に置き換えて平均しています（「ずれの大きい 5 単位の再推定（#51）」）。2026.12.01-3 までのバンクは、128 問すべてが ds-001 の clone の平均でした。
- 論文は、図形違いの問題が心理測定的に同等とは限らないとしています（ds-001 の `NOTICE.md`）。NORYTHIA の描画は元のどの図形とも違うので、パラメータは近似です。同等性は確かめていません。
- 較正の標本は Prolific で募集した米国在住の 18 歳以上 1,501 人です（ds-001 の `NOTICE.md`）。θ はこの較正の尺度の上の値で、標準化した基準ではありません。米国の成人と日本の成人との関係は、下の「日本の成人を基準にした推定値（#26）」と「米国の成人を基準にした推定値（#22）」の推定でだけ示します。
- 較正の条件との違い: 1 問 30 秒は合わせていますが、3 秒未満の回答も採点に含めます。図形、端末、問題の順序（NORYTHIA は困難度で層に分けたブロック）も元と違います。

## 日本の成人を基準にした推定値（#26）

結果の画面に θ と並べて示す推定 IQ（参考値・日本の成人基準）と推定偏差値（参考値・日本の成人基準）の根拠です。換算の式は、z を尺度の平均と標準偏差で伸ばした 100 + 15z と 50 + 10z です。z は、日本の成人 16〜65 歳（または年齢層）の θ の分布の上での位置です。日本の成人が NORYTHIA の問題を受けたデータはないので、公開データを次のようにつないで推定します。計算はすべて `tools/norms/`（`npm run gen:norms`）が行い、結果を `public/data/scale.v1.json` の `norms` に書きます。下の数値は 2026-11-30 の生成結果で、正は `scale.v1.json` です。

1. 較正の回答（ds-004）から、較正の標本の θ の分布を年齢と学歴ごとに推定する。
2. 米国の人口統計（ds-005、CPS 2022）の年齢と学歴の構成で重み付けし、米国の成人 18〜64 歳の θ の平均と標準偏差にする。
3. PIAAC 第 2 サイクル（2023）の日米の差と標準偏差の比（ds-006）で、日本の成人 16〜65 歳と年齢層の平均と標準偏差に移す。
4. ブラウザで、受検者の θ をこの平均と標準偏差で z に換算する。

### 1. 較正の標本の除外

ds-004 の `data.csv` には除外前の 1,584 人が入っています。論文の 3 つの除外の基準を、参加者ごとにその 16 試行で判定し、どれかに当てはまる人を除きます。人数が次の値と違えば、ツールは止まります（ほかの標本に切り替えることはしません）。

| 基準 | 判定 | 該当 |
|---|---|---|
| 速すぎる回答 | `rt` が空欄でなく 3 秒未満の試行が 4 つ以上 | 70 人 |
| 回答の欠け | `choice` か `accuracy` が空欄の試行が 4 つ以上 | 8 人 |
| 画面が小さい | `minimum_resolution` が `0` の試行が 1 つでもある | 7 人 |
| どれかに該当 | | 83 人 |
| 残り | | 1,501 人（論文の分析対象と同じ人数） |

### 2. 回答の採点（時間切れの扱い）

- 論文は、時間切れなどで回答のなかった試行をどう採点したかを書いていません。
- NORYTHIA は、残した 1,501 人の回答のない試行を誤答として採点し、すべての試行を使います。NORYTHIA 自身が時間切れを誤答として採点するのと同じ扱いで、受検者の θ と同じ規則でそろえるためです。論文の扱いと違う場合は、較正の標本の分布が少しずれます。
- 項目パラメータは ds-001 の値を、clone ごとの 3PL（a = α、b = β/α、c = γ）として使います。

### 3. 尺度の確認

- 参加者ごとに、`model.v1.json` の格子の上で 16 試行の尤度を、事前分布をかけずに計算します（`logLikelihood`）。結果の画面の EAP は事前分布 N(0,1) をかけるので、16 問しかない参加者の EAP は 0 の側に大きく縮みます。そのため参加者ごとの EAP の平均や標準偏差は使わず、尤度から分布そのものを推定します（周辺最尤法、格子の上の EM）。
- 1,501 人の θ の分布を正規分布で当てはめると、平均 μ = 0.0390、標準偏差 σ = 1.0257 でした（`scale.v1.json` の `chain.calibration`）。ds-001 の尺度は較正の標本で平均 0・標準偏差 1 になるよう決められているので、これと合うことを確かめます。|μ| ≤ 0.1 かつ |σ − 1| ≤ 0.1 でなければツールは止まります。この幅は広げません。
- μ と σ は `tools/norms/calibration.test.ts` で ±0.005 に固定し、計算が意図せず変わったことに気づけるようにしています。
- 除外する前の 1,584 人では、この確認に通りません（計画の段階の計算で μ ≈ −0.061、σ ≈ 1.101。不合格になることをテストで確かめています）。

### 4. 年齢と学歴による潜在回帰

- θᵢ ~ N(xᵢ′β, σ_w²) を、同じ事前分布なしの尤度から EM で推定します。E ステップは N(xᵢ′β, σ_w²) の下での事後分布、M ステップは事後平均の x への最小二乗と、σ_w² = 平均（事後分散 + 残差の 2 乗）です。
- x は年齢層（18〜24、25〜34、35〜44、45〜54、55〜64、65 以上）と学歴（高校卒業まで、大学中退など、準学士、学士、大学院）の加法のモデルです。交互作用のセルや「高校卒業まで」に入る Less than high school（7 人）は少なすぎるので、Less than high school は「高校卒業まで」にまとめ、交互作用は入れません。
- 年齢が空欄の 5 人と、学歴が Rather not say の 2 人はこの当てはめから除きます（1,494 人）。
- **65 歳以上は別の年齢層にします。** 較正の標本は 74 歳までいますが、事後層化の対象は米国の 18〜64 歳です。65〜74 歳を 55 歳以上の層にまとめると、その係数が下がり、55〜64 歳の平均を低く見積もります。そのため 65 歳以上（当てはめに使う 1,494 人のうち 10 人）は独立した層として当てはめ、米国の重みは 0 にします。
- 推定値（基準は 18〜24 歳・高校卒業まで）: 切片 0.294、25〜34 歳 −0.304、35〜44 歳 −0.755、45〜54 歳 −0.994、55〜64 歳 −0.886、65 歳以上 −1.179、大学中退など +0.116、準学士 +0.123、学士 +0.133、大学院 −0.213、σ_w = 0.939。較正の標本の中での関係で、年齢や学歴と能力の関係についての主張ではありません。

### 5. 米国の成人 18〜64 歳への事後層化

- 重み w_c は、CPS 2022（ds-005、男女計）の 18〜64 歳の年齢層 × 学歴の 25 セルの人数の割合です（65 歳以上の層の 5 セルは重み 0）。学歴の区分の対応は ds-005 の `NOTICE.md` にあり、どの見出しもちょうど 1 つの区分に入ります（知らない見出しがあればツールは止まります）。
- μ_US = Σ w_c μ_c（μ_c = x_c′β）、σ_US² = σ_w² + Σ w_c (μ_c − μ_US)²。結果は μ_US = −0.2897、σ_US = 1.0130 でした。較正の標本は米国の成人より若く学歴が高いので、補正で平均が下がります。
- 不確かさは、参加者を復元抽出する bootstrap（B = 200、シード固定、前の推定から EM を始める）で、(μ_US, ln σ_US) の 2×2 の共分散として求めます。SE(μ_US) = 0.0665、SE(ln σ_US) = 0.0383、相関 −0.579 でした（`chain.us`）。
- **年齢の範囲の違い**: CPS の表の年齢層に合わせて 18〜64 歳を使い、これを PIAAC の米国の 16〜65 歳と同じ集団として扱います。16〜17 歳と 65 歳の違いは限界として示します。

### 6. PIAAC による日米の橋渡し

- ds-006 は、PIAAC 第 2 サイクルの日本と米国の公開用個票から、16〜65 歳について NORYTHIA が集計した値です（作り方は ds-006 の `NOTICE.md`、`npm run gen:piaac`）。反復重みは日本 80 個、米国 44 個（`VENREPS`）で、Fay の係数はどちらも 0.3 です。
- 領域ごとの重み付きの平均と標準偏差（10 個の推算値の平均）:

| 領域 | 日本の平均 | 日本の標準偏差 | 米国の平均 | 米国の標準偏差 | 差 g = (m_JP − m_US)/s_US | 比 r = s_JP/s_US |
|---|---|---|---|---|---|---|
| 読解力 | 289.2 | 52.1 | 258.2 | 64.7 | 0.4793 | 0.8061 |
| 数的思考力 | 290.8 | 52.7 | 248.8 | 69.8 | 0.6029 | 0.7549 |
| 状況の変化に応じた問題解決能力 | 276.3 | 42.4 | 247.5 | 55.1 | 0.5240 | 0.7696 |

- 領域ごとに、g、r と、日本の年齢層 a ごとの位置 d_a = (m_a − m_JP)/s_JP と比 q_a = s_a/s_JP の 12 個の統計量を作り、3 領域の平均 v̄ を中心にします。行列推理にいちばん近い領域は分からないので、3 領域の値のばらつき（標本共分散、n − 1 で割る）をそのまま不確かさに入れます。平均の標準誤差に縮めることはしません。3 領域なので、この共分散の階数は 2 です。
- 結果: ḡ = 0.5354（領域間の標準偏差 0.0626、標本誤差 0.0243）、r̄ = 0.7769（同 0.0264、0.0169）。日本の年齢層の位置 d̄_a は 16〜24 歳 0.191、25〜34 歳 0.212、35〜44 歳 0.147、45〜54 歳 −0.031、55〜65 歳 −0.380、比 q̄_a は 0.917、0.980、0.963、0.983、0.997 です。
- 標本誤差は、Fay の反復重みによる分散（日本の反復と米国の反復を別々に計算して足す）と、推算値の間の分散の (1 + 1/10) 倍の和です。

### 7. 日本の成人の平均と標準偏差

- μ_JP = μ_US + ḡ·σ_US、σ_JP = r̄·σ_US、年齢層は μ_a = μ_JP + d̄_a·σ_JP、σ_a = q̄_a·σ_JP です。
- 日本の成人の範囲は、PIAAC 2023 の日本の調査対象（16〜65 歳）です。データが支えるのはこの範囲だけで、それより上の年齢の人には全体の値を示し、そのことを画面に書きます。
- 結果（θ の単位。`scale.v1.json` の `overall` と `ageGroups`）:

| 集団 | 平均 | 標準偏差 | 平均の SE | ln σ の SE | 相関 |
|---|---|---|---|---|---|
| 16〜65 歳全体 | 0.2527 | 0.7870 | 0.3129 | 0.0556 | −0.155 |
| 16〜24 歳 | 0.4034 | 0.7220 | 0.3123 | 0.0581 | −0.105 |
| 25〜34 歳 | 0.4196 | 0.7713 | 0.3100 | 0.0692 | −0.114 |
| 35〜44 歳 | 0.3683 | 0.7578 | 0.3081 | 0.0632 | −0.074 |
| 45〜54 歳 | 0.2283 | 0.7736 | 0.3149 | 0.0620 | −0.112 |
| 55〜65 歳 | −0.0460 | 0.7848 | 0.3421 | 0.0566 | −0.184 |

- 標準偏差の比を移すので、日本の成人の標準偏差は θ の単位で 1 より小さくなり、平均から離れた θ ほど z が大きく（小さく）なります。

### 8. 不確かさと見込み幅 δ

- 入力 p = (μ_US, ln σ_US, v̄) の共分散を、bootstrap の共分散（μ_US の分散に δ² を足したもの）と、PIAAC の領域間の共分散 + 標本誤差の共分散のブロック対角にします。集団ごとの (μ_g, ln σ_g) の共分散は、解析的なヤコビアン J による一次の伝播 J Σ_p Jᵀ で求め、`meanSe`・`sdRelSe`・`corr` として保存します。平均と標準偏差は σ_US を共有するので、相関を落とすと区間の幅を誤ります。
- どの集団の平均も μ_US について微分が 1、どの ln σ も微分が 0 なので、δ² は日本の全体とすべての年齢層で平均の分散にだけ入ります。そのため、保存した集団から δ を除くと、δ なしで計算した集団に戻ります（`withoutAllowance`）。
- **δ = 0.30（θ の単位）は、0.15 と 0.15 の和です**（`chain.allowances`。日本の成人の基準の `allowance`）。
  - **標本の選ばれ方の分 0.15**（`selection`）: 較正の標本（Prolific で募集したオンラインの参加者）は、年齢と学歴をそろえても、米国の成人とほかの点で違いえます。米国の成人の基準の見込み幅は、この分だけです。
  - **日本へ当てはめる分 0.15**（`transfer`）: 米国の成人についての結果を、PIAAC を通して日本の成人へ当てはめるときに加わる違いの分です。
  - どちらも大きさを推定したデータはなく、検証していない判断の値です。平均の不確かさに足すだけにし、中心はずらしません。どちらの向きにずれているかは主張しません。
  - 二つは単純な和で、二乗和の平方根ではありません。#26 の 0.30 をそのまま二つに分けたもので、日本の成人の値はどれも変わりません。全体の平均の SE（0.3129）の大部分は δ によるものです。
- **感度**: 結果の詳細の画面では、表示している集団（成人全体か、結果の画面で選んだ年齢層）の平均を −δ と +δ ずらしたときの値を、データから計算して示します。
  - ずらすことが見込み幅の代わりになるので、ずらした集団の誤差からは δ を除きます: meanSe' = √(meanSe² − δ²)、corr' = corr·meanSe/meanSe'（誤差の共分散はそのまま）。平均と標準偏差、ln σ の SE は変えません。
  - 日本の成人全体では meanSe' = 0.0889、corr' = −0.545 です。z は ∓δ/σ_JP ≈ ∓0.38 動き、平均 100・標準偏差 15 の尺度では約 ∓6 点です。
  - たとえば通常版で補正した θ\* が 0（θ の区間 −0.7〜0.6）のとき、ずらさない値は 95（約 95% 区間 77〜112）です。
  - 日本の成人の平均が δ だけ低かったとすると、推定 IQ（参考値・日本の成人基準）は 101（約 95% 区間 87〜113）になります。
  - 日本の成人の平均が δ だけ高かったとすると、推定 IQ（参考値・日本の成人基準）は 89（約 95% 区間 76〜102）になります。
  - この例では、ずらしたときの二つの区間は、見込み幅を除いて計算し直したものなので、ずらさないときの区間より狭くなっています。θ の区間が左右で違うので、どの θ でもそうなるとは限りません。

### 9. ブラウザでの換算

- 換算に使うのは、結果に示す補正した θ\* とその区間 [θ_L, θ_U] です（「EAP の縮みの補正（#38）」）。推定そのものは EAP（事前分布 N(0,1)）のままで、事前分布のない推定は全問正答などで不安定になるため使いません。EAP の 0 への縮み（64 問の通常版では θ のおよそ 1 割、24 問の短縮版ではおよそ 2.4 割。「短縮版の精度（#28）」）は、版ごとの表で戻します。
- z = (θ\* − μ_g)/σ_g です。集団の不確かさは V_n = meanSe²/σ_g² + z²·sdRelSe² + 2z·corr·meanSe·sdRelSe/σ_g（負なら 0）で、左右それぞれ θ の区間の幅と二乗和で合わせます: h_lo = √(((θ\* − θ_L)/σ_g)² + 1.96²·V_n)、h_hi = √(((θ_U − θ\*)/σ_g)² + 1.96²·V_n)。区間は [z − h_lo, z + h_hi] です。θ の区間が θ\* ± 1.96·se の対称な形なら、#38 より前の式 z ± 1.96·√((se² + meanSe²)/σ_g² + …) に一致します。
- θ の区間の端が開いているとき（下端が「以下」、上端が「以上」）は、その側の z の端を無限大とし、無限大で計算はしません。閉じた端には、θ の幅が 0 のとき（全体が表の端より外のとき）も 1.96²·V_n が入ります。この合わせ方は、#38 より前の一次の式と同じく近似です。
- 値と区間の両端は、換算のあとで整数に丸めます。z が ±3（`display`）以上・以下のとき（無限大の端を含む）は境界の文で示します。
- 区間は広くなります。たとえば通常版で θ\* = 0（θ の区間 −0.7〜0.6）では、推定 IQ（参考値・日本の成人基準）は 95（約 95% 区間 77〜112）です。日本の成人全体の平均の θ\*（θ の区間 −0.4〜0.9）では、推定 IQ（参考値・日本の成人基準）は 100（約 95% 区間 83〜117）です。短縮版で θ\* = 0（θ の区間 −1.2〜1.0）では、推定 IQ（参考値・日本の成人基準）は 95（約 95% 区間 69〜118）です。この幅は θ の区間と推定のつながりの不確かさを表すもので、狭く見せるために削りません。
- 上の値は `scale.v1.json` と `correction.v1.json` から、表の平均がその θ\* になる EAP をとって `correctEstimate` と `estimateNormed` で求めたものです。

### 仮定

どれも検証していません。画面と `/sources` にも書きます。

- **パラメータの転用**: ds-001 のパラメータが NORYTHIA の問題にも当てはまり、受検者の θ と較正の標本の θ が同じ尺度に乗る。
- **正規分布**: 較正の標本、米国の成人、日本の成人の θ の分布は、どれも正規分布で表せる。
- **年齢と学歴での補正**: 年齢と学歴（加法のモデル）をそろえれば、較正の標本は米国の成人を表す。残る違いは δ の幅に収まる。
- **年齢の範囲**: CPS の 18〜64 歳と PIAAC の米国の 16〜65 歳は同じ集団とみなせる。
- **差の移転**: PIAAC の 3 領域での日米の差（米国の標準偏差の単位）が、行列推理にもそのまま当てはまる。
- **標準偏差の比の移転**: 日米の標準偏差の比も、行列推理にそのまま当てはまる。
- **年齢による違いの移転**: 日本の年齢層の位置と標準偏差の比も、行列推理に当てはまる。
- **領域の平均**: 3 領域の平均を中心にし、領域間のばらつきを不確かさとして扱えば、どの領域が近いか分からないことを表せる。
- **時間切れの採点**: 較正の標本の回答のない試行を誤答として扱っても、論文の尺度とずれない（尺度の確認で ±0.1 に収まることだけを確かめている）。
- **一次の誤差伝播**: 不確かさは一次の近似で十分に表せる。

### 限界

- PIAAC は行列推理を測っていません。日米の差が行列推理に移るという公開の根拠はなく、領域間のばらつきで幅を持たせているだけです。
- PIAAC の回答率: 米国は加重の全体回答率 27.8%（NCES の技術ノート）。日本の回答率は一次資料で確認できなかったので数値を書かない（ds-006 の `NOTICE.md` と同じ）。
- NORYTHIA の問題と元の問題の同等性は確かめていません。
- EAP の縮みは版ごとの表で補正しています（「EAP の縮みの補正（#38）」）。補正は、項目パラメータと 3PL が正しく、時間内にすべての問題に答えることを前提にしています。短縮版の表は問題の組についての平均です。平均から離れた値ほど不確かで、偶然の水準や全問正答に近い結果は「以下」「以上」でしか示せません。
- 当てはめに使う較正の標本のうち 55〜64 歳（21 人）と 65 歳以上（10 人）は少なく、その不確かさは bootstrap の共分散にだけ表れます。
- これは標準化ではありません。日本の成人の標本で NORYTHIA の問題を測ったものではないので、`normed` は `false` のままです。

## 米国の成人を基準にした推定値（#22）

英語の表示で既定にする推定 IQ（参考値・米国の成人基準）の根拠です。換算は日本の成人と同じで、z は米国の成人の θ の分布の上での位置です。

### 手順

- 上の「日本の成人を基準にした推定値（#26）」の段階 1〜5（較正の標本の除外、回答の採点、尺度の確認、年齢と学歴による潜在回帰、米国の成人 18〜64 歳への事後層化）をそのまま使います。段階 6〜8 の PIAAC による日本への橋渡しは使いません。
- 米国の成人の全体（`references` の `us` の `overall`）は、段階 5 の結果（`chain.us`。見込み幅を含まない）の平均の分散にだけ、見込み幅 δ_US の二乗を足して作ります。
  - mean = μ_US、sd = σ_US
  - meanSe = √(SE(μ_US)² + δ_US²)
  - sdRelSe = SE(ln σ_US)
  - corr = Cov(μ_US, ln σ_US) / (meanSe · sdRelSe)
- 日本の成人と同じ扱いを、ヤコビアンを単位行列にして行うものです。誤差の共分散は変えず、相関だけを計算し直します。
- 段階 5 の値（SE(μ_US) = 0.0665、SE(ln σ_US) = 0.0383、相関 −0.5785）からの手計算では、meanSe ≈ 0.1641、sdRelSe = 0.0383、corr ≈ −0.2345 です（入力の丸めで ±0.0003 ほど動きます）。正は `scale.v1.json` で、スキーマがこの式との一致を丸めの範囲で確かめます。

### 見込み幅

- **δ_US = 0.15（θ の単位、`chain.allowances.selection`）**: 較正の標本の選ばれ方の分だけです。日本の成人の基準の 0.30 のうち、日本へ当てはめる分（`transfer`）は国をまたがないので入れません。
- 大きさを推定したデータはなく、検証していない判断の値です。平均の不確かさに足すだけにし、中心はずらしません。どちらの向きにずれているかは主張しません。
- 平均の分散のおよそ 8 割（0.15² ÷ 0.1641²）は δ_US によるものです。

### 値の例

- たとえば通常版で θ\* = 0（θ の区間 −0.7〜0.6）では、推定 IQ（参考値・米国の成人基準）は 104（約 95% 区間 93〜114）です。
- 米国の成人の平均の θ\*（通常版、θ の区間 −1.1〜0.4）では、推定 IQ（参考値・米国の成人基準）は 100（約 95% 区間 87〜111）です。
- 感度は、米国の成人の平均を ∓δ_US ずらし、誤差から δ_US を除いた集団（`chain.us` の誤差に戻る）で計算します。z は ∓δ_US/σ_US ≈ ∓0.15 動き、平均 100・標準偏差 15 の尺度では約 ∓2 点です。
- θ\* = 0 で米国の成人の平均が δ_US だけ低かったとすると、推定 IQ（参考値・米国の成人基準）は 107（約 95% 区間 96〜116）になります。
- 同じだけ高かったとすると、推定 IQ（参考値・米国の成人基準）は 102（約 95% 区間 92〜111）になります。
- 上の値は `scale.v1.json` と `correction.v1.json` から、通常版の表で換算した値です。

### 日本の成人の基準との違い

- **年齢層はありません**（`ageGroups` は空）。結果の画面で年齢層を選んでいても、米国の成人を基準にしたときは成人全体の値を示します。
- **仮定**: 段階 1〜5 の仮定（パラメータの転用、正規分布、年齢と学歴での補正、年齢の範囲、時間切れの採点、一次の誤差伝播）だけに依ります。差・標準偏差の比・年齢による違いの移転と、領域の平均の仮定は使いません。
- **限界**: 標本の選ばれ方は補正しておらず、見込み幅で幅を持たせているだけです。問題の同等性は確かめていません。EAP の縮みは版ごとの表で補正していますが、補正は項目パラメータと 3PL が正しく、時間内にすべての問題に答えることを前提にしています（「EAP の縮みの補正（#38）」）。対象は CPS の年齢の範囲（18〜64 歳）だけです。
- 区間が日本の成人の基準より狭いのは、日本へ当てはめる段階（PIAAC の領域間のばらつきと、日本へ当てはめる分の見込み幅）を含まないためです。どちらの基準も、検証していない判断の見込み幅に依る推定値です。
- これも標準化ではありません。米国の成人の標本で NORYTHIA の問題を測ったものではありません。

## 短縮版の精度（#28）

短縮版は、固定の形式の先頭 `form.shortBlocks` 個のブロック（いまは 3 ブロック、24 問、最大 12 分）です。どのブロックも難しさの全域を含むので、短縮版でも難しさの全域から出題されます。ただし、どの問題がどのブロックに入るかは測定ごとに違うので、短縮版で回答する 24 問は測定ごとに違います。下の値は、その違いも含めた平均です。

### 方法

- アプリの EAP（`src/core/irt/eap.ts` の `makeGrid`・`estimateEap`）、3PL の確率（`model.ts` の `probability`）、乱数（`rng.ts` の `rngFor`）、出題順（`src/core/session/form.ts` の `formOrder`）をそのまま使い、`items.v1.json` と `model.v1.json` を読みます。
- **θ を固定した実行**: θ ∈ {−2, −1, 0, 1, 2} とブロック数 k ∈ {2, 3, 4, 8} の組ごとに 20,000 回繰り返します。r 回目は、出題順のシードを r とし、回答を `rngFor(20261201, "sim:" + θ + ":" + r)` で出題順に引いて、先頭の k × `blockSize` 問で EAP を求めます。回答を出題順に引くので、k = 3 の回答は k = 8 の回答の先頭と一致します（続きを受けたときと同じ関係）。結果に示す SE（事後標準偏差）の平均、RMSE、偏り（θ̂ − θ の平均）、θ̂ ± 1.96·SE が θ を含む割合（被覆率）を求めます。
- **θ を N(0,1) から引いた実行**: k ごとに 100,000 回繰り返します。r 回目は `rngFor(20261201, "marginal:" + r)` の最初の 2 つの乱数から Box–Muller で θ を引き、同じ乱数で続けて回答を引きます。SE の平均、RMSE、θ̂ の θ に対する回帰の傾きを求めます。1 − 傾きが、事前分布の平均の側への引き寄せの大きさです。
- マスターシード 20261201、`dataVersion` 2026.12.01-1、コミット ba3b530 に #28 の変更を加えた作業ツリー、Node v26.7.0 で一回だけ実行しました。手順はツールとしてリポジトリに置かず、下にスクリプトを載せます。

### 結果（θ を固定）

| ブロック | 問題数 | θ | SE の平均 | RMSE | 偏り | 被覆率 |
| --- | --- | --- | --- | --- | --- | --- |
| 2 | 16 | −2 | 0.605 | 0.934 | 0.824 | 0.784 |
| 2 | 16 | −1 | 0.584 | 0.548 | 0.288 | 0.951 |
| 2 | 16 | 0 | 0.559 | 0.480 | −0.054 | 0.980 |
| 2 | 16 | 1 | 0.548 | 0.530 | −0.264 | 0.965 |
| 2 | 16 | 2 | 0.573 | 0.707 | −0.584 | 0.882 |
| 3 | 24 | −2 | 0.555 | 0.786 | 0.663 | 0.815 |
| 3 | 24 | −1 | 0.520 | 0.480 | 0.203 | 0.950 |
| 3 | 24 | 0 | 0.478 | 0.431 | −0.052 | 0.974 |
| 3 | 24 | 1 | 0.461 | 0.453 | −0.184 | 0.961 |
| 3 | 24 | 2 | 0.495 | 0.566 | −0.420 | 0.898 |
| 4 | 32 | −2 | 0.520 | 0.687 | 0.555 | 0.837 |
| 4 | 32 | −1 | 0.475 | 0.440 | 0.153 | 0.949 |
| 4 | 32 | 0 | 0.423 | 0.395 | −0.048 | 0.972 |
| 4 | 32 | 1 | 0.404 | 0.397 | −0.139 | 0.960 |
| 4 | 32 | 2 | 0.445 | 0.488 | −0.329 | 0.906 |
| 8 | 64 | −2 | 0.436 | 0.496 | 0.337 | 0.880 |
| 8 | 64 | −1 | 0.368 | 0.348 | 0.072 | 0.953 |
| 8 | 64 | 0 | 0.307 | 0.296 | −0.030 | 0.963 |
| 8 | 64 | 1 | 0.289 | 0.289 | −0.071 | 0.953 |
| 8 | 64 | 2 | 0.336 | 0.348 | −0.171 | 0.926 |

### 結果（θ を N(0,1) から引く）

| ブロック | 問題数 | SE の平均 | RMSE | 傾き | 1 − 傾き |
| --- | --- | --- | --- | --- | --- |
| 2 | 16 | 0.566 | 0.568 | 0.679 | 0.321 |
| 3 | 24 | 0.490 | 0.491 | 0.759 | 0.241 |
| 4 | 32 | 0.438 | 0.440 | 0.807 | 0.193 |
| 8 | 64 | 0.327 | 0.330 | 0.892 | 0.108 |

### 情報量による近似との比較

#28 で問題数を決めたときの値は、テスト情報量による近似（`1/√(1 + ブロック数 × 層ごとの平均情報量の和)`、事前分布 N(0,1)）で、シミュレーションで確かめた値ではありません。比べるために並べます。

| ブロック | 問題数 | 近似の SE（θ = −2 / −1 / 0 / 1 / 2） | シミュレーションの SE の平均（同じ θ） |
| --- | --- | --- | --- |
| 2 | 16 | 0.76 / 0.62 / 0.53 / 0.50 / 0.59 | 0.605 / 0.584 / 0.559 / 0.548 / 0.573 |
| 3 | 24 | 0.69 / 0.55 / 0.45 / 0.43 / 0.51 | 0.555 / 0.520 / 0.478 / 0.461 / 0.495 |
| 4 | 32 | 0.64 / 0.49 / 0.40 / 0.38 / 0.46 | 0.520 / 0.475 / 0.423 / 0.404 / 0.445 |
| 8 | 64 | 0.51 / 0.37 / 0.30 / 0.28 / 0.34 | 0.436 / 0.368 / 0.307 / 0.289 / 0.336 |

### 読み方

- 資料に載せる値はシミュレーションの値です。近似は θ = 0 付近ではシミュレーションとほぼ同じですが、θ = ±2 では SE を大きく見積もっています。シミュレーションの SE は、真の θ ではなく、事前分布の平均の側に引き寄せられた θ̂ での事後標準偏差なので、情報量の多い中央寄りの値になるためです。
- 短縮版（24 問）の θ = 0 付近の SE は約 0.48 で、通常版（64 問）の約 0.31 の約 1.6 倍です。
- 引き寄せ（1 − 傾き）は、短縮版で約 24%、通常版で約 11% です。これは EAP の値です。#38 からは、結果に示す θ をこの縮みを版ごとに戻した値にし、区間も版ごとの表から作ります（「EAP の縮みの補正（#38）」）。
- θ の両端では EAP の偏りが大きく、θ̂ ± 1.96·SE の区間（#38 より前の表示）の被覆率も 95% を下回ります（短縮版の θ = −2 で 0.815、θ = 2 で 0.898）。問題数が少ないほど、この傾向は強くなります。中央付近では被覆率が 95% を上回ります。
- 4 択の当て推量（c = 0.25）があるため、低い側の偏りは高い側より大きくなります。
- 値はどれも、項目パラメータが正しく、回答が 3PL に従うという仮定の上のものです（「(b) 仮説」）。

### スクリプト

下のスクリプトを `short-form-se.ts` という名前で保存し、`node short-form-se.ts <repo-root>` で実行します（`<repo-root>` はリポジトリのルート）。Node 24 以上は TypeScript をそのまま実行できます。

```ts
// EAP simulation of the short form (#28). Usage: node short-form-se.ts <repo-root>
// Uses the app's own EAP, item response model, generator and form order.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

type Item = { id: string; a: number; b: number; c: number };
type Scored = Item & { itemId: string; correct: boolean };
type Rng = () => number;

const root = process.argv[2];
if (root === undefined) throw new Error("usage: node short-form-se.ts <repo-root>");
const load = (path: string) => import(pathToFileURL(resolve(root, path)).href);
const readJson = (path: string) => JSON.parse(readFileSync(resolve(root, path), "utf8"));

const { makeGrid, estimateEap } = await load("src/core/irt/eap.ts");
const { probability } = await load("src/core/irt/model.ts");
const { rngFor } = await load("src/core/irt/rng.ts");
const { formOrder } = await load("src/core/session/form.ts");

const itemsFile = readJson("public/data/items.v1.json");
const model = readJson("public/data/model.v1.json");
const items: Item[] = itemsFile.items;
const bank = new Map(items.map((item) => [item.id, item]));
const grid: number[] = makeGrid(model.quadrature);
const blockSize: number = model.form.blockSize;

const MASTER_SEED = 20261201;
const BLOCKS = [2, 3, 4, 8];
const THETAS = [-2, -1, 0, 1, 2];
const CONDITIONAL_REPS = 20_000;
const MARGINAL_REPS = 100_000;

/** Answers to the whole form of `seed`, drawn in form order, so a shorter form's answers are a prefix. */
function answers(theta: number, seed: number, rng: Rng): Scored[] {
  return formOrder(items, seed, blockSize).map((id: string) => {
    const item = bank.get(id) as Item;
    return { ...item, itemId: id, correct: rng() < probability(theta, item.a, item.b, item.c) };
  });
}

/** EAP and posterior SD from the first `k` blocks. */
function estimate(all: Scored[], k: number): { theta: number; se: number } {
  return estimateEap(grid, all.slice(0, k * blockSize));
}

const fixed = (x: number, digits = 3) => x.toFixed(digits);

console.log(`dataVersion ${model.dataVersion}, master seed ${MASTER_SEED}, Node ${process.version}`);

// Conditional on θ: mean posterior SD, RMSE, bias, and coverage of θ̂ ± 1.96·SE.
console.log(`\nconditional, ${CONDITIONAL_REPS} replications per θ`);
console.log("| blocks | items | θ | mean SE | RMSE | bias | coverage |");
console.log("| --- | --- | --- | --- | --- | --- | --- |");
for (const k of BLOCKS) {
  for (const theta of THETAS) {
    let se = 0;
    let sq = 0;
    let bias = 0;
    let covered = 0;
    for (let r = 0; r < CONDITIONAL_REPS; r++) {
      const all = answers(theta, r, rngFor(MASTER_SEED, `sim:${theta}:${r}`));
      const e = estimate(all, k);
      se += e.se;
      sq += (e.theta - theta) ** 2;
      bias += e.theta - theta;
      if (Math.abs(e.theta - theta) <= 1.96 * e.se) covered += 1;
    }
    const n = CONDITIONAL_REPS;
    console.log(
      `| ${k} | ${k * blockSize} | ${theta} | ${fixed(se / n)} | ${fixed(Math.sqrt(sq / n))} | ${fixed(bias / n)} | ${fixed(covered / n)} |`,
    );
  }
}

// Marginal over θ ~ N(0, 1): mean SE, RMSE, and the slope of θ̂ on θ.
console.log(`\nmarginal, θ ~ N(0, 1), ${MARGINAL_REPS} replications`);
console.log("| blocks | items | mean SE | RMSE | slope | 1 − slope |");
console.log("| --- | --- | --- | --- | --- | --- |");
const sums = BLOCKS.map(() => ({ se: 0, sq: 0, xy: 0, y: 0 }));
let sx = 0;
let sxx = 0;
for (let r = 0; r < MARGINAL_REPS; r++) {
  const rng = rngFor(MASTER_SEED, `marginal:${r}`);
  // Box–Muller; 1 − u keeps the logarithm finite.
  const theta = Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
  sx += theta;
  sxx += theta * theta;
  const all = answers(theta, r, rng);
  BLOCKS.forEach((k, i) => {
    const e = estimate(all, k);
    const s = sums[i] as (typeof sums)[number];
    s.se += e.se;
    s.sq += (e.theta - theta) ** 2;
    s.xy += theta * e.theta;
    s.y += e.theta;
  });
}
const n = MARGINAL_REPS;
BLOCKS.forEach((k, i) => {
  const s = sums[i] as (typeof sums)[number];
  const slope = (s.xy / n - (sx / n) * (s.y / n)) / (sxx / n - (sx / n) ** 2);
  console.log(
    `| ${k} | ${k * blockSize} | ${fixed(s.se / n)} | ${fixed(Math.sqrt(s.sq / n))} | ${fixed(slope)} | ${fixed(1 - slope)} |`,
  );
});
```

## EAP の縮みの補正（#38）

EAP（事前分布 N(0,1)）は 0 の側に縮みます（「短縮版の精度（#28）」）。#38 では、版ごとにシミュレーションで作った表で、結果に示す θ とその区間を補正します。表は `public/data/correction.v1.json`（`npm run gen:correction`、`tools/correction/generate.ts`）、実行時の計算は `src/core/irt/correction.ts` の `correctEstimate` です。

この節の方法と結果は、#44 より前の固定の形式（2026-12-01、`dataVersion` 2026.12.01-2）の記録で、#44 の精度の基準の比べる元です。事前に決めた基準はこの節のものを変えずに使います。今の出題（適応型）での表の作り方と結果は「適応型の出題（#44）」にあります。

### 方法

- **表**: 版 f（通常版は 64 問すべて、短縮版は先頭 `form.shortBlocks` ブロックで、問題の組は出題順のシードで変わる）ごとに、真の θ の節点 θ_0 < … < θ_K（格子の範囲 −4〜4 を 0.1 刻み、81 点）で、EAP θ̂ の平均 m_k、2.5% 点 ℓ_k、97.5% 点 u_k を求めます。
- **表の乱数**: 各版 40,000 回。r 回目は `rngFor(382026, "table:" + 版 + ":" + r)` から、出題順のシード（uint32）を一つ引き、アプリの `formOrder` で問題の組を決め、問題ごとに一様乱数を一つ引きます。同じ乱数をすべての節点で使う（正答は u_i < P_i(θ_k) のとき）ので、回ごとの θ̂ は θ について単調です。
- **丸め**: m は小数 4 桁に四捨五入、ℓ は切り下げ、u は切り上げます。全問正答のように θ̂ が分位点の値に重なるときも、受容域の内側に残すためです。
- **θ\***: m を節点の間で直線でつなぎ、m(θ) ≥ θ̂ となる最小の θ です。θ̂ ≤ m_0 なら θ_0 以下、θ̂ ≥ m_K なら θ_K 以上として示します。
- **区間**: Neyman の逆転です。上端は ℓ_k ≤ θ̂ となる最後の節点の一つ外の節点、下端は u_i ≥ θ̂ となる最初の節点の一つ外の節点で、どちらも節点に外向きにそろえます。最後の節点で ℓ_K ≤ θ̂ なら上が開き、最初の節点で u_0 ≥ θ̂ なら下が開きます。ℓ_0 > θ̂ なら全体が θ_0 以下、u_K < θ̂ なら全体が θ_K 以上です。節点の間の θ では、下の節点の ℓ と上の節点の u の間を受容域にするので、分位点が θ について単調なら、表の範囲のどの θ でも被覆率はモデルの上で 95% 以上です（表のモンテカルロ誤差の分を除く）。各端は正確な逆転より最大 0.1 外に出ます。
- **検証**: `npm run sim:correction`（`tools/correction/validate.ts`、`validate-cli.ts`）。表とは別のマスターシード 738204 を使い、乱数の塩は `"check:" + 場面 + ":" + 版 + ":" + θ + ":" + r` で、`"table:"` で始まるものはありません。r 回目は出題順のシードを引き、出題順に問題ごとに回答の乱数を引いて EAP を求め、コミット済みの表から `correctEstimate` で θ\* と区間を出します。
  - 固定の θ: 版ごとに、θ ∈ {−4, −3.95, −3.5, −3.33, −3, −2.5, −2, −1.15, −1, −0.5, 0, 0.05, 0.5, 1, 1.5, 2, 2.25, 2.5, 2.75, 3, 3.5, 3.95, 4} で各 20,000 回。表の両端、表示の上限と下限に当たる θ、節点の間の θ を含みます。
  - θ ~ N(0,1): 版ごとに 100,000 回。θ は Box–Muller で引きます。
  - 時間切れ（報告だけ）: 各問が独立に確率 0.10 で時間切れになり、誤答として採点します。θ ∈ {−3, −2, −1, 0, 1, 2, 3} で各 20,000 回。
  - 続けた結果（報告だけ）: 64 問すべての回答を引き、先頭の短縮版の分を短縮版の表で、全体を通常版の表で補正します。「短縮版の θ\* が 0 より下なら続ける」と「0 より上なら続ける」という作った規則で、続けた回の通常版の区間の被覆率を求めます。規則は例示のためのもので、実際に続ける人の選び方を表すものではありません。θ は時間切れと同じ 7 点、各 20,000 回です。
- 被覆率は、開いた端がその先をすべて含むとして数えます。旧区間は θ̂ ± 1.96·SE を格子に切り詰めたもの（#38 より前の表示）です。θ\* の偏りと RMSE は、上限・下限として示す値もその数のまま入れます。
- `dataVersion` 2026.12.01-2、コミット 58841ad に #38 の変更を加えた作業ツリー、Node v26.7.0 で実行しました。表の生成と検証は、同じシードなら同じ値になります。

### 事前に決めた基準

生成と検証の前に決め、結果を見て変えないことにした基準です。N は検証の回数、R = 40,000 は表の回数です。

- **被覆率の下限**: 0.95 − 3·√(0.95·0.05/N + 2·0.025·0.975/R)。N = 20,000 で 0.9443、N = 4,000（CI の回帰テスト）で 0.9391。両版の、上に挙げたすべての θ で満たすこと。
- **被覆率の上限**: CI の回帰テストの θ のうち ±4 を除く点で 0.995 以下。±4 では報告だけ。
- **θ\* の偏り**: 平均の偏りの絶対値が、通常版は θ ∈ {−1, 0, 1} で 0.05 以下、短縮版は 0.10 以下。中央値の偏りの絶対値は、両版とも同じ θ で 0.05 以下。θ = ±2 では、θ\* の平均の偏りの絶対値が、同じ実行の EAP の偏りの絶対値より小さいこと。
- **表の正しさ**: 節点の θ で、検証の θ̂ の平均と m_k の差が 4·sd/√N 以下。
- **表の両端の割合**: θ = −4 で下が開く割合が 0.96 以上、θ = 4 で上が開く割合が 0.96 以上。θ = ±4 で θ\* が上限・下限になる割合が 0.015〜0.985。
- CI の回帰テスト（`tools/correction/validate.test.ts`）は、両版とも θ ∈ {−4, −3.33, −3, −2, −1.15, 0, 0.05, 2, 2.75, 3, 4} と、偏りを見る {−2, −1, 0, 1, 2} で各 4,000 回を、同じ基準で確かめます。

### 結果（固定の θ）

下の表は `npm run sim:correction` の出力そのままです。「表の m(θ)」のかっこ書きは節点の間の θ で、m を直線でつないだ値です。「空（下）」「空（上）」は、全体が θ_0 以下、θ_K 以上になった割合です。

通常版（64 問）:

| θ | EAP の平均 | 表の m(θ) | EAP の偏り | θ* の偏り | θ* の偏り（中央値） | θ* の RMSE | 被覆率 | 旧区間の被覆率 | 有限の区間 | 平均の幅 | 値の旗 | 下が開く | 上が開く | 空（下） | 空（上） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| -4 | -2.300 | -2.300 | 1.700 | 0.515 | 0.000 | 0.851 | 0.9780 | 0.0000 | 0.024 | 2.57 | 0.531 | 0.976 | 0.000 | 0.028 | 0.000 |
| -3.95 | -2.294 | (-2.295) | 1.656 | 0.472 | -0.050 | 0.832 | 0.9535 | 0.0000 | 0.025 | 2.58 | 0.527 | 0.975 | 0.000 | 0.024 | 0.000 |
| -3.5 | -2.232 | -2.231 | 1.268 | 0.153 | -0.163 | 0.753 | 0.9565 | 0.1946 | 0.038 | 2.57 | 0.449 | 0.962 | 0.000 | 0.016 | 0.000 |
| -3.33 | -2.198 | (-2.197) | 1.132 | 0.052 | -0.130 | 0.761 | 0.9581 | 0.3381 | 0.047 | 2.57 | 0.407 | 0.953 | 0.000 | 0.012 | 0.000 |
| -3 | -2.114 | -2.113 | 0.886 | -0.090 | -0.074 | 0.810 | 0.9597 | 0.5790 | 0.079 | 2.52 | 0.317 | 0.921 | 0.000 | 0.007 | 0.000 |
| -2.5 | -1.930 | -1.926 | 0.570 | -0.173 | -0.032 | 0.830 | 0.9630 | 0.7886 | 0.183 | 2.46 | 0.155 | 0.817 | 0.000 | 0.001 | 0.000 |
| -2 | -1.662 | -1.662 | 0.338 | -0.116 | -0.001 | 0.714 | 0.9668 | 0.8818 | 0.436 | 2.33 | 0.040 | 0.564 | 0.000 | 0.000 | 0.000 |
| -1.15 | -1.052 | (-1.047) | 0.098 | -0.029 | -0.002 | 0.448 | 0.9619 | 0.9467 | 0.943 | 1.91 | 0.000 | 0.057 | 0.000 | 0.000 | 0.000 |
| -1 | -0.925 | -0.923 | 0.075 | -0.018 | 0.005 | 0.419 | 0.9700 | 0.9521 | 0.973 | 1.81 | 0.000 | 0.027 | 0.000 | 0.000 | 0.000 |
| -0.5 | -0.489 | -0.488 | 0.011 | -0.008 | 0.006 | 0.350 | 0.9771 | 0.9649 | 1.000 | 1.54 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 0 | -0.027 | -0.026 | -0.027 | -0.004 | 0.004 | 0.317 | 0.9779 | 0.9608 | 1.000 | 1.37 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 0.05 | 0.021 | (0.021) | -0.029 | -0.004 | 0.002 | 0.310 | 0.9681 | 0.9626 | 1.000 | 1.35 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 0.5 | 0.452 | 0.451 | -0.048 | 0.001 | 0.002 | 0.293 | 0.9796 | 0.9621 | 1.000 | 1.28 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 1 | 0.928 | 0.931 | -0.072 | -0.001 | -0.009 | 0.295 | 0.9794 | 0.9541 | 1.000 | 1.28 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 1.5 | 1.397 | 1.397 | -0.103 | 0.008 | -0.012 | 0.326 | 0.9776 | 0.9466 | 0.999 | 1.39 | 0.000 | 0.000 | 0.001 | 0.000 | 0.000 |
| 2 | 1.828 | 1.830 | -0.172 | 0.021 | -0.015 | 0.392 | 0.9742 | 0.9261 | 0.964 | 1.58 | 0.001 | 0.000 | 0.036 | 0.000 | 0.000 |
| 2.25 | 2.025 | (2.027) | -0.225 | 0.035 | -0.015 | 0.445 | 0.9635 | 0.9064 | 0.882 | 1.69 | 0.004 | 0.000 | 0.118 | 0.000 | 0.000 |
| 2.5 | 2.200 | 2.207 | -0.300 | 0.047 | -0.014 | 0.496 | 0.9715 | 0.8825 | 0.740 | 1.78 | 0.013 | 0.000 | 0.260 | 0.000 | 0.000 |
| 2.75 | 2.366 | (2.366) | -0.384 | 0.074 | 0.009 | 0.548 | 0.9802 | 0.8484 | 0.543 | 1.85 | 0.042 | 0.000 | 0.457 | 0.000 | 0.000 |
| 3 | 2.505 | 2.505 | -0.495 | 0.081 | 0.044 | 0.560 | 0.9851 | 0.7906 | 0.349 | 1.91 | 0.094 | 0.000 | 0.651 | 0.000 | 0.000 |
| 3.5 | 2.715 | 2.715 | -0.785 | -0.008 | 0.206 | 0.490 | 0.9835 | 0.5619 | 0.106 | 1.98 | 0.266 | 0.000 | 0.894 | 0.000 | 0.000 |
| 3.95 | 2.838 | (2.839) | -1.112 | -0.223 | -0.047 | 0.438 | 0.9798 | 0.0000 | 0.028 | 2.02 | 0.456 | 0.000 | 0.972 | 0.000 | 0.000 |
| 4 | 2.851 | 2.851 | -1.149 | -0.250 | -0.096 | 0.439 | 0.9833 | 0.0000 | 0.022 | 2.02 | 0.480 | 0.000 | 0.978 | 0.000 | 0.000 |

短縮版（24 問）:

| θ | EAP の平均 | 表の m(θ) | EAP の偏り | θ* の偏り | θ* の偏り（中央値） | θ* の RMSE | 被覆率 | 旧区間の被覆率 | 有限の区間 | 平均の幅 | 値の旗 | 下が開く | 上が開く | 空（下） | 空（上） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| -4 | -1.769 | -1.767 | 2.231 | 0.693 | 0.000 | 1.149 | 0.9769 | 0.0000 | 0.024 | 3.20 | 0.547 | 0.976 | 0.000 | 0.025 | 0.000 |
| -3.95 | -1.763 | (-1.764) | 2.187 | 0.652 | -0.050 | 1.128 | 0.9513 | 0.0000 | 0.026 | 3.23 | 0.540 | 0.974 | 0.000 | 0.024 | 0.000 |
| -3.5 | -1.720 | -1.721 | 1.780 | 0.303 | -0.390 | 1.010 | 0.9544 | 0.0067 | 0.034 | 3.23 | 0.491 | 0.966 | 0.000 | 0.017 | 0.000 |
| -3.33 | -1.700 | (-1.699) | 1.630 | 0.183 | -0.320 | 1.000 | 0.9500 | 0.0810 | 0.038 | 3.19 | 0.472 | 0.962 | 0.000 | 0.017 | 0.000 |
| -3 | -1.645 | -1.643 | 1.355 | -0.015 | -0.205 | 1.018 | 0.9562 | 0.3185 | 0.048 | 3.19 | 0.411 | 0.952 | 0.000 | 0.012 | 0.000 |
| -2.5 | -1.519 | -1.520 | 0.981 | -0.192 | -0.095 | 1.088 | 0.9597 | 0.6393 | 0.090 | 3.16 | 0.290 | 0.910 | 0.000 | 0.005 | 0.000 |
| -2 | -1.338 | -1.341 | 0.662 | -0.238 | -0.047 | 1.090 | 0.9584 | 0.8217 | 0.177 | 3.07 | 0.158 | 0.823 | 0.000 | 0.001 | 0.000 |
| -1.15 | -0.895 | (-0.895) | 0.255 | -0.116 | -0.002 | 0.828 | 0.9579 | 0.9414 | 0.548 | 2.87 | 0.019 | 0.452 | 0.000 | 0.000 | 0.000 |
| -1 | -0.797 | -0.800 | 0.203 | -0.089 | -0.005 | 0.764 | 0.9684 | 0.9508 | 0.633 | 2.81 | 0.009 | 0.366 | 0.000 | 0.000 | 0.000 |
| -0.5 | -0.444 | -0.450 | 0.056 | -0.041 | 0.007 | 0.618 | 0.9678 | 0.9719 | 0.879 | 2.57 | 0.001 | 0.121 | 0.000 | 0.000 | 0.000 |
| 0 | -0.050 | -0.052 | -0.050 | -0.019 | 0.000 | 0.536 | 0.9697 | 0.9759 | 0.984 | 2.31 | 0.000 | 0.016 | 0.000 | 0.000 | 0.000 |
| 0.05 | -0.009 | (-0.010) | -0.059 | -0.018 | 0.003 | 0.528 | 0.9616 | 0.9771 | 0.987 | 2.28 | 0.000 | 0.013 | 0.000 | 0.000 | 0.000 |
| 0.5 | 0.373 | 0.376 | -0.127 | -0.008 | -0.007 | 0.495 | 0.9697 | 0.9735 | 0.998 | 2.13 | 0.000 | 0.001 | 0.000 | 0.000 | 0.000 |
| 1 | 0.818 | 0.814 | -0.182 | 0.023 | 0.001 | 0.515 | 0.9701 | 0.9599 | 0.989 | 2.11 | 0.001 | 0.000 | 0.011 | 0.000 | 0.000 |
| 1.5 | 1.225 | 1.226 | -0.275 | 0.056 | -0.011 | 0.596 | 0.9664 | 0.9386 | 0.918 | 2.23 | 0.009 | 0.000 | 0.082 | 0.000 | 0.000 |
| 2 | 1.582 | 1.579 | -0.418 | 0.120 | 0.014 | 0.720 | 0.9644 | 0.8962 | 0.705 | 2.39 | 0.054 | 0.000 | 0.295 | 0.000 | 0.001 |
| 2.25 | 1.727 | (1.727) | -0.523 | 0.142 | -0.005 | 0.761 | 0.9543 | 0.8678 | 0.564 | 2.46 | 0.101 | 0.000 | 0.436 | 0.000 | 0.002 |
| 2.5 | 1.855 | 1.853 | -0.645 | 0.162 | 0.088 | 0.793 | 0.9601 | 0.8087 | 0.418 | 2.53 | 0.175 | 0.000 | 0.582 | 0.000 | 0.005 |
| 2.75 | 1.959 | (1.959) | -0.791 | 0.150 | 0.107 | 0.792 | 0.9534 | 0.7128 | 0.296 | 2.57 | 0.262 | 0.000 | 0.704 | 0.000 | 0.008 |
| 3 | 2.045 | 2.046 | -0.955 | 0.114 | -0.030 | 0.761 | 0.9588 | 0.6779 | 0.195 | 2.62 | 0.357 | 0.000 | 0.805 | 0.000 | 0.010 |
| 3.5 | 2.171 | 2.172 | -1.329 | -0.044 | 0.500 | 0.661 | 0.9543 | 0.0960 | 0.075 | 2.67 | 0.557 | 0.000 | 0.925 | 0.000 | 0.018 |
| 3.95 | 2.244 | (2.242) | -1.706 | -0.281 | 0.050 | 0.614 | 0.9526 | 0.0000 | 0.028 | 2.72 | 0.709 | 0.000 | 0.972 | 0.000 | 0.025 |
| 4 | 2.250 | 2.248 | -1.750 | -0.316 | 0.000 | 0.619 | 0.9814 | 0.0000 | 0.023 | 2.71 | 0.719 | 0.000 | 0.977 | 0.000 | 0.025 |

### 結果（θ を N(0,1) から引く）

| 版 | θ* の偏り | θ* の RMSE | EAP の RMSE | 被覆率 | 旧区間の被覆率 | 有限の区間 | 平均の幅 | 値の旗 | 下が開く | 上が開く | 表の範囲の外 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| standard | -0.011 | 0.376 | 0.331 | 0.9650 | 0.9490 | 0.953 | 1.49 | 0.004 | 0.042 | 0.005 | 0.00003 |
| short | -0.033 | 0.645 | 0.492 | 0.9599 | 0.9494 | 0.836 | 2.36 | 0.017 | 0.144 | 0.021 | 0.00003 |

周辺信頼性と傾き（同じ実行）:

| 版 | 推定値 | 1 − E[(推定値 − θ)²]/Var(θ) | corr(推定値, θ)² | 傾き |
| --- | --- | --- | --- | --- |
| standard | θ*（示す値） | 0.859 | 0.881 | 1.018 |
| standard | EAP | 0.891 | 0.891 | 0.888 |
| short | θ*（示す値） | 0.583 | 0.734 | 1.065 |
| short | EAP | 0.757 | 0.757 | 0.756 |

### 基準との照合

- 事前に決めた基準は、固定の θ の実行（N = 20,000）と CI の回帰テスト（N = 4,000）の両方で、すべて満たしました。
- 被覆率の最小は、通常版 0.9535（θ = −3.95）、短縮版 0.9500（θ = −3.33）で、下限 0.9443 を上回ります。±4 を除く CI の θ での最大は、通常版 0.9851（θ = 3）、短縮版 0.9697（θ = 0）で、上限 0.995 を下回ります。
- θ\* の平均の偏りは、θ ∈ {−1, 0, 1} で通常版 −0.018 / −0.004 / −0.001（基準 0.05）、短縮版 −0.089 / −0.019 / 0.023（基準 0.10）です。短縮版の θ = −1 は基準に近い値です。中央値の偏りは、両版とも絶対値 0.009 以下（基準 0.05）です。
- θ = ±2 の平均の偏りの絶対値は、通常版で θ\* 0.116 / 0.021 に対して EAP 0.338 / 0.172、短縮版で θ\* 0.238 / 0.120 に対して EAP 0.662 / 0.418 です（θ = −2 / 2 の順）。
- θ = −4 で下が開く割合は 0.976 / 0.976、θ = 4 で上が開く割合は 0.978 / 0.977、θ = ±4 で θ\* が上限・下限になる割合は 0.480〜0.719 です（通常版 / 短縮版）。
- #28 の旧区間の不足（短縮版の θ = −2 で 0.815）は、この実行でも 0.8217 で、補正した区間は 0.9584 です。

### 時間切れ（報告だけ）

各問が確率 0.10 で時間切れ（誤答）になる場合です。表は時間切れがないことを前提にしているので、主張の範囲の外です。

| 版 | θ | θ* の偏り | 被覆率 | 旧区間の被覆率 |
| --- | --- | --- | --- | --- |
| standard | -3 | -0.380 | 0.9502 | 0.7191 |
| standard | -2 | -0.500 | 0.9457 | 0.9576 |
| standard | -1 | -0.373 | 0.9163 | 0.9681 |
| standard | 0 | -0.382 | 0.8589 | 0.8384 |
| standard | 1 | -0.478 | 0.7155 | 0.5728 |
| standard | 2 | -0.760 | 0.4373 | 0.2115 |
| standard | 3 | -1.309 | 0.1486 | 0.0200 |
| short | -3 | -0.248 | 0.9519 | 0.4059 |
| short | -2 | -0.579 | 0.9526 | 0.8943 |
| short | -1 | -0.481 | 0.9388 | 0.9798 |
| short | 0 | -0.421 | 0.9086 | 0.9405 |
| short | 1 | -0.487 | 0.8449 | 0.7766 |
| short | 2 | -0.730 | 0.7026 | 0.4440 |
| short | 3 | -1.251 | 0.4603 | 0.1066 |

`npm run sim:correction` は、ほかの列（RMSE、幅、開いた端の割合など）も出力します。

### 続けた結果（作った規則による例示、報告だけ）

| θ | 規則 | 続けた数 | 続けた割合 | 通常版の区間の被覆率 | 旧区間の被覆率 | θ* の偏り |
| --- | --- | --- | --- | --- | --- | --- |
| -3 | 短縮版の θ* < 0 | 19996 | 1.000 | 0.9588 | 0.5761 | -0.085 |
| -3 | 短縮版の θ* > 0 | 4 | 0.000 | 0.5000 | 0.0000 | 1.510 |
| -2 | 短縮版の θ* < 0 | 19958 | 0.998 | 0.9680 | 0.8869 | -0.119 |
| -2 | 短縮版の θ* > 0 | 42 | 0.002 | 0.5476 | 0.2381 | 0.883 |
| -1 | 短縮版の θ* < 0 | 19146 | 0.957 | 0.9782 | 0.9628 | -0.037 |
| -1 | 短縮版の θ* > 0 | 854 | 0.043 | 0.8583 | 0.6967 | 0.459 |
| 0 | 短縮版の θ* < 0 | 9974 | 0.499 | 0.9804 | 0.9703 | -0.159 |
| 0 | 短縮版の θ* > 0 | 10026 | 0.501 | 0.9778 | 0.9586 | 0.143 |
| 1 | 短縮版の θ* < 0 | 348 | 0.017 | 0.8362 | 0.6609 | -0.440 |
| 1 | 短縮版の θ* > 0 | 19652 | 0.983 | 0.9795 | 0.9602 | 0.004 |
| 2 | 短縮版の θ* < 0 | 0 | 0.000 | — | — | — |
| 2 | 短縮版の θ* > 0 | 20000 | 1.000 | 0.9754 | 0.9286 | 0.021 |
| 3 | 短縮版の θ* < 0 | 0 | 0.000 | — | — | — |
| 3 | 短縮版の θ* > 0 | 20000 | 1.000 | 0.9846 | 0.7869 | 0.080 |

### 読み方

- 補正した θ\* は、表に挙げたどの θ でも平均の偏りの絶対値が EAP より小さく、中央付近ではほぼ 0 です。一方で、縮みを戻すぶん θ\* のばらつきは EAP より大きく、θ ~ N(0,1) での RMSE は EAP より大きくなります（通常版 0.376 対 0.331、短縮版 0.645 対 0.492）。
- 表の両端の近くでは、m がほぼ平らなので θ\* の偏りが残り、上限・下限として示す割合が多くなります。通常版の θ = −3 でも約 3 割、短縮版の θ = −3 で約 4 割です。低い側では、当て推量のある回答の θ̂ がほとんど動かないためです。
- 区間の被覆率は、両版とも表に挙げたすべての θ で 0.95 以上（最大 0.985）です。ただし、片側が開いていることが多く、幅は旧区間より広くなります。短縮版は通常版より広く、開いた端も多くなります。
- 周辺信頼性は、誤差分散の形（1 − E[(推定値 − θ)²]/Var(θ)）では θ\* のほうが EAP より低くなります（通常版 0.859 対 0.891、短縮版 0.583 対 0.757）。二乗相関はほとんど変わりません（0.881 と 0.734）。二乗相関は推定値の伸び縮みを無視しますが、誤差分散の形は縮みを戻したことで増えたばらつきをそのまま数えるためです。#10 の目標は誤差分散の形で判断します（「傾きと周辺信頼性」）。
- 時間切れがあると、θ̂ が低い側に偏るので、θ が高いほど被覆率が下がります（通常版の θ = 2 で 0.437）。表は時間切れがないことを前提にしているので、時間切れのある結果は主張の範囲の外です。
- 続けた結果は、短縮版の結果を見てから選ぶので、選ばれた回だけの被覆率は 95% から外れることがあります（作った規則で、θ = 1 で 0 より下なら続けるとき 0.836）。続けた結果も主張の範囲の外です。
- 値はどれも、項目パラメータが正しく、回答が 3PL に従い、時間内にすべての問題に答えるという仮定の上のものです。短縮版の表は問題の組についての平均で、組ごとの被覆率ではありません。

### 作り直し

```bash
npm run gen:correction             # public/data/correction.v1.json を作り直す
npm run gen:correction -- --check  # 作り直して、コミット済みのファイルと比べるだけ
npm run sim:correction             # 上の検証の表を出力する。事前に決めた基準を満たさなければ失敗で終わる
npx vitest run tools/correction/validate.test.ts  # CI の回帰テスト（各 4,000 回）
```

## 出題の形の比較（#42）

示す θ（縮みを補正した θ\*）の周辺信頼性を版ごとに 0.90 以上にできる出題の形があるかを、シミュレーションで比べました（2026-12-01）。制約はオーナーの決定によります。1 回の受検は 64 問・32 分まで、1 つの構造からは 1 問まで（MD と PD の両方は出さない）、適応型の出題（CAT）は候補に入れる。

### 方法

- パラメータ: ds-001 から、構造 × 誤答の種類ごとに 3 つの図形違いの平均をとる（`tools/items/` の `cloneMean` と同じ）。今の 64 問の値と一致することを確かめた。
- 採点: アプリの EAP（事前分布 N(0,1)）と同じ計算（アプリの `estimateEap` との差は最大 3.6e-15）。そのあと、案ごとに #38 と同じ作り方で補正の表を作り直し、θ\* と区間を求める。
- 信頼性: θ ~ N(0,1) の 100,000 回で、誤差分散の形 1 − E[(θ\* − θ)²]/Var(θ)。θ 固定の値は θ = −3〜3 の 7 点 × 20,000 回、補正の表は 81 節点 × 40,000 回。seed は 422026。全案で同じ θ と同じ回答の乱数を使う（対の比較）。
- 比べた案:
  1. 今の形（通常版 64 問、短縮版は先頭 3 ブロックの 24 問）
  2. 版の選び直し: 構造ごとに MD と PD の情報量の多い方を選ぶ（θ ~ N(0,1) での期待情報量か、θ = 0 での情報量）。24 問は上位 24 問か、今のブロックの規則で選ぶ
  3. CAT（固定の長さ 24・64）: 今の EAP での情報量が最大の問題を、使っていない構造から MD か PD を選んで出す。randomesque（上位 k 問から選ぶ）も試した
  4. CAT（可変の長さ）: 事後標準偏差が 0.30 か 0.25 以下になるか、64 問で止める
- スクリプト: `tools/precision/`（再現の手順は `run.ts` の先頭）。

### 結果

| 案 | 問題数 | θ\* の信頼性 | EAP の信頼性 | 被覆率の最小（θ = −3〜3） | θ\* の偏りの最大の絶対値（θ = −2〜2） |
| --- | --- | --- | --- | --- | --- |
| 今の通常版 | 64 | 0.856 | 0.891 | 0.963 | 0.121 |
| 今の短縮版 | 24 | 0.578 | 0.758 | 0.958 | 0.247 |
| 版の選び直し（期待情報量） | 64 | 0.867 | 0.904 | 0.957 | 0.158 |
| 同、ブロックの規則で 24 問 | 24 | 0.583 | 0.788 | 0.953 | 0.307 |
| 同、上位 24 問 | 24 | 0.493 | 0.813 | 0.953 | 0.547 |
| CAT | 64 | **0.894** | 0.913 | 0.960 | 0.076 |
| CAT | 24 | **0.815** | 0.854 | 0.959 | 0.086 |
| CAT（randomesque k = 5） | 24 | 0.812 | 0.852 | 0.958 | 0.084 |
| CAT（今の 64 問の版だけ） | 24 | 0.784 | 0.837 | 0.962 | 0.128 |
| 可変の長さの CAT（0.30 で停止） | 平均 49.9 | 0.882 | 0.903 | 0.960 | 0.077 |

情報量からの上限（R = 1 − E[1/TI]、事前分布なしの近似）:

| 問題の組 | 上限 |
| --- | --- |
| 今の 64 問 | 0.868 |
| 構造ごとに、各 θ で良い方の版をとる 64 問（実際には届かない上限） | 0.902 |
| 同じく上位 24 問 | 0.839 |

### 読み方

- **制約の下では、示す θ\* で 0.90 に届く案はありません。** 通常版の最良は CAT 64 の 0.894 で、情報量の上限 0.902 にほぼ当たっています。短縮版の最良は CAT 24 の 0.815 で、上限が 0.839 なので、どの選び方でも届きません。
- **CAT は短縮版で大きく効きます。** 短縮版の θ\* の信頼性は 0.578 から 0.815 に上がり、偏りも小さくなります。通常版では 64 問すべての構造を出すので、効くのは MD か PD かの選び方だけです（0.856 → 0.894）。
- 補正前の EAP なら、通常版の CAT 64（0.913）、版の選び直し（0.904）、可変の長さの CAT（0.903、平均 49.9 問）が 0.90 を超えます。θ\* が EAP より低いのは、縮みを戻すと誤差のばらつきが増えるためで、問題の選び方では埋まりません。
- 固定の 24 問を情報量の上位で選ぶと、EAP の信頼性は上がりますが、θ\* は下がります。中央に集めた組は θ の端で平均の曲線が平らになり、縮みを戻すと誤差が広がるためです。
- θ\* で 0.90 を目指すには、問題数か構造の数（項目バンク）を増やす必要があります。参考として、制約に反する「同じ構造の MD と PD の両方を出す 128 問」の上限は 0.935 です。

### 限界

- 値はすべて、パラメータの転用、3PL、全問を時間内に答えることを仮定したモデル上のものです。CAT はパラメータの誤差を取り込みやすく、利得は実際より大きく出やすい。
- 構造どうしが規則を共有することによる局所独立の崩れは扱っていません。
- 正答が公開されているので、CAT では高い θ への出題の経路を意図して作れます。受検者ごとに出題が変わるので、人の回答から信頼性を求める手順（呼称の受け入れ基準の「信頼性の条件」）も作り直しになります。
- CAT や版の選び直しでは、補正の表（`correction.v1.json`）を作り直します。CAT は出題の規則を変えるたびに作り直しになります。可変の長さの CAT は、1 本の表で補正するので、被覆率は全体の平均としてしか保証されません。
- この比較の数値は、`tools/precision/` をコミット 89ed34a の状態で動かしたものです。#44 のあとも `tools/precision/` はその時点の固定の形式（構造の番号の偶数番目を MD、奇数番目を PD、8 問ずつのブロック、短縮版は 3 ブロック）を自前の定数で組み立てるので、同じ値が再現します。

## 適応型の出題（#44）

#42 の比較を受けて、固定の形式を長さを固定した適応型の出題（CAT）に替えました（2026-12-01）。#42 の値（通常版 0.856 → 0.894、短縮版 0.578 → 0.815、randomesque k = 5 で 0.812）はその研究のものです。ここに載せる値は、出荷する規則での新しい `npm run sim:correction` の出力だけから引きます。変更は、その実行が下の精度の基準を満たすことを条件にしました。

### 規則

- 規則は `src/core/irt/cat.ts` の一か所にあり、ブラウザのエンジン、補正表のジェネレーター、検証のシミュレーションが同じ関数を呼びます。手順は `docs/design/implementation-design.md` の「出題順（適応型）」にあります。要点は、それまでの回答からの事後平均 θ̂ で、まだ出していない構造ごとに MD と PD の情報量の大きいほうを候補にし、情報量の上位 k′ = min(5, 候補の数) 個から `rngFor(seed, "cat:" + n)` で 1 問を選ぶことです。版の名前は `cat-1` です。
- 項目バンクは 64 構造 × MD・PD の 128 問です（同じ構造の 2 問は 8 マスが同じで、選択肢とパラメータが違う）。通常版は 64 問（全構造から 1 問ずつ）、短縮版は最初の 24 問です。
- **#42 の手順との違い**:
  - 情報量の表の刻みが 0.001 ではなく 0.01（801 点）。
  - randomesque の乱数を一本の流れから順に引くのではなく、手順ごとに塩（`"cat:" + n`）を変えて引く。再読み込みしても、回答の数から同じ乱数が得られるため。
  - 通常版でも k = 5 にした（#42 の通常版は k = 1）。

### 方法

- **表**（`npm run gen:correction`）: 反復は 80,000 回（#38 は版ごとに 40,000 回）。反復 r は `rngFor(382026, "table:" + r)` から、セッションのシードを一つと、128 問の問題ごとの一様乱数を引きます。1 回の反復は各節点で通常版の受検を 1 回シミュレーションし、最初の 24 問の EAP を短縮版の値、64 問の EAP を通常版の値にします。節点は θ の昇順に進め、回答が変わらない問題までの手順を使い回します（作り直しと同じ結果。`tools/correction/parity.test.ts`）。
- **単調化**: 適応型では回ごとの EAP が θ について単調とは限らないので、丸める前に、平均を pool-adjacent-violators で、下側を右からの累積最小で、上側を左からの累積最大で単調にします。直した値がその節点のモンテカルロ標準誤差の 3 倍を超えて動けば失敗にします。
- **検証**（`npm run sim:correction`）: 方法、シード（738204）、θ の一覧、回数は #38 と同じです。r 回目は、セッションのシードを一つと、128 問の問題ごとに（回答、時間切れ）の一様乱数を二つ、先にすべて引き、出荷の規則で 64 問または 24 問を選びます。続けた結果の例示は、通常版の 64 問の受検の最初の 24 問を短縮版の表で、全体を通常版の表で補正します。
- **反復の数を 40,000 から 80,000 に上げた理由**: 40,000 回の表では、事前に決めた基準のうち「表の正しさ」の 1 行（通常版、θ = 4）が 0.0062 > 0.0061 で外れました。オーナーの判断で、基準、シード、許容の値は変えずに、表の反復だけを 80,000 回にしました。被覆率の下限の式の R は、事前に決めたときの 40,000 のまま（`BOUND_TABLE_REPLICATIONS`）で、下限の値（0.9443 と 0.9391）は変わりません。表の反復を増やすと表のモンテカルロ誤差は小さくなるので、この R のままの下限は、少なくとも事前に決めたときと同じだけ厳しいものです。
- `dataVersion` 2026.12.01-3、コミット c19199e に #44 の変更を加えた作業ツリー、Node v26.7.0 で実行しました。この節の表と値は、どれも 2026.12.01-3 のバンクについてのものです。#51 で 5 単位のパラメータを置き換えた後（2026.12.01-4）の値は、「ずれの大きい 5 単位の再推定（#51）」の「基準との照合」にあります。

### 単調化の記録

`tools/correction/generation-record.json` のとおり、両版の 3 つの曲線のどれにも違反はなく、直した節点はありません（違反 0、直した節点 0）。

### 結果（固定の θ）

下の表は `npm run sim:correction` の出力そのままです。列の意味は「EAP の縮みの補正（#38）」と同じです。

通常版（64 問）:

| θ | EAP の平均 | 表の m(θ) | EAP の偏り | θ* の偏り | θ* の偏り（中央値） | θ* の RMSE | 被覆率 | 旧区間の被覆率 | 有限の区間 | 平均の幅 | 値の旗 | 下が開く | 上が開く | 空（下） | 空（上） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| -4 | -2.484 | -2.482 | 1.516 | 0.451 | 0.000 | 0.765 | 0.9775 | 0.0000 | 0.025 | 2.34 | 0.544 | 0.975 | 0.000 | 0.024 | 0.000 |
| -3.95 | -2.477 | (-2.475) | 1.473 | 0.417 | -0.050 | 0.747 | 0.9548 | 0.0025 | 0.023 | 2.36 | 0.531 | 0.977 | 0.000 | 0.024 | 0.000 |
| -3.5 | -2.400 | -2.400 | 1.100 | 0.115 | -0.124 | 0.691 | 0.9573 | 0.2944 | 0.044 | 2.33 | 0.428 | 0.956 | 0.000 | 0.013 | 0.000 |
| -3.33 | -2.360 | (-2.360) | 0.970 | 0.029 | -0.101 | 0.707 | 0.9566 | 0.4425 | 0.057 | 2.34 | 0.380 | 0.943 | 0.000 | 0.008 | 0.000 |
| -3 | -2.264 | -2.263 | 0.736 | -0.098 | -0.062 | 0.743 | 0.9623 | 0.6501 | 0.095 | 2.30 | 0.265 | 0.905 | 0.000 | 0.004 | 0.000 |
| -2.5 | -2.053 | -2.051 | 0.447 | -0.141 | -0.019 | 0.732 | 0.9659 | 0.8224 | 0.249 | 2.23 | 0.103 | 0.751 | 0.000 | 0.001 | 0.000 |
| -2 | -1.754 | -1.752 | 0.246 | -0.080 | -0.001 | 0.586 | 0.9675 | 0.8992 | 0.578 | 2.08 | 0.017 | 0.422 | 0.000 | 0.000 | 0.000 |
| -1.15 | -1.076 | (-1.079) | 0.074 | -0.008 | 0.006 | 0.359 | 0.9665 | 0.9506 | 0.990 | 1.59 | 0.000 | 0.010 | 0.000 | 0.000 | 0.000 |
| -1 | -0.944 | -0.946 | 0.056 | -0.006 | 0.012 | 0.346 | 0.9742 | 0.9510 | 0.996 | 1.51 | 0.000 | 0.004 | 0.000 | 0.000 | 0.000 |
| -0.5 | -0.487 | -0.490 | 0.013 | -0.000 | 0.008 | 0.299 | 0.9778 | 0.9603 | 1.000 | 1.31 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 0 | -0.015 | -0.016 | -0.015 | -0.001 | 0.000 | 0.271 | 0.9821 | 0.9625 | 1.000 | 1.19 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 0.05 | 0.035 | (0.032) | -0.015 | 0.001 | 0.003 | 0.272 | 0.9687 | 0.9616 | 1.000 | 1.19 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 0.5 | 0.471 | 0.468 | -0.029 | 0.005 | 0.001 | 0.267 | 0.9798 | 0.9585 | 1.000 | 1.16 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 1 | 0.944 | 0.944 | -0.056 | 0.003 | -0.008 | 0.279 | 0.9798 | 0.9552 | 1.000 | 1.21 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 1.5 | 1.404 | 1.401 | -0.096 | 0.008 | -0.006 | 0.308 | 0.9787 | 0.9473 | 1.000 | 1.33 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 2 | 1.839 | 1.837 | -0.161 | 0.015 | -0.011 | 0.357 | 0.9754 | 0.9268 | 0.985 | 1.50 | 0.000 | 0.000 | 0.015 | 0.000 | 0.000 |
| 2.25 | 2.045 | (2.041) | -0.205 | 0.025 | -0.009 | 0.395 | 0.9656 | 0.9117 | 0.938 | 1.59 | 0.002 | 0.000 | 0.062 | 0.000 | 0.000 |
| 2.5 | 2.238 | 2.235 | -0.262 | 0.038 | -0.012 | 0.439 | 0.9727 | 0.8900 | 0.822 | 1.68 | 0.008 | 0.000 | 0.178 | 0.000 | 0.000 |
| 2.75 | 2.411 | (2.412) | -0.339 | 0.047 | -0.005 | 0.481 | 0.9599 | 0.8565 | 0.640 | 1.74 | 0.032 | 0.000 | 0.360 | 0.000 | 0.000 |
| 3 | 2.572 | 2.571 | -0.428 | 0.057 | 0.003 | 0.502 | 0.9702 | 0.8212 | 0.431 | 1.80 | 0.084 | 0.000 | 0.569 | 0.000 | 0.001 |
| 3.5 | 2.830 | 2.824 | -0.670 | -0.001 | 0.055 | 0.455 | 0.9643 | 0.6724 | 0.124 | 1.87 | 0.300 | 0.000 | 0.876 | 0.000 | 0.009 |
| 3.95 | 2.987 | (2.983) | -0.963 | -0.196 | 0.050 | 0.398 | 0.9577 | 0.2324 | 0.028 | 1.90 | 0.551 | 0.000 | 0.973 | 0.000 | 0.023 |
| 4 | 3.002 | 2.998 | -0.998 | -0.224 | 0.000 | 0.401 | 0.9839 | 0.2465 | 0.024 | 1.91 | 0.576 | 0.000 | 0.976 | 0.000 | 0.024 |

短縮版（24 問）:

| θ | EAP の平均 | 表の m(θ) | EAP の偏り | θ* の偏り | θ* の偏り（中央値） | θ* の RMSE | 被覆率 | 旧区間の被覆率 | 有限の区間 | 平均の幅 | 値の旗 | 下が開く | 上が開く | 空（下） | 空（上） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| -4 | -2.410 | -2.408 | 1.590 | 0.468 | 0.000 | 0.803 | 0.9779 | 0.0000 | 0.024 | 2.47 | 0.552 | 0.976 | 0.000 | 0.026 | 0.000 |
| -3.95 | -2.403 | (-2.402) | 1.547 | 0.430 | -0.050 | 0.788 | 0.9505 | 0.0008 | 0.027 | 2.46 | 0.540 | 0.973 | 0.000 | 0.025 | 0.000 |
| -3.5 | -2.325 | -2.325 | 1.175 | 0.122 | -0.175 | 0.723 | 0.9566 | 0.2662 | 0.039 | 2.48 | 0.444 | 0.961 | 0.000 | 0.013 | 0.000 |
| -3.33 | -2.284 | (-2.284) | 1.046 | 0.034 | -0.136 | 0.739 | 0.9541 | 0.4075 | 0.050 | 2.49 | 0.394 | 0.950 | 0.000 | 0.010 | 0.000 |
| -3 | -2.185 | -2.185 | 0.815 | -0.094 | -0.077 | 0.776 | 0.9587 | 0.6165 | 0.078 | 2.49 | 0.287 | 0.922 | 0.000 | 0.005 | 0.000 |
| -2.5 | -1.966 | -1.970 | 0.534 | -0.145 | -0.033 | 0.783 | 0.9622 | 0.7948 | 0.201 | 2.43 | 0.116 | 0.799 | 0.000 | 0.001 | 0.000 |
| -2 | -1.670 | -1.667 | 0.330 | -0.098 | -0.023 | 0.665 | 0.9621 | 0.8821 | 0.474 | 2.34 | 0.024 | 0.526 | 0.000 | 0.000 | 0.000 |
| -1.15 | -0.996 | (-0.996) | 0.154 | -0.009 | 0.000 | 0.459 | 0.9627 | 0.9417 | 0.962 | 2.00 | 0.000 | 0.038 | 0.000 | 0.000 | 0.000 |
| -1 | -0.866 | -0.869 | 0.134 | -0.001 | 0.003 | 0.440 | 0.9712 | 0.9478 | 0.985 | 1.94 | 0.000 | 0.015 | 0.000 | 0.000 | 0.000 |
| -0.5 | -0.443 | -0.444 | 0.057 | 0.000 | 0.001 | 0.409 | 0.9739 | 0.9636 | 1.000 | 1.80 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 0 | -0.016 | -0.018 | -0.016 | -0.004 | -0.003 | 0.396 | 0.9708 | 0.9672 | 1.000 | 1.71 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 0.05 | 0.024 | (0.025) | -0.026 | -0.008 | -0.006 | 0.395 | 0.9626 | 0.9670 | 1.000 | 1.70 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 0.5 | 0.430 | 0.426 | -0.070 | 0.001 | 0.000 | 0.392 | 0.9706 | 0.9625 | 1.000 | 1.66 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 1 | 0.882 | 0.882 | -0.118 | 0.008 | -0.005 | 0.400 | 0.9722 | 0.9562 | 1.000 | 1.69 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 1.5 | 1.312 | 1.313 | -0.188 | 0.018 | -0.005 | 0.435 | 0.9718 | 0.9413 | 0.989 | 1.83 | 0.000 | 0.000 | 0.011 | 0.000 | 0.000 |
| 2 | 1.705 | 1.704 | -0.295 | 0.034 | -0.009 | 0.507 | 0.9699 | 0.9087 | 0.895 | 2.00 | 0.003 | 0.000 | 0.105 | 0.000 | 0.000 |
| 2.25 | 1.878 | (1.884) | -0.372 | 0.039 | -0.014 | 0.550 | 0.9585 | 0.8752 | 0.780 | 2.08 | 0.010 | 0.000 | 0.220 | 0.000 | 0.000 |
| 2.5 | 2.050 | 2.052 | -0.450 | 0.062 | -0.003 | 0.592 | 0.9678 | 0.8438 | 0.608 | 2.14 | 0.028 | 0.000 | 0.392 | 0.000 | 0.001 |
| 2.75 | 2.200 | (2.204) | -0.550 | 0.070 | 0.012 | 0.617 | 0.9596 | 0.7956 | 0.435 | 2.18 | 0.066 | 0.000 | 0.565 | 0.000 | 0.002 |
| 3 | 2.336 | 2.337 | -0.664 | 0.066 | 0.006 | 0.615 | 0.9654 | 0.7348 | 0.281 | 2.22 | 0.126 | 0.000 | 0.719 | 0.000 | 0.004 |
| 3.5 | 2.547 | 2.549 | -0.953 | -0.039 | 0.080 | 0.538 | 0.9611 | 0.5320 | 0.092 | 2.27 | 0.313 | 0.000 | 0.908 | 0.000 | 0.012 |
| 3.95 | 2.679 | (2.680) | -1.271 | -0.257 | 0.050 | 0.499 | 0.9539 | 0.0092 | 0.029 | 2.29 | 0.505 | 0.000 | 0.971 | 0.000 | 0.023 |
| 4 | 2.690 | 2.692 | -1.310 | -0.292 | 0.000 | 0.510 | 0.9803 | 0.0000 | 0.027 | 2.30 | 0.522 | 0.000 | 0.973 | 0.000 | 0.028 |

### 結果（θ を N(0,1) から引く）

| 版 | θ* の偏り | θ* の RMSE | EAP の RMSE | 被覆率 | 旧区間の被覆率 | 有限の区間 | 平均の幅 | 値の旗 | 下が開く | 上が開く | 表の範囲の外 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| standard | -0.005 | 0.327 | 0.297 | 0.9645 | 0.9483 | 0.970 | 1.33 | 0.003 | 0.026 | 0.004 | 0.00003 |
| short | -0.003 | 0.434 | 0.384 | 0.9615 | 0.9504 | 0.955 | 1.80 | 0.004 | 0.037 | 0.009 | 0.00003 |

周辺信頼性と傾き（同じ実行）:

| 版 | 推定値 | 1 − E[(推定値 − θ)²]/Var(θ) | corr(推定値, θ)² | 傾き |
| --- | --- | --- | --- | --- |
| standard | θ*（示す値） | 0.894 | 0.907 | 1.013 |
| standard | EAP | 0.913 | 0.913 | 0.911 |
| short | θ*（示す値） | 0.811 | 0.847 | 1.021 |
| short | EAP | 0.852 | 0.852 | 0.852 |

### 精度の基準

CAT の結果が出る前に決めた基準です。比べる元は、「EAP の縮みの補正（#38）」の固定の形式の値（M = 100,000）です。

| 版 | 元の θ\* の信頼性（誤差分散の形） | 元の θ\* の RMSE |
| --- | --- | --- |
| 通常版 | 0.859 | 0.376 |
| 短縮版 | 0.583 | 0.645 |

- **厳しい基準**（`sim:correction` だけ。θ ~ N(0,1)、各版 M = 100,000）: 信頼性 − 3·SE ≥ 元の値 + 0.01（SE は 5,000 回ずつ 20 組のばらつきから）、かつ RMSE が元の値より小さいこと。0.01 は、元の値自身のモンテカルロ誤差の分です。
- **回帰の下限**（`tools/correction/validate.test.ts`、各版 M = 20,000）: 信頼性が元の値を上回り、RMSE が元の値を下回ること。余裕も SE の項もありません。シードと塩が決まっているので結果は決定的です。固定の形式より少しでも良ければ通るので、下限でしかありません。

結果（`npm run sim:correction` の出力そのまま）:

| 版 | θ* の信頼性 | SE（20 組） | 信頼性 − 3·SE | 必要な値 | θ* の RMSE | 基準の RMSE |
| --- | --- | --- | --- | --- | --- | --- |
| standard | 0.8940 | 0.0007 | 0.8918 | 0.869 | 0.3266 | 0.376 |
| short | 0.8108 | 0.0015 | 0.8064 | 0.593 | 0.4342 | 0.645 |

両版とも厳しい基準を満たしました。回帰の下限も満たします。

### 基準との照合

事前に決めた基準（「EAP の縮みの補正（#38）」、変えていない）は、固定の θ の実行（N = 20,000）と CI の回帰テスト（N = 4,000）の両方で、すべて満たしました。

- **被覆率の下限**（0.9443）: 最小は通常版 0.9548（θ = −3.95）、短縮版 0.9505（θ = −3.95）。
- **被覆率の上限**（0.995、±4 を除く CI の θ）: 最大は通常版 0.9821（θ = 0）、短縮版 0.9708（θ = 0）。
- **θ\* の偏り**: 平均の偏りは、θ = −1 / 0 / 1 で通常版 −0.0062 / −0.0005 / 0.0027（基準 0.05）、短縮版 −0.0011 / −0.0041 / 0.0082（基準 0.10）。中央値の偏りの絶対値は、両版とも 0.0116 以下（基準 0.05）。
- **θ = ±2**: θ\* の平均の偏りの絶対値は、通常版 0.080 / 0.015 に対して EAP 0.246 / 0.162、短縮版 0.098 / 0.034 に対して EAP 0.330 / 0.296（θ = −2 / 2 の順）。
- **表の正しさ**（節点で |EAP の平均 − m_k| ≤ 4·sd/√N）: 基準に対していちばん近いのは、通常版 θ = 3.5 の 0.0053（基準 0.0074、比 0.72）、短縮版 θ = 4 の 0.0030（基準 0.0068、比 0.44）。40,000 回の表で外れた通常版 θ = 4 は 0.0044（基準 0.0061）です。
- **表の両端**: θ = −4 で下が開く割合は 0.9748 / 0.9759、θ = 4 で上が開く割合は 0.9761 / 0.9734（基準 0.96）。θ = ±4 で θ\* が上限・下限になる割合は 0.522〜0.576（基準 0.015〜0.985）（通常版 / 短縮版）。
- #28 の「短縮版の θ = −2 で旧区間が 0.9 を下回る」は、固定の短縮版についての記述で基準ではないので、テストから外しました。この実行の旧区間の値は 0.8821 です。

### 時間切れ（報告だけ）

| 版 | θ | θ* の偏り | 被覆率 | 旧区間の被覆率 |
| --- | --- | --- | --- | --- |
| standard | -3 | -0.392 | 0.9426 | 0.7951 |
| standard | -2 | -0.444 | 0.9385 | 0.9695 |
| standard | -1 | -0.320 | 0.9140 | 0.9509 |
| standard | 0 | -0.343 | 0.8433 | 0.7980 |
| standard | 1 | -0.451 | 0.7060 | 0.5383 |
| standard | 2 | -0.726 | 0.4652 | 0.2374 |
| standard | 3 | -1.219 | 0.2180 | 0.0401 |
| short | -3 | -0.352 | 0.9514 | 0.7473 |
| short | -2 | -0.409 | 0.9466 | 0.9497 |
| short | -1 | -0.301 | 0.9225 | 0.9545 |
| short | 0 | -0.321 | 0.8763 | 0.8723 |
| short | 1 | -0.386 | 0.8399 | 0.7500 |
| short | 2 | -0.594 | 0.7208 | 0.4860 |
| short | 3 | -1.025 | 0.5384 | 0.1786 |

`npm run sim:correction` は、ほかの列（RMSE、幅、開いた端の割合など）も出力します。

### 続けた結果（作った規則による例示、報告だけ）

| θ | 規則 | 続けた数 | 続けた割合 | 通常版の区間の被覆率 | 旧区間の被覆率 | θ* の偏り |
| --- | --- | --- | --- | --- | --- | --- |
| -3 | 短縮版の θ* < 0 | 19996 | 1.000 | 0.9608 | 0.6556 | -0.102 |
| -3 | 短縮版の θ* > 0 | 4 | 0.000 | 0.5000 | 0.2500 | 0.999 |
| -2 | 短縮版の θ* < 0 | 19992 | 1.000 | 0.9674 | 0.9003 | -0.077 |
| -2 | 短縮版の θ* > 0 | 8 | 0.000 | 0.5000 | 0.3750 | 0.682 |
| -1 | 短縮版の θ* < 0 | 19726 | 0.986 | 0.9803 | 0.9586 | -0.012 |
| -1 | 短縮版の θ* > 0 | 274 | 0.014 | 0.7007 | 0.5219 | 0.556 |
| 0 | 短縮版の θ* < 0 | 10102 | 0.505 | 0.9805 | 0.9659 | -0.149 |
| 0 | 短縮版の θ* > 0 | 9898 | 0.495 | 0.9784 | 0.9562 | 0.153 |
| 1 | 短縮版の θ* < 0 | 97 | 0.005 | 0.6082 | 0.3093 | -0.550 |
| 1 | 短縮版の θ* > 0 | 19903 | 0.995 | 0.9810 | 0.9564 | 0.008 |
| 2 | 短縮版の θ* < 0 | 0 | 0.000 | — | — | — |
| 2 | 短縮版の θ* > 0 | 20000 | 1.000 | 0.9757 | 0.9222 | 0.011 |
| 3 | 短縮版の θ* < 0 | 0 | 0.000 | — | — | — |
| 3 | 短縮版の θ* > 0 | 20000 | 1.000 | 0.9686 | 0.8197 | 0.062 |

### 僅差の検査

別のブラウザで `Math.exp` の最終桁が違うと、僅差の判断が入れ替わりうるので、同梱の項目バンクで判断の余裕を測りました（`src/core/irt/cat.slow.test.ts`、`npm run test:slow`。`src/core/irt/testing.ts` の `scanMargins`）。標本は、無作為な回答と時間切れの 5,000 本の 64 問の受検と、固定した 9 本の道筋です（短縮版と続きは同じ道筋をたどるので、この中に入ります）。320,576 手順で、相対の差の最小は次のとおりで、どれも ε = 1e-9 を上回りました。

| 種類 | 最小 | 場所 |
| --- | --- | --- |
| 並べた候補の先頭 k′ + 1 個の、隣どうしの情報量の差（相対） | 3.88e-6 | シード 1089525108、手順 8 |
| それらの構造の MD と PD の情報量の差（相対） | 2.78e-6 | シード 2429699865、手順 7 |
| 表の位置 (θ̂ − min)/0.01 の、丸めの境目（k + 0.5）からの距離（位置の大きさに対する相対） | 1.31e-9 | シード 2498434950、手順 23（位置 201.50000026、θ̂ = −1.98499999735） |

- 丸めの境目からの距離は ε に近い値です。θ の単位では約 2.6e-9 で、θ̂ の浮動小数点の誤差（1e-15 ほど）よりは十分に大きい値です。
- これは標本で、標本の外のシードにもっと小さい差がないことは示しません。入れ替わったときの影響は、途中のセッション 1 つが `mismatch` として破棄されることです。ブラウザのハッシュは道筋を含まないので、データの読み込みが拒否されることはありません。

### 実行時間

- `npm run gen:correction`（80,000 反復 × 81 節点、24 スレッド）: シミュレーション 17.7 秒。
- `npm run gen:correction -- --check --workers 4`: シミュレーション 68.9 秒、全体で約 70 秒。
- `npm run sim:correction`: 124.4 秒。
- いずれも手元（24 コア）の値です。

### 読み方

- 補正した θ\* の周辺信頼性は、通常版 0.894、短縮版 0.811 で、#38 の固定の形式（0.859、0.583）を上回ります。短縮版の差が大きいのは、固定の形式の短縮版が全員にほぼ同じ難しさの広がりを出していたのに対し、CAT は最初の 24 問を推定値の近くに集めるためです。
- 区間は、θ = 0 付近の平均の幅が通常版 1.19（固定の形式は 1.37）、短縮版 1.71（同 2.31）になり、開いた端も減りました。
- 表の両端の近くで θ\* の偏りが残り、上限・下限として示す割合が多いことは、固定の形式と同じです。
- θ\* で 0.90 には届いていません（#42 の上限の議論と同じ）。
- この節の値は、#51 で 5 単位を置き換える前のバンク（`dataVersion` 2026.12.01-3 まで）での記録です。今のバンクでの値は「ずれの大きい 5 単位の再推定（#51）」の「今の値」にあります。

### 限界

- **パラメータの誤差は CAT に有利に出る**: CAT は識別力が大きく見積もられた問題を選びやすいので、パラメータが転用の近似である以上、実際の利得はこのシミュレーションより小さい見込みです。元の問題の画像での誤差の大きさは「検証調査のデータでの確認（#49）」にあります（別の標本では、標本の誤差を除いた b のずれの広がりが約 0.37）。
- **局所独立**: 構造どうしが規則を共有することによる局所独立の崩れは扱っていません。
- **正答の公開**: 正答が公開されているので、高い θ への出題の道筋を意図して作れます。randomesque の無作為の選択は問題を秘密にしません。
- **ほかの JavaScript エンジン**: 実ブラウザテストは Chromium だけで、Node と同じエンジンです。Firefox と Safari では実行していません（「僅差の検査」）。
- **表の平均**: どちらの版の表も、受検者ごとに違う問題の組についての平均です。特定の組についての被覆率は保証しません。
- 値はどれも、項目パラメータが正しく、回答が 3PL に従い、時間内にすべての問題に答えるという仮定の上のものです。

### 作り直し

```bash
npm run gen:correction                          # correction.v1.json と generation-record.json を作り直す
npm run gen:correction -- --check --workers 4   # 作り直して、コミット済みのファイルと比べるだけ
npm run sim:correction                          # 上の検証の表を出力する。事前に決めた基準か精度の基準を満たさなければ失敗で終わる
npx vitest run tools/correction/validate.test.ts tools/correction/parity.test.ts src/core/irt/cat.test.ts
```

## 検証調査のデータでの確認（#49）

ds-001 の 3PL のパラメータが、較正とは別の米国の成人の標本（ds-007、MaRs-IB の検証調査）でどこまで保たれるかを確かめます。あわせて、9 問の短縮版の Raven との相関と、12 問と 24 問の検査の信頼性を報告します。回答は元の問題の画像に対するもので、NORYTHIA の描画についての結果ではありません。出荷しているデータ（`items.v1.json`・`model.v1.json`・`scale.v1.json`・`correction.v1.json`）と出題の規則は変えません。

この節の「方法」と「事前に決めた基準」は、ds-007 の正答率・θ・相関を一つも計算する前に書き、ds-007 と一緒にコミットしました（2026-12-01）。そのときに計算したのは、ファイルの整合、除外の判定、単位ごとの回答の数、回答のない試行の数だけです。基準の定数は `tools/validation/rule.ts` の `RULE` で、`tools/validation/rule.test.ts` が下の値と一致することを確かめます。

### 方法

- **データ**: ds-007 の 2 つの標本。分析の対象は、著者の `reject.csv` で `reject` が 0 の参加者（標本 1 が 300 人、標本 2 が 300 人）です。除外の規則と、作り直した値との違いは ds-007 の `NOTICE.md` にあります。
- **採点**: `accuracy` が空欄の試行（時間内に答えなかった試行）は誤答として数え、尤度にも、下の O と n にも入れます（#26 の手順 2 と同じ）。Raven の空欄も誤答とします。分析の対象の試行で `all_loaded` が 0 のものは 0 件で、記録のとおりに採点します。
- **能力**: ds-001 の clone ごとのパラメータ（a = α、b = β/α、c = γ。`item_id` で対応させる）を使います。格子は `model.v1.json` の格子（`modelGrid()`）です。事前分布は標本 s（標本 1、標本 2）ごとに N(μ̂ₛ, σ̂ₛ²) で、分析の対象の回答から `fitMarginal` で求めます。すべての問題が一様にずれることと、標本の能力の分布の違いは区別できないので、そのずれはここに吸収され、μ̂ₛ と σ̂ₛ として報告します。
- **予測（一つ抜きの事後予測）**: 人 i と問題 j について、
  - wᵢₖ⁽⁻ʲ⁾ ∝ exp(ℓᵢ⁽⁻ʲ⁾(θₖ)) · φ((θₖ − μ̂ₛ)/σ̂ₛ) を格子 k で正規化します。ℓᵢ⁽⁻ʲ⁾ は i のほかの試行の対数尤度で、問題 j の回答は入れません。
  - pᵢⱼ = Σₖ wᵢₖ⁽⁻ʲ⁾ · Pⱼ(θₖ)。Pⱼ は clone ごとのパラメータの 3PL です。
- **統計量**（単位の、分析の対象の n 個の人 × 試行について）:
  - O = xᵢⱼ の平均、E = pᵢⱼ の平均、D = O − E
  - z = Σ(xᵢⱼ − pᵢⱼ) / √Σ pᵢⱼ(1 − pᵢⱼ)
  - 両側の p = 2(1 − Φ(|z|))
- **族**（族ごとに別々に補正し、それぞれの m を使います）:
  - **A（安定性）**: 単位は `item_id` です。その問題を含む検査と標本をまとめます。
  - **B（バンクの単位）**: 単位は構造 × 誤答の種類です。その clone すべての残差 xᵢⱼ − pᵢⱼ をまとめ、n はまとめた数、z はまとめた和で求めます。判定は D_B = O − E_clone に対して行い、p は clone ごとのパラメータから求めます。出した clone が clone の平均と違うことだけでは、単位が判定に当たらないようにするためです。
  - **近似の差（報告だけ）**: A_B = E_clone − E_mean。E_mean は、ds-001 の clone の平均（`cloneMean`。`dataVersion` 2026.12.01-3 までのバンク）のパラメータと同じ重みで求めます。O − E_mean = D_B + A_B を示します。|A_B| ≥ `EFFECT_MIN` の単位には「clone の平均による近似の差が大きい」という別の印を付け、「ずれが大きい」とはしません。
- **単位と回答の数**（分析の対象の試行の数。正答率は使っていません）:
  - 族 A は 60 単位（標本 1 の 36 問と標本 2 の 48 問のうち、24 問が両方の標本にある）。n は 98〜256 で、中央値は 153 です。
  - 族 B は 28 単位（構造 × 誤答の種類。MD は 1 単位だけ）。n は 147〜600 で、中央値は 300 です。
  - どの単位も n ≥ `MIN_RESPONSES` なので、検定しない単位はありません（族 A の m = 60、族 B の m = 28）。
- **実行**: `tools/validation/`。データの読み込みと除外は `dataset.ts`、統計の関数は `stats.ts` です。

### 事前に決めた基準

ds-007 の正答率・θ・相関を計算する前に決め、結果を見て変えないことにした基準です。

定数（`tools/validation/rule.ts` の `RULE`）:

- `MIN_RESPONSES` = 30
- `EFFECT_MIN` = 0.10
- `FDR_Q` = 0.10
- `CI_Z` = 1.96

- **検定する単位**: n < `MIN_RESPONSES` の単位は「検定しない」として並べ、m に数えません。
- **大きさ**: 丸める前の |D| を `EFFECT_MIN` と比べ、|D| ≥ `EFFECT_MIN` を満たすかを見ます。
- **Benjamini–Hochberg（ステップアップ）**: 族ごとに、検定する単位の m 個の p を小さい順に p₍₁₎ ≤ … ≤ p₍ₘ₎ と並べ、p₍ᵣ₎ ≤ r·`FDR_Q`/m を満たす最大の r を k とします。小さいほうから k 個をすべて棄却します。その中に p₍ᵢ₎ > i·`FDR_Q`/m のものがあっても棄却します。満たす r がなければ一つも棄却しません。つまり、最後の k について p ≤ k·`FDR_Q`/m のとき、またそのときだけ棄却します。いちばん小さい p が `FDR_Q`/m より小さい必要はありません。
- **判定**: |D| ≥ `EFFECT_MIN` で、かつ BH で棄却された単位だけを「ずれが大きい」とします。向き（予測より難しいか易しいか）も示します。
- **3 つの読み方**: 判定に当たらないことを「安定している」と読まないよう、検定したどの単位にも次のどれか一つを付けます。
  - **ずれが大きい**: 上の判定に当たる。
  - **0.10 未満と確かめられた**: 区間 D ± `CI_Z`·√(Σp(1−p))/n が、すべて (−0.10, 0.10) の内側にある。
  - **判断できない**: それ以外。
- **報告だけ（基準には入れない）**: 上の区間と 3 つの読み方の印、単位ごとの k = 1 で棄却できる最小の |D|、Holm で調整した p、族 A と族 B の単位の数と検定しない単位の数。

**補正で見つけられる大きさ**: 最後の棄却の数が k のとき、単位が棄却されるのは |z| ≥ Φ⁻¹(1 − k·q/(2m)) のときで、|D| ≥ その値 × SE を意味します。SE を最大の 0.5/√n とし、実際の m と単位ごとの n（上の「単位と回答の数」）で `detectable()`（`tools/validation/stats.ts`）から求めた値です。n は検定する単位の最小・中央値・最大です。

| 族 | m | q | 最後の k | 必要な \|z\| | \|D\|（n の最小） | \|D\|（n の中央値） | \|D\|（n の最大） |
|---|---|---|---|---|---|---|---|
| A | 60 | 0.05 | 1 | 3.341 | 0.169 | 0.135 | 0.104 |
| A | 60 | 0.05 | 5 | 2.865 | 0.145 | 0.116 | 0.090 |
| A | 60 | 0.05 | 10 | 2.638 | 0.133 | 0.107 | 0.082 |
| A | 60 | 0.10 | 1 | 3.144 | 0.159 | 0.127 | 0.098 |
| A | 60 | 0.10 | 5 | 2.638 | 0.133 | 0.107 | 0.082 |
| A | 60 | 0.10 | 10 | 2.394 | 0.121 | 0.097 | 0.075 |
| B | 28 | 0.05 | 1 | 3.124 | 0.129 | 0.090 | 0.064 |
| B | 28 | 0.05 | 5 | 2.615 | 0.108 | 0.075 | 0.053 |
| B | 28 | 0.05 | 10 | 2.369 | 0.098 | 0.068 | 0.048 |
| B | 28 | 0.10 | 1 | 2.914 | 0.120 | 0.084 | 0.059 |
| B | 28 | 0.10 | 5 | 2.369 | 0.098 | 0.068 | 0.048 |
| B | 28 | 0.10 | 10 | 2.100 | 0.087 | 0.061 | 0.043 |

- n は、族 A が最小 98・中央値 153・最大 256、族 B が最小 147・中央値 300・最大 600 です。
- これらは観測した D についての閾値です（その大きさが真の差のとき、見つかる確率は約 50%）。80% で見つけるには、真の差が約 0.84·SE 大きい必要があります（n = 100 で約 +0.04、n = 150 で約 +0.03）。
- 族 A では、`FDR_Q` = 0.10 で k = 1 なら閾値は 0.098〜0.159（n の中央値で 0.127）、k = 10 でも n の中央値で 0.097 です。n が 100 前後の単位（標本 1 だけにある問題）では、0.10 よりかなり大きな差でないと棄却されません。大きさの条件が効く単位は少なく、判定に当たる単位はわずかか、一つもない見込みです。
- 族 B は n が大きいので、n の中央値では k = 1 でも閾値が 0.084 で、大きさの条件 0.10 が効く単位が多くなります。
- `FDR_Q` を 0.10 にしたのは、閾値が 0.05 のときより約 0.01 だけ 0.10 に近づくためで、判定は後の判断の材料にとどまるからです。

### 結果

上の「方法」と「事前に決めた基準」は、ds-007 と一緒にコミット `8c93bca54f2cd1e3f5307a8271010ae9072b01d0` に置いたもので、分析はそのまま当てはめました。`tools/validation/rule.ts`・`rule.test.ts` がそのコミットから変わっていないことは `git diff 8c93bca54f2cd1e3f5307a8271010ae9072b01d0..HEAD -- tools/validation/rule.ts tools/validation/rule.test.ts` で確かめられます。下の値は `npm run report:validation` の出力で、すべての単位の表もそこにあります。本文の数（正答の数の合計、SE の範囲と二乗平均の平方根、標本の誤差を超える Δb の広がり、|Δb| が SE の 1.96 倍を超える問題の数、「判断できない」のうち標本 1 の 1 つの検査だけにある問題の数）も、同じ出力に印字されます。

**標本と事前分布**

| 標本 | 人数 | 試行 | μ̂ | σ̂ |
|---|---|---|---|---|
| 標本 1（12 問の検査） | 300 | 3,600 | 0.153 | 0.785 |
| 標本 2（24 問の検査） | 300 | 7,200 | 0.307 | 0.986 |

- 正答の数の合計は、標本 1 が観測 2,401・予測 2,414.5、標本 2 が観測 4,718・予測 4,735.3 です。事前分布を標本から求めているので、全体がそろうのは作りによるものです。

**族 A（`item_id` ごと）**: 60 単位、m = 60、BH の最後の k = 23。読み方の内訳は、ずれが大きい 16、0.10 未満と確かめられた 20、判断できない 24、検定しない 0 です。BH で棄却されたが |D| < 0.10 の単位が 7 あります（94、96、149、178、246、288、306）。「ずれが大きい」の 16 単位は次のとおりです（Δb は下の「難しさの再推定」の値）。

| `item_id` | n | O | E | D | 区間 | p | 向き | Δb |
|---|---|---|---|---|---|---|---|---|
| 131 | 98 | 0.684 | 0.803 | −0.119 | −0.194〜−0.045 | 0.002 | 予測より難しい | +0.533 |
| 148 | 251 | 0.829 | 0.703 | +0.125 | 0.073〜0.178 | 3.1e-6 | 予測より易しい | −0.666 |
| 154 | 147 | 0.531 | 0.651 | −0.120 | −0.192〜−0.049 | 9.3e-4 | 予測より難しい | +0.644 |
| 156 | 153 | 0.490 | 0.644 | −0.154 | −0.225〜−0.083 | 2.3e-5 | 予測より難しい | +0.812 |
| 180 | 153 | 0.510 | 0.682 | −0.172 | −0.241〜−0.103 | 1.1e-6 | 予測より難しい | +0.760 |
| 192 | 256 | 0.824 | 0.707 | +0.117 | 0.065〜0.169 | 1.1e-5 | 予測より易しい | −0.567 |
| 197 | 147 | 0.707 | 0.592 | +0.116 | 0.042〜0.190 | 0.002 | 予測より易しい | −0.666 |
| 238 | 153 | 0.784 | 0.671 | +0.113 | 0.044〜0.182 | 0.001 | 予測より易しい | −0.599 |
| 244 | 252 | 0.901 | 0.796 | +0.105 | 0.058〜0.151 | 1.2e-5 | 予測より易しい | −0.776 |
| 254 | 250 | 0.576 | 0.715 | −0.139 | −0.192〜−0.086 | 2.3e-7 | 予測より難しい | +0.745 |
| 286 | 147 | 0.680 | 0.576 | +0.104 | 0.030〜0.178 | 0.006 | 予測より易しい | −0.605 |
| 294 | 250 | 0.520 | 0.624 | −0.104 | −0.161〜−0.048 | 2.9e-4 | 予測より難しい | +0.518 |
| 304 | 103 | 0.893 | 0.788 | +0.105 | 0.030〜0.181 | 0.006 | 予測より易しい | −0.680 |
| 341 | 153 | 0.758 | 0.637 | +0.121 | 0.050〜0.193 | 9.0e-4 | 予測より易しい | −0.609 |
| 348 | 153 | 0.477 | 0.610 | −0.133 | −0.205〜−0.061 | 2.9e-4 | 予測より難しい | +0.536 |
| 358 | 251 | 0.482 | 0.595 | −0.113 | −0.170〜−0.055 | 1.2e-4 | 予測より難しい | +0.546 |

**族 B（構造 × 誤答の種類ごと）**: 28 単位、m = 28、BH の最後の k = 11。読み方の内訳は、ずれが大きい 5、0.10 未満と確かめられた 16、判断できない 7、検定しない 0 です。BH で棄却されたが |D| < 0.10 の単位が 6 あります（35-pd の +0.098、55-pd、58-md、64-pd、74-pd、76-pd）。

| 単位 | n | O | E_clone | D_B | 区間 | p | 向き | A_B | O − E_mean |
|---|---|---|---|---|---|---|---|---|---|
| 36-pd | 300 | 0.510 | 0.647 | −0.137 | −0.188〜−0.087 | 8.8e-8 | 予測より難しい | +0.016 | −0.121 |
| 42-pd | 300 | 0.567 | 0.699 | −0.133 | −0.181〜−0.084 | 6.9e-8 | 予測より難しい | +0.047 | −0.086 |
| 46-pd | 147 | 0.707 | 0.592 | +0.116 | 0.042〜0.190 | 0.002 | 予測より易しい | +0.005 | +0.120 |
| 54-pd | 153 | 0.784 | 0.671 | +0.113 | 0.044〜0.182 | 0.001 | 予測より易しい | +0.164 | +0.277 |
| 73-pd | 153 | 0.758 | 0.637 | +0.121 | 0.050〜0.193 | 9.0e-4 | 予測より易しい | −0.083 | +0.038 |

- 「clone の平均による近似の差が大きい」（|A_B| ≥ `EFFECT_MIN`）は 3 単位です: 52-pd（A_B +0.124、O − E_mean +0.107）、54-pd（+0.164、+0.277）、59-pd（+0.103、+0.143）。
- MD の単位は 58-md の 1 つだけで、D_B は −0.073（区間 −0.108〜−0.038）、BH で棄却されましたが「判断できない」です。

**難しさの再推定（報告だけ）**: 族 A の 60 問すべてで、端の値になった問題はありません。

- b̂ と b の相関 0.699、Δb の RMSD 0.407、Δb の平均 +0.001（事前分布の平均が一様なずれを吸収するので、0 に近いのは作りによる）。
- SE は 0.120〜0.255 で、二乗平均の平方根は 0.176 です。RMSD から SE の分を除くと、標本の誤差を超える Δb の広がりは約 0.37（√(0.407² − 0.176²)）です。|Δb| が SE の 1.96 倍を超える問題は 60 問中 28 問です。

**能力による当てはまりの違い（報告だけ）**: 問題ごとに、その問題を除いた EAP で回答者を 3 つに分けた観測 − 予測です。

- まとめた値は、下 −0.020、中 +0.014、上 −0.002 で、上 − 下は +0.018 です。
- 問題ごとの上 − 下の平均は +0.034 で、負の問題は 60 問中 22 問です。上 − 下と ds-001 の α の相関（記述だけ）は 0.047 です。

**信頼性（報告だけ）**: 元の検査ごと（`short_form` と `long_form` の値）の値です。どの検査も、全員が同じ `item_id` の組を受けていたので、`item_id` を列にして α を求めました。区間は人についての percentile bootstrap（2,000 回）です。

| 検査 | 人数 | 問題数 | Cronbach の α（95% 区間） | 経験的信頼性、推定した事前分布（95% 区間） | 経験的信頼性、N(0, 1) |
|---|---|---|---|---|---|
| 標本 1 の検査 1 | 103 | 12 | 0.608（0.465〜0.699） | 0.597（0.532〜0.647） | 0.628 |
| 標本 1 の検査 2 | 98 | 12 | 0.690（0.567〜0.766） | 0.643（0.582〜0.685） | 0.672 |
| 標本 1 の検査 3 | 99 | 12 | 0.703（0.606〜0.766） | 0.659（0.608〜0.698） | 0.685 |
| 標本 2 の検査 1 | 153 | 24 | 0.820（0.775〜0.852） | 0.802（0.774〜0.821） | 0.799 |
| 標本 2 の検査 2 | 147 | 24 | 0.852（0.821〜0.878） | 0.827（0.802〜0.842） | 0.823 |

**収束的妥当性（報告だけ）**: 9 問の短縮版の Raven の合計（0〜9）との Pearson の r です。区間は Fisher の z による 95% 区間です。希薄化の修正は目安で、EAP には経験的信頼性、合計点には α、Raven には同じ人の Raven の α を使いました。

| 対象 | 人数 | r（EAP） | r（合計点） | Raven の α | 修正（EAP、目安） | 修正（合計点、目安） |
|---|---|---|---|---|---|---|
| 標本 1 の検査 1 | 103 | 0.533（0.379〜0.659） | 0.519（0.362〜0.648） | 0.602 | 0.889 | 0.858 |
| 標本 1 の検査 2 | 98 | 0.413（0.234〜0.565） | 0.423（0.246〜0.574） | 0.613 | 0.658 | 0.651 |
| 標本 1 の検査 3 | 99 | 0.499（0.335〜0.634） | 0.492（0.326〜0.628） | 0.668 | 0.752 | 0.717 |
| 標本 1 | 300 | 0.474（0.381〜0.558） | 0.470（0.377〜0.554） | 0.631 | — | — |
| 標本 2 の検査 1 | 153 | 0.543（0.420〜0.646） | 0.534（0.410〜0.639） | 0.662 | 0.745 | 0.724 |
| 標本 2 の検査 2 | 147 | 0.649（0.545〜0.734） | 0.658（0.556〜0.741） | 0.649 | 0.886 | 0.885 |
| 標本 2 | 300 | 0.598（0.519〜0.666） | 0.598（0.520〜0.666） | 0.655 | — | — |

- 標本ごとの合計点の r（0.470、0.598）は、ds-001 の `NOTICE.md` が論文から引いている値と 3 桁まで一致します。この作業では論文の本文（`manuscript/main.tex`）をあらためて読んでいないので、ほかの公表値（信頼性など）はここに引きません。

### 基準との照合

- **族 A**: 検定した 60 単位のうち 16 単位が「ずれが大きい」に当たりました（予測より難しい 8、易しい 8）。「0.10 未満と確かめられた」は 20 単位、「判断できない」は 24 単位です。
- **族 B**: 検定した 28 単位のうち 5 単位（36-pd、42-pd、46-pd、54-pd、73-pd）が「ずれが大きい」に当たりました。「0.10 未満と確かめられた」は 16 単位です。
- 基準の定数、検定する単位、BH の範囲（族ごと）は、事前に決めたとおりです。「補正で見つけられる大きさ」の表は、判定に当たる単位をわずかと見込んでいましたが、実際には多くの単位で |D| が閾値を超えました。見込みが外れたのは、ずれそのものが見込みより大きかったためで、基準は変えていません。

### 読み方

- **ds-001 のパラメータは、別の標本ではそのままは保たれない**: 族 A の 4 分の 1 あまりで、正答率の予測が 0.10 以上外れました。難しさに直すと、判定に当たった問題の Δb は ±0.5〜0.8 で、標本の誤差を除いた b の広がりは約 0.37 です。予測より難しい問題と易しい問題が同じ数あり、全体の偏りはありません（全体の一様なずれは事前分布に吸収されるので、ここからは分かりません）。
- **「判断できない」は「安定している」ではない**: 24 単位は、0.10 以上のずれがあるとも、ないとも言えません。そのうち 10 単位は、標本 1 の 1 つの検査だけにある問題（n が 100 前後）です。
- **バンクの単位（族 B）**: 46-pd・54-pd・73-pd は、出た clone が 1 つだけ（それぞれ `item_id` 197、238、341）なので、その clone についての結果です。54-pd は、出した clone のパラメータで予測しても易しく、ds-001 の clone の平均（`dataVersion` 2026.12.01-3 までのバンク）ではさらに大きく外れます（O − E_mean = +0.277）。36-pd（154 と 156）と 42-pd（178 と 180）は 2 つの clone をまとめた結果で、clone の平均でも予測より難しい側にずれます。
- **能力による当てはまりの違い**: まとめた上 − 下は +0.018 と小さく、ds-001 の識別力が全体として大きすぎるという形は見えません。ただし、この差は識別力のずれと難しさのずれを分けられません。テストのシミュレーションでは、難しさだけのずれでも、難しい問題をさらに難しくすると差は負に、易しい問題を難しくすると正になりました。問題ごとの差の符号をどちらかのパラメータに帰すことはしません。
- **信頼性**: 元の 12 問の検査の α は 0.61〜0.70、24 問の検査は 0.82〜0.85 で、EAP の経験的信頼性も近い値です。どれも元の問題の画像の、全員に同じ問題を出す検査の値で、NORYTHIA の描画や適応型の出題の値ではありません。そのため [呼称の受け入れ基準](../design/iq-readiness.md) の「信頼性」には数えません。
- **Raven との相関**: 12 問で約 0.47、24 問で約 0.60 です。9 問の Raven の α が 0.60〜0.67 と低いので、希薄化の修正はばらつきが大きく、目安にとどまります。
- **出荷しているデータへの影響**: この確認そのものでは、`items.v1.json` などのデータと出題の規則を変えません。そのあと #51 で、「ずれが大きい」に当たった 5 単位だけを、ds-004 と ds-007 の回答から推定し直した値に置き換えました（`dataVersion` 2026.12.01-4。「ずれの大きい 5 単位の再推定（#51）」）。この節の表と値は、置き換える前の ds-001 の値（2026.12.01-3 までのバンク）についてのものです。ほかの単位を直すなら、較正の全体を作り直す必要があります。#44 の「パラメータの誤差は CAT に有利に出る」という限界は、ここで見た大きさの誤差があることで、より確かな懸念になりました。

### 限界

- **元の問題の画像**: 回答は元の問題の画像に対するもので、NORYTHIA の描画の問題についての結果ではありません。「項目の同等性」の目標は満たしません。
- **一部の問題だけ**: ds-001 の clone のうち 60 問、構造 × 誤答の種類の 28 単位だけで、MD は 1 単位です。ほかの問題については何も分かりません。
- **事前分布を標本から求めている**: すべての問題が一様にずれることは事前分布に吸収されて見えません。また z では事前分布を既知として扱っているので、その推定の誤差は含みません。経験的信頼性の 95% 区間も、全標本で求めた事前分布と EAP を固定して回答者を再標本化しているので、事前分布の推定の誤差を含まず、やや狭めに出ています。
- **ほかの問題のパラメータに依る**: 予測と再推定の重みは、ほかの問題の ds-001 のパラメータから求めています。それらにも誤差があるので、ある問題のずれの一部は、ほかの問題の誤差によるものかもしれません。
- **再推定は難しさだけ**: a と c は ds-001 の値に固定しています（Q4 の決定）。
- **標本**: 較正と同じく、オンラインで募集した米国の成人で、米国の成人全体や日本の成人を代表しません。
- **固定の検査**: 元の検査では、問題の組と順番が検査ごとに決まっていました。位置や疲れの影響は、問題の影響と分けられません。局所独立も仮定しています。
- **除外**: 分析の対象は著者の `reject.csv` のままです。Raven の回答から速すぎる回答の規則を作り直すと、分析の対象のうち 8 人が当てはまります（ds-007 の `NOTICE.md`）。

### 作り直し

```bash
npm run report:validation                 # 上の表を出力する（コミット済みの ds-007 だけを読む）
npx vitest run tools/validation/          # 除外・基準・統計・分析の値と、報告の見出しと主な値を確かめる
```

- 実装は `tools/validation/analysis.ts`（予測、判定、再推定、当てはまり、信頼性、相関）と `cli.ts`（表の出力）、統計の関数は `stats.ts` です。分析のコードは判定の閾値を持たず、`RULE` だけを使います（テストで確かめる）。数値の設定（再推定の範囲と許容誤差、bootstrap のシードと回数）は `analysis.ts` の `SETTINGS` で、基準には含めません。

## ずれの大きい 5 単位の再推定（#51）

「検証調査のデータでの確認（#49）」の族 B で「ずれが大きい」に当たった 5 単位（36-pd、42-pd、46-pd、54-pd、73-pd）のパラメータを、ds-004 と ds-007 の回答から推定し直した値に置き換えます。単位はバンクから外しません。回答は元の問題の画像に対するもので、値は元の問題の画像についてのものです。NORYTHIA の描画の問題についての値ではありません。

この節の「方法」と「事前に決めた条件」は、新しいパラメータの値を一つも計算する前に書き、`tools/reestimate/rule.ts`・`rule.test.ts` と一緒にコミットしました（2026-12-02）。そのときにデータから求めたのは、対象の clone と群ごとの回答の数（下の表）だけです。定数は `rule.ts` の `RULE` と `BASELINE` で、`rule.test.ts` が下の値と一致することを確かめます。条件を一つでも満たさなければ、そこで止めて報告します。代わりの方法に切り替えることも、方法・範囲・定数を結果に合わせて変えることもしません。

### 方法

- **対象**: 5 単位の clone のうち、ds-007 で出た 7 つ（`item_id` 154、156、178、180、197、238、341）です。clone ごとに別々に、1 回だけ推定します。推定の中では、ほかの問題（対象のほかの clone を含む）はすべて ds-001 の clone ごとの値のままです。ds-007 で出ていない clone（155、179、196、198、239、240、340、342）の値は変えません（Q1）。
- **回答者の群**: 群を 3 つに分け、群ごとに事前分布を求めます。clone ごとに、その clone を出された群をまとめます。

| 群 | 分析の対象 | 選び方 | 対象の clone の尤度に入るか |
| --- | --- | --- | --- |
| ds-004（較正の標本） | 1,501 人 | `screen()`（「日本の成人を基準にした推定値（#26）」の手順 1） | 入る |
| ds-007 の標本 2（24 問の検査） | 300 人 | `reject` が 0 | 入る |
| ds-007 の標本 1（12 問の検査） | 300 人 | `reject` が 0 | 入らない（対象の clone の回答がない） |

- **回答の数**: 対象の clone を出された分析の対象の数です。この節を書く前にデータから数えた値で、`rule.ts` の `EXPECTED_N` に固定しました。正答率は計算していません。

| `item_id` | 単位 | ds-004 | 標本 2 | 標本 1 |
| --- | --- | --- | --- | --- |
| 154 | 36-pd | 52 | 147 | 0 |
| 156 | 36-pd | 61 | 153 | 0 |
| 178 | 42-pd | 69 | 147 | 0 |
| 180 | 42-pd | 71 | 153 | 0 |
| 197 | 46-pd | 58 | 147 | 0 |
| 238 | 54-pd | 65 | 153 | 0 |
| 341 | 73-pd | 56 | 153 | 0 |

- 標本 1 の事前分布もほかの群と同じように求めますが、どの対象の尤度にも入りません。標本 1 の回答が 0 であることも条件として固定します（E1）。
- ds-007 の回答がない対象があれば、エラーで止めます。ds-004 だけで推定し直すことはしません。
- **採点**: `accuracy` が空欄の試行は誤答として数えます（#26 と #49 と同じ）。
- **能力**: 人ごとの点推定は使わず、周辺最尤で推定します。群 g ごとの事前分布 N(μ̂_g, σ̂_g²) は、ds-001 の clone ごとのパラメータ（a = α、b = β/α、c = γ）と `model.v1.json` の格子（`modelGrid()`）で、推定のたびに丸めずに求めます。ds-004 は `fitMarginal`、ds-007 の標本は `fitPrior`（#49 の `analyse()` と同じ）です。丸めた定数は推定に入れません。この節に 3 桁で示す値は報告だけのものです。
- **重み**: clone j を出された人 i について、wᵢₖ ∝ exp(ℓᵢ⁽⁻ʲ⁾(θₖ)) · φ((θₖ − μ̂_g)/σ̂_g) を格子 k で正規化します。ℓᵢ⁽⁻ʲ⁾ は i のほかの試行の対数尤度で、`leaveOneOut` と同じく直接足して求めます。
- **目的関数**: clone j について、λ = ln a と b の関数として
  - L_j(λ, b) = Σ_{i∈R_j} ln Σₖ wᵢₖ · P^{xᵢⱼ}(1 − P)^{1−xᵢⱼ} − (λ − ln α_j)² / (2·s_a²)
  - P = c + (1 − c)·logit⁻¹(e^λ(θₖ − b))。c は `RULE.GUESSING`、α_j は ds-001 の値、R_j は clone j を出された分析の対象のすべて（7 つとも ds-004 と標本 2）です。
- **事前分布**:
  - λ ~ N(ln α_j, s_a²)、s_a は `RULE.A_PRIOR_LOG_SD`。λ の尺度の事前分布で、ヤコビアンの項は入れません（Q7）。
  - b は [`RULE.B_MIN`, `RULE.B_MAX`] で平坦です。ds-001 の値は ds-004 から推定されたものなので、それを中心にした b の事前分布を置くと、ds-004 を二重に数えることになるためです。
- **最適化**: 入れ子の黄金分割で、乱数は使いません。
  - 外側は λ ∈ [ln `RULE.A_MIN`, ln `RULE.A_MAX`] で、許容誤差は `RULE.LAMBDA_TOL`。内側は b ∈ [`RULE.B_MIN`, `RULE.B_MAX`] で、許容誤差は `RULE.B_TOL` です。
  - SE(ln a) と SE(b) は、(λ, b) の中心差分の 2×2 の Hessian（刻み `RULE.HESSIAN_STEP`）から求めます。
  - **a を固定する形**（照合だけに使う）: λ = ln α_j とし、事前分布の項を入れず、b だけを探します。
- **#49 との照合**: ds-007 の分析の対象だけを使い、事前分布を `fitPrior` で求め、a を固定する形で推定します。この形で尤度に入るのは標本 2 だけです。7 つの対象で、b̂ が `analyse().reestimate` の `bHat` と `RULE.CROSS_CHECK_TOL` 以内で一致することを確かめます。
- **単位の値**（Q1）: バンクの `cloneMean` と同じ計算です。
  1. 単位の 3 つの clone を `readStats()` から `item_id` の順に取り、丸めない (α, β/α) の組にします。
  2. 推定し直した clone の組を、推定した (a, b) に置き換えます。
  3. 3 つの a と 3 つの b をそれぞれ平均します。
  4. 平均をそれぞれ 1 回だけ小数 3 桁に丸めます。
- **書き出し**: 推定した値は `tools/items/reestimated-clones.json` に、a と b を小数 `RULE.OVERRIDE_DECIMALS` 桁で書きます。方法の版は `reestimate-1` です。ファイルの `from`（ds-001 の値）は記録だけのもので、上の計算には入れません。

### 事前に決めた条件

新しいパラメータの値を計算する前に決め、結果を見て変えないことにした条件です。

定数（`tools/reestimate/rule.ts`）:

- `RULE.GUESSING` = 0.25
- `RULE.A_PRIOR_LOG_SD` = 0.25
- `RULE.A_MIN` = 0.2
- `RULE.A_MAX` = 5
- `RULE.B_MIN` = -6
- `RULE.B_MAX` = 6
- `RULE.LAMBDA_TOL` = 1e-7
- `RULE.B_TOL` = 1e-9
- `RULE.HESSIAN_STEP` = 1e-3
- `RULE.BOUND_MARGIN` = 1e-3
- `RULE.GLOBAL_GRID_LAMBDA` = 41
- `RULE.GLOBAL_GRID_B` = 241
- `RULE.GLOBAL_TOL` = 1e-9
- `RULE.CROSS_CHECK_TOL` = 1e-5
- `RULE.OVERRIDE_DECIMALS` = 4
- `BASELINE.SEED` = 512026
- `BASELINE.TABLE_REPLICATIONS` = 40000
- `BASELINE.MARGINAL_REPLICATIONS` = 100000
- `BASELINE.BLOCK_SIZE` = 8
- `BASELINE.SHORT_ITEMS` = 24
- `BASELINE.DECIMALS` = 3
- `BASELINE.ANCHOR_TOL` = 0.01

**推定の条件**（ツールがどれか一つでも満たさなければエラーで止まります）:

- **E1 データ**: 除外の数が再現されること（ds-004 が 1,501 人、ds-007 が 300 人と 300 人）。対象がちょうど上の 7 つであること。clone と群ごとの回答の数が `EXPECTED_N`（上の表）と一致すること。どの対象にも ds-007 の回答があること。
- **E2 内側**: â が [`RULE.A_MIN`, `RULE.A_MAX`] の端から、b̂ が [`RULE.B_MIN`, `RULE.B_MAX`] の端から、どちらも `RULE.BOUND_MARGIN` より離れていること。
- **E3 曲率**: どの最大点でも、Hessian が負定値であること。
- **E4 全体の最大**: 最大点での L が、(λ, b) の決まった格子（λ は ln `RULE.A_MIN` から ln `RULE.A_MAX` まで `RULE.GLOBAL_GRID_LAMBDA` 点、b は `RULE.B_MIN` から `RULE.B_MAX` まで `RULE.GLOBAL_GRID_B` 点、両端を含む等間隔）の上の L の最大から `RULE.GLOBAL_TOL` を引いた値以上であること。

**置き換えの条件**:

- **B1 バンクの差分**: `npm run gen:items` で変わるのが、5 単位の問題の `a` と `b`、および `dataVersion` だけであること。
- **B2 補正表**: `npm run gen:correction` が成功し、`npm run gen:correction -- --check` が通ること。
- **B3 検証（コミット済みの比べる元）**: `npm run sim:correction` が 0 で終わること。#38 の基準をすべて満たし、#44 の厳しい精度の基準を、変えていない `PRECISION_BASELINE` に対して満たすこと。
- **B3b 検証（新しいバンクで求め直した比べる元）**: 同じ #44 の厳しい基準（信頼性 − `PRECISION_SE_FACTOR`·SE ≥ 比べる元 + `PRECISION_MARGIN`、かつ RMSE が比べる元より小さい）を、新しいバンクで求め直した固定の形式の値（下の手順）に対して満たすこと。
- **B4 検査**: `npm run test:slow`、`npm run typecheck`、`npm run lint`、`npm test`、`npm run test:browser`、`npm run build` がすべて通ること。

**比べる元について**: `PRECISION_BASELINE`（`tools/correction/validate.ts`。通常版の信頼性 0.859・RMSE 0.376、短縮版の信頼性 0.583・RMSE 0.645）は、#38 の固定の形式で、ds-001 の clone の平均のパラメータから測った値です。このパラメータは `dataVersion` 2026.12.01-3 までのバンクと同じで、#51 で置き換えた後のバンクの値ではありません。そのため B3 だけでは、新しいバンクの CAT を古いバンクの値と比べることになります。`PRECISION_BASELINE`・`PRECISION_MARGIN`・`PRECISION_SE_FACTOR` は変えず（Q6）、B3b で新しいバンクの値とも比べます。

**比べる元を求め直す手順**（`tools/reestimate/baseline.ts` の `fixedFormBaseline(items, model)`。新しいバンクで 1 回だけ実行します）:

- **形式**: 構造ごとに 1 問を、構造の番号の小さい順に取り、偶数番目は MD、奇数番目は PD とします（#38 の固定の形式）。a、b、c は渡したバンクの値です。
- **順番**: セッションごとに `formOrder(items, seed, BASELINE.BLOCK_SIZE)`（`tools/precision/form.ts`）で決め、短縮版は先頭の `BASELINE.SHORT_ITEMS` 問です。
- **推定**: `model.v1.json` の格子で、事前分布 N(0, 1) の EAP です。
- **表**: 版ごとに、`trueThetaNodes(model)` の節点で `BASELINE.TABLE_REPLICATIONS` 回を `summarizeNode` でまとめ、`gen:correction` と同じく単調にそろえて、`toForm` で表にします。
- **全体の実行**: θ ~ N(0, 1) を版ごとに `BASELINE.MARGINAL_REPLICATIONS` 回引き、`correctEstimate` で θ\* を求めます。信頼性は誤差分散の形、RMSE は θ\* の RMSE です。
- **乱数**: すべて `rngFor(BASELINE.SEED, …)` から取ります。
- **丸め**: 値は、コミット済みの定数と同じく小数 `BASELINE.DECIMALS` 桁にします。
- **記録**: `tools/reestimate/fixed-form-baseline.json` に、コマンド（`npm run sim:baseline`）、`dataVersion`、`inputsHash`（バンクと `model.v1.json` の `correctionInputsHash`）、シード、回数、両版の信頼性と RMSE を書いてコミットします。`npm run sim:baseline -- --check` は書かずに比べます。
- **基準への当てはめ**: `npm run sim:correction -- --baseline tools/reestimate/fixed-form-baseline.json` が、この値に対する精度の表を 2 つ目として出し、満たさなければ失敗します。引数がなければ、これまでと同じ動きです。
- **錨（アンカー）**: 同じ関数を ds-001 の clone の平均のバンク（`dataVersion` 2026.12.01-3 までのバンク）で実行すると、4 つの値がすべて `PRECISION_BASELINE` と `BASELINE.ANCHOR_TOL` 以内で一致すること。この関数が #38 の手順を再現していることを示すためのもので、結果では古いバンクと新しいバンクの値を並べて示します。

**報告だけ（条件には入れない）**: clone ごと・単位ごとの Δa と Δb、#49 の Δb との比べ、置き換えた後の同じデータでの O − E。最後のものは推定に使ったデータで見るので循環していて、検証にはなりません。

### 結果

上の「方法」と「事前に決めた条件」は、コミット 549ec61（2026-12-02）のまま変えていません。`git diff 549ec61 -- tools/reestimate/rule.ts tools/reestimate/rule.test.ts` は空です。値は、そのあとで `npm run gen:reestimate` を 1 回実行して求めました（`dataVersion` 2026.12.01-4、Node v26.7.0）。

- **事前分布**（報告だけ。推定には丸めない値を使う）: ds-004 は N(0.039, 1.026²)、標本 2 は N(0.307, 0.986²)、標本 1 は N(0.153, 0.785²) です。ds-007 の 2 つは #49 の `analyse()` と同じ値です。
- **推定の条件**: 7 つの対象のすべてで E1〜E4 を満たしました。最大点での L と、E4 の格子の上の L の最大の差は 0.0009〜0.0241 で、どの対象でも最大点のほうが大きい値でした。

clone ごとの値（`tools/items/reestimated-clones.json`。a と b は小数 4 桁、SE は Hessian から）:

| `item_id` | 単位 | ds-001 の a | 新しい a | SE(ln a) | ln(新 / 元) | ds-001 の b | 新しい b | SE(b) | Δb | #49 の Δb（SE） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 154 | 36-pd | 1.3690 | 1.3591 | 0.190 | −0.007 | 0.1600 | 0.5997 | 0.174 | +0.440 | +0.644（0.207） |
| 156 | 36-pd | 1.3620 | 1.2008 | 0.198 | −0.126 | 0.2467 | 0.8550 | 0.198 | +0.608 | +0.812（0.213） |
| 178 | 42-pd | 1.4010 | 1.3606 | 0.172 | −0.029 | −0.2077 | 0.0838 | 0.161 | +0.292 | +0.453（0.188） |
| 180 | 42-pd | 1.4090 | 1.7059 | 0.196 | +0.191 | 0.0639 | 0.6296 | 0.139 | +0.566 | +0.760（0.187） |
| 197 | 46-pd | 1.3580 | 1.4294 | 0.189 | +0.051 | 0.4389 | −0.0465 | 0.166 | −0.485 | −0.666（0.189） |
| 238 | 54-pd | 1.4810 | 1.3767 | 0.183 | −0.073 | 0.0722 | −0.5074 | 0.185 | −0.580 | −0.599（0.177） |
| 341 | 73-pd | 1.3590 | 1.2722 | 0.188 | −0.066 | 0.2414 | −0.1356 | 0.180 | −0.377 | −0.609（0.187） |

- ds-001 の値は小数 4 桁に丸めて示しています。#49 の Δb は、ds-007 だけで a を固定して推定したものです（「検証調査のデータでの確認（#49）」の再推定）。
- Δb の向きは 7 つとも #49 と同じで、大きさは #49 の 0.62〜0.97 倍です。ds-004 の回答（較正に使われ、ds-001 の値に合う回答）を一緒に使うので、#49 より小さく出ます。

単位ごとの値（`items.v1.json`。「単位の値」の 4 つの手順で求め、1 回だけ小数 3 桁に丸める）:

| 単位 | 置き換えた clone | ほかの clone（ds-001 のまま） | 元の a | 新しい a | Δa | 元の b | 新しい b | Δb |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 36-pd | 154、156 | 155 | 1.370 | 1.313 | −0.057 | 0.292 | 0.641 | +0.349 |
| 42-pd | 178、180 | 179 | 1.396 | 1.481 | +0.085 | 0.182 | 0.467 | +0.285 |
| 46-pd | 197 | 196、198 | 1.334 | 1.357 | +0.023 | 0.466 | 0.304 | −0.162 |
| 54-pd | 238 | 239、240 | 1.466 | 1.432 | −0.034 | 0.897 | 0.704 | −0.193 |
| 73-pd | 341 | 340、342 | 1.344 | 1.315 | −0.029 | −0.199 | −0.324 | −0.125 |

- この 5 つの値は、`bankParams` とは別に、`stats.csv` と上書きのファイルから書き下した計算でも求め、同じ値になりました。`tools/items/generate.test.ts` がこの値に固定しています。
- **置き換えた後の同じデータでの O − E**（報告だけ。推定に使ったデータなので循環していて、検証ではない）: ds-004 と標本 2 をまとめた回答での正答率 O と、同じ重みでの予測 E は、ds-001 の値では O − E が −0.114〜+0.106、新しい値では −0.004〜+0.012 です。標本 2 だけでは、ds-001 の値で −0.172〜+0.121、新しい値で −0.053〜+0.052 です。

### 基準との照合

- **E1〜E4**: すべて満たしました（上の「結果」）。
- **B1 バンクの差分**: `npm run gen:items` で変わったのは、`items.v1.json` の 5 問（t36-pd、t42-pd、t46-pd、t54-pd、t73-pd）の `a` と `b`、3 つのファイル（`items.v1.json`・`practice.v1.json`・`manifest.json`）の `dataVersion` だけです。`model.v1.json` は `dataVersion` だけを手で直しました。`npm run gen:norms` の `scale.v1.json` も `dataVersion` だけが変わりました。
- **B2 補正表**: `npm run gen:correction` は成功し（両版の 3 つの曲線とも違反 0、直した節点 0、`inputsHash` a58e068e50238755、`pathDigest` 5b7af46213ef40ea）、`npm run gen:correction -- --check` も通りました。
- **B3 検証（コミット済みの比べる元）**: `npm run sim:correction -- --baseline tools/reestimate/fixed-form-baseline.json` は 0 で終わりました。#38 の事前に決めた基準はすべて満たし、精度の基準（`PRECISION_BASELINE`）の表は次のとおりです（出力そのまま）。

| 版 | θ* の信頼性 | SE（20 組） | 信頼性 − 3·SE | 必要な値 | θ* の RMSE | 基準の RMSE |
| --- | --- | --- | --- | --- | --- | --- |
| standard | 0.8940 | 0.0007 | 0.8919 | 0.869 | 0.3265 | 0.376 |
| short | 0.8095 | 0.0012 | 0.8058 | 0.593 | 0.4357 | 0.645 |

- **B3b 検証（新しいバンクで求め直した比べる元）**: 同じ実行の 2 つ目の表です（出力そのまま）。両版とも満たしました。

| 版 | θ* の信頼性 | SE（20 組） | 信頼性 − 3·SE | 必要な値 | θ* の RMSE | 基準の RMSE |
| --- | --- | --- | --- | --- | --- | --- |
| standard | 0.8940 | 0.0007 | 0.8919 | 0.867 | 0.3265 | 0.378 |
| short | 0.8095 | 0.0012 | 0.8058 | 0.592 | 0.4357 | 0.647 |

- **比べる元の求め直しと錨**（`npm run sim:baseline`）: 同じ関数で、ds-001 の clone の平均のバンク（錨）と新しいバンクの値を求めました。錨の 4 つの値は、`PRECISION_BASELINE` との差がどれも 0.002 以内で、`BASELINE.ANCHOR_TOL` 以内です。

| 版 | 指標 | `PRECISION_BASELINE` | clone の平均のバンク（錨） | 差 | 新しいバンク（コミットした値） |
| --- | --- | --- | --- | --- | --- |
| 通常版 | 信頼性 | 0.859 | 0.8573 | −0.0017 | 0.8567（0.857） |
| 通常版 | RMSE | 0.376 | 0.3769 | +0.0009 | 0.3777（0.378） |
| 短縮版 | 信頼性 | 0.583 | 0.5829 | −0.0001 | 0.5819（0.582） |
| 短縮版 | RMSE | 0.645 | 0.6461 | +0.0011 | 0.6469（0.647） |

- **#38 の基準の詳細**（固定の θ、N = 20,000）: 被覆率の最小は通常版 0.9549、短縮版 0.9505（どちらも θ = −3.95。下限 0.9443）、±4 を除く CI の θ での最大は 0.9811 と 0.9706（θ = 0。上限 0.995）。θ\* の平均の偏りは θ = −1 / 0 / 1 で通常版 −0.0072 / −0.0012 / 0.0025、短縮版 −0.0017 / −0.0052 / 0.0084。中央値の偏りの絶対値は 0.0109 以下。θ = −2 / 2 の θ\* の偏りの絶対値は、通常版 0.079 / 0.015（EAP 0.247 / 0.162）、短縮版 0.098 / 0.029（EAP 0.329 / 0.299）。表の正しさの基準にいちばん近いのは通常版 θ = 4 の 0.0042（基準 0.0061、比 0.68）、短縮版 θ = −2 の 0.0037（基準 0.0111、比 0.33）。θ = −4 で下が開く割合は 0.9751 / 0.9748、θ = 4 で上が開く割合は 0.9768 / 0.9734（通常版 / 短縮版）。
- **B4 検査**: `npm run test:slow`、`npm run typecheck`、`npm run lint`、`npm test`、`npm run test:browser`、`npm run build` はすべて通りました。
- **固定した道筋**: `src/core/irt/testing.ts` の 9 本のうち 8 本が動き、固定し直しました（`PINNED_DATA_VERSION` 2026.12.01-4、`PINNED_INPUTS_HASH` a58e068e50238755）。動かなかったのは、シード 0 の全問正答の 1 本だけです。最初の問題はどの道筋でも変わりません。
- **僅差の検査**（5,000 本と 9 本、320,576 手順）: 相対の差の最小は、並べた候補の隣どうしが 8.85e-7（シード 2778567188、手順 48）、MD と PD が 2.78e-6（シード 2103361117、手順 7）、丸めの境目からの距離が 1.31e-9（シード 2498434950、手順 23。#44 と同じ場所）で、どれも ε = 1e-9 を上回りました。

### 今の値

今のバンクでの、出荷の規則の精度の値です（θ ~ N(0, 1)、各版 100,000 回、SE は 20 組から）。正は `npm run sim:correction -- --record` が書く `tools/correction/precision-record.json` で、丸める前の値を持ちます。ほかの資料（[呼称の受け入れ基準](../design/iq-readiness.md)、[実装設計](../design/implementation-design.md) の「測定の精度」、[技術資料](./technical-report.md)）は、この記録を小数 3 桁か 4 桁に丸めて引きます。`tools/correction/precision-record.test.ts` が、記録の出どころ（`dataVersion`、`inputsHash`、`tablesHash`、規則の版、`pathDigest`、シード、θ の並び、回数）が今のファイルと一致することと、資料の値が記録から作った文字列と一致することを確かめます。

| 版 | θ* の信頼性 | SE（20 組） | EAP の信頼性 | θ* の二乗相関 | EAP の二乗相関 | θ* の RMSE | EAP の RMSE | 被覆率 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 通常版 | 0.8940 | 0.0007 | 0.9125 | 0.9066 | 0.9125 | 0.3265 | 0.2967 | 0.9648 |
| 短縮版 | 0.8095 | 0.0012 | 0.8510 | 0.8457 | 0.8510 | 0.4357 | 0.3853 | 0.9610 |

- 信頼性はどれも誤差分散の形（1 − E[(推定値 − θ)²]/Var(θ)）です。小数 3 桁に丸めると、θ\* の信頼性は通常版 0.894、短縮版 0.809 です。3 桁の値は、表の 4 桁の値からではなく、記録の丸める前の値（短縮版は 0.80947）から丸めたものです。
- 固定の θ の実行（各 20,000 回）での被覆率の最小は、通常版 0.955（θ = −3.95）、短縮版 0.950（θ = −3.95）です。
- 値はどれも、項目パラメータが正しく、回答が 3PL に従い、時間内にすべての問題に答えるという仮定の上のシミュレーションの値です。

### 読み方

- **難しさは #49 と同じ向きに動き、幅は小さくなった**: 予測より難しかった 36-pd と 42-pd は b が上がり、易しかった 46-pd・54-pd・73-pd は下がりました。ds-004 の回答を一緒に使うので、clone の Δb は #49 の値より小さく、単位の値では残りの clone を平均に入れるので、さらに小さくなります（|Δb| 0.125〜0.349）。
- **識別力の動きは小さい**: 単位の a の変化は −0.057〜+0.085 です。clone では 180 の a が 1.409 から 1.706 に上がり（ln で +0.19、SE 0.20）、ほかは ±0.13 以内です。a の事前分布（s_a = 0.25）が、この大きさの動きを抑えています。
- **精度の数値はほとんど変わらない**: CAT の θ\* の信頼性は通常版 0.8940、短縮版 0.8095 で、#44 の値（0.8940、0.8108）とほぼ同じです。固定の形式の比べる元も、新しいバンクで 0.857 と 0.582 になり、コミット済みの値（0.859、0.583）より少し下がっただけです。この程度の値の動きでは、どちらの比較でも基準との差は大きく残ります。
- **出題の道筋は変わる**: 9 本のうち 8 本の道筋が途中から変わりました。5 単位はどれも PD で、b が 0 に近い（−0.324〜0.704）問題なので、θ̂ が 0 の近くにある受検の多くで、選ばれる問題の組が少し変わります。

### 限界

- **新しいデータは 1 つの標本だけ**: どの対象でも、新しい回答は ds-007 の標本 2（24 問の検査、147〜153 人）だけから来ています。ds-004 の回答は較正の回答で、新しい情報ではありません。
- **ds-004 の二重の使用**: ds-001 の値は ds-004 から推定されたものなので、a の事前分布の中心と ds-004 の回答は重なっています。b には事前分布を置いていませんが、ds-004 の回答が b̂ を ds-001 の値の側に引き寄せます。
- **選ばれた単位**: 5 単位は、ずれが大きいことで選ばれました。この選び方そのものが、選ばれた単位のずれを大きく見せる側に働きます（平均への回帰）。まとめて推定することで行き過ぎは抑えますが、取り除きはしません。
- **CAT は識別力の高い問題を選びやすい**: a が誤って大きく出ると、その問題が多く使われます。180 の a は上がりましたが、単位の a の上昇は +0.085（42-pd）にとどまります。
- **置き換えた後の O − E は検証ではない**: 推定に使ったデータで見ているので、合って当たり前です。新しい値が別の標本で保たれるかは、まだ分かりません。
- **元の問題の画像**: 回答は元の問題の画像に対するもので、値は元の問題の画像についてのものです。NORYTHIA の描画の問題についての値ではなく、「項目の同等性」の目標には数えません（[呼称の受け入れ基準](../design/iq-readiness.md)）。
- **ほかの 123 問は ds-001 のまま**: ほかの単位のずれは、#49 で「判断できない」だったものを含めて、直していません。ds-007 に出ていない clone（155、179、196、198、239、240、340、342）も ds-001 の値のままです。
- **出典の表示**: `items.v1.json` の `parameterSource` は ds-001 のままです（Q5）。ds-004 と ds-007 も ds-001 と同じ MIT の表示で、出典はこの節と各データの `NOTICE.md` に書いています。

### 作り直し

```bash
npm run gen:reestimate                      # tools/items/reestimated-clones.json を作り直す（E1〜E4 のどれかを満たさなければ失敗）
npm run gen:reestimate -- --check           # 作り直して、コミット済みのファイルと比べるだけ
npm run gen:items                           # 上書きのファイルを読んで items.v1.json などを作り直す
npm run gen:correction                      # correction.v1.json と generation-record.json
npm run gen:norms                           # scale.v1.json
npm run sim:baseline                        # tools/reestimate/fixed-form-baseline.json（錨を外れれば失敗）
npm run sim:baseline -- --check             # 作り直して比べるだけ
npm run sim:correction -- --baseline tools/reestimate/fixed-form-baseline.json
npx vitest run tools/reestimate tools/items
npx vitest run --config vitest.slow.config.ts tools/reestimate
```

- 実装は、方法の定数が `tools/reestimate/rule.ts`、推定が `estimate.ts`、比べる元が `baseline.ts`、コマンドが `cli.ts` と `baseline-cli.ts` です。バンクへの当てはめは `tools/items/override.ts` です。
- 実行時間（手元の 24 コア）: `npm run gen:reestimate` 1.8 秒、`npm run sim:baseline` 約 21 秒（新しいバンクと錨で 10.4 秒ずつ）、`npm run gen:correction` 20.2 秒（`--check` は 21.2 秒）、`npm run sim:correction -- --baseline …` 90.4 秒。

## 実施条件の規則（#16）

監督のない受検での、回答のパターンと再受検の規則です。規則の全体、規則に当たったときの扱い、回答時間の測り方、完了日の記録は [実施条件](../design/administration-conditions.md) にあります。この節には、公開データで数える前に決めたことを書きます。

### 事前に決めた規則

この節と `docs/design/administration-conditions.md` は、公開データ（ds-004、ds-007）で規則に当たる人を一人も数える前に書き、`public/data/model.v1.json` の `conditions`（`dataVersion` 2026.12.02-1）と一緒にコミットしました（2026-12-02）。数えた結果を見て、規則、定数、しきい値の求め方を変えません。数えた結果は、このあとに「公開データでの集計」として、この節のコミットのハッシュを添えて足します。

定数（`model.v1.json` の `conditions`）:

- `rapid` = `{ seconds: 3, count: 4, of: 16 }`
- `unanswered` = `{ count: 4, of: 16 }`
- `samePosition` = `{ maxFalseFlag: 1e-6 }`
- 再受検の期間 `RETAKE_DAYS` = 90 日（`src/config.ts`）

規則（n は版の問題数）:

- **速すぎる回答**: 時間切れでなく、回答時間が `seconds` 秒より短い問題の数が ceil(n × `count` / `of`) 以上。比べ方は「より短い」で、ちょうど 3 秒は数えません。
- **回答の欠け**: 時間切れの問題の数が ceil(n × `count` / `of`) 以上。
- **しきい値**: 16 問で 4、24 問で 6、64 問で 16。12 問なら 3 です。
- **同じ位置の連続**: 画面の同じ位置を続けて選んだ最長の長さが L(n) 以上。L(n) は (n − L + 1) × 4^(1 − L) ≤ `maxFalseFlag` を満たす最小の L で、24 問で 13、64 問で 14 です。
- **再受検**: このブラウザで、終えた日から `RETAKE_DAYS` 日以内（UTC の日の番号の差で 0 以上 `RETAKE_DAYS` 以下）に新しい検査を始めた。

由来:

- 速すぎる回答と回答の欠けは、較正の調査（ds-004）の除外の規則の数（16 問のうち 4 つ、3 秒）です。NORYTHIA の長さには、数ではなく割合をそろえて当てはめます（16 問では元の規則と同じ）。
- 同じ著者の検証調査（ds-007）は、12 問と 24 問の検査にも 4 つという数をそのまま当てています（`reject.csv` の `mars_rapid`、`mars_missing`。ds-007 の `NOTICE.md`）。割合をそろえる規則はこれと違います。
- 同じ位置の連続と再受検は、NORYTHIA が決めた規則です。p = 1e-6 と 90 日は、データから導いた値ではありません。

### 数える前から分かっていたこと

- ds-004 で 16 問のうち 4 つの規則に当たる人数は、「日本の成人を基準にした推定値（#26）」の手順 1 の表にすでにあります。16 問では割合の規則と数の規則が同じなので、ds-004 の集計は新しい情報になりません。
- ds-007 の著者の数の規則（4 つ）に当たる人数は、ds-007 の `NOTICE.md` の表にすでにあります。
- 新しく数えるのは、ds-007 の 2 つの標本に割合の規則（12 問で 3、24 問で 6）を当てた人数だけです。

### 集計のしかた（決めておくこと）

- **コマンド**: `npm run report:conditions`（このコミットにはまだありません）。報告だけのもので、どんな値が出ても規則を変えません。合格や不合格の基準は置きません。
- **対象**: 除外の前の全員です。ds-004 は `data.csv` の全員、ds-007 は 2 つの標本の `reject.csv` に行のある全員です。
- **判定する単位**: 参加者ごとに、その人の試行のすべてで数えます。
- **速すぎる回答**: `rt` が空欄でなく 3 秒より短い試行（#26 の手順 1 と同じ定義）。
- **回答の欠け**: ds-004 は `choice` か `accuracy` が空欄の試行（#26 の手順 1 と同じ定義）、ds-007 は `accuracy` が空欄の試行（`mars_missing` と同じ定義）。
- **示すもの**: データと標本ごとに、速すぎる回答、回答の欠け、どちらかに当たる人数を、割合の規則と数の規則（4 つ）で並べます。数の規則の値は、ds-007 では著者の `reject.csv` の `mars_rapid`・`mars_missing` の列、ds-004 では割合の規則と同じ判定（16 問ではしきい値が同じ）です。
- `rt` はどちらのデータも秒です（ds-004 と ds-007 の `NOTICE.md`）。
- **同じ位置の連続と再受検は数えません**: どちらのデータにも、画面の選択肢の位置と、同じ人の再受検は記録されていません。

### 公開データでの集計

上の規則と集計のしかたは、コミット `c1ba285` で数える前に固定しました。その後に `npm run report:conditions`（`tools/conditions/`）を足して数えた結果です。報告だけのもので、規則、定数、しきい値の求め方は変えていません。

| データ | 人数（除外の前の全員） | 問題数 | 割合の規則のしきい値（速い / 欠け） | 割合の規則: 速い | 割合の規則: 欠け | 割合の規則: どちらか | 数の規則（4）: 速い | 数の規則（4）: 欠け | 数の規則（4）: どちらか |
|---|---|---|---|---|---|---|---|---|---|
| ds-004（較正） | 1,584 | 16 | 4 / 4 | 70 | 8 | 77 | 70 | 8 | 77 |
| ds-007 標本 1 | 347 | 12 | 3 / 3 | 9 | 2 | 11 | 3 | 1 | 4 |
| ds-007 標本 2 | 360 | 24 | 6 / 6 | 9 | 0 | 9 | 21 | 1 | 22 |

- 数の規則の列は、ds-004 では割合の規則と同じ判定（16 問ではしきい値が同じ）、ds-007 では著者の `reject.csv` の `mars_rapid`・`mars_missing` です。ds-007 の値は `NOTICE.md` の表（速すぎる回答 3 と 21、無回答 1 と 1）と一致します。
- ds-004 の速い 70 人と欠け 8 人は、「日本の成人を基準にした推定値（#26）」の手順 1 の値と同じです（数える前から分かっていた値）。どちらかに当たる 77 人は、画面の大きさの除外（7 人）を含まない和集合です。
- 新しく分かったのは ds-007 の割合の規則の値だけです。12 問の標本 1 では、しきい値が 3 に下がるため、数の規則より多くの人（11 人と 4 人）が当たります。24 問の標本 2 では、しきい値が 6 に上がるため、数の規則より少ない人（9 人と 22 人）が当たります。
- 人数は `tools/conditions/report.slow.test.ts`（`npm run test:slow`）で固定しています。数える関数は `tools/conditions/count.test.ts`（`npm test`）で、小さなデータで確かめています。

### 指針の原文の確認

実施条件の資料の対応表のために、次の 2 つの指針の原文を読みました（2026-12-02）。

| 指針 | 読んだもの | 書誌情報の確認 |
|---|---|---|
| ITC, *International Guidelines on Computer-Based and Internet-Delivered Testing* | ITC が公開している 2005 年 7 月の第 1.0 版の PDF（https://www.intestcom.org/files/guideline_computer_based_testing.pdf）。印刷版は *International Journal of Testing* 6(2), 143–171（2006 年）と書かれている | Crossref で DOI 10.1207/s15327574ijt0602_4 の書名・巻・号・ページ・年が一致 |
| ITC and Association of Test Publishers, *Guidelines for Technology-Based Assessment* | ITC が公開している 2022 年の PDF（版の表示は v20221108） | PDF の奥付（発行者、2022 年、ISBN 979-8-88862-517-0、推奨の引用の形）で確認 |

- 2006 年の指針は、技術、質、管理、セキュリティとプライバシーの 4 つの分野に分かれ、受検の監督の形を open・controlled・supervised・managed の 4 つに分けています。登録の要らないインターネットの受検は open mode の例として挙げられています。
- 対応表には、条項の番号と、NORYTHIA の条件との関係だけを書きました。監督のある確認の受検（2006 年の 3d、2022 年の 8.7）と問題の露出を抑えること（2006 年の 3c）は、NORYTHIA では行えないか、行っていないことを表に書いています。
- 2006 年の指針を課題で引いていた Cambridge のページは、別の雑誌の記事でした。このため、書誌情報は Crossref で確かめ直しています。

## 数列の課題（#13）

流動性推理の 2 つ目の課題として、数列の推理の課題 `series` を、図形の課題とは別の検査として足すための方法と条件です（決定 Q1〜Q3）。新しい測定領域としては数えません。

- **問題**: Loe, Sun, Simonfy & Doebler（2018、doi:10.3390/jintelligence6020020、論文は CC BY 4.0）の Table 2 の規則の説明から、自前の生成器で作ります。著者の生成器のコード（`numGen`、GPL-3）は移植しません。
- **採点**: 論文の LLTM の重みから予測した難しさを使います。
- **出すかどうか**: 下の受け入れの条件をシミュレーションで満たしたときだけ出します（決定 Q7）。満たさなければ、課題を登録しません。
- **図形の課題は変えない**: ルート、`public/data/*.json`、保存のキー、保存済みのセッション、`CAT_RULE_VERSION`、補正表、公開している精度の値はそのままです。

この節の「方法」と「事前に決めた条件」は、シミュレーションの値、分散成分、補正表、基準の定数、生成した問題を一つも求める前に書き、`tools/series/rule.ts`・`gen-rule.ts`・`prereg.ts` と ds-008 と一緒にコミットしました（2026-12-03）。方法の版は `series-1`、生成器の仕様の版は `series-gen-1` です。結果を見て、方法、範囲、定数、条件を変えません。

- **すでに見たもの**: 論文の Table 2〜4、6、8 の印刷された値です。モデルごとの LLTM の予測とその bootstrap の SE も含みます。下の「書き写しの確認」は、この値どうしを照らし合わせただけのものです。
- **まだ求めていないもの**: 分散成分、シミュレーションの信頼性・被覆率・偏り、問題数、補正表、基準の定数、生成した問題。

凍結したファイルは `tools/series/rule.ts`、`tools/series/gen-rule.ts`、ds-008 の 5 つの CSV です。`tools/series/prereg.ts` の `frozenFilesHash()` が、この順にファイルごとの「パス、NUL、改行を LF にそろえた本文、NUL」をつなげた 1 つの SHA-256 を求めます。`tools/series/rule.test.ts` が、次の行の値と一致することを確かめます。

凍結したファイルのハッシュ: `831b64653472aa182b50e37a91abbd8b4fad962005ec5ab5e432f65554b3bedd`

計算の変更（#13 の 2 つ目の変更）からは、このハッシュと、この変更のマージコミットを記録のファイルにも書きます。

### 方法

- **元のモデル**: Table 6 の LLTM + ε の列です（`lltm-weights.csv` の `lltm_e`）。容易さの重みは、定数 5.32、AOS 0.37、PS −1.83、CF −2.25、NPCP −3.09、PCP −4.28 で、人の分散は 1.67 です。公開されたモデルのうち、問題ごとの誤差の項を持つのはこれだけです。
- **採点する問題のモデル**: 3〜13 です。較正された問題があるのは、この 11 だけです。1 と 2 は、採点しない練習問題にだけ使います。
- **予測した難しさ**: 問題のモデル m のロジットの難しさを b_m = −(定数 + Σ q_mk·w_k) とします。q は Table 4 の行、w は上の重みです。
- **尺度**: θ は研究の標本で標準化します。σ_p = √1.67 として、どの問題も a = σ_p、b = b_m/σ_p（小数 4 桁）です。`src/core/irt/` の 3PL、[−4, 4] の 81 点の格子、N(0, 1) の事前分布をそのまま使います。
- **当て推量**（決定 Q5-B）: c = 0.25 です。4 択の 1/4 で、仮定です。公開された難しさは「答えを知っている」部分にそのまま当てます。
- **予測の誤差**: 次の 3 つの成分を、シミュレーションの真の難しさに入れます。
  - **単純な分散分析にしない理由**: モデル 3〜13 の Q の行は 8 種類しかなく（6 と 7、9 と 11、12 と 13 が同じ行）、6 つの固定効果がこの行に当てはめられています。モデル間の自由度を 10 とする分散分析では、モデル間の分散を小さく見積もります。
  - **REML の分散成分**: Table 8 の 49 問に Rasch_i = X_i·β + u_model(i) + e_i を当てはめます。X は定数と Q の 5 列（固定効果 6 つ）、u ~ N(0, τ²) は 11 の問題のモデルごと、e ~ N(0, σ_w²) です。
    - REML は当てはめた固定効果を考えに入れるので、τ² に残る自由度は 5 です。
    - 当てはめ直した定数が、Rasch の列と混合モデルの位置の違いを吸収するので、平均を別に引くことはしません。
    - 当てはめ直した β は分散成分にだけ使い、採点には使いません。
    - Rasch の推定の誤差の分散は引きません（控えめな側）。
    - 探し方は入れ子の黄金分割で、外側が τ、内側が σ_w です。範囲と許容誤差は下の「事前に決めた条件」の `REML.*` です。
  - **公開された予測の不確かさ**: Q の行 r ごとに 1 回、v_r ~ N(0, SE_r²) を引きます。SE_r はその行の Table 8 の LLTM + ε の bootstrap の SE（0.27〜0.58）です。同じ行のモデルは同じ値を使います。
    - 行の間は独立に引きます。行の間の相関は公開されておらず、モデルはほぼ飽和しています（パラメータ 6 つに行 8 つ）。
    - すべての行が完全に相関する場合（標準正規の 1 回の値 z で、どの行も v_r = z·SE_r）も実行しますが、報告だけです。
  - **シミュレーションの真の難しさ**: b_m + v_row(m) + u_m + e です。v と u は反復ごとに、e は反復ごとに出した問題ごとに引き直します。採点にはいつも b_m を使います。
- **形式**: 採点するモデルごとに k 問、合わせて n = 11k 問です。順番は k 周で、1 周ごとに 11 のモデルを b_m の小さい順（同じ値はモデルの番号の順）に出します。問題は、モデルごとの 12 問から、セッションのシードで重複なしに選びます。
- **長さの段と上限**（決定 Q7）: k は 2、3、4、5、6 で、n は 22、33、44、55、66 です。最大の 66 問は通常版の 64 問に近い長さです。受検の時間の上限は 90 分です。ほかの長さは試しません。
  - 上限での 1 問あたりの時間は、5 つの段で 245、164、123、98、82 秒です。これは割り当てで、証拠ではありません。論文は所要時間を報告していません。
  - **条件の判定は、上限に届かないことを前提にします**。P1〜P5 は、すべての問題に答えた受検で求めます。
  - **上限の場面（報告だけ）**: 最後の 10% と 25%（切り上げ）の問題を答えなかった誤答として採点し、θ = −2、−1、0、1、2 で各 20,000 回、θ\* の偏りと被覆率を示します。
  - 上限に届いた結果は、どれも約 95% の区間の主張の外として示します（アプリの変更）。
- **補正表**: #38 の方法です（節点は −4〜4 を 0.1 刻み、40,000 回、両側 2.5% の点、外向きの丸め、モンテカルロ誤差の 3 倍を超える単調化の違反で失敗）。3 つの誤差は、どれも各反復の中で引きます。θ\* とその区間は、未知の問題の誤差を平均したうえで、予測の誤差を含みます。
- **検証**: #38 の 23 個の固定の θ で各 20,000 回、θ ~ N(0, 1) で 100,000 回（5,000 回の 20 組）です。
- **シードと salt**: 補正表は 1320181 で salt は `"table:" + k + ":" + r`、検証は 1320182 で salt は `"check:" + scene + ":" + k + ":" + θ + ":" + r`、問題のバンクは 1320183 です。乱数はすべて `rngFor` から取り、正規の値は Box–Muller で作ります。
- **基準**（決定 Q4-B）: 研究の標本は、作り方からこの尺度で平均 0、標準偏差 1 です。平均 100、標準偏差 15 の尺度で示し、表示の上限と下限は z = ±3 です。この課題では、日本の成人の基準にもとづく値と、判断の見込み幅は使いません。
  - meanSe = √(1/570 + (S/σ_p)²) です。S は、採点する 11 のモデルの bootstrap の SE（`lltm_e_bootstrap_se`）の二乗平均の平方根です（形式の中でどのモデルも同じ重みなので）。
  - これは予測の誤差を、標本の位置の 1 つの共通のずれとして扱うもので、相関が分からないときの上の側です。
  - θ の区間にすでに入っている v と重なります。この重なりは意図したもので、100/15 の区間は広い側に誤ります。
  - sdRelSe = 1/√(2·570)、corr = 0 です。人の分散の SE は公開されていないので、限界として書きます。

### 事前に決めた条件

値を求める前に決め、結果を見て変えないことにした条件です。

定数（`tools/series/rule.ts`。数の並びはカンマで区切る）:

- `SOURCE.MODEL` = lltm_e
- `SOURCE.CONSTANT` = 5.32
- `SOURCE.AOS` = 0.37
- `SOURCE.PS` = -1.83
- `SOURCE.CF` = -2.25
- `SOURCE.NPCP` = -3.09
- `SOURCE.PCP` = -4.28
- `SOURCE.PERSON_VARIANCE` = 1.67
- `SCALE.B_DECIMALS` = 4
- `SCALE.GUESSING` = 0.25
- `SCALE.GRID_MIN` = -4
- `SCALE.GRID_MAX` = 4
- `SCALE.GRID_POINTS` = 81
- `SCALE.PRIOR_MEAN` = 0
- `SCALE.PRIOR_SD` = 1
- `REML.TAU_MIN` = 0
- `REML.TAU_MAX` = 3
- `REML.SIGMA_W_MIN` = 0.05
- `REML.SIGMA_W_MAX` = 3
- `REML.TAU_TOL` = 1e-7
- `REML.SIGMA_W_TOL` = 1e-9
- `REML.GRID_TAU` = 61
- `REML.GRID_SIGMA_W` = 60
- `REML.GRID_TOL` = 1e-9
- `REML.BOUND_MARGIN` = 1e-3
- `REML.DECIMALS` = 4
- `PREDICTION.ALT_ITEM_SD` = 1.01
- `FORM.LADDER` = 2, 3, 4, 5, 6
- `FORM.BANK_PER_MODEL` = 12
- `FORM.CAP_MINUTES` = 90
- `CAP_SCENARIO.UNANSWERED_SHARES` = 0.1, 0.25
- `CAP_SCENARIO.THETA` = -2, -1, 0, 1, 2
- `CAP_SCENARIO.REPLICATIONS` = 20000
- `CORRECTION.NODE_MIN` = -4
- `CORRECTION.NODE_MAX` = 4
- `CORRECTION.NODE_STEP` = 0.1
- `CORRECTION.REPLICATIONS` = 40000
- `CORRECTION.TAIL` = 0.025
- `CORRECTION.MONOTONE_SE_LIMIT` = 3
- `VALIDATION.FIXED_THETA` = -4, -3.95, -3.5, -3.33, -3, -2.5, -2, -1.15, -1, -0.5, 0, 0.05, 0.5, 1, 1.5, 2, 2.25, 2.5, 2.75, 3, 3.5, 3.95, 4
- `VALIDATION.FIXED_REPLICATIONS` = 20000
- `VALIDATION.MARGINAL_REPLICATIONS` = 100000
- `VALIDATION.BATCHES` = 20
- `SEEDS.TABLE` = 1320181
- `SEEDS.VALIDATION` = 1320182
- `SEEDS.BANK` = 1320183
- `NORM.SAMPLE_N` = 570
- `NORM.MEAN` = 0
- `NORM.SD` = 1
- `NORM.SCALE_MEAN` = 100
- `NORM.SCALE_SD` = 15
- `NORM.DISPLAY_Z` = 3
- `NORM.CORR` = 0
- `NORM.ALLOWANCE` = 0
- `D1.ITEM_ROWS` = 49
- `D1.ITEMS_PER_MODEL` = 5, 3, 5, 4, 5, 4, 5, 5, 5, 3, 5
- `D1.Q_ROWS` = 13
- `D1.DISTINCT_SCORED_Q_ROWS` = 8
- `D2_TOLERANCE` = 0.02
- `CRITERIA.P1_RELIABILITY` = 0.809
- `CRITERIA.P2_COVERAGE` = 0.9443
- `CRITERIA.P3_CENTRAL_THETA` = -1, 0, 1
- `CRITERIA.P3_MEAN_BIAS` = 0.1
- `CRITERIA.P3_MEDIAN_BIAS` = 0.05
- `CRITERIA.P3_EDGE_THETA` = -2, 2
- `CRITERIA.P4_SD_FACTOR` = 4
- `CRITERIA.P5_OPEN_SHARE` = 0.96
- `CRITERIA.P5_BOUND_SHARE_MIN` = 0.015
- `CRITERIA.P5_BOUND_SHARE_MAX` = 0.985
- `CRITERIA.NARROW_SE_FACTOR` = 3

生成器の定数（`tools/series/gen-rule.ts`。`a..b` は a から b までの範囲で、両端を含みます。`a, b` は並べた値です）:

- `COMMON.TERM_MIN` = 1
- `COMMON.TERM_MAX` = 9999
- `BANK.PER_MODEL` = 12
- `BANK.PRACTICE_PER_MODEL` = 1
- `BANK.OPTIONS` = 4
- `BANK.POSITION_REPEATS` = 3
- `AMBIGUITY.EXTRA_TERMS` = 2
- `AMBIGUITY.GENERATOR_FAMILIES` = 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13
- `AMBIGUITY.STEP_MAX` = 1000
- `AMBIGUITY.INCREMENT_MAX` = 50
- `AMBIGUITY.PAIR_DIFFERENCE_MAX` = 100
- `AMBIGUITY.POLYNOMIAL_DEGREES` = 0, 1, 2, 3
- `AMBIGUITY.PERIODS` = 2, 3
- `AMBIGUITY.RATIO` = 2..10
- `AMBIGUITY.RECURRENCE_P` = -5..5
- `AMBIGUITY.RECURRENCE_Q` = -5..5
- `AMBIGUITY.RECURRENCE_R` = -20..20
- `AMBIGUITY.FREE_PARAMETERS.constant-step` = 2
- `AMBIGUITY.FREE_PARAMETERS.two-clusters` = 2
- `AMBIGUITY.FREE_PARAMETERS.one-operation` = 2
- `AMBIGUITY.FREE_PARAMETERS.arithmetic-differences` = 3
- `AMBIGUITY.FREE_PARAMETERS.add-then-multiply` = 3
- `AMBIGUITY.FREE_PARAMETERS.pairs` = 4
- `AMBIGUITY.FREE_PARAMETERS.two-term-sum` = 2
- `AMBIGUITY.FREE_PARAMETERS.alternating` = 3
- `AMBIGUITY.FREE_PARAMETERS.pattern-s1-s2-s2` = 4
- `AMBIGUITY.FREE_PARAMETERS.pattern-s1-pair-partner` = 6
- `AMBIGUITY.FREE_PARAMETERS.polynomial` = degree+1
- `AMBIGUITY.FREE_PARAMETERS.recurrence` = 5
- `WRONG_OPTIONS.PRIORITY` = previous-difference, other-subsequence-rule, key-plus-minus-last-coefficient, key-plus-minus-1, key-plus-minus-10
- `WRONG_OPTIONS.OTHER_SUBSEQUENCE_MODELS` = 4, 5, 10, 12, 13
- `WRONG_OPTIONS.TWO_BLANK_ORDER` = first-wrong, second-wrong, both-wrong

パラメータの範囲（`MODELS.<モデル>.<項目>`。下の表の数値のうち、最小値と最大値、または値の一覧で書いたもの。表示 / 空欄の数は表で確かめる）:

- `MODELS.1.step` = 1, 10, 100
- `MODELS.1.startMultiple` = 1..9
- `MODELS.2.value` = 1..99
- `MODELS.2.clusterSize` = 3
- `MODELS.3.difference` = 2..12
- `MODELS.3.ratio` = 2, 3
- `MODELS.3.anchor` = 1..20
- `MODELS.6.firstDifference` = 1..6
- `MODELS.6.increment` = 1..4
- `MODELS.6.start` = 1..10
- `MODELS.7.p` = 1..4
- `MODELS.7.q` = 2, 3
- `MODELS.7.start` = 1..5
- `MODELS.8.difference` = 2..9
- `MODELS.8.pairStart` = 1..300
- `MODELS.9.seed` = 1..9
- `MODELS.11.difference` = 2..9
- `MODELS.11.ratio` = 2, 3
- `MODELS.11.start` = 1..6
- `MODELS.12.s1Step` = 1..3
- `MODELS.12.s1Start` = 1
- `MODELS.12.s2Step` = 5..30
- `MODELS.13.s1Step` = 1..3
- `MODELS.13.s1Start` = 1
- `MODELS.13.difference` = 2..9
- `MODELS.13.pairStart` = 10..300

**受け入れの条件**（長さの段は、P の条件をすべて満たしたときだけ通ります。通った段のうち、いちばん小さい k を出します）:

| 記号 | 条件 | しきい値 |
| --- | --- | --- |
| D1 | ds-008 の表が公開された形を持つ | 問題の行が 49。モデル 3〜13 の問題の数が 5、3、5、4、5、4、5、5、5、3、5。Q 行列の行が 13。モデル 3〜13 の Q の行が 8 種類 |
| D2 | Table 4 と Table 6 からの予測が、どの行でも Table 8 の印刷された列と合う | LLTM と LLTM + ε の両方の列で、差が 0.02 以内 |
| D3 | REML の当てはめが使える | σ_w が範囲の両端から、τ が上端 3 から、どちらも `REML.BOUND_MARGIN` より離れている（τ = 0 は認め、そのことを報告する）。最適な値が、確かめの格子（τ は 0〜3 の 61 点、σ_w は 0.05〜3 の 60 点、両端を含む）の最大から `REML.GRID_TOL` を引いた値以上 |
| P1 | 予測の誤差を含めた θ\* の信頼性（誤差分散の形） | 点推定が 0.809 以上 |
| P2 | どの固定の θ でも被覆率 | 0.9443 以上（#38 の式で N = 20,000、R = 40,000） |
| P3 | θ\* の偏り | θ = −1、0、1 で平均の偏りの絶対値が 0.10 以下、中央値の偏りの絶対値が 0.05 以下。θ = ±2 で θ\* の平均の偏りの絶対値が、同じ実行の EAP の偏りの絶対値より小さい |
| P4 | 節点での表の正しさ | 検証の平均との差が 4·sd/√N 以下 |
| P5 | θ = ±4 の端 | 同じ側が開く割合が 0.96 以上。θ\* が表の端に当たる割合が 0.015 以上 0.985 以下 |

- **由来**: P3 と P5 は、#38 の短縮版の条件をそのまま使ったものです。#38 の被覆率の上限（0.995）は条件にせず、報告だけにします。予測の誤差は区間を正当に広げるためです。
- **P1 は決定 Q7 のとおり**: 100,000 回の点推定が 0.809 以上であることだけを求め、余裕は足しません。
- **SE は報告だけ**: 20 組の推定値の標準偏差を √20 で割ったものです。どの組も、人、回答、3 つの誤差をすべて引き直します。
- **僅差で通ったとき**: 点推定は通っても、点推定 − 3·SE が 0.809 に届かないときは、記録に `narrowPass` を立て、この節にそう書きます。進めるかどうかは、計算の変更のレビューで所有者が決めます。

**満たさないとき**:

- D1〜D3: ツールは何も書かずに止まります。直してよいのは、元の論文と比べて書き写しの誤りだと示せたものだけです。
- どの段も通らない: 結果を「満たさない」として、この節と技術資料に書きます。`series` は登録せず、アプリの変更は作りません。#13 に結果を書きます。下限、長さの段、上限、誤差のモデル、c は変えません。

**報告だけ（条件には入れない）**: 問題の誤差がない場合、SD 1.01 の独立の誤差を u と e の代わりに入れた場合、v が完全に相関する場合の信頼性。τ のプロファイルの上限での信頼性。EAP の信頼性、二乗相関、RMSE。どの段の値も。当てはめ直した β と公開された重みの並び。上限の場面。

**生成器の仕様**（`tools/series/gen-rule.ts`）:

- **共通**: 示す項と答えは、どれも 1〜9999 の整数です。空欄は最後の 1 項か 2 項です。示す並びが同じ問題を 2 つ作りません。Table 2 の例の問題と同じ問題は作りません。
- **バンクの大きさ**: 採点するモデルごとに 12 問、合わせて 132 問です。練習問題はモデル 1 と 2 から 1 問ずつです。
- **選び方**: モデルごとに、パラメータの範囲をすべて並べ、`rngFor(1320183, "domain:" + モデルの番号)` で並べ替え、すべての確かめを通った最初の 12 個を取ります。12 個に届かなければ、生成器は止まります（G1）。範囲は広げません。
- **パラメータの範囲**: 「部分列」は、交互に並ぶ 2 つの列のそれぞれです。モデル 1 の部分列は一定の刻みで、始まりは刻みの 1〜9 倍です。モデル 3 の部分列は 1 つの演算で、係数は一定です。「+」と「×」は最初の項が 1〜20、「−」と「÷」は最後の項（その部分列の答え）が 1〜20 で、どの項も範囲に収まります。

| モデル | 規則 | パラメータ | 表示 / 空欄 |
| --- | --- | --- | --- |
| 1 | 一定の刻み（練習） | 刻みは 1、10、100。始まりは刻みの 1〜9 倍 | 4 / 1 |
| 2 | 同じ数 3 つの組が 2 つ（練習） | 1〜99 の異なる 2 つの値 v1、v2。並びは v1 v1 v1 v2 v2（v2） | 5 / 1 |
| 3 | 1 つの演算、係数は一定 | +d か −d で d は 2〜12、×r か ÷r で r は 2 か 3。+ と × は最初の項が 1〜20、− と ÷ は最後の項が 1〜20 | 5 / 1 |
| 4 | モデル 1 の列 2 つを交互に | 刻みはそれぞれ 1、10、100。2 つの列は刻みか始まりが違う | 6 / 2 |
| 5 | 交互の 2 つの列、少なくとも 1 つはモデル 3 | もう 1 つはモデル 1 かモデル 3。どちらを先にするかは両方。2 つの列は同じでない | 6 / 2 |
| 6 | 差が等差の列 | 最初の差は 1〜6、差の増え方は 1〜4、始まりは 1〜10 | 5 / 1 |
| 7 | x → (x + p)·q | p は 1〜4、q は 2 か 3、始まりは 1〜5 | 5 / 1 |
| 8 | 関係のない 3 つの組、組の中の差は 1 つ | 差は 2〜9。組の始まりは 1〜300 の異なる値で、示す順に等差でも等比でもない | 5 / 1 |
| 9 | どの項も前の 2 項の和 | 最初の 2 項はそれぞれ 1〜9 | 6 / 1 |
| 10 | 交互の 2 つの列、1 つはモデル 6 | もう 1 つはモデル 1 か、足し算・引き算のモデル 3。どちらを先にするかは両方。2 つの列は同じでない | 8 / 2 |
| 11 | +d と ×r を交互に | d は 2〜9、r は 2 か 3、始まりは 1〜6。最初は +d | 6 / 2 |
| 12 | S1、S2、S2 の繰り返し | S1 は 1 から始まり刻みは 1〜3。S2 は刻みが 5〜30 で、始まりは刻みと同じ値 | 8 / 2 |
| 13 | S1、組、組の相手の繰り返し | S1 は 1 から始まり刻みは 1〜3。組の中の差は 2〜9。組の始まりはモデル 8 と同じ条件で 10〜300 | 8 / 2 |

- **特徴の決め方**（Q 行列との照らし合わせ用）: 規則のオブジェクトだけから決めます。AOS は、どの項も前の項で決まる 1 つのまとまった列。PS は、交互に並ぶ部分列。CF は、組（2 つ組、3 つ組、または前の 2 項からの連鎖）。NPCP は、係数が一定の算術の演算。PCP は、変わっていく係数か、続けて組み合わせた演算です。
- **あいまいさの確かめ**: 下のどれかの族が示した項のすべてに当てはまり、答えと違う続きを出すとき、その候補を捨てます。当てはまりとみなすのは、示す項の数が、その族の自由なパラメータの数（始まりの値を含む）より 2 以上多いときだけです。周期で分けるときは、部分列ごとに同じ規則を当てます。
  - モデル 1〜13 の生成器のすべての族。範囲は広げて、足す係数は ±1000 まで、掛ける係数は 2〜10、差の増え方は ±50 まで、組の中の差は ±100 までです。
  - 項の番号の 0〜3 次の多項式。
  - 2 次の線形の漸化式 x_n = p·x_{n−1} + q·x_{n−2} + r（p と q は −5〜5、r は −20〜20）。
  - 多項式と漸化式を、周期 2 と周期 3 の部分列のそれぞれに当てたもの。
- **誤答の選択肢**: 次の優先の順で、条件に合う値のうち最初の 3 つの異なる値を使います。条件は、1〜9999 の整数で、答えでないことです。2 つ目の空欄の候補は、示す項と 1 つ目の空欄の答えから求めます。
  1. 直前の差をそのまま続ける。
  2. もう一方の部分列の規則を当てる（Table 4 で PS が 1 のモデル 4、5、10、12、13 だけ）。
  3. 答えに最後の刻みの係数を足し、次に引く。
  4. 答え ± 1。
  5. 答え ± 10。
  - 空欄が 2 つの問題では、誤答の 3 つの組は、1 つ目だけが違う、2 つ目だけが違う、両方が違う、の順です。違う空欄には、その空欄の最初の候補を入れます。
- **正答の位置**: 4 つの位置のそれぞれを、モデルごとに 3 回ずつ使います。割り当ては `rngFor(1320183, "position:" + モデルの番号)` の並べ替えで決めます。

**計画書に書いていなかったので、この節で決めたこと**（どれも生成器の仕様で、条件の判定には入りません）:

- モデル 3 の「−」と「÷」の「範囲に収まるように選ぶ」を、最後の項が 1〜20 と決めました（「+」と「×」の最初の項の範囲を逆向きにしたもの）。
- モデル 5 と 10 の部分列の長さ（示す項の半分と空欄 1 つ）、どちらを先にするかを両方とすること、2 つの部分列が同じでないこと。モデル 4 の「違う」の条件にそろえました。
- モデル 11 は +d から始めます（Table 2 の例のとおり）。
- モデル 12 と 13 の S1 は 1 から始め、モデル 12 の S2 は刻みと同じ値から始めます（Table 2 の例のとおり）。
- あいまいさの確かめの「自由なパラメータ」には始まりの値を含め、族ごとの数を `AMBIGUITY.FREE_PARAMETERS` に書きました。
- 並べ替えの salt（`"domain:"`、`"position:"`）と、練習問題をモデル 1 と 2 から 1 問ずつ選ぶこと。

### 書き写しの確認

ds-008 の CSV は、論文の XML から `tools/series/extract.ts` で書き写したものです（ds-008 の `NOTICE.md`）。D1 と D2 は印刷された値どうしの照らし合わせで、結果ではありません。`tools/series/dataset.test.ts` で確かめます。

- **D1**: 満たします。Table 8 の問題は 49 問、モデル 3〜13 の数は 5、3、5、4、5、4、5、5、5、3、5、Q 行列は 13 行、モデル 3〜13 の Q の行は 8 種類です。
- **D2**: 満たします。Table 4 と Table 6 から計算した b_m と Table 8 の印刷された値の差は、どちらの列でも 0.01 以内です（重みの丸めによる差です）。
- **Table 3 の合計**: 性別と国籍の人数は、どちらの形式でも形式の人数（396 と 174）に合います。学歴は、形式 B では 174 に合いますが、形式 A では 386 で、10 人足りません。印刷のままにしています。使うのは標本の大きさ（570）、米国の割合、女性の割合で、学歴は使いません。
- **論文の手順**（本文による）: 問題のモデルごとに 5 問を選んで 55 問とし、2 つの形式（形式 A 30 問、形式 B 35 問。モデル 3 と 8 は両方の共通の問題）に分けました。Table 8 は 49 問です。時間の制限はなく、前の問題には戻れません。答え方（入力か選択肢か）は書かれていません。参加者は TurkPrime で集めたオンラインの 570 人で、年齢は報告されていません。

### 結果

上の「方法」と「事前に決めた条件」と凍結したファイルは、事前の登録のマージコミット 13dc7d6（2026-12-03）のまま変えていません。`git diff 13dc7d6 -- <凍結したファイル>` は空で、凍結したファイルのハッシュは上の行の値のままです。計算のコード（`tools/series/` と `src/core/series/`）は、全体の実行の前に書いて小さな実行のテストを通し、全体の結果を見てからは計算の手順を変えていません。あとから直したのは、テストと資料のほかは、値を変えない守りだけです（`countEap` が問題数と合わない正答の数を拒むこと、有限でない値を記録に `null` で書くこと、スレッドが仕事の途中で止まったときに失敗すること、コマンドの引数と記録の書き出しを `run.ts` に分けたこと）。値は `npm run sim:series` を 1 回実行して求めました（Node v26.7.0）。直したあとも、`npm run sim:series -- --check` で作り直すと記録と一致します。正は `tools/series/design-record.json` で、この節の値はそれを丸めたものです。

- **D1〜D3**: すべて満たしました。D2 の差の最大は 0.010 です。
- **REML**（ロジット）: τ = 0.6110、σ_w = 1.0263（小数 4 桁に丸め、シミュレーションはこの値を使う）。REML の対数尤度は −31.3331 で、確かめの格子の最大（−31.3528）より大きく、τ は 0 ではありません。
- **τ のプロファイルの上限**（報告だけ。95% のプロファイル尤度区間の上端）: 1.6089 で、探す範囲の上端には届いていません。
- **単純な分散分析の τ**（報告だけ。モデル間の自由度を 10 としたもの）: 0.2776 で、REML の値の半分以下です。「単純な分散分析にしない理由」のとおり、小さく出ます。
- **当てはめ直した重み**（報告だけ。容易さの向きにそろえたもの。採点には使わない）: 定数 5.22、AOS 0.33、PS −2.01、CF −2.38、NPCP −3.32、PCP −4.53 で、公開された重み（5.32、0.37、−1.83、−2.25、−3.09、−4.28）と同じ向きと大きさです。
- **形式**: 1 周の順番はモデル 4、3、6、7、5、9、11、8、10、12、13 です。θ の尺度での b は −2.7006（モデル 4）〜 1.4316（モデル 12 と 13）で、a はどれも 1.2923 です。
- **基準の定数**: S = 0.3618、meanSe = 0.2831、sdRelSe = 0.0296 です。どの段も通らなかったので、基準のファイルは作りません。

長さの段ごとの値（θ ~ N(0, 1)、各段 100,000 回。SE は 5,000 回の 20 組から。信頼性はどれも誤差分散の形）:

| k | 問題数 | θ* の信頼性 | SE（20 組） | 信頼性 + 3·SE | EAP の信頼性 | θ* の二乗相関 | θ* の RMSE | EAP の RMSE | 周辺の被覆率 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2 | 22 | 0.4581 | 0.0028 | 0.4666 | 0.6748 | 0.6700 | 0.7405 | 0.5737 | 0.9617 |
| 3 | 33 | 0.6364 | 0.0026 | 0.6442 | 0.7463 | 0.7456 | 0.6027 | 0.5034 | 0.9624 |
| 4 | 44 | 0.7205 | 0.0025 | 0.7279 | 0.7888 | 0.7896 | 0.5284 | 0.4593 | 0.9597 |
| 5 | 55 | 0.7722 | 0.0014 | 0.7762 | 0.8169 | 0.8191 | 0.4776 | 0.4282 | 0.9606 |
| 6 | 66 | 0.8046 | 0.0012 | 0.8081 | 0.8366 | 0.8401 | 0.4412 | 0.4035 | 0.9622 |

報告だけの θ\* の信頼性（同じ段の補正表で補正し、真の難しさの誤差だけを替えたもの。各 100,000 回、括弧の中は SE）:

| k | 問題の誤差なし | SD 1.01 の独立の誤差 | v が完全に相関 | τ のプロファイルの上限 |
| --- | --- | --- | --- | --- |
| 2 | 0.4898（0.0030） | 0.4685（0.0037） | 0.3724（0.0038） | 0.3229（0.0041） |
| 3 | 0.6668（0.0020） | 0.6563（0.0024） | 0.5652（0.0030） | 0.4983（0.0029） |
| 4 | 0.7522（0.0011） | 0.7468（0.0014） | 0.6537（0.0017） | 0.5842（0.0031） |
| 5 | 0.7971（0.0013） | 0.7969（0.0014） | 0.7062（0.0013） | 0.6311（0.0030） |
| 6 | 0.8309（0.0011） | 0.8293（0.0011） | 0.7386（0.0013） | 0.6576（0.0024） |

上限の場面（報告だけ。最後の問題を答えなかった誤答とし、すべて答えたときの補正表で採点したもの。各 20,000 回。θ\* の平均の偏り、括弧の中は被覆率）:

| k | 答えない問題 | θ = −2 | θ = −1 | θ = 0 | θ = 1 | θ = 2 |
| --- | --- | --- | --- | --- | --- | --- |
| 2 | 3（10%） | −0.208（0.968） | −0.193（0.975） | −0.257（0.972） | −0.498（0.951） | −0.958（0.876） |
| 2 | 6（25%） | −0.514（0.967） | −0.595（0.953） | −0.842（0.886） | −1.298（0.576） | −1.964（0.000） |
| 3 | 4（10%） | −0.196（0.970） | −0.186（0.976） | −0.289（0.966） | −0.526（0.929） | −0.964（0.772） |
| 3 | 9（25%） | −0.721（0.939） | −0.845（0.885） | −1.119（0.607） | −1.572（0.073） | −2.210（0.000） |
| 4 | 5（10%） | −0.206（0.970） | −0.215（0.970） | −0.328（0.955） | −0.573（0.887） | −0.983（0.635） |
| 4 | 11（25%） | −1.090（0.831） | −1.153（0.630） | −1.327（0.254） | −1.676（0.010） | −2.233（0.000） |
| 5 | 6（10%） | −0.187（0.971） | −0.220（0.966） | −0.348（0.948） | −0.590（0.853） | −0.986（0.532） |
| 5 | 14（25%） | −0.888（0.870） | −0.927（0.710） | −1.105（0.363） | −1.474（0.016） | −2.058（0.000） |
| 6 | 7（10%） | −0.204（0.972） | −0.238（0.968） | −0.370（0.932） | −0.605（0.820） | −0.993（0.432） |
| 6 | 17（25%） | −0.821（0.872） | −0.903（0.678） | −1.117（0.258） | −1.521（0.001） | −2.120（0.000） |

### 基準との照合

- **P1**: どの段も満たしません。θ\* の信頼性は k = 2〜6 で 0.4581、0.6364、0.7205、0.7722、0.8046 で、下限 0.809 に届きません。いちばん長い k = 6（66 問）でも、信頼性 + 3·SE が 0.8081 で、モンテカルロの誤差では説明できない差です。
- **P2**: どの段も満たします。固定の θ での被覆率の最小は、k = 2〜6 で 0.9534（θ = −3.33）、0.9532（θ = −3.95）、0.9550（θ = −3.33）、0.9530（θ = −3.95）、0.9552（θ = −3.95）で、下限 0.9443 を上回ります。±4 を除く θ での最大は 0.9832〜0.9852 です（#38 の上限 0.995 は報告だけ）。
- **P3**: どの段も満たします。θ = −1 / 0 / 1 での θ\* の平均の偏りは、k = 2 で −0.0466 / −0.0025 / 0.0415、k = 6 で −0.0077 / −0.0002 / −0.0019 で、中央値の偏りの絶対値はどの段も 0.0170 以下です。θ = −2 / 2 での θ\* の偏りの絶対値は、k = 2 で 0.122 / 0.132（EAP 0.619 / 0.728）、k = 6 で 0.044 / 0.035（EAP 0.308 / 0.449）です。
- **P4**: どの段も満たします。表の平均と検証の平均の差の、許す幅（4·sd/√N）に対する比の最大は 0.43〜0.68 です。
- **P5**: どの段も満たします。θ = −4 で下が開く割合は 0.9736〜0.9770、θ = 4 で上が開く割合は 0.9731〜0.9795、θ\* が表の端に当たる割合は 0.4248〜0.7422 です。
- **単調化**: どの段の 3 つの曲線も違反 0 で、直した節点はありません。

**判定: 満たさない**。P1 を満たす段がないので、どの段も通りません。記録は `outcome` が `"missed"`、選んだ k はなし、`narrowPass` は偽で、補正表は記録に入れていません。事前に決めたとおり、`series` は登録せず、アプリの変更は作らず、#13 に結果を書きます。下限、長さの段、上限、誤差のモデル、c は変えません。

### 読み方

- **長くしても届かない分は、問題の数で減らない誤差**: 問題ごとの誤差 e は、問題数を増やすと平均されて効かなくなります。報告だけの「SD 1.01 の独立の誤差」が「問題の誤差なし」とほぼ同じ値になるのは、このためです。一方、行ごとの v とモデルごとの u は、同じ受検の中の同じモデルの問題すべてに同じ向きに効くので、問題数を増やしても減りません。k = 6 で「問題の誤差なし」の 0.8309 と、条件の値の 0.8046 の差が、この部分です。
- **仮定に敏感**: v が完全に相関するとき（0.7386）や、τ がプロファイルの上限のとき（0.6576）は、さらに低くなります。τ は 5 の自由度にもとづくので幅が広く、この差は上の 0.0044 の不足より大きい値です。
- **問題の誤差がなくても、届くのは k = 6 だけ**: 報告だけの「問題の誤差なし」は k = 5 で 0.7971、k = 6 で 0.8309 です。問題の難しさが θ の尺度で −2.70〜1.43 にあり、4 択の当て推量（c = 0.25）もあるので、問題あたりの情報が少なめです。
- **θ\* の信頼性は EAP より低い**: 補正は EAP の縮みを戻すので、θ\* の偏りは小さくなりますが、ばらつきは大きくなります。P1 は、結果に示す θ\* について事前に決めた条件です。
- **区間と偏りの条件は満たす**: 補正表は、予測の誤差を平均したうえで、どの長さでも区間の被覆率と偏りの条件を満たしました。届かなかったのは、精度の下限だけです。
- **上限の場面**: 最後の 25% を答えないと、どの段でも θ = 1 と 2 で大きく下に偏り、被覆率も大きく下がります。上限に届いた結果を目安として示すという方法（事前に決めた方法の「上限」）は、この大きさの偏りがあるためです。今回は課題を出さないので、使いません。

### 限界

- **誤差のモデルは仮定**: 3 つの誤差の成分、行の間の独立、Rasch の推定の誤差の分散を引かないこと、人の分布が正規であることは、事前に決めた仮定です。ほかの仮定なら違う値になります。結果を見てから仮定を替えて条件を満たそうとはしません。
- **当て推量の値も仮定**: c = 0.25 は 4 択の 1/4 です。論文は答え方を書いておらず、公開された難しさに当て推量の分が入っているかは分かりません（「当て推量」）。
- **生成器はまだない**: 判定は、どの問題も問題のモデルの予測した難しさに誤差を足したものとして扱いました。自前の生成器で作る問題が、論文の問題と同じ難しさの分布を持つかは確かめていません（条件を満たさなかったので、作りません）。
- **論文の標本**: τ と σ_w は Table 8 の 49 問（オンラインの 570 人、年齢は報告なし）から求めたもので、ほかの標本で同じ値になるかは分かりません。

### 作り直し

```bash
npm run sim:series                 # D1〜D3、REML、すべての段、検証を求め直し、tools/series/design-record.json を書く
npm run sim:series -- --check      # 求め直して、コミット済みの記録と比べるだけ（書き出さない）
npm run sim:series -- --workers 4  # スレッドの数を指定する（既定は使えるコアの数。結果は変わらない）
npx vitest run tools/series src/core/series
```

- どちらの形も、最初に事前の登録の固定を確かめます。凍結したファイルのハッシュが記録とこの節の行に一致し、`git diff --quiet 13dc7d6961b27045b5d55088971f327095a11f1f -- <凍結したファイル>` が空でなければ、何も求めずに失敗します。そのコミットのない浅い clone では失敗するので、CI は履歴をすべて取ってから実行します。
- 実装は、方法の定数が `tools/series/rule.ts`、難しさと基準の定数が `difficulty.ts`、REML が `reml.ts`、シミュレーションが `simulate.ts`（スレッドは `tasks.ts` と `worker.ts`）、条件の判定が `criteria.ts`、全体と記録が `design.ts`、固定の確かめが `lock.ts`、コマンドが `cli.ts`（引数、固定の確かめ、記録の書き出しと比べ方は `run.ts`）です。出題の形と採点は `src/core/series/`（`form.ts`、`score.ts`、`hash.ts`）にあり、アプリには登録も import もしていません。
- 実行時間（手元の 24 コア）: シミュレーションの部分は 12.4 秒です。`--check --workers 4` では 27.1 秒でした。

## 対称スパン課題のパラメータ推定（#13）

作業記憶（Gwm）の課題として、対称スパン課題（4 × 4 の格子の赤い四角の位置を順番どおりに覚えながら、8 × 8 の白黒のパターンが左右対称かを判断する課題）を、図形の課題とは別の検査として足します（#13）。項目パラメータは、Wereszczyński et al. (2025)（doi:10.1016/j.dib.2025.111923）が記述した RODBUK のデータセット（doi:10.57903/UJ/JXOPW3、CC0 1.0）のオンラインの実施から、NORYTHIA が推定し直します。データは ds-009 の `symspan-trials.csv`（生データの書庫から `tools/symmetry-span/extract.ts` で抜き出したもの）です。

この節の「方法」と「事前に決めた条件」は、試行のデータから得点のパラメータ、度数、平均、適合の統計量、信頼性、相関、表のどれも計算する前に書き、`tools/symmetry-span/rule.ts`・`src/core/symmetry-span/acceptance.ts`・`symspan-trials.csv` と一緒に置きました（2026-12-04）。それまでにデータから読んだのは、下の「ファイルの形から決めたこと」と「値を求める前に見えていたこと」に書いたものだけです。`tools/symmetry-span/prereg.test.ts` が `rule.ts`・`acceptance.ts`・`symspan-trials.csv`・「事前に決めた条件」の節の SHA-256 を固定し、`rule.test.ts` が下の定数と `rule.ts` の値が一致することを確かめます。結果を見て、方法、条件、定数を変えません。

マージの前に所有者が確かめること:

- **基準集団の定義**: 基準は「オンラインの実施で選んだ 534 人」として定義し、そう書きます。ポーランドの若い成人全体ではなく、見込み幅は 0 です（下の「方法」）。
- **ライセンスの文**: CC0 1.0 は、取得元の記録と DataCite の記録の両方で確かめ、表示と CC0 1.0 の全文を ds-009 の `NOTICE.md` に写しました。
- **四角の提示の時間**: 計画では、論文かスクリプトの公開の説明に時間が書かれていなければ 1,000 ms としていました。論文には書かれていませんが、生データの本番の `show_square` の行はどれも 650 ms なので、650 ms にしました（下の「ファイルの形から決めたこと」）。

### 元の手順の確認

論文の本文（PubMed Central の版 PMC12337015 の写し。CC BY。リポジトリには置かない）で確かめたことです。論文の文は写さず、NORYTHIA の言葉で書きます。

| 事実 | 論文の箇所 |
| --- | --- |
| オンラインの標本は 566 人（女性 406、男性 138、「その他」13、答えなかった人 9）。年齢は 18〜40 歳、平均 22.01、標準偏差 3.72 | 4.1 Participants |
| オンラインの参加者は Facebook、大学の告知、ちらしで集めた | 4.1 Participants と Specifications Table |
| オンラインの実施は 2023-05-05 から 2023-12-06、実験室は 2024-02-23 から 2024-06-03 | Specifications Table |
| 実施は Inquisit Web（仕様の表は版 7.1、参考文献は Inquisit Web 6 と書く） | Specifications Table と 4.2、参考文献 11 |
| 実験室には 226 人を招き、207 人が 2 回とも終えた。オンラインの 2 課題の z 得点の平均で 3 つの群に分け、各群から無作為に選んだ | 4.1 Participants |
| 実験室の 2 回は 1 週間の間をあけ、それぞれ課題の前に 1-back か 3-back の課題を行った。2 回で入れ替えた | 4.3 Procedure と 2 Background |
| 課題の版はオンラインと実験室で同じ | 4.2 と 4.3 |
| 大学の研究倫理委員会の承認（KE/39_2021）、書面の同意、いつでもやめられること | Ethics Statement |
| 謝礼は 100 PLN | 4.1 Participants |
| 記憶するのは 4 × 4 の格子の赤い四角の位置（2〜5 個）。処理の課題は 8 × 8 の白黒のパターンが左右対称かの判断で、およそ半分が対称 | 4.2 の SymSPAN の段落 |
| 本番は 12 試行。練習は、四角だけ 4 試行（大きさ 2 と 3）、判断だけ 15 回、両方 3 試行（大きさ 2） | 4.2 の SymSPAN の段落 |
| 判断の制限時間は、15 回の判断の練習の反応時間の平均 + 2.5 × 標準偏差。超えたら判断の画面を飛ばし、誤りとして記録する | 4.2 の OSPAN の段落。同じ仕組みを SymSPAN にも使うと書く |
| オンラインの後で実施の条件を尋ね、条件が良いと答えなかった 6 人は実験室の候補にしなかった | 4.3 Procedure |
| 著者の挙げる限界: 若い女性が多い、社会経済的な地位と学歴を統制していない、うつや ADHD などの状態を統制していない、端末による反応時間のばらつき、実験室で n-back の課題を先に行った | Limitations |

論文に書かれていないこと（どれも推定や記憶で埋めていません）:

- セットの大きさごとの試行の数（3 試行ずつはファイルから）、出題の順、四角の提示と間隔の時間、フィードバックの内容、メモを取らないようにという指示の有無。
- 得点の記述統計。論文の表は変数の説明だけで、得点の平均や分布は印刷されていません。
- 制限時間の標準偏差の式（n か n − 1 か）。

### ファイルの形から決めたこと

書庫の 3 つの生データの形だけを確かめて決めました（2026-12-04）。得点の度数、合計、平均は数えていません。

| 定数 | 決め方（計画で先に決めた規則） | ファイルで分かったこと | 値 |
| --- | --- | --- | --- |
| `PROCEDURE.TRIAL_ORDER` | 選んだ id のすべてが同じ大きさの並びなら `fixed`。そうでなく 1〜4、5〜8、9〜12 試行の各組に 4 つの大きさがそろえば `blocked`。どちらでもなければ `shuffled` | 3 つのファイルのすべての完全な実施が 2、2、2、3、3、3、4、4、4、5、5、5 | `fixed`（`PROCEDURE.FIXED_ORDER`） |
| `PROCEDURE.SQUARES_DISTINCT` | 1 試行の中で同じ四角が 2 回提示されなければ true | 2 回提示された試行はない | true |
| `PROCEDURE.ALLOW_BLANK` | 再生の行に飛ばす応答があれば、飛ばすことができる | 応答 `_` がある。位置を占め、点にならず、後の位置をずらさない（作り直した得点が `totalcorrectsquares` の差とすべての完全な実施で一致する） | true |
| `PROCEDURE.RECALL_REPEATS` | （計画にない定数。ファイルのとおりにする） | 再生では同じ四角を 2 回選べる | true |
| `PROCEDURE.PROCESSING_LIMIT.SD` | n − 1 と n のうち、確かめた回のすべてで `symmetrytimeout` を再現する方。どちらでもなければ n − 1 | 練習の判断がちょうど 15 ある回のすべて（オンライン 566、実験室 208 と 207）で、n − 1 の式が 1e-6 ms の内で一致し、n の式は一致しない | `sample` |
| `STIMULUS.SQUARE_MS` | 論文かスクリプトの公開の説明に書かれていれば、その値。なければ 1,000 ms | 論文には書かれていない。本番の `show_square` の行はどれも 650 ms | 650（計画からの変更。上の「マージの前に所有者が確かめること」） |
| `PRACTICE.SQUARE_SET_SIZES` | 論文の練習の構成 | 練習の四角だけの試行は、どの完全な実施でも 2、2、3、3 | 2, 2, 3, 3 |

ほかに、ファイルの形と選び方について確かめたことです。

- **判断の遅れ**: `show_symmetry` の応答が `0` の行で、反応時間は制限時間を切り上げた値かその 1 少ない値、判断の画面（`solve_symmetry`）の行はありません。抜き出しではこれを `judgmentsLate` に数え、`judgmentsCorrect` には入れません。
- **試行の後の画面**: 練習でも本番でも、各試行の後に 2,500 ms の `square_feedback` の行があります。何を見せたかはファイルからは分かりません。NORYTHIA は計画どおり、練習でだけ正誤を示します（`PRACTICE.FEEDBACK`）。
- **除く id の数**: 設計の規則で除くのはオンラインの 2 つの id（`#N/A` の 13 試行と 553 の 24 試行）で、実験室では 0 です。処理の正答率の規則で除くのは、オンライン 29（563 から 534 へ）、実験室の 1 回目 9（208 から 199 へ）、2 回目 17（207 から 190 へ）です。選んだ人と除いた人の得点は、どちらも計算していません。
- **13 試行の id**: 計画は「4 回目の大きさ 5 の試行がある 1 人」と見ていましたが、実際は表計算の誤りの値 `#N/A` の id で、8 つの別の回（本番の 12 試行がそろう 1 回、本番の終わりの行 1 つだけの 1 回、練習の途中までの回）が混ざっています。試行の数で除く規則は変わりません。
- **565 と 566 の差**: オンラインのファイルの数字の id は 564 で、`#N/A` を入れて 565 通りです。ds-002 の 566 の id のうち 53 と 588 は、このファイルにその id の行がありません。`#N/A` の回のどれかがこの 2 人のものかは分かりません。理由は書かれておらず、分からないままにします。
- **ds-002 との結び付き**: ds-002 の id の列は `ID LAB` の 1 つだけで、その番号はオンラインの `subjectid` と実験室の `subject` に共通です。オンラインの数字の id 564 はすべて ds-002 にあります。ds-002 で実験室の 1 回目の対称スパン課題の値がある 207 の id は、実験室の 1 回目のファイルの 208 の id に含まれ（残りの 1 つは id 38）、2 回目の 207 は 2 回目のファイルの id と一致します。そのため、再検査と OSPAN の報告だけの確認は id で結び付けて行います。
- **条件が良いと答えなかった 6 人**: ds-002 の条件の列（`ONLINE_SURVEY_testing_context`）には「良い」と「どちらでもない」の 2 つの区分しかなく、6 人を見分けられません。除かず、選んだ人の中の人数も示しません。
- **制限時間の範囲**: 設計どおりの id の元の制限時間のうち、NORYTHIA の収める範囲（1,000〜10,000 ms）の外にあるのは、オンラインで 10,000 ms を超える 37、実験室の 1 回目で 1,000 ms 未満 1 と 10,000 ms 超 6、2 回目で 1,000 ms 未満 22 と 10,000 ms 超 1 です。推定には関わりません。
- **ほかの食い違い**: ファイルの Inquisit の版の記録（`build`）は 6.6.1 と 6.6.3 で、論文の「7.1」と合いません。実験室のファイルの日付は 2024-01-23 から始まり、論文の実験室の期間より早いです。どちらも理由は分かりません。

NORYTHIA の選択（どれも推定には関わらず、限界に書きます）:

| 定数 | 値 | 説明 |
| --- | --- | --- |
| `STIMULUS.GAP_MS` | 250 | 四角と次のパターンの間の時間。ファイルからは分からない |
| `PROCEDURE.PROCESSING_LIMIT.MIN_MS`・`MAX_MS`・`ROUNDING` | 1,000・10,000・ms | 元の手順は収める範囲を持たない。監督のない受検では練習の途中で手を止める人がいるため、NORYTHIA が収める |
| `PRACTICE.FEEDBACK` | practice | 正誤を練習でだけ示す |
| `STIMULUS` のパターンの定数 | 下の「パターンの作り方」 | Inquisit の画像は使わず、写さない |

**パターンの作り方**（NORYTHIA のもの）:

- 対称のパターン: 左の 4 × 8 の半分を、シードから決めた乱数で 1 マスずつ確率 `STIMULUS.BLACK_PROBABILITY` で黒にします。黒が 32 マスのうち `STIMULUS.MIN_BLACK_HALF`〜`STIMULUS.MAX_BLACK_HALF` で、すべて白かすべて黒の行がなくなるまで引き直し、右の半分に鏡に写します。
- 対称でないパターン: 対称のパターンを同じように作り、鏡の対になるマスの組を `STIMULUS.ASYM_PAIRS` のどちらかの数（等しい確率）だけ選び、右のマスを反転します。ちょうどその数の組が合わないので、偶然に対称になることはなく、大半は対称のままなので一目では見分けられません。
- 対称かどうかは、判断ごとに確率 `STIMULUS.SYMMETRIC_SHARE` で決めます。
- 描画は SVG の `rect` の属性だけで、色は `--item-*` の変数から取り、明暗のどちらでも同じです。
- 元の画像と比べたこのパターンの難しさは分からず、データを集めないと測れません（#11）。限界に書きます。

### 値を求める前に見えていたこと

- 論文の本文（標本の説明と手順）。得点の統計は印刷されていません。
- ds-002 の要約のファイル（2026-11-30 からリポジトリにある）。この節を書くために読んだのは、列の名前、id の列の集合、条件の列の区分の名前と数だけで、得点の列は読んでいません。
- 生データの形（上の「ファイルの形から決めたこと」）。抜き出しの形を確かめるときに、CSV の数行を目で見ました。
- 処理の正答率の規則を当てるために、人ごとの正しい判断の数を数えました。書いたのは除く id の数だけです。
- そのため、ここでいう事前の登録は「試行のデータから得点の値を一つも計算する前に決めた」もので、「すべてを知らずに決めた」ものではありません。
- 定数の多くは、#13 の以前の案から値を変えずに引き継ぎました。このデータに合わせて新しく決めたのは、書庫とファイルの固定、データの選び方、セットの大きさと出現の数、2 つの合わない設計の分け方、上の「ファイルの形から決めたこと」の定数、パターンと練習の定数、報告だけの確認（再検査、OSPAN、`LINK`、`CORRELATION`、`SEEDS.RETEST`・`SEEDS.ONLINE_LAB`・`SEEDS.OSPAN` とその回数、`CHECK.CORRELATION_TOL`）、基準の id と年齢の範囲です。得点の値から決めた定数はありません。

### 方法

- **データ**: ds-009 の `symspan-trials.csv` の、`session` が `SELECTION.CALIBRATION_SESSION` の行のうち、次の 2 つの規則を満たす id（H1 で 534 に固定する）。
  - **設計**: セットの大きさ 2〜5 を `DESIGN.TRIALS_PER_SET_SIZE` 試行ずつ、ちょうど 12 試行。24 試行の id は、1 つの id の 2 回の実施と、2 人が同じ id を持つ場合とを見分けられず、2 回目は繰り返しの受検なので除きます。どちらかの回を選ぶのは判断になるので、しません。13 試行の id（`#N/A`）は 1 人の実施ではないので除きます。どちらも試行の数だけで決め、得点は見ていません。
  - **処理の正答率**: 42 の判断のうち `SELECTION.MIN_CORRECT` 以上が正しい（遅れた判断は誤り）。課題は処理の課題に注意を向けながらの再生として定義されていて、85% はこの種の課題で一般的な基準です。アプリでも同じ値を処理の印（`PROCEDURE.PROCESSING_MIN_ACCURACY`）に使うので、基準集団と印の立たない利用者は同じ規則に従います。
  - 条件が良いと答えなかった 6 人は除きません（NORYTHIA の利用者もこの方法では選ばず、論文の標本にも入っているため）。
  - 実験室の 2 回（`SELECTION.RETEST_SESSIONS`）は、報告だけの再検査の確認にだけ使い、同じ 2 つの規則を回ごとに当てます。
- **試行の得点**: 正しい位置で思い出した四角の数（0..k）。値は `scoreCumulative`（`SCORE.PRIMARY`）を使います。`scoreEvents`（`SCORE.CROSS_CHECK`）は、提示と再生の行から作り直した同じ数です。設計どおりの行のどれかで 2 つが違うか、0..k の外なら H1 で止め、どちらかを選ぶことはしません（抜き出しの時点で、3 つの回のすべての設計どおりの行で一致）。
- **モデル**: セットの大きさ k ∈ {2, 3, 4, 5} ごとの GPCM です。大きさごとの 3 つの試行でパラメータを共通にし、較正の標本では θ ~ N(0, 1) とします。P(X = x | θ) ∝ exp(Σ_{h≤x} a_k(θ − b_kh))。大きさ k の r 番目の出現は、その人の順番で k の r 番目の試行です。まとめがなければ、識別力 4 と閾値 14（2 + 3 + 4 + 5）の 18 のパラメータです。
- **まれなカテゴリの規則**: 推定の前に、機械的に当てます。数は大きさごとに 3 つの試行をまとめて数え、まとめるたびに数を足して、カテゴリの番号を振り直します。
  1. **下の端**: カテゴリが 2 つ以上あり、いちばん下の数が `MODEL.MIN_CATEGORY_COUNT` より少ないあいだ、そのすぐ上のカテゴリにまとめます。
  2. **上の端**: カテゴリが 2 つ以上あり、いちばん上の数が `MODEL.MIN_CATEGORY_COUNT` より少ないあいだ、そのすぐ下のカテゴリにまとめます。
  3. **内側**: 内側のカテゴリを下から順に見て、最初に `MODEL.MIN_CATEGORY_COUNT` より少ないものを、そのすぐ下のカテゴリにまとめ、内側のいちばん下から見直します。一通り見て一つもなければ終わります。
  - 例: 数が `[10, 6, 6, 10]` なら `[16, 6, 10]`、次に `[22, 10]` になります。
  - 結果は、元の得点 0..k からモデルのカテゴリ 0..m_k への対応 `categoryOf` です。モデル、適合の統計量、表、アプリはどれもモデルのカテゴリを使います。
  - ある大きさのカテゴリが 2 つより少なく残れば、H3 で止めます。
- **推定**: Bock–Aitkin の EM による周辺事後最頻値（marginal MAP）で、(ln a, b) に制約を置きません。
  - 格子は `MODEL.GRID_MIN` から `MODEL.GRID_MAX` まで `MODEL.GRID_POINTS` 点（両端を含む等間隔）です。
  - 事前分布は ln a ~ N(`MODEL.LN_A_PRIOR_MEAN`, `MODEL.LN_A_PRIOR_SD`²)、b ~ N(`MODEL.B_PRIOR_MEAN`, `MODEL.B_PRIOR_SD`²)。
  - 始めの値は a = `MODEL.START_A`、大きさごとの閾値は [`MODEL.START_B_MIN`, `MODEL.START_B_MAX`] に等間隔（閾値が 1 つなら `MODEL.START_B_SINGLE`）です。
  - パラメータの変化の最大が `MODEL.EM_TOL` より小さくなったら止めます。反復は `MODEL.EM_MAX_ITER` 回までです。
  - 事前分布のない最尤の推定は、報告だけにします。
- **SE**: 罰則つきの周辺対数尤度の (ln a, b) での Hessian を、中心差分（刻み `MODEL.HESSIAN_STEP`）で求めます。
- **乱数**: すべて `rngFor(SEEDS.SEED, salt)`（`src/core/irt/rng.ts`）から取ります。
  - 再出発: salt は `"restart:" + i`（i = 0..`MODEL.RESTARTS` − 1）。ln a は [`MODEL.RESTART_LN_A_MIN`, `MODEL.RESTART_LN_A_MAX`]、b は [`MODEL.RESTART_B_MIN`, `MODEL.RESTART_B_MAX`] の一様分布から始めます。
  - 適合のブートストラップ: `"gof:" + b`（b = 0..`BOOTSTRAP.GOF_REPLICATIONS` − 1）。
  - 基準集団のブートストラップ: `"norm:" + b`（b = 0..`BOOTSTRAP.NORM_REPLICATIONS` − 1）。
  - 報告だけのブートストラップ: `"retest:" + b`、`"online-lab:" + b`、`"ospan:" + b`（b = 0..それぞれの `BOOTSTRAP` の回数 − 1）。
  - ブートストラップの確認: `"cal:" + r` と `"power:" + design + ":" + r`（design は `CALIBRATION.POWER_DESIGNS`）。
- **基準集団**: 項目パラメータを固定し、選んだオンラインの標本に N(μ̂, σ̂²) を `fitMarginal`（`tools/norms/latent.ts`）で当てはめます。
  - 出荷する基準には、0 と 1 ではなく μ̂ と σ̂ そのものを使います。
  - 人を単位にしたブートストラップ（`BOOTSTRAP.NORM_REPLICATIONS` 回）で `meanSe`、`sdRelSe`、`corr` を求めます。
  - (μ̂, σ̂) の (0, 1) からの距離は報告だけにします。
- **見込み幅**: `SCALE.ALLOWANCE`。基準集団は「オンラインの実施で選んだ標本」として定義し、そう書きます。ポーランドの若い成人全体ではありません。基準の id は `SCALE.REFERENCE_ID`、年齢の範囲は論文の値 `SCALE.AGE_MIN`〜`SCALE.AGE_MAX` 歳です。
- **補正表と精度**: シミュレーションではなく、正確に求めます。
  - a_k が正で決まっていれば、GPCM の尤度の閾値の項は θ を含まず、事後分布から消えます。
  - そのため EAP は、大きさごとのモデルのカテゴリの合計 4 つだけで決まります。合計はそれぞれ 0..3·m_k で、まとめがなければ 7 × 10 × 13 × 16 = 14,560 通りです。
  - 合計の確率は、1 試行のカテゴリの分布を 3 回畳み込んで求めます。
  - 真の θ の節点（`TABLE.THETA_MIN` から `TABLE.THETA_MAX` まで `TABLE.THETA_STEP` 刻み）のそれぞれで、EAP の平均と `TABLE.TAIL`・1 − `TABLE.TAIL` 点を、この数え上げから求めます。信頼性と偏りも、この数え上げの上の積分です。
  - 計算は 1 秒よりずっと短い見込みで、`gen:symmetry-span -- --check` は CI に置きます。
  - 丸めは図形の課題の表と同じで、平均は小数 `TABLE.DECIMALS` 桁に丸め、下限は切り下げ、上限は切り上げます。
- **尺度**: 平均 `SCALE.MEAN`・標準偏差 `SCALE.SD` の尺度の値です。表示の上限と下限は、図形の課題の `scale.v1.json` の `norms.display` を写します。この尺度のほかの形の値、年齢層ごとの値、2 つ目の基準は置きません。
- **出題の順**（`PROCEDURE.TRIAL_ORDER`）: `fixed`。`PROCEDURE.FIXED_ORDER` の順に出します（上の「ファイルの形から決めたこと」）。
- **四角、再生、刺激、練習**（`PROCEDURE.SQUARES_DISTINCT`、`PROCEDURE.ALLOW_BLANK`、`PROCEDURE.RECALL_REPEATS`、`STIMULUS`、`PRACTICE`）: 上の「ファイルの形から決めたこと」と NORYTHIA の選択のとおり。
- **処理課題の制限時間**（`PROCEDURE.PROCESSING_LIMIT`）: 判断の練習の `PRACTICE.JUDGMENTS` 回の反応時間の、平均 + `PROCEDURE.PROCESSING_LIMIT.SD_MULTIPLIER` × 標準偏差（n − 1）。ms に丸め、[`PROCEDURE.PROCESSING_LIMIT.MIN_MS`, `PROCEDURE.PROCESSING_LIMIT.MAX_MS`] に収めます。
- **処理の印のしきい値**（`PROCEDURE.PROCESSING_MIN_ACCURACY`）: 選び方の規則と同じ値です。
- **出力の丸め**: パラメータ、SE、基準集団の値、p 値、信頼性、偏り、報告だけの相関は小数 `OUTPUT.DECIMALS` 桁にします。受け入れの比べ方は、ジェネレーターでも読み込みでも、丸めた値で行います。
- **再検査の相関（報告だけ）**: 項目パラメータと `categoryOf` をオンラインの推定に固定し、補正しない EAP の θ を、実験室の 1 回目と 2 回目のそれぞれで、両方の回で 2 つの規則を満たす id について求めます。1 回目と 2 回目の Pearson の相関と、人を単位に `BOOTSTRAP.RETEST_REPLICATIONS` 回選び直した `CORRELATION.INTERVAL_LEVEL` のパーセンタイルの区間を書きます。オンラインと 1 回目の相関も、両方で選んだ id について同じように求めます（`BOOTSTRAP.ONLINE_LAB_REPLICATIONS` 回）。値には必ず、実験室の各回の前に n-back の課題があったこと、実験室の人はオンラインの得点の 3 つの群から選んだこと、実験室の回は繰り返しの受検であること、実験室の人は較正の標本にも入っていることを添えます。
- **OSPAN との相関（報告だけ）**: オンラインの補正しない EAP の θ と、ds-002 のオンラインの OSPAN の部分得点（`LINK.OSPAN_PARTIAL_HEADER`）の Pearson の相関を、id（`LINK.ID_HEADER`）で結び付けて、同じ区間の求め方（`BOOTSTRAP.OSPAN_REPLICATIONS` 回）で書きます。見込む向きは正（`CORRELATION.EXPECTED_SIGN`）で、負や小さい値でもそのまま書きます。OSPAN の生データは抜き出さず、OSPAN のモデルは当てはめません。
- **一致の確認（報告だけ）**: 選んだ人の 12 試行の得点の合計と、ds-002 の `LINK.SYMSPAN_PARTIAL_HEADER` の一致を書きます。止めません。
- **`--check` の許容差**:

| コマンド | 完全に一致すること | 許容差 |
| --- | --- | --- |
| `gen:symmetry-span:estimate -- --check` | 構造、定数、入力のハッシュ、行の数、カテゴリの対応、推定し直しの数 | パラメータ `CHECK.PARAMETER_TOL`、SE `CHECK.SE_TOL`、基準集団 `CHECK.NORM_TOL`、相関 `CHECK.CORRELATION_TOL`、p 値 `CHECK.P_TOL` |
| `gen:symmetry-span -- --check` | 構造、版、`inputsHash`、すべての `met` | 表と状態の値 `CHECK.TABLE_TOL` |

### 事前に決めた条件

値を計算する前に決め、結果を見て変えないことにした条件です。

定数（`tools/symmetry-span/rule.ts` と `src/core/symmetry-span/acceptance.ts`）:

- `METHOD_VERSION` = symmetry-span-gpcm-1
- `SOURCE.DOI` = 10.57903/UJ/JXOPW3
- `SOURCE.VERSION` = "1.1"
- `SOURCE.ZIP` = Data_raw_Online-Lab.zip
- `SOURCE.ZIP_BYTES` = 104064821
- `SOURCE.ZIP_MD5` = fdead33d945e4d6ea26946f411c42fbb
- `SOURCE.ZIP_SHA256` = 9d1f5e80ad118c157b6eee506cafb9586f953d56ed71a0a0982bf2af1652d0fa
- `SOURCE.SHEET` = Inquisit Data
- `SOURCE.MEMBERS.online.NAME` = data in brief_raw data/ONLINE_SYMSPAN_raw.xlsx
- `SOURCE.MEMBERS.online.BYTES` = 20230309
- `SOURCE.MEMBERS.online.SHA256` = 37329a361dea257ffb7adee0292518165f58dc24e2c0959f333ef17de5263c04
- `SOURCE.MEMBERS.L1.NAME` = data in brief_raw data/L1_SYMSPAN_raw.xlsx
- `SOURCE.MEMBERS.L1.BYTES` = 8970245
- `SOURCE.MEMBERS.L1.SHA256` = 7eb591f18215c6af632de6480c39c41db084435bdd47d4c4da6963f17ec31082
- `SOURCE.MEMBERS.L2.NAME` = data in brief_raw data/L2_SYMSPAN_raw.xlsx
- `SOURCE.MEMBERS.L2.BYTES` = 8924865
- `SOURCE.MEMBERS.L2.SHA256` = 5b01dc99aec28f197a41e0c496e131217c12bca05237e042f2d70c784c4e91ca
- `DATASET.ID` = ds-009
- `DATASET.FILE` = symspan-trials.csv
- `DATASET.SHA256` = 8d38e03a0b285214b412e26fd129c201c60f3006e902dd852d218c724760adcf
- `DATASET.COLUMNS` = session, subjectid, trial, setSize, scoreCumulative, scoreEvents, judgmentsCorrect, judgmentsLate, deadlineMs
- `DATASET.SESSIONS` = online, L1, L2
- `DATASET.ROWS.online` = 6793
- `DATASET.ROWS.L1` = 2496
- `DATASET.ROWS.L2` = 2484
- `DATASET.IDS.online` = 565
- `DATASET.IDS.L1` = 208
- `DATASET.IDS.L2` = 207
- `DATASET.DESIGN_IDS.online` = 563
- `DATASET.DESIGN_IDS.L1` = 208
- `DATASET.DESIGN_IDS.L2` = 207
- `DATASET.SELECTED_IDS.online` = 534
- `DATASET.SELECTED_IDS.L1` = 199
- `DATASET.SELECTED_IDS.L2` = 190
- `DESIGN.SET_SIZES` = 2, 3, 4, 5
- `DESIGN.TRIALS_PER_SET_SIZE` = 3
- `SELECTION.CALIBRATION_SESSION` = online
- `SELECTION.RETEST_SESSIONS` = L1, L2
- `SELECTION.MIN_CORRECT` = 36
- `SCORE.PRIMARY` = scoreCumulative
- `SCORE.CROSS_CHECK` = scoreEvents
- `MODEL.MIN_CATEGORY_COUNT` = 10
- `MODEL.GRID_MIN` = -6
- `MODEL.GRID_MAX` = 6
- `MODEL.GRID_POINTS` = 121
- `MODEL.LN_A_PRIOR_MEAN` = 0
- `MODEL.LN_A_PRIOR_SD` = 1
- `MODEL.B_PRIOR_MEAN` = 0
- `MODEL.B_PRIOR_SD` = 3
- `MODEL.START_A` = 1
- `MODEL.START_B_MIN` = -1
- `MODEL.START_B_MAX` = 1
- `MODEL.START_B_SINGLE` = 0
- `MODEL.EM_TOL` = 1e-8
- `MODEL.EM_MAX_ITER` = 5000
- `MODEL.GRADIENT_TOL` = 1e-4
- `MODEL.HESSIAN_STEP` = 1e-3
- `MODEL.RESTARTS` = 20
- `MODEL.RESTART_LN_A_MIN` = -0.5
- `MODEL.RESTART_LN_A_MAX` = 0.5
- `MODEL.RESTART_B_MIN` = -2
- `MODEL.RESTART_B_MAX` = 2
- `MODEL.RESTART_TOL` = 1e-6
- `SEEDS.SEED` = 132026
- `SEEDS.RESTART` = restart:
- `SEEDS.GOF` = gof:
- `SEEDS.NORM` = norm:
- `SEEDS.RETEST` = retest:
- `SEEDS.ONLINE_LAB` = online-lab:
- `SEEDS.OSPAN` = ospan:
- `SEEDS.CALIBRATION` = cal:
- `SEEDS.POWER` = power:
- `BOOTSTRAP.GOF_REPLICATIONS` = 1000
- `BOOTSTRAP.NORM_REPLICATIONS` = 2000
- `BOOTSTRAP.RETEST_REPLICATIONS` = 2000
- `BOOTSTRAP.ONLINE_LAB_REPLICATIONS` = 2000
- `BOOTSTRAP.OSPAN_REPLICATIONS` = 2000
- `CALIBRATION.DATASETS` = 200
- `CALIBRATION.REFITS` = 99
- `CALIBRATION.ALPHA` = 0.05
- `CALIBRATION.SE_FACTOR` = 3
- `CALIBRATION.MAX_REJECT_SHARE` = 0.096
- `CALIBRATION.POWER_DATASETS` = 100
- `CALIBRATION.POWER_MIN_SHARE` = 0.5
- `CALIBRATION.POWER_DESIGNS` = A1, A2
- `CALIBRATION.A2_SHIFTED_OCCURRENCE` = 3
- `CALIBRATION.A2_THRESHOLD_SHIFT` = 1
- `CALIBRATION.A1_FIRST_SET_SIZES` = 2, 3
- `CALIBRATION.A1_SECOND_SET_SIZES` = 4, 5
- `CALIBRATION.A1_FACTOR_CORRELATION` = 0.3
- `TABLE.THETA_MIN` = -4
- `TABLE.THETA_MAX` = 4
- `TABLE.THETA_STEP` = 0.1
- `TABLE.TAIL` = 0.025
- `TABLE.MIN_COVERAGE` = 0.95
- `TABLE.BIAS_THETA` = -1, 0, 1
- `TABLE.DECIMALS` = 4
- `OUTPUT.DECIMALS` = 4
- `CHECK.PARAMETER_TOL` = 1e-6
- `CHECK.SE_TOL` = 1e-4
- `CHECK.NORM_TOL` = 1e-4
- `CHECK.CORRELATION_TOL` = 1e-4
- `CHECK.P_TOL` = 0.002
- `CHECK.TABLE_TOL` = 1e-4
- `SCALE.MEAN` = 100
- `SCALE.SD` = 15
- `SCALE.ALLOWANCE` = 0
- `SCALE.REFERENCE_ID` = pl-young-adults
- `SCALE.AGE_MIN` = 18
- `SCALE.AGE_MAX` = 40
- `REPORT.A_MIN` = 0.2
- `REPORT.A_MAX` = 5
- `REPORT.B_MIN` = -6
- `REPORT.B_MAX` = 6
- `CORRELATION.ESTIMATE` = eap
- `CORRELATION.INTERVAL_LEVEL` = 0.95
- `CORRELATION.EXPECTED_SIGN` = positive
- `LINK.DATASET` = ds-002
- `LINK.FILE` = Data_Base_WMC_Lab-Online.xlsx
- `LINK.SHEET` = Batch#2_ONLINE_BASE_V1_Bez_
- `LINK.ID_HEADER` = ID LAB
- `LINK.OSPAN_PARTIAL_HEADER` = ONLINE_OSPAN_totalcorrectletters
- `LINK.SYMSPAN_PARTIAL_HEADER` = ONLINE_SYMSPAN_totalcorrectsquares
- `PROCEDURE.TRIAL_ORDER` = fixed
- `PROCEDURE.FIXED_ORDER` = 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5
- `PROCEDURE.SQUARES_DISTINCT` = true
- `PROCEDURE.ALLOW_BLANK` = true
- `PROCEDURE.RECALL_REPEATS` = true
- `PROCEDURE.PROCESSING_LIMIT.SD_MULTIPLIER` = 2.5
- `PROCEDURE.PROCESSING_LIMIT.SD` = sample
- `PROCEDURE.PROCESSING_LIMIT.ROUNDING` = ms
- `PROCEDURE.PROCESSING_LIMIT.MIN_MS` = 1000
- `PROCEDURE.PROCESSING_LIMIT.MAX_MS` = 10000
- `PROCEDURE.PROCESSING_MIN_ACCURACY` = 0.85
- `STIMULUS.GRID_ROWS` = 4
- `STIMULUS.GRID_COLS` = 4
- `STIMULUS.PATTERN_SIZE` = 8
- `STIMULUS.BLACK_PROBABILITY` = 0.5
- `STIMULUS.MIN_BLACK_HALF` = 10
- `STIMULUS.MAX_BLACK_HALF` = 22
- `STIMULUS.ASYM_PAIRS` = 3, 4
- `STIMULUS.SYMMETRIC_SHARE` = 0.5
- `STIMULUS.SQUARE_MS` = 650
- `STIMULUS.GAP_MS` = 250
- `PRACTICE.SQUARE_SET_SIZES` = 2, 2, 3, 3
- `PRACTICE.JUDGMENTS` = 15
- `PRACTICE.COMBINED_TRIALS` = 3
- `PRACTICE.COMBINED_SET_SIZE` = 2
- `PRACTICE.FEEDBACK` = practice
- `ACCEPTANCE.A1.threshold` = 0.05
- `ACCEPTANCE.A1.direction` = min
- `ACCEPTANCE.A2.threshold` = 0.05
- `ACCEPTANCE.A2.direction` = min
- `ACCEPTANCE.A3.threshold` = 0.7
- `ACCEPTANCE.A3.direction` = min
- `ACCEPTANCE.A4.threshold` = 0.1
- `ACCEPTANCE.A4.direction` = max
- `MAX_FAILED_REFIT_SHARE` = 0.01
- `ACCEPTANCE_DECIMALS` = 4

**止める条件**（入力が正しくないか、数値の結果が使えないとき）。ツールは何も書かず、0 以外で終わり、どの条件かを示します。代わりの方法に切り替えることも、定数を変えることもしません。

| id | 条件 |
| --- | --- |
| H1 | ファイルの SHA-256 が `DATASET.SHA256` と一致する。見出しが `DATASET.COLUMNS` とちょうど一致する。`session` が `DATASET.SESSIONS` のどれか。`subjectid` が整数か `#N/A`。どの行でも、`setSize` が 2..5、`scoreEvents`・`judgmentsCorrect`・`judgmentsLate` が 0..k の整数で、判断の 2 つの和が k 以下、`scoreCumulative` が整数、`deadlineMs` が正の数。`trial` が (session, id) ごとに 1..n で抜けがない。設計どおりの id のすべての行で、`scoreCumulative` が 0..k で `scoreEvents` と等しい。行の数、id の数、設計どおりの id の数、選んだ id の数が、回ごとに `DATASET.ROWS`・`DATASET.IDS`・`DATASET.DESIGN_IDS`・`DATASET.SELECTED_IDS` と一致する |
| H2 | EM が収束し、勾配の絶対値の最大が `MODEL.GRADIENT_TOL` 以下 |
| H3 | まれなカテゴリの規則の後、どの大きさにもモデルのカテゴリが 2 つ以上残る |
| H4 | Hessian が負定値 |
| H5 | `MODEL.RESTARTS` 回の再出発のどれも、報告する最大を `MODEL.RESTART_TOL` より大きく上回らない |
| H6 | `fitMarginal` が有限の μ̂ と正の σ̂ を返す |
| H7 | 表の区間の正確な被覆率が、81 の節点と 80 の中点のすべてで `TABLE.MIN_COVERAGE` 以上（作り方が正しいことの確認） |

止まったときは、使えるパラメータも表もないので、「条件を外しても試験的なものとして出す」（Q4）は当てはまりません。結果を記録し、所有者に戻します。下の受け入れの条件を外すこととは別で、そちらは出すことを止めません。

**受け入れの条件**（中身の確認）。外したら課題を試験的なもの（experimental）と示し、外した条件を書いたうえで出します（Q4）。

| id | 条件 | しきい値 |
| --- | --- | --- |
| A1 | 組ごとの適合: 66 組の試行の間の相関（12 試行）の、観測値とモデルの値の SRMSR（モデルのカテゴリで求める）。パラメトリック・ブートストラップ（標本の大きさのデータを `BOOTSTRAP.GOF_REPLICATIONS` 組作り、同じ推定とカテゴリの対応で推定し直す）で判定 | p ≥ `ACCEPTANCE.A1.threshold`。p = (1 + #{T_b ≥ T_obs}) / (B + 1) |
| A2 | 3 つの出現の交換可能性: Σ_k Var_r（r 番目の出現のカテゴリの平均）/ m_k²。同じブートストラップ | p ≥ `ACCEPTANCE.A2.threshold` |
| A3 | 示す θ\* の周辺信頼性（誤差分散の形、θ ~ N(0, 1)、正確な値） | `ACCEPTANCE.A3.threshold` 以上 |
| A4 | θ ∈ `TABLE.BIAS_THETA` での \|E[θ\*] − θ\| の最大（正確な値） | `ACCEPTANCE.A4.threshold` 以下 |

- しきい値ちょうどの値は、満たしたものとします。比べるのは小数 `ACCEPTANCE_DECIMALS` 桁に丸めた値です。
- **推定し直しの失敗**: H2 か H4 を満たさないブートストラップの推定し直しは、p の分母と分子の両方から外します。A1 と A2 は、p がしきい値以上で、かつ失敗の割合が `MAX_FAILED_REFIT_SHARE` 以下のときだけ満たします。
- **判定は一つの関数**: 4 つの条件の判定は `acceptance.ts` の `conditionMet` が持ち、ジェネレーターと読み込みの両方がこれを呼びます。しきい値は入力からではなく、`ACCEPTANCE` から取ります。
- A3 の 0.7 は NORYTHIA が決めた値で、データから導いたものではありません。
- A4 は作り方からして満たすはずの条件で、表の誤りを見つけるためのものです。
- 出題の順が `fixed` で大きさの昇順なので、A2 は、同じ大きさの中の練習の効果と干渉も拾います。それは元の手順の性質で、外したときはそのように書きます。

**ブートストラップそのものの確認**（`npm run sim:symmetry-span:calibration`。値を求める段階で手で実行します。定数はここで決めます）:

- **較正**: 当てはめたモデルからデータを `CALIBRATION.DATASETS` 組作り、それぞれを `CALIBRATION.REFITS` 回の推定し直しで判定します。p < `CALIBRATION.ALPHA` の割合が、A1 と A2 のそれぞれで `CALIBRATION.ALPHA` + `CALIBRATION.SE_FACTOR`·√(`CALIBRATION.ALPHA`(1 − `CALIBRATION.ALPHA`)/`CALIBRATION.DATASETS`) を小数 3 桁に丸めた `CALIBRATION.MAX_REJECT_SHARE` 以下であること。粗い確認です（標準誤差 0.015）。
- **検出力**: 合わないように作った 2 つの設計から、それぞれ `CALIBRATION.POWER_DATASETS` 組のデータを作り、同じ回数で判定します。
  - A2 の設計: `CALIBRATION.A2_SHIFTED_OCCURRENCE` 番目の出現の閾値を `CALIBRATION.A2_THRESHOLD_SHIFT` だけずらします。
  - A1 の設計: 大きさ `CALIBRATION.A1_FIRST_SET_SIZES` と `CALIBRATION.A1_SECOND_SET_SIZES` が、相関 `CALIBRATION.A1_FACTOR_CORRELATION` の 2 つの能力に載ります。
  - 対応する条件が、`CALIBRATION.POWER_MIN_SHARE` 以上の割合のデータで p < `CALIBRATION.ALPHA` を出すこと。
- 出力は `tools/symmetry-span/calibration-record.json` に書きます。ここで外れたことは A1・A2 の結果と並べて書き、限界にも書きますが、A1・A2 の判定は変えません。

**報告だけ（条件には入れない）**: SE つきのパラメータの表、事前分布のない最尤の推定、パラメータのブートストラップの標準偏差、a が [`REPORT.A_MIN`, `REPORT.A_MAX`] の外か b が [`REPORT.B_MIN`, `REPORT.B_MAX`] の外のパラメータ、(μ̂, σ̂) と (0, 1) の比べ、θ ~ N(0, 1) で区間の端が開く割合、θ ごとの正確な被覆率、処理の正答率で除かずに設計どおりの id のすべてで当てはめた結果、再検査の相関とオンラインと実験室の相関とその区間、OSPAN との相関とその区間、ds-002 の合計との一致。

**結果を見て変えないもの**: データの選び方（設計と処理の正答率の規則）、試行の得点の定義と照合、出題の順・四角の重なり・飛ばす応答・標準偏差の式の決め方とその結果、モデル、まれなカテゴリの規則（順番と数を含む）、事前分布、格子、始めの値、許容誤差、Hessian の刻みとパラメータの取り方、シード、salt と乱数、回数（較正の組数と推定し直しの回数、2 つの合わない設計を含む）、丸め、`--check` の許容差、統計量と上のすべてのしきい値、推定し直しの失敗の上限、見込み幅、表示の上限と下限、処理の印のしきい値、制限時間の式と収める範囲、パターンの作り方と時間の定数、報告だけの確認の定義、それぞれの止める条件と外したときの扱い。

**変えていないことの確かめ方**:

- `tools/symmetry-span/prereg.test.ts` が、`rule.ts`、`acceptance.ts`、`symspan-trials.csv`、この「事前に決めた条件」の節（`tools/markdown-section.ts` で取り出す）の SHA-256 を持ち、`npm test` で確かめます。
- 値を求める段階の最初のコミット（値を一つも計算する前）で、この変更のマージコミットの SHA を持つ `tools/symmetry-span/prereg.json` を足します。
- 同じコミットで CI に `node tools/symmetry-span/prereg-check.ts` を足します。マージコミットとの差分を、固定したファイルとこの節で取り、違いがあれば失敗します。CI の checkout は履歴をすべて取ります。
- `.github/CODEOWNERS` で、`prereg.json`、`prereg-check.ts`、`prereg.test.ts`、`ci.yml` を所有者のものにします。
- これは改ざんを見えるようにするもので、防ぐものではありません。所有者が `main` でコード所有者のレビューを必須にしない限り、一つのコミットで固定の値と規則を一緒に変えることはでき、差分には見えます。
- 抜き出しの CSV は CI では元の書庫と比べません（書庫はリポジトリにない）。比べるのは手元の `node tools/symmetry-span/extract.ts <書庫> --check` で、2026-12-04 に一致を確かめました（ds-009 の `NOTICE.md`）。

### 結果

上の「方法」と「事前に決めた条件」と凍結したファイルは、事前の登録のマージコミット 88511ec（2026-12-04）のまま変えていません。`node tools/symmetry-span/prereg-check.ts`（`tools/symmetry-span/prereg.json` のコミットと、凍結したファイルと「事前に決めた条件」の節を比べる）は差がないことを確かめ、推定、生成、確認のどのコマンドも、何かを求める前に同じ確かめをします。計算のコード（`tools/symmetry-span/` と `src/core/symmetry-span/`）は、全体の実行の前に書いてシミュレーションのデータでのテストを通し、全体の結果を見てからは計算の手順を変えていません。値は `npm run gen:symmetry-span:estimate`、`npm run gen:symmetry-span`、`npm run sim:symmetry-span:calibration` をそれぞれ 1 回実行して求めました（Node v26.7.0）。正は `tools/symmetry-span/estimates.json`、`generation-record.json`、`calibration-record.json` と `public/data/symmetry-span/status.v1.json` で、この節の値はそれを丸めたものです。

- **データ**: オンラインの 534 人（6,408 試行）。H1 の人数（オンラインの id 565、設計どおり 563、選んだ 534。実験室の 1 回目 208、208、199。2 回目 207、207、190）はすべて固定した値と一致しました。
- **まれなカテゴリの規則**: 当たったのは大きさ 2 の下の端だけで、得点 0 の 9 回を得点 1 にまとめました（`categoryOf` は 0、0、1。モデルのカテゴリは 2 つ）。大きさ 3〜5 はまとめていません。どの大きさにもカテゴリが 2 つ以上残り、H3 を満たします。
- **推定**: EM は 62 回で止まり、勾配の絶対値の最大は 1.34 × 10⁻⁶ で H2 を満たします。Hessian は負定値で H4 を満たします。20 回の再出発はすべて収束し、どれも報告する最大を上回りません（差 0。H5）。罰則つきの周辺対数尤度（正規分布の定数を除く）は −5966.4238 です。

| 大きさ | 元の得点ごとの数（0..k、3 試行の合計） | `categoryOf` | a（SE） | b（SE） |
| --- | --- | --- | --- | --- |
| 2 | 9、136、1,457 | 0、0、1 | 0.6994（0.1108） | −3.5556（0.5024） |
| 3 | 25、93、224、1,260 | 0、1、2、3 | 0.6245（0.0660） | −3.1562（0.3992）、−2.0303（0.2350）、−2.8726（0.3086） |
| 4 | 51、113、222、252、964 | 0、1、2、3、4 | 0.5465（0.0476） | −2.4907（0.3302）、−1.9280（0.2353）、−0.5481（0.1760）、−2.3491（0.2540） |
| 5 | 135、190、240、274、235、528 | 0、1、2、3、4、5 | 0.3954（0.0328） | −1.6076（0.2940）、−1.0723（0.2528）、−0.5361（0.2292）、0.4669（0.2312）、−1.6481（0.2715） |

- a の SE は ln a の SE（0.1584、0.1057、0.0871、0.0830）に a を掛けたものです。
- **基準集団**（H6）: μ̂ = 0.0022、σ̂ = 0.9799。人を単位にした 2,000 回のブートストラップで、meanSe = 0.0540、sdRelSe = 0.0509、corr = 0.2932 です。`scale.v1.json` にはこの値をそのまま書きました（見込み幅 0）。
- **正確な補正表**（H7）: まとめの後の合計の組み合わせは 4 × 10 × 13 × 16 = 8,320 通りです。区間の正確な被覆率は、81 の節点と 80 の中点で 0.9585（θ = −3.65）〜 0.9834 で、すべて 0.95 以上です。
- **A1**: SRMSR は 0.0456、p = 0.3347。**A2**: 統計量は 0.000414、p = 0.2637。1,000 回の推定し直しのうち、H2 か H4 で失敗したものは 0 です。
- **A3**: 示す θ\* の周辺信頼性は 0.2657 です。
- **A4**: θ = −1 / 0 / 1 での E[θ\*] − θ は 0.0112 / 0.0926 / 0.2625 で、絶対値の最大は 0.2625 です。

報告だけの値（条件には入れない）:

- **事前分布のない最尤の推定**: 61 回で収束しました。a は 0.6634、0.6053、0.5361、0.3896 で、b はどれも MAP の値より 0.004〜0.18 だけ外側（絶対値の大きい側）です。
- **パラメータのブートストラップの標準偏差**（失敗のない 1,000 回の推定し直しから）: ln a は 0.1420、0.0990、0.0780、0.0792 で、b は 0.17〜0.44 です。Hessian からの SE とほぼ同じ大きさです。
- **範囲の外のパラメータ**: a が [0.2, 5] の外か、b が [−6, 6] の外のものはありません。
- **(μ̂, σ̂) と (0, 1) の差**: 平均 0.0022、標準偏差 −0.0201。較正の標本と基準集団が同じ人なので、0 と 1 に近いのは見込みどおりです。
- **区間の端**: θ ~ N(0, 1) で、下の端が開く割合は 0.0059、上の端が開く割合は 0.1593（どちらかが開く割合は 0.1652）です。
- **処理の正答率で除かない当てはめ**（設計どおりの 563 人）: 大きさ 2 の得点 0 が 14 回になり、まとめはありません。a は 0.7752、0.6929、0.5800、0.4028 です。
- **ds-002 の合計との一致**: 選んだ 534 人はすべて ds-002 の id と結び付き、533 人で 12 試行の得点の合計が `ONLINE_SYMSPAN_totalcorrectsquares` と一致しました。1 人は 7 の差があります。理由は分からず、止める条件にもしていません（H1 の 2 つの得点の列はこの人でも一致しています）。

### 基準との照合

- **止める条件**: H1〜H7 のどれにも当たりませんでした。
- **A1**（p ≥ 0.05）: 満たします（p = 0.3347、失敗の割合 0）。
- **A2**（p ≥ 0.05）: 満たします（p = 0.2637、失敗の割合 0）。
- **A3**（0.70 以上）: 満たしません（0.2657）。
- **A4**（0.10 以下）: 満たしません（0.2625）。

**判定: 試験的**。A3 と A4 を外したので、事前に決めたとおり、課題は試験的なもの（experimental）として、外した条件と値を示して出します（Q4）。`status.v1.json` の `met` は A1・A2 が真、A3・A4 が偽です。止める条件ではないので、パラメータと表は使えます。方法、条件、しきい値は変えません。

**ブートストラップそのものの確認**（`calibration-record.json`。A1・A2 の判定は変えない）:

- **較正**（推定したパラメータから同じ設計で 200 組を作り、それぞれで A1・A2 のブートストラップを行う）: 最初の当てはめが失敗した組は 0、組の中の当てはめ直しの失敗は 19,800 回中 0 でした。p < 0.05 の割合は A1 が 7/200 = 0.035、A2 が 7/200 = 0.035 で、どちらも上限 0.096 以下です。**較正は合格**です。
- **検出力**（ずれを入れたデータで 100 組ずつ）: A1 のずれでは A1 の p < 0.05 が 93/100 = 0.93（A2 は 0.02）、A2 のずれでは A2 の p < 0.05 が 100/100 = 1.00（A1 は 0.15）で、どちらも下限 0.5 以上です。最初の当てはめの失敗はどちらも 0 でした。**検出力も合格**です。
- 2 つの確認とも合格なので、A1・A2 の「満たす」は、ずれを見つけられない検査だったからではないと読めます。

### 再検査の相関（参考）

項目パラメータと `categoryOf` をオンラインの推定に固定した、補正しない EAP の θ の Pearson の相関です。括弧の中は、人を単位に 2,000 回選び直したパーセンタイルの 95% 区間です。

| 組 | 人数 | r（95% 区間） |
| --- | --- | --- |
| 実験室の 1 回目と 2 回目（両方の回で 2 つの規則を満たす id） | 185 | 0.6041（0.4663〜0.7095） |
| オンラインと実験室の 1 回目（両方で選んだ id） | 192 | 0.5081（0.3910〜0.6131） |

- 実験室の各回の前には 1-back か 3-back の課題がありました。
- 実験室の人は、オンラインの 2 課題の得点の 3 つの群から選ばれています。
- 実験室の回は、同じ課題の繰り返しの受検です。
- 実験室の人は、較正の標本（オンライン）にも入っています。
- そのため、これは NORYTHIA の画面での再検査の信頼性ではなく、条件の決め手にもしません。

### OSPAN との相関（参考）

オンラインの補正しない EAP の θ と、ds-002 のオンラインの OSPAN の部分得点（`ONLINE_OSPAN_totalcorrectletters`）の Pearson の相関は、選んだ 534 人で 0.2834（95% 区間 0.1837〜0.3850、2,000 回）です。見込んだ向き（正）です。OSPAN は同じ人がオンラインで受けたもので、OSPAN の側の処理の正答率では選んでいません。値が小さくても大きくても、条件にもデータのファイルにも関わりません。

### 読み方

- **上の側の天井**: 大きさ 2〜4 では、3 試行の合計の多くがいちばん上の得点です（大きさ 2 で 1,602 回のうち 1,457 回）。閾値もほとんどが負で、θ が 0 より上では得点の差が小さくなります。すべての試行がいちばん上の得点のときの EAP は 1.4947（`generation-record.json` の `report.maxEap`）で、表の平均の曲線は θ = 4 でも 1.3613 にしか届かず、θ が 1 を超えたあたりから平らになります。平らなところでは、EAP の小さな差が θ\* の大きな差になり、上の端が開くことも多くなります（θ ~ N(0, 1) で 0.1593）。
- **A3 と A4 を外したのはこのため**: θ = −1 では偏りは 0.0112 と小さく、θ = 0 で 0.0926、θ = 1 で 0.2625 と上の側で大きくなります。θ\* の周辺信頼性が 0.2657 と低いのも、上の側の θ\* のばらつきによります。表の作り方の誤りではありません（表の平均は数え上げの EAP の平均と一致し、区間の被覆率はどの θ でも 0.95 以上です）。計画では「A4 は作り方からして満たすはず」としていましたが、それは天井の効果を見込んでいませんでした。
- **区間は保たれる**: 被覆率は 0.9585〜0.9834 で、区間は広いものの、示す区間が真の値を覆う割合は条件どおりです。
- **適合の条件は満たした**: 組ごとの適合と出現の交換可能性は、ブートストラップで外れませんでした。出題の順は大きさの昇順に固定なので、A2 は同じ大きさの中の練習と干渉も拾いますが、その差は見えませんでした。ただし、満たしたことは適合の証明ではありません（下の「限界」と、上のブートストラップそのものの確認）。
- **まとめは 1 か所だけ**: まれなカテゴリの規則で変わったのは大きさ 2 の下の端だけです。処理の正答率で除かない当てはめでは、そこもまとめられませんでした。

### 限界

- **精度が低い**: 12 試行、最大 42 個の四角で、上の側の天井があります。θ\* の周辺信頼性は事前に決めた下限に遠く、上の側の値はとくに不確かです。結果には外した条件を示します。
- **標本**: 自分で応募したポーランドの 18〜40 歳で、多くが女性、監督のないオンラインの実施です。基準集団はそのうち処理の正答率の規則を満たした 534 人で、ポーランドの若い成人全体ではありません（見込み幅 0）。
- **パターンが違う**: パラメータは元のスクリプトの画像での値です。NORYTHIA のパターンの難しさが違えば、処理の負荷と再生の得点も変わるかもしれず、データを集めないと分かりません（#11）。
- **ブートストラップの確認は粗い**: 較正は 200 組と 99 回、検出力は 2 つの合わない形だけです。
- **再検査の相関は弱い証拠**: 上の「再検査の相関（参考）」の 4 つの事情があります。
- **すべてを知らずに決めたものではない**: 論文の標本の説明と ds-002 の列の名前は、方法を決める前から見えていました（上の「値を求める前に見えていたこと」）。得点の値から決めた定数はありません。
- **事前の登録が決めていなかった実装の細部**（どれも結果を見る前に決め、結果を見て変えていない）:
  - Hessian は、罰則つきの周辺対数尤度の解析的な勾配（Fisher の恒等式による）を、刻み `MODEL.HESSIAN_STEP` で中心差分したもの（対称にそろえる）。M ステップは、大きさごとに、値が下がらないように刻みを半分にする Newton 法を、変化が 1e-12 より小さくなるまで繰り返します。
  - A2 の Var_r は 3 で割る分散です（p 値はこの定数倍によりません）。
  - A3 の θ ~ N(0, 1) の積分は、事前に決めた格子（`MODEL.GRID_*`）の上の正規化した重みで行い、得点の組み合わせについては正確に数えます。
  - 確認の入れ子の推定し直しの salt は `"cal:" + r + ":" + b` と `"power:" + design + ":" + r + ":" + b` です。自分の当てはめが H2 か H4 で失敗した確認のデータは、その割合の分母と分子から外します（今回の数は上の確認の段落）。
  - パーセンタイルの区間は、並べた値の t = floor(0.025 × 回数) 番目と、上から同じ番目です。
  - `model.v1.json` は、計画では手書きでしたが、`rule.ts` の定数から生成します（値は同じで、`public/data/` を手で直さないため）。所要時間の見込み（10 分）は NORYTHIA の設計上の見込みで、測っていません。
  - 計画の「3 つのコマンド」は、1 つのファイル（`tools/symmetry-span/cli.ts`）の 3 つの副コマンドにしました。
  - あるデータで 1 つの試行の得点が全員同じだと、A1 の観測の相関を求められません。事前の登録はこの場合を決めていないので、止める条件 H1〜H7 にも、数える当てはめ直しの失敗（H2・H4 だけ）にも入れません。推定と確認は、その時点で止まって何も書かず、試行の番号とデータ（選んだオンラインの標本か、作ったデータの salt と seed）を示して 0 以外で終わります（`tools/symmetry-span/fit.ts` の `ZeroVarianceStop`）。得点が全員同じかどうかは整数のカテゴリで正確に確かめます。浮動小数点で足した平均からの差は 0 にならず、相関が 1 に近い値になってしまうためです。

### 短縮版（#18）

所有者の決定（2026-12-17）で、ノーマルモードで受ける短縮版を、事前の登録のあとに足しました。事前に決めた方法と条件の外にあり、上の「事前に決めた条件」と凍結したファイルは変えていません。

- **定義**（表を求める前に `tools/symmetry-span/generate.ts` の `SHORT` に決めた）: 4 つの大きさを 2 試行ずつ、全 8 試行を、2、2、3、3、4、4、5、5 の決まった順番で出します。通常版の前から 8 試行をとると大きさ 5 がなくなり、上の側がさらにつぶれるため、大きさをそろえて減らしました。所要時間の見込みは 7 分で、NORYTHIA の設計上の見込みです（測っていません）。
- **採点**: 同じ項目パラメータで EAP を求め、短縮版の試行だけで作った正確な補正表（`correction.v1.json` の `forms.short`）で補正します。表の作り方は通常版と同じです。
- **表の値**（`generation-record.json` の `short`。報告だけで、条件には入れない）: 合計の組み合わせは 2,079 通りで、区間の正確な被覆率の最小は 0.9572（θ = −3.55）です。示す θ\* の周辺信頼性は −0.1907 で、通常版の 0.2657 よりさらに低く、0 を下回ります（θ\* と θ の差の二乗の平均が、θ の分散 1 より大きい）。θ = −1 / 0 / 1 での偏りの絶対値の最大は 0.3965 です。θ ~ N(0, 1) で区間のどちらかの端が開く割合は 0.2339 です（通常版 0.1652）。
- **読み方**: 短縮版の値は、通常版よりさらに精度が低く、区間が広くなります。課題は試験的なままで、短縮版も試験的な値として示します。詳しく測りたいときは通常版を受けます。

### 練習の回数（#18）

所有者の決定（2026-12-24）で、練習を元の手順の半分ほどに減らしました。練習が長いという所有者の指摘によるもので、通常版と短縮版の両方に当てはまります。上の「事前に決めた条件」と凍結したファイル（`rule.ts` の `PRACTICE`）は元の手順のまま残し、実際に出す回数は `tools/symmetry-span/generate.ts` の `SHOWN_PRACTICE` に置きます。

- **回数**: 四角だけは 4 試行（2、2、3、3）から 2 試行（2、3）、判断だけは 15 回から 8 回、両方は 3 試行から 2 試行です。部分の順、両方の試行の大きさ、正誤の示し方は変えていません。
- **制限時間への影響**: 判断の制限時間の式（平均 + 2.5 × 標準偏差、n − 1）と収める範囲は同じで、もとにする反応時間が 15 個から 8 個になります。そのため、制限時間の人ごとのばらつきが大きくなります。目安として、反応時間が対数正規分布に従い、練習と本番で速さが変わらないと仮定したシミュレーション（対数の標準偏差 0.3 と 0.5、それぞれ 20 万回）では、本番の判断が制限時間を過ぎる割合の平均は 0.034 と 0.045 から 0.048 と 0.061 に、その割合が 0.15 を超える人の割合は 0.012 と 0.023 から 0.061 と 0.091 に増えます。実際の反応時間で確かめた値ではありません。
- **得点への影響**: 採点するのは四角の位置だけなので、採点の式と補正表は変わりません。過ぎた判断は誤りとして数えるので、処理の正答の割合の印は付きやすくなります。項目パラメータは元の手順（判断の練習 15 回）で受けた人の回答から求めたもので、練習を減らした影響は確かめていません。
- 所要時間の見込み（通常版と短縮版）は設計上の見込みのまま変えていません。

### 問題の数（2026-12-26）

所有者の求め（2026-12-26）で、図形以外の課題の問題を増やしました。この課題は変えていません。四角の位置と模様は、受けるたびにシードから新しく作っていて、決まった数の問題を持たないためです。覚える個数（`rule.ts` の定数）を増やすと、回答のないパラメータが要ります。

### 作り直し

```bash
node tools/symmetry-span/prereg-check.ts          # 事前の登録の固定を確かめる
npm run gen:symmetry-span:estimate                # 推定し直して tools/symmetry-span/estimates.json を書く
npm run gen:symmetry-span:estimate -- --check     # 求め直して比べるだけ（npm run test:slow の estimate.slow.test.ts も同じ）
npm run gen:symmetry-span                         # public/data/symmetry-span/ と generation-record.json を書く
npm run gen:symmetry-span -- --check              # 作り直して比べるだけ（CI）
npm run sim:symmetry-span:calibration             # ブートストラップそのものの確認を求め、calibration-record.json を書く
npx vitest run tools/symmetry-span src/core/symmetry-span
```

- どのコマンドも、最初に事前の登録の固定を確かめ、外れれば何も求めません。止める条件に当たったときは、条件の id を示して 0 以外で終わり、何も書きません。
- `calibration-record.json` は手で実行して書くので、確認が実行するコードのファイル（`calibration.ts` の `CALIBRATION_CODE_FILES`）の SHA-256（改行を LF にそろえる）を `codeHash` に持ちます。`calibration-record.test.ts` が今のファイルと比べ、コードを変えたのに記録を作り直していなければ失敗します。
- `.github/CODEOWNERS` は、「事前に決めた条件」に挙げた 4 つのファイルに加えて、固定を外せるファイルも所有者のものにしています。`CODEOWNERS` 自身、`package.json`、テストの設定（`vite.config.ts`・`vitest.slow.config.ts`。課題のテストを実行するかどうかを決める）、`tools/markdown-section.ts`（`prereg-check.ts` が節を取り出すのに使う）、`tools/symmetry-span/` のすべて（確かめを飛ばすかどうかを決めるコマンドを含む）、`src/core/symmetry-span/acceptance.ts`、ds-009 です。`prereg-check.test.ts` がこの範囲を確かめます。「事前に決めた条件」の見出しは、対称スパン課題の節の中にちょうど 1 回だけあることも確かめます（前に置いた写しで比べさせないため）。
- 実装は、モデルと EAP が `src/core/symmetry-span/gpcm.ts`・`eap.ts`、ファイルの形と検証が `schemas.ts`、まれなカテゴリの規則が `tools/symmetry-span/collapse.ts`、推定が `estimate.ts`、適合の統計量が `fit.ts`、ブートストラップの 1 回が `gof.ts`、スレッドが `tasks.ts` と `worker.ts`、基準集団が `norms.ts`、報告だけの相関が `retest.ts`、全体と記録が `estimates.ts`、正確な表が `tables.ts`、データの生成が `generate.ts`、確認が `calibration.ts`、コマンドが `cli.ts`、固定の確かめが `prereg-check.ts` です。
- 実行時間（手元の 24 コア）: 推定は 25.6 秒、生成は 1 秒ほど、確認は 668 秒（24 スレッド。`codeHash` を足したあとの作り直しで、値は前の 690 秒・22 スレッドの実行とすべて同じ）でした。

## 心的回転課題のパラメータ推定（#13）

視空間（Gv）の課題として、時間を区切った立方体の心的回転課題（10 個の立方体をつないだ図の、回転させた同じ図を選択肢から選ぶ課題）を、図形の課題と対称スパン課題とは別の検査として足します（#13）。手順は Jost & Jansen (2024)（doi:10.1177/17470218231200127）に従い、項目パラメータは、その研究のデータの記録 Jost (2022)（PsychArchives、doi:10.23668/psycharchives.8110、CC BY 4.0）から NORYTHIA が推定し直します。データは ds-010 の `mr-scores.csv` などで、生データと処理済みのファイルから `tools/mental-rotation/extract.ts` で抜き出したものです。

この節の「方法」と「事前に決めた条件」は、データから項目パラメータ、信頼性、適合の統計量、表のどれも計算する前に書き、`tools/mental-rotation/rule.ts`・`src/core/mental-rotation/acceptance.ts` と ds-010 の 5 つのファイル（`mr-scores.csv`・`figure-cells.json`・`design-summary.json`・`sample-totals.json`・`gate-record.json`）と一緒に置きました（2026-12-08）。それまでにデータから読んだのは、下の「ファイルの形から決めたこと」と「値を求める前に見えていたこと」に書いたものだけです。`tools/mental-rotation/prereg.test.ts` がこれらのファイルと「事前に決めた条件」の節の SHA-256 を固定し、`rule.test.ts` が下の定数と `rule.ts` の値が一致することを確かめます。結果を見て、方法、条件、定数を変えません。

マージの前に所有者が確かめること:

- **基準集団の定義**: 基準は、論文の分析の標本と同じ 838 人（著者の外れ値の印が FALSE で、1 年以内の経験と 3 回を超える経験のどちらの印も「yes」でない人）です。「ドイツ語圏のオンライン標本」として定義し、そう書きます（Q1）。性別は尋ねず、1 つの基準にまとめます（Q2）。見込み幅は 0 です。
- **人ごとの得点を置くこと**（Q8、2026-12-07 に決定）: 人ごとの 4 つのブロックの得点の組は、公開の生データから計算し直すと、ほとんど一意に元の行（年齢、性別、学歴）と結び付きます。所有者の決定に従って行を置き、一意に結び付けられる割合の上限を 1.00 とし、測った割合（0.9593）を ds-010 の `linkage-gate.json` と `NOTICE.md` に書きました。
- **採点が元の研究と違うこと**（Q7）: 8 個の選択肢の試行は、正しく選んだ数の部分点にします。論文は 4 つすべてが正しいときだけ 1 点としていて、NORYTHIA の基準は NORYTHIA の採点で数え直したものです。
- **計画から変えたこと**: 下の「ファイルの形から決めたこと」の終わりの「計画との違い」。

### 元の手順の確認

論文の本文（CC BY 4.0 のオープンアクセスの版。リポジトリには置かない）で確かめたことです（2026-12-08）。論文の文は写さず、NORYTHIA の言葉で書きます。事前の登録（doi:10.23668/psycharchives.5394、PsychArchives、2022-02-11）の文書の PDF はサーバーのエラーで読めず、読んだのは記録の要約だけです（表の最後の行）。手順の事実の出どころは論文です。

| 事実 | 出どころ |
| --- | --- |
| 参加者はドイツの 2 つのオンラインパネル（Bilendi と Respondi）で集めた。STEM の分野と関わりがなく、心的回転の検査を受けたことのない成人を対象にし、STEM の分野で働くか学んだ人は事前の質問で除いた。謝礼はパネルの規定による | 論文の方法の記述 |
| 外れ値の簡単な検出は実施の間に行い、最終の標本に入る記録が 868 になった時点で締め切った。記録は全体で 1,251 | 論文の方法の記述 |
| 実施はオンライン（OSWeb 1.3.11 / OpenSesame 3.3.6、JATOS で配信）。15〜20 分を見込み、一人で受けるよう求めた（監督はない）。選択はマウスのクリック | 論文の方法の記述 |
| 同意はデジタルのチェックボックスで得た。匿名での共有と学術利用への同意を含む。Ethikkommission bei der Universität Regensburg の承認（No. 20-2096_1-101） | 論文の方法の記述 |
| 最終の標本は 838 人（女性 421、男性 417）、年齢は平均 42.58、標準偏差 12.54 | 論文の方法の記述 |
| 経験は検査の後で尋ねた。1 年以内に心的回転の検査を受けた（acute）か、3 回を超えて受けた（chronic）人を除いた（女性 9、男性 14、合わせて 23）。どちらでもない経験の人（女性 5、男性 15）は残した | 論文の方法の記述 |
| 外れ値の手続き (1): 試みた試行の正答率が偶然の水準（.5）より低い人を除いた（232） | 論文の統計の分析と、結果の外れ値の記述 |
| 外れ値の手続き (2): 使った時間の相対値と、試みた試行の正答率の和が 1 より小さい人を除いた（156）。実施の間の計算は、制限時間を考えに入れていなかった | 同上 |
| 外れ値の手続き (3): 全体の正答率が .66 未満で、いちばん左の選択肢を選んだ試行が 90% を超えるか 10% 未満の人を、外れ値の候補として調べた | 同上 |
| 外れ値の手続き (4): 全試行の半分より少なく試み、正答率が .66 未満の人を、除くかどうか調べた（試みが少なすぎるとして 2 人を除いた） | 同上 |
| 成績の外れ値は全体で 390（男性 216、女性 173、diverse 1） | 結果の外れ値の記述 |
| ブロックは 4 つで、それぞれ 3 分、1 種類の試行。選択肢はブロックごとに 48（2 個 × 24 試行か、8 個 × 6 試行）。選択肢の数（2 か 8）と並べ方（paired か mixed）の組ごとに 1 ブロックで、ブロックの順は人ごとに無作為 | 論文の方法の記述 |
| ブロックの中では、立方体のモデルと目標の角度の組を、ほかの組をすべて見せるまで同じ組が出ないように無作為に並べた。向きと選択肢の角度は、同じ図が二つ並ばず、すべての選択肢が目標と角度で違うように無作為に決めた（インラインの JavaScript の Fisher–Yates） | 論文の方法の記述 |
| 配置: 目標が左、選択肢は左から右に並び、目標の後に 50 px の間をあける（1920 × 1080 のとき）。8 個のときは 4 個ずつ 2 行。paired では、選択肢が対ごとに左右の鏡像で正準の軸にそろい、目標が回転している。mixed では、目標が正準の軸にそろい、選択肢は無作為の順 | 論文の方法の記述 |
| 回転: 図は z 軸（鉛直）で回してから x 軸（水平）で回した。2 つの基本の向きの角度（x, y, z）は −15°、0°、±15°、角度の差は 45°、回転の軸は z | 論文の方法の記述 |
| 回答: 選択肢はクリックで選び、もう一度のクリックで外す。右下の続けるボタンは、ちょうど半分を選んだときだけ押せる。前の試行には戻れない | 論文の方法の記述 |
| 表示: ブロックの間は、左上に試行の番号とブロックの試行の数、右上に残り時間。各ブロックの前に、試行の数、選択肢の数、制限時間を知らせた（並べ方は知らせない）。ブロックの間に自分のペースで休める | 論文の方法の記述 |
| 練習: 条件ごとに 1 つの 4 試行を無作為の順に行い、時間は 15 分まで。選んだ選択肢の周りの赤か緑の枠で正誤を示した | 論文の方法の記述 |
| 論文の採点: 参加者には、正しい選択肢をすべて選んだときだけ 1 点と知らせた（全部か無か）。試みなかった試行は誤り。制限時間に終わっていなかった試行は、選んだのが図の半分以下なら評価し、そうでなければ試みなかったものとした。NORYTHIA はこの採点から離れる（Q7） | 論文の方法の記述 |
| 図: Jost & Jansen (2020) の刺激のライブラリーで、Peters & Battista (2008) のモデル 2〜8 と 12〜16 から作った。NORYTHIA はどちらも使わず、図は自前の生成器で作る | 論文の方法の記述 |
| 事前の登録の記録の要約: 予定は 860 人、OpenSesame、ブロックごとに 3 分の制限、STEM と関わりがなく心的回転の経験のない人を対象 | 事前の登録の記録（PDF は読めていない） |

記載なし（どれも推定や記憶で埋めていません）:

- 端末の制限（パソコン、タブレット、スマートフォンのどれで受けたか、画面の大きさ）。
- 外れ値の手続き (2) の「使った時間の相対値」を、1 回の受検から決まった定数で求める式。
- 外れ値の手続き (3) と (4) を自動で当てる規則。論文は、候補として調べたと書いています。
- 事前の登録の文書の中身（PDF を読めていない）。

### ファイルの形から決めたこと

元のファイルの形と、リンクと選び方に要る人数だけを確かめて決めました（2026-12-07〜08）。

| 定数 | 決め方（計画で先に決めた規則） | ファイルか論文で分かったこと | 値 |
| --- | --- | --- | --- |
| `PROCEDURE.ORDER_SCHEME` | 選んだ人のブロックの条件の順の度数を、`MIN_CELL` 人以上のセルに限って割合にし、アプリはその割合で引く。一様の引き方には切り替えない | 24 通りの順がすべて現れ、どの順も 25〜47 人（`design-summary.json` の `orders`。まとめたセルはない） | `observed-frequencies` |
| `PROCEDURE.ANGLE_SCHEME` | 条件ごとの目標の角度の組と選択肢の角度の形の度数を、同じように使う | mixed のブロックの目標はいつも 0°・90°・180°・270° の組、paired はいつも 45°・135°・225°・315° の組。mixed の選択肢は、回転した図も鏡像も、目標から 45°〜315° の 7 つの差のどれか。paired の選択肢は対ごとに (0°, 0°)、(90°, 270°)、(270°, 90°)、(180°, 180°) のどれかで、回転した図が対の左のことも右のこともある | `observed-frequencies` |
| `PROCEDURE.FIGURE_SCHEME` | 選んだ人の、全試行のそろうブロックのすべてで、24 試行のブロックが 12 のモデルを 2 回ずつ、6 試行のブロックが 6 つの違うモデルを使っていれば `each-twice` と `distinct`。そうでなければ独立な一様の引き方 | 全試行のそろうブロック（2-mixed 399、2-paired 442、8-mixed 554、8-paired 596）のすべてで成り立つ | 2: each-twice、8: distinct |
| `PROCEDURE.SELECT_RULE` | 論文に書かれていればそのとおり。なければ、最後でない 8 個の試行がすべてちょうど 4 つを選んでいれば `auto`、そうでなければ `confirm` | 論文: 続けるボタンはちょうど半分を選んだときだけ押せる（2 個でも 8 個でも）。ファイル: 最後でない試行は、2 個で 1 つ、8 個で 4 つを選んでいる | `confirm`（論文による） |
| `PROCEDURE.ROTATION_AXIS` | 論文に書かれていればそのとおり。なければ鉛直の軸 | 論文: 鉛直の z 軸 | `vertical`（論文による。カメラの斜めの傾きは NORYTHIA のもの） |
| `PROCEDURE.LAYOUT` | 論文に書かれていればそのとおり。なければ対を横に並べる | 論文: 目標が左、選択肢は左から右、8 個は 4 個ずつ 2 行、paired は対ごとに並ぶ | 論文による |
| `PROCEDURE.FLAG_MIN_ATTEMPTED_ACCURACY` | 外れ値の手続きのうち、論文の定数で 1 回の受検から判断できるものはアプリの印にする。標本に対する値を使うものは当てず、限界に書く | (1) だけが当たる。(2) は相対値を決まった定数で求める式が書かれておらず、1 回の受検からは判断できないので当てない。(3) と (4) は調べるための手続きで、自動の規則ではないので当てない | 0.5 |

(1) の「試みた試行の正答率」は、NORYTHIA では、4 つのブロックで選んだ選択肢のうち正しいものの割合と読みます。2 個の試行では試みた試行のうち正しいものの割合と同じで、8 個の試行でも偶然の水準は .5 です。論文の単位（試行か選択肢か、ブロックごとか全体か）とずれるおそれがあり、限界に書きます。

ほかに、ファイルの形とリンクで確かめたことです。

- **生データの 2 つのファイル**: 区切りは `;`、改行は CRLF です。見出しは 21 列で、名前の空の列が 3 つあり、女性のファイルは最後にもう 1 つ空の列があります。id の列と mixed・paired の列はありません。行は、年齢の行（年齢、学歴、性別）、試行の行（`practice` と `main1`〜`main4`）、経験の行、空の行の 4 種類です。男性のファイルは 42,385 行（空 71、年齢 1,206、試行 40,454、経験 654）、女性のファイルは 38,607 行（空 0、年齢 1,019、試行 36,991、経験 597）でした。
- **記録の区切り**: 年齢の行から次の経験の行までを 1 つの記録とします。経験の行のある記録は 1,251（男性 654、女性 597）で、論文の記録の数と同じです。経験の行がないまま次の年齢の行かファイルの終わりになる記録は 974 で、途中でやめた人のものとして数え、使いません。
- **性別の違うファイル**: 男性のファイルに性別が female の年齢の行が、女性のファイルに male の行があります。リンクと数え方は、ファイルではなくその行の値によります。
- **試行の行**: 配列（選択肢の角度、選んだもの、正誤、正しい選択肢）の長さは選択肢の数と同じで、正しい選択肢は 2 個で 1 つ、8 個で 4 つです。届かなかった試行は行がなく、ブロックの最後の行は選び終わっていないことがあります（選んだ数が 0、8 個で 1〜3、または正しい選択肢の数より多い）。反応時間に負の値が 1 つあります（-5468）。リンクには値をそのまま使います。
- **処理済みのファイル**: 120,000 行で、1,250 の id のそれぞれに 96 行（ブロックごとに 24 行。8 個のブロックは試行ごとに回転した図の 4 行）です。ブロックの条件（選択肢の数と並べ方）はブロックの中で変わらず、人ごとの値（学歴、性別、経験、外れ値の印）は人の中で変わりません。
- **リンク**（`LINK`）: 1,250 の id のすべてが、経験の行のある記録のちょうど 1 つと一致し、2 つの id と一致する記録はありません。どの id とも一致しない記録は 1 つです。リンクしたブロックの選択肢の数もすべて一致しました。
- **数**: 外れ値の印が FALSE の id は 861、そのうち選んだ人は 838 です（G2）。選んだ人は女性 421、男性 417、年齢の平均 42.58、標準偏差（n − 1）12.54 で、論文と一致します（G3）。生データから求めた試行の得点は、処理済みのファイルの hit の行の数とすべての試行で一致しました（G4）。選んだ人の年齢は 18〜75 歳です（G5）。生データには 3 歳、12 歳、88 歳などの年齢の行がありますが、選んだ人には入っていません。
- **最後でない試行の選んだ数**: 選んだ人では、どの条件でもすべて正しい選択肢の数と同じでした。選んだ数が正しい選択肢の数より多い試行はブロックの最後の行にだけあり、選んだ人では、どの条件でもその人数が `MIN_CELL` に満たないので、`design-summary.json` には数を分けずに書きました（下の「計画との違い」）。

**計画との違い**（どれも値を求める前に決め、得点を見て選んだものではありません）:

- **セルの数え方**: 集計のセルの大きさは、そのセルに入る選んだ人の数としました。`design-summary.json` の度数の表、`figure-cells.json` の 48 のセル、`sample-totals.json` の人数を数えます。計画の G7 は前の 2 つのファイルだけでしたが、人数の合計のファイルも入れました。`MIN_CELL` に満たないセルは `other` にまとめ、`other` が `MIN_CELL` に満たなければ、人数のいちばん少ないセルを足していきます。人のいないセルは数えません。
- **下の端と上の端の割合**（`scoreBounds`）: `mr-scores.csv` の行から求め直せる値で、新しい情報を足さないので、セルの規則には入れずにそのまま書きました。CI はこの一致を確かめます。
- **経験の数**: `sample-totals.json` には、経験あり、経験なし、経験で除いた人の 3 つの数だけを書きました。1 年以内と 3 回を超えるの別の数は、`MIN_CELL` に満たないセルがあるので書きません。
- **一意に結び付けられる割合の母集団**: `docs/reference/datasets/README.md` の「置かない属性があるときの抜き出し」の定義どおり、元のファイルの 1,250 人全員（外れ値の印が TRUE の人も含む）について、置いた列の組を求め直し、置いた 861 行のうち、その組を持つ人がちょうど 1 人の行の割合を求めます（分母は置いた行）。比べる値は 4 つのブロックの得点と `selected` で、`selected` は全員に同じ規則で付けます（外れ値は 0）。最初の計画では外れ値でない 861 人の中だけで数えましたが、それは定義の量の上限にすぎないので、定義どおりに直しました。値は 826 / 861 = 0.9593 で、直す前と同じでした。
- **G1 の確かめ**: 計画のリンクの規則に加えて、リンクしたブロックの選択肢の数が処理済みのファイルの条件と同じことも確かめます。
- **`imports.test.ts`**: 計画の「`tools/symmetry-span/prereg-check.ts` を import するのは `tools/mental-rotation/prereg-check.ts` だけ」は、対称スパン課題の自分のファイルを除き、この課題のファイルの中で、と読みました。

### 値を求める前に見えていたこと

- 論文の本文（標本、手順、外れ値の手続き）と、事前の登録の記録の要約。
- 計画のために 2026-12-07 に数えたこと: 処理済みのファイルの行と id の数、外れ値の印と経験の印の人数、反応時間が NA の行の割合、生データの行の種類の数、全部か無かの採点での正解の試行の数（外れ値と途中でやめた人を含むすべての記録で、2 個の試行の 70.8%、8 個の試行の 23.0%）、1 つの id のリンク。
- 計画の調査で見たこと: 回転角ごとの正答の行の割合と、残した 861 人の 96 のうちの hit の数の四分位（53、65、77）と、90 以上の人の割合（4.8%）。Q7 の採点では、これは凍結する合計点の統計そのものです。
- 抜き出しのツールが書いた値: `design-summary.json` の度数（順、角度、図の使い方、選んだ数）、ブロックの下の端と上の端の人数（どのブロックも下の端は 0 人、上の端は選んだ人の 2.7%〜7.0%）、`figure-cells.json` の図ごとの単位と正解の数、一意に結び付けられる割合（0.9593）。
- そのため、ここでいう事前の登録は「項目パラメータ、信頼性、適合の統計量を一つも計算する前に決めた」もので、「得点を見ずに決めた」ものではありません。
- 定数の多くは、対称スパン課題の値を、この課題の定数として持ち直したものです。このデータで新しく決めたのは、ファイルの固定、リンクと選び方、得点と完了の定義、ゲート、`MIN_CELL` と `MAX_MATCHABLE_SHARE`、上の「ファイルの形から決めたこと」の定数、図の見込み幅と生成器の定数、ブートストラップの確認の合わない設計、シード（`SEEDS.SEED`）と salt、基準の id です。得点の値から決めた定数はありません。

### 方法

- **データ**: ds-010 の `mr-scores.csv` の、`selected` が 1 の行（H1 で 838 に固定する）。4 つの列はブロックの得点です。861 人での当てはめは報告だけにします。
- **選び方**（`SELECTION`）: 処理済みのファイルの `outlier` が `SELECTION.NON_OUTLIER` で、`experienceAcute` と `experienceChronic` のどちらも `SELECTION.EXCLUDED_EXPERIENCE` でない人。「no」と NA は残します。著者の印だけに拠り、印を作り直しません。
- **リンク**（`LINK`）: 生データの記録は、年齢の行から次の経験の行までです。経験の行のない記録は数えて使いません。記録と処理済みのファイルの id は、ブロックごとに、記録の試行の（モデル、反応時間）の組の集合と、その id の反応時間が NA でない行（`miss` の行を含む）の組の集合が等しく、`LINK.AGREE` の値がそろうときに一致とします。リンクは手元のメモリの上で行い、結果の id も対応も書きません。
- **試行の得点**（Q7、`SCORE`）: 選んだ選択肢のうち正しいものの数です。2 個の試行は 0 か 1、8 個の試行は 0..4 です。正しい選択肢の数より多く選んだ試行は `SCORE.OVER_SELECTED`（アプリではそれより多く選べません）。届かなかった試行は `SCORE.UNREACHED`（Q3）です。
- **締め切り**（`SCORE.DEADLINE`）: 選択と確定は、ブロックの締め切りより厳密に前のときだけ数えます。締め切りの瞬間とその後のものは記録しません。締め切りで開いていた試行は、それまでに記録した選択で採点します（`SCORE.OPEN_AT_DEADLINE`）。元のデータの途中の最後の行と同じ扱いです。
- **ブロックの得点**（`SCORE.BLOCK`）: 試行の得点の和で、どのブロックも 0..`DESIGN.BLOCK_MAX`（24 試行 × 1、6 試行 × 4）です。反応時間はブロックの制限を通してだけ入ります。
- **完了**（`COMPLETED`）: 選んだ数が正しい選択肢の数（1 か 4）と同じ試行です。途中の最後の行は採点しますが、完了には数えません。
- **図のセル**: 選んだ人の完了した試行だけを、（条件、図）ごとに数えます。2 個の試行は 1 単位、8 個の試行は 4 単位で、正解の数は正しく選んだ数です。
- **モデル**: ブロックごとの GPCM です。4 つのブロックの得点をそれぞれ 1 つの多値の項目とし、180 秒の制限はその項目の定義の一部です。届かなかった試行とブロックの中の位置は得点の中に入ります。選んだ標本では θ ~ N(0, 1) とします。選択肢の数と並べ方が 4 つの項目を決め、それぞれが識別力と閾値を持ちます。角度とブロックの順は、元のデータでは人ごとに無作為で、アプリでも同じ度数から引くので、モデルには入れず周辺化します。
- **まれなカテゴリの規則**: 対称スパン課題と同じ機械的な規則（下の端、上の端、内側の順にまとめる）を、ブロックごとに `MODEL.MIN_CATEGORY_COUNT` で当てます。結果は、元の得点 0..24 からモデルのカテゴリへの対応 `categoryOf` です。カテゴリが 2 つより少なく残るブロックがあれば H3 で止めます。
- **推定**: Bock–Aitkin の EM による周辺事後最頻値（marginal MAP）で、(ln a, b) に制約を置きません。格子は `MODEL.GRID_MIN` から `MODEL.GRID_MAX` まで `MODEL.GRID_POINTS` 点、事前分布は ln a ~ N(`MODEL.LN_A_PRIOR_MEAN`, `MODEL.LN_A_PRIOR_SD`²)、b ~ N(`MODEL.B_PRIOR_MEAN`, `MODEL.B_PRIOR_SD`²)、始めの値、許容誤差、反復の上限、Hessian の刻み、再出発の数と範囲は `MODEL` のとおりです（対称スパン課題と同じ値）。
- **乱数**: すべて `rngFor(SEEDS.SEED, salt)`（`src/core/irt/rng.ts`）から取り、salt はこの課題のものです。再出発は `SEEDS.RESTART` + i、適合のブートストラップは `SEEDS.GOF` + b、基準集団は `SEEDS.NORM` + b、ブートストラップの確認は `SEEDS.CALIBRATION` + r と `SEEDS.POWER` + design + ":" + r、図の選び方は `SEEDS.FIGURES` です。
- **分散のないブロック**（`ZERO_VARIANCE`）: 実データでどれかのブロックのモデルのカテゴリに分散がなければ止めます（H9）。ブートストラップと確認のデータでは推定し直さず、失敗した推定し直しとして数え、p から外し、失敗の割合に入れます。検出力のデータでは「棄却しない」と数えます。
- **基準集団**: 項目パラメータを固定し、選んだ標本に N(μ̂, σ̂²) を `fitMarginal`（`tools/norms/latent.ts`）で当てはめます。人を単位にしたブートストラップ（`BOOTSTRAP.NORM_REPLICATIONS` 回）で `meanSe`、`sdRelSe`、`corr` を求めます。1 つのまとめた基準で（Q2）、見込み幅は `SCALE.ALLOWANCE`、基準の id は `SCALE.REFERENCE_ID` です。基準は「ドイツ語圏のオンライン標本」で、ドイツ語圏の成人全体ではありません。
- **補正表と精度**: シミュレーションではなく、正確に求めます。ブロックごとに出現が 1 つなので、EAP は Σ_c a_c × category_c だけで決まります。得点の組は多くても 25⁴ = 390,625 通りで、真の θ の節点（`TABLE.THETA_MIN` から `TABLE.THETA_MAX` まで `TABLE.THETA_STEP` 刻み）のそれぞれで、EAP の平均と `TABLE.TAIL`・1 − `TABLE.TAIL` 点をこの数え上げから求めます。平均は小数 `TABLE.DECIMALS` 桁に丸め、下限は切り下げ、上限は切り上げます。
- **図の見込み幅**（Q5、`MARGIN`）:
  - `figure-cells.json` から、条件 c と図 m ごとに p̂_cm = 正解の数 / 単位の数、ℓ_cm = logit p̂_cm とします。
  - û_m = 4 つの条件にわたる (ℓ_cm − その条件の ℓ の平均) の平均、Cov(û) は二項分布の分散から中心化を含めてデルタ法で求めます。
  - 図の間の分散は τ̂² = max(0, (Σû_m² − tr Cov(û)) / (`MARGIN.SOURCE_FIGURES` − 1)) です。
  - logit の尺度のずれは d = √(τ̂²(1/`MARGIN.SOURCE_FIGURES` + 1/`MARGIN.OWN_FIGURES`)) です。
  - θ への写し: ΔE = Σ_c U_c × [logistic(logit p̄_c + d) − p̄_c]（U_c はブロックあたりの完了した単位の平均、p̄_c は条件 c のまとめた正解の割合）、D = ∫ dE[Σ_c category_c | θ]/dθ · φ(θ) dθ（推定の格子の上）、σ_Δ = ΔE / D。
  - 真の θ での区間は、ずれ Δ ~ N(0, σ_Δ²) で混ぜた θ\* の分布の 2.5% 点と 97.5% 点で、±`MARGIN.SPAN_SD`·σ_Δ の `MARGIN.POINTS` 点の等間隔の点で求めます。σ_Δ = 0 なら見込み幅のない表と同じです。
  - 平均の曲線は Δ = 0 のものを使います。同じ図をすべての人が受け、ずれはすべての人に共通なので、見込み幅は信頼性（A3）と偏り（A4）には入れません。
  - 近似と限界: 1 つの σ_Δ をすべての θ に使い（標本の平均の傾きから。得点の曲線が平らな両端では小さすぎる）、ΔE は元の得点、D はモデルのカテゴリの単位（まれなカテゴリをまとめたところでだけ違う）、図の効果は完了した試行の正答を通してだけ働き、届いた試行の数は変えないものとします。図の間のばらつきだけを含み、NORYTHIA の図と元の図の系統的な違いは含みません。
- **図の作り方**（Q4、`GENERATOR`。NORYTHIA のもの。ライブラリーのファイル、画像、GPL のデータは使わない）:
  - 10 個の単位の立方体を、直角の曲がり 3 つでつないだ 4 本のまっすぐな腕で作ります。腕の長さは `GENERATOR.ARM_MIN`〜`GENERATOR.ARM_MAX`（角を共有し、和が `GENERATOR.ARM_SUM`）です。
  - 長さと向きの組をすべて数え上げ、24 の回転と道の逆向きで正準の形にそろえます。
  - 平面の図、自分に触れる図（続いていない 2 つの立方体が面を共有する）、ある回転で鏡像と同じになる図を除きます。8 つの角度のどれかで、見える面のない立方体がある図も除きます。
  - 正準の形を並べ、`rngFor(SEEDS.SEED, SEEDS.FIGURES)` で `GENERATOR.COUNT` 個を選びます。
  - 描画は、固定した斜めの正射影のカメラ、`PROCEDURE.ROTATION_AXIS` のまわりの回転、裏面の除去、奥から順の塗り、`--item-*` の変数の 3 つの面の明るさ（明暗のどちらでも同じ）、SVG の多角形の属性だけで行います。鏡像の選択肢は図を鏡に写したものです。
  - ライブラリーの配置と重なっても、偶然の一致として記録します（Q4）。
- **出題**: ブロックの順は `PROCEDURE.ORDER_SCHEME`、角度は `PROCEDURE.ANGLE_SCHEME`、図の使い方は `PROCEDURE.FIGURE_SCHEME`、回答は `PROCEDURE.SELECT_RULE`、回転の軸は `PROCEDURE.ROTATION_AXIS`、配置は `PROCEDURE.LAYOUT` によります（上の「ファイルの形から決めたこと」）。度数は `design-summary.json` から取り、`MIN_CELL` 人に満たずにまとめたものは引きません。形は元の 4 ブロックの 60 試行そのままで、短い版は作りません。
- **練習**（`PRACTICE`）: 採点しない 4 試行（条件ごとに 1）で、選んだ選択肢の正誤を示します。NORYTHIA では時間を区切りません。
- **印**: 1 回の受検で、選んだ選択肢のうち正しいものの割合が `PROCEDURE.FLAG_MIN_ATTEMPTED_ACCURACY` より低ければ印を立てます（外れ値の手続き (1)）。手続き (2)〜(4) は当てず、基準集団より利用者の確かめが少ないことを限界に書きます。
- **共有するコード**: 対称スパン課題のモジュールは、それ自身と、それが import するもののどれも `tools/symmetry-span/rule.ts` を読まないときだけ使い、名前はそれを定義するモジュールから import します。使えるのは `categoryProbs`・`logNormalizer`・`makeGrid`（`src/core/symmetry-span/gpcm.ts`）、`makeTotalsEap`・`posteriorFromTotals`・`eapFromTotals`（`src/core/symmetry-span/eap.ts`）、`roundAcceptance`（`src/core/symmetry-span/acceptance.ts`）、`rngFor`、`correctEstimate`、`fitMarginal`、`markdownSection`、`gitReader`（`tools/mental-rotation/prereg-check.ts` だけ）です。`sittingTotals`・`eapFromScores`・`modelCategory` は、項目を大きさで引くため使いません（ここでは 4 つのブロックの大きさが同じ）。`tools/symmetry-span/rule.ts` に届く `collapse.ts`・`estimate.ts`・`fit.ts`・`tables.ts`・`norms.ts`・`tasks.ts` と、交換可能性の統計量を使う `gof.ts` は使わず、`tools/mental-rotation/` に同じ役目のものを書きます。`src/core/mental-rotation/` のファイルは `tools/` と Node のモジュールを import しません。`imports.test.ts` が確かめます。
- **出力の丸め**: パラメータ、SE、基準集団の値、p 値、信頼性、偏り、見込み幅は小数 `OUTPUT.DECIMALS` 桁にします。受け入れの比べ方は丸めた値で行います。
- **`--check` の許容差**: パラメータ `CHECK.PARAMETER_TOL`、SE `CHECK.SE_TOL`、基準集団 `CHECK.NORM_TOL`、p 値 `CHECK.P_TOL`、表と状態の値 `CHECK.TABLE_TOL`。ほかは完全に一致すること。

### 事前に決めた条件

値を計算する前に決め、結果を見て変えないことにした条件です。

定数（`tools/mental-rotation/rule.ts` と `src/core/mental-rotation/acceptance.ts`）:

- `METHOD_VERSION` = mental-rotation-gpcm-1
- `SOURCE.DOI` = 10.23668/psycharchives.8110
- `SOURCE.RECORD` = https://psycharchives.org/en/item/633514a3-4cb9-4de4-9fdd-f6aa273ccf52
- `SOURCE.RETRIEVED` = 2026-12-07
- `SOURCE.FILES.codebook.NAME` = Codebook.txt
- `SOURCE.FILES.codebook.BITSTREAM` = 6e6df768-d4b8-487f-bc16-deeeffb54a42
- `SOURCE.FILES.codebook.BYTES` = 2901
- `SOURCE.FILES.codebook.MD5` = a8f8c875acbdfa74f6ffe8d576681b1d
- `SOURCE.FILES.codebook.SHA256` = c38e93791829aa40c47f3cedb25f2d51466a54e5f6c4d9c96b583e3181752653
- `SOURCE.FILES.processed.NAME` = datasetFull.csv
- `SOURCE.FILES.processed.BITSTREAM` = 3356f907-813c-44cd-8bfc-bbeb50544c98
- `SOURCE.FILES.processed.BYTES` = 14943234
- `SOURCE.FILES.processed.MD5` = 7b8adeabe5055eb5823d83a77ae266bf
- `SOURCE.FILES.processed.SHA256` = 475be51843f63de4260602ac0d32a73170ba1fb9a185b0b77cb917efe5a97ab3
- `SOURCE.FILES.men.NAME` = men-anonymized.csv
- `SOURCE.FILES.men.BITSTREAM` = db06ae4f-698c-4d9d-88af-488dd911b1b3
- `SOURCE.FILES.men.BYTES` = 3487095
- `SOURCE.FILES.men.MD5` = 0994a28083431a977621082ee824efa9
- `SOURCE.FILES.men.SHA256` = 79d435a13ee096c66174730d998be8803dce310dea7ed644ee521065d1229061
- `SOURCE.FILES.women.NAME` = women-anonymized.csv
- `SOURCE.FILES.women.BITSTREAM` = ed13a181-413e-4596-b3d7-1dc2a0c9ed47
- `SOURCE.FILES.women.BYTES` = 3231376
- `SOURCE.FILES.women.MD5` = d6f74e6bd1e83fabe76e40ef05f01454
- `SOURCE.FILES.women.SHA256` = 3d317aa1c19b7452793b6578155977118f11b52b4ee8737a3818b57756c1fc81
- `DATASET.ID` = ds-010
- `DATASET.SCORES` = mr-scores.csv
- `DATASET.FIGURE_CELLS` = figure-cells.json
- `DATASET.DESIGN_SUMMARY` = design-summary.json
- `DATASET.SAMPLE_TOTALS` = sample-totals.json
- `DATASET.GATE_RECORD` = gate-record.json
- `DATASET.LINKAGE_GATE` = linkage-gate.json
- `DATASET.CODEBOOK` = Codebook.txt
- `DATASET.COLUMNS` = score2Mixed, score2Paired, score8Mixed, score8Paired, selected
- `DATASET.IDS` = 1250
- `DATASET.NON_OUTLIERS` = 861
- `DATASET.SELECTED` = 838
- `DESIGN.CONDITIONS` = 2-mixed, 2-paired, 8-mixed, 8-paired
- `DESIGN.BLOCKS` = main1, main2, main3, main4
- `DESIGN.BLOCK_SECONDS` = 180
- `DESIGN.ALTERNATIVES` = 2, 8
- `DESIGN.TYPES` = mixed, paired
- `DESIGN.TRIALS.2` = 24
- `DESIGN.TRIALS.8` = 6
- `DESIGN.CORRECT.2` = 1
- `DESIGN.CORRECT.8` = 4
- `DESIGN.BLOCK_MAX` = 24
- `DESIGN.FIGURES` = 2, 3, 4, 5, 6, 7, 8, 12, 13, 14, 15, 16
- `DESIGN.ANGLES` = 0, 45, 90, 135, 180, 225, 270, 315
- `SELECTION.NON_OUTLIER` = FALSE
- `SELECTION.EXCLUDED_EXPERIENCE` = yes
- `LINK.KEY` = model-reaction-time-sets
- `LINK.AGREE` = sex, education, experience
- `LINK.MAX_UNMATCHED_RECORDS` = 1
- `SCORE.TRIAL` = correct-selections
- `SCORE.OVER_SELECTED` = 0
- `SCORE.UNREACHED` = 0
- `SCORE.DEADLINE` = strictly-before
- `SCORE.OPEN_AT_DEADLINE` = recorded-selections
- `SCORE.BLOCK` = sum
- `COMPLETED.RULE` = selections-equal-correct
- `MIN_CELL` = 10
- `MAX_MATCHABLE_SHARE` = 1
- `GATES.WOMEN` = 421
- `GATES.MEN` = 417
- `GATES.AGE_MEAN` = 42.58
- `GATES.AGE_SD` = 12.54
- `GATES.SAMPLE_DECIMALS` = 2
- `GATES.AGE_MIN` = 18
- `GATES.MAX_BOUND_SHARE` = 0.5
- `MODEL.MIN_CATEGORY_COUNT` = 10
- `MODEL.GRID_MIN` = -6
- `MODEL.GRID_MAX` = 6
- `MODEL.GRID_POINTS` = 121
- `MODEL.LN_A_PRIOR_MEAN` = 0
- `MODEL.LN_A_PRIOR_SD` = 1
- `MODEL.B_PRIOR_MEAN` = 0
- `MODEL.B_PRIOR_SD` = 3
- `MODEL.START_A` = 1
- `MODEL.START_B_MIN` = -1
- `MODEL.START_B_MAX` = 1
- `MODEL.START_B_SINGLE` = 0
- `MODEL.EM_TOL` = 1e-8
- `MODEL.EM_MAX_ITER` = 5000
- `MODEL.GRADIENT_TOL` = 1e-4
- `MODEL.HESSIAN_STEP` = 1e-3
- `MODEL.RESTARTS` = 20
- `MODEL.RESTART_LN_A_MIN` = -0.5
- `MODEL.RESTART_LN_A_MAX` = 0.5
- `MODEL.RESTART_B_MIN` = -2
- `MODEL.RESTART_B_MAX` = 2
- `MODEL.RESTART_TOL` = 1e-6
- `SEEDS.SEED` = 132027
- `SEEDS.RESTART` = mrot:restart:
- `SEEDS.GOF` = mrot:gof:
- `SEEDS.NORM` = mrot:norm:
- `SEEDS.CALIBRATION` = mrot:cal:
- `SEEDS.POWER` = mrot:power:
- `SEEDS.FIGURES` = figures
- `BOOTSTRAP.GOF_REPLICATIONS` = 1000
- `BOOTSTRAP.NORM_REPLICATIONS` = 2000
- `CALIBRATION.DATASETS` = 200
- `CALIBRATION.REFITS` = 99
- `CALIBRATION.ALPHA` = 0.05
- `CALIBRATION.SE_FACTOR` = 3
- `CALIBRATION.MAX_REJECT_SHARE` = 0.096
- `CALIBRATION.POWER_DATASETS` = 100
- `CALIBRATION.POWER_MIN_SHARE` = 0.5
- `CALIBRATION.POWER_DESIGNS` = A1, A2
- `CALIBRATION.A1_FIRST_BLOCKS` = 2-mixed, 2-paired
- `CALIBRATION.A1_SECOND_BLOCKS` = 8-mixed, 8-paired
- `CALIBRATION.A1_FACTOR_CORRELATION` = 0.3
- `CALIBRATION.A2_CHI_SQUARE_DF` = 4
- `CALIBRATION.SMALL_POWER_DATASETS` = 20
- `CALIBRATION.SMALL_POWER_REFITS` = 39
- `TABLE.THETA_MIN` = -4
- `TABLE.THETA_MAX` = 4
- `TABLE.THETA_STEP` = 0.1
- `TABLE.TAIL` = 0.025
- `TABLE.MIN_COVERAGE` = 0.95
- `TABLE.BIAS_THETA` = -1, 0, 1
- `TABLE.DECIMALS` = 4
- `MARGIN.SOURCE_FIGURES` = 12
- `MARGIN.OWN_FIGURES` = 12
- `MARGIN.POINTS` = 41
- `MARGIN.SPAN_SD` = 4
- `OUTPUT.DECIMALS` = 4
- `CHECK.PARAMETER_TOL` = 1e-6
- `CHECK.SE_TOL` = 1e-4
- `CHECK.NORM_TOL` = 1e-4
- `CHECK.P_TOL` = 0.002
- `CHECK.TABLE_TOL` = 1e-4
- `SCALE.MEAN` = 100
- `SCALE.SD` = 15
- `SCALE.ALLOWANCE` = 0
- `SCALE.REFERENCE_ID` = de-online-sample
- `REPORT.A_MIN` = 0.2
- `REPORT.A_MAX` = 5
- `REPORT.B_MIN` = -6
- `REPORT.B_MAX` = 6
- `ZERO_VARIANCE.REAL` = stop
- `ZERO_VARIANCE.BOOTSTRAP` = failed-refit
- `ZERO_VARIANCE.POWER` = not-rejected
- `PROCEDURE.ORDER_SCHEME` = observed-frequencies
- `PROCEDURE.ANGLE_SCHEME` = observed-frequencies
- `PROCEDURE.FIGURE_SCHEME.2` = each-twice
- `PROCEDURE.FIGURE_SCHEME.8` = distinct
- `PROCEDURE.SELECT_RULE` = confirm
- `PROCEDURE.ROTATION_AXIS` = vertical
- `PROCEDURE.LAYOUT.TARGET` = left
- `PROCEDURE.LAYOUT.ROWS_2` = 1
- `PROCEDURE.LAYOUT.ROWS_8` = 2
- `PROCEDURE.LAYOUT.PAIRS` = adjacent
- `PROCEDURE.FLAG_MIN_ATTEMPTED_ACCURACY` = 0.5
- `PRACTICE.TRIALS` = 4
- `PRACTICE.FEEDBACK` = selected-correct
- `PRACTICE.TIMED` = false
- `GENERATOR.CUBES` = 10
- `GENERATOR.ARMS` = 4
- `GENERATOR.ARM_MIN` = 2
- `GENERATOR.ARM_MAX` = 5
- `GENERATOR.ARM_SUM` = 13
- `GENERATOR.COUNT` = 12
- `ACCEPTANCE.A1.threshold` = 0.05
- `ACCEPTANCE.A1.direction` = min
- `ACCEPTANCE.A2.threshold` = 0.05
- `ACCEPTANCE.A2.direction` = min
- `ACCEPTANCE.A3.threshold` = 0.7
- `ACCEPTANCE.A3.direction` = min
- `ACCEPTANCE.A4.threshold` = 0.1
- `ACCEPTANCE.A4.direction` = max
- `MAX_FAILED_REFIT_SHARE` = 0.01
- `ACCEPTANCE_DECIMALS` = 4

**抜き出しのゲート**（`node tools/mental-rotation/extract.ts`）。ツールが求めて `gate-record.json` に書きます。どれかを外せば、ツールはゲートの記録だけを書き、この変更はマージせず、所有者に戻します。2026-12-08 の実行では、すべて満たしました（ds-010 の `NOTICE.md`）。

| id | 条件 |
| --- | --- |
| G1 | 処理済みのファイルのすべての id が、経験の行のある記録のちょうど 1 つと一致し、2 つの id と一致する記録がなく、どの id とも一致しない記録が `LINK.MAX_UNMATCHED_RECORDS` 以下。リンクしたブロックの選択肢の数が条件と同じ |
| G2 | id の数、外れ値の印が FALSE の数、選んだ人の数が `DATASET.IDS`・`DATASET.NON_OUTLIERS`・`DATASET.SELECTED` |
| G3 | 選んだ人の女性と男性の数が `GATES.WOMEN`・`GATES.MEN`、年齢の平均と標準偏差（n − 1）を小数 `GATES.SAMPLE_DECIMALS` 桁に丸めた値が `GATES.AGE_MEAN`・`GATES.AGE_SD`。リンクと選び方を論文と照らし合わせる |
| G4 | すべての記録した試行で、生データの配列から求めた試行の得点が、処理済みのファイルのその試行の hit の行の数と等しい |
| G5 | 選んだ人の最も若い年齢が `GATES.AGE_MIN` 以上 |
| G6 | `mr-scores.csv` の行の一意に結び付けられる割合が `MAX_MATCHABLE_SHARE` 以下 |
| G7 | まとめた後の集計のセル（`design-summary.json` の度数、`figure-cells.json`、`sample-totals.json` の人数）のどれも、人数が `MIN_CELL` 以上 |
| G8 | どのブロックでも、選んだ人のうち下の端か上の端の得点の人が `GATES.MAX_BOUND_SHARE` を超えない。外したら、形を凍結する前に所有者に戻す |

**止める条件**（入力が正しくないか、数値の結果が使えないとき）。ツールは何も書かず、0 以外で終わり、どの条件かを示します。代わりの方法に切り替えることも、定数を変えることもしません。

| id | 条件 |
| --- | --- |
| H1 | ファイルのハッシュと見出し。`mr-scores.csv` が `DATASET.NON_OUTLIERS` 行で、得点が 0..`DESIGN.BLOCK_MAX` の整数、`selected` が 1 の行の数が `DATASET.SELECTED`。`figure-cells.json` が 48 のセルで、どのセルも正解の数が単位の数以下。人数の合計、`design-summary.json`、`gate-record.json`、`linkage-gate.json` が `rule.ts` の定数と互いに一致する。ゲートがすべて満たされている |
| H2 | EM が収束し、勾配の絶対値の最大が `MODEL.GRADIENT_TOL` 以下 |
| H3 | まれなカテゴリの規則の後、どのブロックにもモデルのカテゴリが 2 つ以上残る |
| H4 | Hessian が負定値 |
| H5 | `MODEL.RESTARTS` 回の再出発のどれも、報告する最大を `MODEL.RESTART_TOL` より大きく上回らない |
| H6 | `fitMarginal` が有限の μ̂ と正の σ̂ を返す |
| H7 | 見込み幅で混ぜた区間の正確な被覆率が、81 の節点と 80 の中点のすべてで `TABLE.MIN_COVERAGE` 以上（小数 4 桁に丸めて比べる） |
| H8 | どの p̂_cm も 0 と 1 の間（両端を含まない）、D > 0、σ_Δ が有限。τ̂² = 0 は許し、σ_Δ = 0 として報告する |
| H9 | 実データで、どのブロックのモデルのカテゴリにも分散がある |

止まったときは、使えるパラメータも表もないので、「条件を外しても試験的なものとして出す」（Q5）は当てはまりません。結果を記録し、所有者に戻します。

**受け入れの条件**（中身の確認）。外したら課題を試験的なもの（experimental）と示し、外した条件を書いたうえで出します（Q5）。

| id | 条件 | しきい値 |
| --- | --- | --- |
| A1 | 6 つのブロックの間の相関（モデルのカテゴリ）の、観測値とモデルの値の SRMSR。パラメトリック・ブートストラップ（`BOOTSTRAP.GOF_REPLICATIONS` 回の推定し直し）で判定 | p ≥ `ACCEPTANCE.A1.threshold`。p = (1 + #{T_b ≥ T_obs}) / (B + 1) |
| A2 | カテゴリの合計の観測の累積分布とモデルの累積分布の、いちばん大きい差（尺度への換算の前提になる潜在の形の確認）。同じブートストラップ | p ≥ `ACCEPTANCE.A2.threshold` |
| A3 | 示す θ\* の周辺信頼性（正確な値、θ ~ N(0, 1)、図の見込み幅を除く） | `ACCEPTANCE.A3.threshold` 以上 |
| A4 | Δ = 0 での、θ ∈ `TABLE.BIAS_THETA` の \|E[θ\*] − θ\| の最大 | `ACCEPTANCE.A4.threshold` 以下 |

- しきい値ちょうどの値は、満たしたものとします。比べるのは小数 `ACCEPTANCE_DECIMALS` 桁に丸めた値です。
- **推定し直しの失敗**: H2 か H4 を満たさない推定し直しと、分散のないブロックのあるデータは、p の分母と分子の両方から外します。A1 と A2 は、p がしきい値以上で、かつ失敗の割合が `MAX_FAILED_REFIT_SHARE` 以下のときだけ満たします。
- **判定は一つの関数**: 4 つの条件の判定は `src/core/mental-rotation/acceptance.ts` の `conditionMet` が持ち、ジェネレーターと読み込みの両方がこれを呼びます。しきい値はこの課題の表 `ACCEPTANCE` から取ります。
- A3 の 0.7 は NORYTHIA が決めた値で、データから導いたものではありません。対称スパン課題と同じしきい値で、このデータに合わせていません。
- A4 は作り方からして満たすはずの条件で、表の誤りを見つけるためのものです。

**ブートストラップそのものの確認**（値を求める段階で手で実行します。定数はここで決めます）:

- **較正**: 当てはめたモデルからデータを `CALIBRATION.DATASETS` 組作り、それぞれを `CALIBRATION.REFITS` 回の推定し直しで判定します。p < `CALIBRATION.ALPHA` の割合が、A1 と A2 のそれぞれで `CALIBRATION.MAX_REJECT_SHARE`（`CALIBRATION.ALPHA` + `CALIBRATION.SE_FACTOR`·√(`CALIBRATION.ALPHA`(1 − `CALIBRATION.ALPHA`)/`CALIBRATION.DATASETS`) を小数 3 桁に丸めた値）以下であること。
- **検出力**: 合わないように作った 2 つの設計から、それぞれ `CALIBRATION.POWER_DATASETS` 組のデータを作り、同じ回数で判定します。
  - A1 の設計: `CALIBRATION.A1_FIRST_BLOCKS` と `CALIBRATION.A1_SECOND_BLOCKS` が、相関 `CALIBRATION.A1_FACTOR_CORRELATION` の 2 つの能力に載ります。
  - A2 の設計: θ = (k − χ²_k)/√(2k)、k = `CALIBRATION.A2_CHI_SQUARE_DF`。
  - 対応する条件が、`CALIBRATION.POWER_MIN_SHARE` 以上の割合のデータで p < `CALIBRATION.ALPHA` を出すこと。
- CI では、`npm run test:slow` で小さな検出力の確認（設計ごとに `CALIBRATION.SMALL_POWER_DATASETS` 組、`CALIBRATION.SMALL_POWER_REFITS` 回）と、シードを固定した 1 組の判定を行います。
- ここで外れたことは A1・A2 の結果と並べて書き、限界にも書きますが、A1・A2 の判定は変えません。

**報告だけ（条件には入れない）**: 861 人での当てはめ、SE つきのパラメータの表、各ブロックの下の端と上の端の人の割合、θ の区間の端が開く割合、Δ = 0 での被覆率、図の効果とその共分散。順や角度は置かないので、試行の位置、ブロックの順、角度の差ごとの報告はしません。

**結果を見て変えないもの**: リンクと選び方の規則、ゲートとその限界、試行とブロックの得点（Q7）、締め切りの規則、`COMPLETED`、`MIN_CELL`、決め方の規則、モデル、まれなカテゴリの規則、事前分布、格子、許容誤差、シードと salt、回数、丸め、`--check` の許容差、共有するコードの規則、分散のないブロックの扱い、図の効果の推定と τ̂² の式、σ_Δ への写し方、`MARGIN.OWN_FIGURES`、生成器の仕様、上のすべてのしきい値と外したときの扱い、報告だけの定義、表示の上限と下限（図形の課題の `norms.display`）、180 秒の制限。

**変えていないことの確かめ方**:

- `tools/mental-rotation/prereg.test.ts` が、`rule.ts`、`acceptance.ts`、ds-010 の `mr-scores.csv`・`figure-cells.json`・`design-summary.json`・`sample-totals.json`・`gate-record.json`、この「事前に決めた条件」の節（`tools/markdown-section.ts` で取り出す）の SHA-256 を持ち、`npm test` で確かめます。
- 値を求める段階の最初のコミット（値を一つも計算する前）で、この変更のマージコミットの SHA を持つ `tools/mental-rotation/prereg.json`、それと比べる `prereg-check.ts`、`.github/CODEOWNERS` の行、CI の手順を足します。`prereg-check.ts` は固定するファイルと見出しの一覧を自分で持ちます。
- これは改ざんを見えるようにするもので、防ぐものではありません。
- 抜き出しは CI では元のファイルと比べません（元のファイルはリポジトリにない）。CI は `dataset.test.ts` で、ファイルの形、`rule.ts` の数、ファイルどうしの一致、ゲートの記録のハッシュと `codeHash` を確かめます。元のファイルとの比べは手元の `node tools/mental-rotation/extract.ts <フォルダ> --check` で行い、2026-12-08 に一致を確かめました（ds-010 の `NOTICE.md`）。

### 結果

上の「方法」と「事前に決めた条件」と凍結したファイルは、事前の登録のマージコミット f19344f（2026-12-08）のまま変えていません。`node tools/mental-rotation/prereg-check.ts`（`tools/mental-rotation/prereg.json` のコミットと、凍結したファイルと「事前に決めた条件」の節を比べる）は差がないことを確かめ、推定、生成、確認のどのコマンドも、何かを求める前に同じ確かめをします。計算のコード（`tools/mental-rotation/` と `src/core/mental-rotation/`）は、全体の実行の前に書いてシミュレーションのデータでのテストを通しました。値は `npm run gen:mental-rotation:estimate`、`npm run gen:mental-rotation`、`npm run sim:mental-rotation:calibration` をそれぞれ 1 回実行して求めました（Node v26.7.0）。正は `tools/mental-rotation/estimates.json`、`generation-record.json`、`calibration-record.json` と `public/data/mental-rotation/status.v1.json` で、この節の値はそれを丸めたものです。

- **データ**: 選んだ 838 人（`mr-scores.csv` の 861 行のうち `selected` が 1 の行）。H1（ファイルの形、人数、ファイルどうしの一致、ゲートの記録のハッシュ）を満たしました。
- **まれなカテゴリの規則**: まとめたのは、どのブロックも下の側だけです。2-paired は得点 0〜7 を、ほかの 3 つは得点 0〜6 を 1 つのカテゴリにし、それより上の得点は 1 点ずつ残りました（モデルのカテゴリは 2-mixed 19、2-paired 18、8-mixed 19、8-paired 19）。どのブロックにもカテゴリが 2 つ以上残り（H3）、分散のないブロックもありません（H9）。
- **推定**: EM は 98 回で止まり、勾配の絶対値の最大は 8.0 × 10⁻⁷ で H2 を満たします。Hessian は負定値で H4 を満たします。20 回の再出発はすべて収束し、どれも報告する最大を上回りません（差 0。H5）。罰則つきの周辺対数尤度（正規分布の定数を除く）は −8902.1987 です。

| ブロック | 選んだ人の下の端（0）と上の端（24）の人数 | a（SE） | b の範囲 | b の SE の範囲 |
| --- | --- | --- | --- | --- |
| 2-mixed | 0、45 | 0.4074（0.0369） | −2.2187〜1.5584（18 個） | 0.4169〜0.9227 |
| 2-paired | 0、59 | 0.4587（0.0437） | −2.0990〜1.5376（17 個） | 0.3673〜0.7198 |
| 8-mixed | 0、23 | 0.3405（0.0292） | −2.2900〜2.3406（18 個） | 0.4608〜0.8496 |
| 8-paired | 0、45 | 0.3475（0.0301） | −2.4269〜1.6997（18 個） | 0.4669〜0.9852 |

- a の SE は ln a の SE（0.0906、0.0952、0.0859、0.0867）に a を掛けたものです。b の一つ一つの値と SE は `estimates.json` にあります。カテゴリが多いので、隣り合う閾値の順が入れ替わるところがあります（GPCM の閾値は順に並ぶとは限りません）。
- **基準集団**（H6）: μ̂ = 0.0020、σ̂ = 0.9841。人を単位にした 2,000 回のブートストラップで、meanSe = 0.0376、sdRelSe = 0.0309、corr = 0.2705 です。`scale.v1.json` にはこの値をそのまま書きました（見込み幅 0）。
- **図の見込み幅**（H8）: σ_Δ = 0.1186（下の「図形の見込み幅」）。
- **正確な補正表**（H7）: まとめの後のカテゴリの組み合わせは 19 × 18 × 19 × 19 = 123,462 通りです。見込み幅で混ぜた区間の正確な被覆率は、81 の節点と 80 の中点で 0.9566（θ = 2.45）〜 0.9839 で、すべて 0.95 以上です。
- **A1**: SRMSR は 0.0285、p = 0.0020。**A2**: 統計量は 0.0283、p = 0.0210。1,000 回の推定し直しのうち、H2 か H4 で失敗したもの、分散のないブロックがあったものは 0 です。
- **A3**: 示す θ\* の周辺信頼性は 0.7611 です。
- **A4**: θ = −1 / 0 / 1 での E[θ\*] − θ は −0.0075 / 0.0011 / 0.0467 で、絶対値の最大は 0.0467 です。

報告だけの値（条件には入れない）:

- **861 人での当てはめ**（外れ値の印が FALSE の全員。まれなカテゴリの規則を同じように当てる）: 収束し（勾配 8.6 × 10⁻⁷）、`categoryOf` は 838 人と同じでした。a は 0.4144、0.4613、0.3390、0.3519 です。
- **下の端と上の端**: 下の端（0）の人はどのブロックにもいません。上の端（24）の割合は 0.0537、0.0704、0.0274、0.0537 です。
- **範囲の外のパラメータ**: a が [0.2, 5] の外か、b が [−6, 6] の外のものはありません。
- **(μ̂, σ̂) と (0, 1) の差**: 平均 0.0020、標準偏差 −0.0159。較正の標本と基準集団が同じ人なので、0 と 1 に近いのは見込みどおりです。
- **区間の端**: θ ~ N(0, 1) で、下の端が開く割合は 0.0150、上の端が開く割合は 0.0354（どちらかが開く割合は 0.0504）です。
- **Δ = 0 での被覆率**: 見込み幅で混ぜて作った表の、ずれがないときの被覆率の最小は 0.9586（θ = 2.45）です。
- **EAP の範囲**: すべてのブロックが 24 点のときの EAP は 2.3891 です。表の平均の曲線は θ = −4 で −2.4585、θ = 4 で 2.1057 です。

### 基準との照合

- **止める条件**: H1〜H9 のどれにも当たりませんでした。
- **A1**（p ≥ 0.05）: 満たしません（p = 0.0020、失敗の割合 0）。
- **A2**（p ≥ 0.05）: 満たしません（p = 0.0210、失敗の割合 0）。
- **A3**（0.70 以上）: 満たします（0.7611）。
- **A4**（0.10 以下）: 満たします（0.0467）。

**判定: 試験的**。A1 と A2 を外したので、事前に決めたとおり、課題は試験的なもの（experimental）として、外した条件と値を示して出します（Q5）。`status.v1.json` の `met` は A1・A2 が偽、A3・A4 が真です。止める条件ではないので、パラメータと表は使えます。方法、条件、しきい値は変えません。

**ブートストラップそのものの確認**（`calibration-record.json`。A1・A2 の判定は変えない）:

- **較正**（推定したパラメータから同じ設計で 200 組を作り、それぞれで A1・A2 のブートストラップを行う）: 最初の当てはめが失敗した組は 0、組の中の当てはめ直しの失敗は 19,800 回中 0 でした。p < 0.05 の割合は A1 が 6/200 = 0.030、A2 が 4/200 = 0.020 で、どちらも上限 0.096 以下です。**較正は合格**です。
- **検出力**（ずれを入れたデータで 100 組ずつ）: A1 のずれでは A1 の p < 0.05 が 100/100 = 1.00（A2 は 0.05）、A2 のずれでは A2 の p < 0.05 が 100/100 = 1.00（A1 は 0.01）で、どちらも下限 0.5 以上です。最初の当てはめの失敗はどちらも 0 でした。**検出力も合格**です。
- 較正が合格なので、A1・A2 の「満たしません」は、合っているモデルを退けやすい検査だったためとは読めません。

### 図形の見込み幅

`figure-cells.json` の 48 のセル（4 つの条件 × 12 の図）からの値です（`estimates.json` の `margin`）。

| 図 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 12 | 13 | 14 | 15 | 16 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| û（logit） | 0.161 | 0.308 | 0.360 | −0.229 | −0.261 | −0.128 | 0.084 | −0.374 | 0.404 | 0.353 | −0.355 | −0.324 |

- 図の番号は元のライブラリーのモデルの番号です。û は条件ごとの平均を引いた logit の、4 つの条件の平均で、正の値ほど正答しやすい図です。
- 図の間の分散は τ̂² = 0.0945（τ̂ = 0.307）で、0 より大きく残りました。logit の尺度のずれは d = 0.1255 です。
- 条件ごとの、ブロックあたりの完了した単位の平均 U_c は 20.45、20.78、19.71、20.19、まとめた正解の割合 p̄_c は 0.8195、0.8349、0.7251、0.7540 です。
- ΔE = 1.6431（4 つのブロックの得点の和の点）、D = 13.8564（θ あたりのモデルのカテゴリの和）で、σ_Δ = ΔE / D = 0.1186 です。
- **区間への効き方**: θ\* の区間の幅（表の上限と下限の差）は、真の θ = 0 で見込み幅なしの 1.4165 から 1.4797 に、81 の節点の平均で 1.2459 から 1.2749 に広がりました（見込み幅なしの表は、同じ項目で σ_Δ = 0 として求め直したもの）。平均の曲線と A3・A4 は変わりません。
- **NORYTHIA の図**: 生成器は 15,360 の道から、自分に触れる 2,448 を除いて 269 の正準の形にし、平面の 53、鏡像と同じになる 0、隠れる立方体のある 83 を除いた 133 から 12 を選びました（`generation-record.json` の `figures`、`public/data/mental-rotation/figures.v1.json`）。

### 読み方

- **A1 を外した形**: 観測の相関からモデルの相関を引いた差は、同じ選択肢の数のブロックの組で正（2-mixed と 2-paired で 0.005、8-mixed と 8-paired で 0.033）、2 個と 8 個をまたぐ 4 つの組で負（−0.034〜−0.029）でした。2 個のブロックと 8 個のブロックが少し違うものを測っているときに見込まれる形で、検出力の確認の A1 の設計と同じ向きです。ただし、これは形を見たもので、2 つの能力を確かめたものではありません。示す θ は、4 つのブロックを 1 つの能力として要約した値です。
- **A2 を外した形**: カテゴリの和（0〜71）の累積分布のいちばん大きい差は 0.0283 で、和の真ん中（34）にあります。尺度への換算が前提にする正規の潜在の分布から、838 人で見分けられるほどのずれがあるということです。A1 と合わせて、基準集団の推定値への換算は近似です。
- **A3 と A4 を満たしたこと**: 4 つのブロックにそれぞれ 17〜18 の閾値があり、下の端の人はおらず、上の端も 2.7%〜7.0% なので、EAP の縮みは補正表で戻せる大きさです。偏りは θ = 1 でも 0.0467 です。ただし、周辺信頼性 0.7611 は当てはめたモデルの上の値で、A1・A2 はそのモデルがデータに合いきっていないことを示しています。
- **見込み幅は小さい**: σ_Δ は θ の 0.12 ほどで、区間の幅は平均で 2% ほど広がるだけです。それでも、元の図の間のばらつき（τ̂ = 0.307）は 0 ではなく、NORYTHIA の 12 の図の難しさが元の図と同じになる保証はありません。
- **区間は保たれる**: 被覆率は 0.9566〜0.9839 で、示す区間が真の値を覆う割合は、見込み幅で混ぜた分布の上で条件どおりです。

### 限界

- **適合の条件を外した**: A1 と A2 を外したので、課題は試験的なものとして示します。モデルは 1 次元で、示す値にはその近似の分のずれが含まれ、その大きさは分かりません。
- **標本**: ドイツの 2 つのオンラインパネルで集めた 18〜75 歳の 838 人（女性 421、男性 417）で、監督のない実施です。基準集団は「ドイツ語圏のオンライン標本」で、ドイツ語圏の成人全体ではありません（見込み幅 0）。性別で分けていません（Q2）。
- **図が違う**: パラメータは元の研究の図（Peters & Battista (2008) のモデルから作ったライブラリー）での値です。見込み幅が含むのは元の 12 の図の間のばらつきだけで、NORYTHIA の描画（カメラ、陰影、線のない面、選択肢の鏡像の作り方）と元の図の系統的な違いは含みません。データを集めないと分かりません（#11）。
- **鏡像の隠れる立方体**: 生成器の仕様が除くのは、図そのものが 8 つの角度のどれかで隠れる立方体を持つ場合だけです。選んだ 12 の図の鏡像では、96 の（図、角度）の組のうち 3 つ（f05、f06、f07 の 90°）で、見える面のない立方体が 1 つあります（`generation-record.json` の `figures.mirroredAllVisible` は false で、組は `figures.mirroredHidden` に記録しています）。仕様は凍結したもので、変えていません。画面を作るときに、この組の見え方を確かめます。
- **採点が元の研究と違う**（Q7）: 8 個の試行の部分点は、論文の全部か無かの採点と違います。
- **印は 1 つだけ**: 1 回の受検で当てるのは外れ値の手続き (1) だけです。基準集団の側には (2)〜(4) も当たっているので、利用者の側の確かめのほうが少なくなります。
- **速さが入る**: ブロックの得点は 180 秒の中で届いた試行を含みます（Q3）。端末と画面の大きさは元の研究でも分かりません。
- **ブートストラップの確認は粗い**: 較正は 200 組と 99 回、検出力は 2 つの合わない形だけです。
- **重い確認は CI ではなく手で実行する**: 「事前に決めた条件」は、小さな検出力の確認とシードを固定した 1 組の判定を CI の `npm run test:slow` で行うと書いています（`rule.ts` の注記も同じ）。実際には、この 2 つと推定の全体の求め直しは GitHub の 4 コアのランナーで時間の上限を超えるため、所有者の決定（2026-12-08）で CI から外し、`npm run sim:mental-rotation:heavy` で手で実行して `heavy-record.json` に記録します。確認の中身（データ、回数、salt、しきい値）は変えておらず、凍結した節とファイルも直していません。違うのは実行する場所だけで、コードを変えたときに記録を作り直さなければ `heavy-record.test.ts` が失敗します。
- **すべてを知らずに決めたものではない**: 上の「値を求める前に見えていたこと」のほかに、全体の実行の前に、時間を見積もるため実データで EM の当てはめを手元で 1 回行い、モデルのカテゴリの数、異なる得点の組の数（820）、反復の数、勾配の大きさ、時間だけを見ました。そのあと、方法、定数、コードの計算の手順は変えていません。
- **事前の登録が決めていなかった実装の細部**（どれも全体の結果を見る前に決めた）:
  - Hessian は、罰則つきの周辺対数尤度の解析的な勾配（Fisher の恒等式による）を、刻み `MODEL.HESSIAN_STEP` で中心差分したもの（対称にそろえる）。M ステップは、ブロックごとに、値が下がらないように刻みを半分にする Newton 法です。同じ得点の組の人は 1 つにまとめて数えます。
  - H3 は H9 の前に確かめます。H3 を満たせば、残るカテゴリには `MODEL.MIN_CATEGORY_COUNT` 人以上がいるので、実データで H9 に当たることはありません。H9 は、まとめの最小を 0 にしたテストで確かめています。
  - A2 のモデルの分布は、推定の格子の上の正規化した N(0, 1) の重みで求めます。A3 の積分も同じ格子と重みで行い、カテゴリの組み合わせについては正確に数えます。
  - 被覆率では、開いた区間の端（表の端より外）はその側で覆うものとします。混ぜる 41 点の重みは、正規分布の密度を正規化したものです。
  - 確認の入れ子の推定し直しの salt は `"mrot:cal:" + r + ":" + b` と `"mrot:power:" + design + ":" + r + ":" + b` です。
  - `model.v1.json` は `rule.ts` の定数と `design-summary.json` の度数から生成し、`minCell` を持ちます。所要時間の見込み（20 分）は論文の 15〜20 分の上の端で、NORYTHIA は測っていません。この値は `generate.ts` の `ESTIMATED_MINUTES` にあり、凍結したファイルではないので、事前の登録の固定の外にあります。画面の時間の許容（記録の刻みや時計のずれ）は、画面を作る変更で決めるので、まだ持ちません。
  - 図の描画のカメラ（仰角 25°、方位 30° の正射影）は NORYTHIA が決めた値で、隠れる立方体を除く条件と鏡像の確かめはこのカメラで行います（`src/core/mental-rotation/projection.ts`）。面の明るさは、面の向き（x、y、z）ごとの 3 つです。
  - アプリも使う数え上げと描画（`exact.ts`、`projection.ts`、`figures.ts`）は `src/core/mental-rotation/` に置きました。
  - 計画の「3 つのコマンド」は、1 つのファイル（`tools/mental-rotation/cli.ts`）の 3 つの副コマンドにしました。
  - 生成は、結果を見たあと、同じ表を 1 つの実行の中で何度も求めないようにコードを整理しました（表と記録は変わらず、`--check` で一致を確かめた）。


### 短縮版（#18）

所有者の決定（2026-12-17）で、ノーマルモードで受ける短縮版を、事前の登録のあとに足しました。事前に決めた方法と条件の外にあり、上の「事前に決めた条件」と凍結したファイルは変えていません。

- **定義**（表を求める前に `src/core/mental-rotation/schemas.ts` の `MROT_SHORT_BLOCKS` と `tools/mental-rotation/generate.ts` の `SHORT_ESTIMATED_MINUTES` に決めた）: 4 つのブロックのうち、選択肢 2 個のばらばらのブロック（`2-mixed`）と選択肢 8 個のばらばらのブロック（`8-mixed`）の 2 つです。2 択と 8 択を一つずつ含めるためです。ブロックの順、図、角度は通常版と同じ規則でシードから引き、短縮版のブロックだけを残します。所要時間の見込みは 10 分で、NORYTHIA の設計上の見込みです（測っていません）。
- **採点**: 同じ項目パラメータで、2 つのブロックの得点から EAP を求め、短縮版のブロックだけで作った正確な補正表（図の見込み幅を含む。`correction.v1.json` の `forms.short`）で補正します。表の作り方は通常版と同じです。
- **表の値**（`generation-record.json` の `short`。報告だけで、条件には入れない）: 合計の組み合わせは 361 通りで、区間の正確な被覆率の最小は 0.9577（θ = 1.45）です。示す θ\* の周辺信頼性は 0.4561 で、通常版の 0.7611 より低くなります。θ = −1 / 0 / 1 での偏りの絶対値の最大は 0.1245 です（通常版 0.0467）。θ ~ N(0, 1) で区間のどちらかの端が開く割合は 0.1187 です（通常版 0.0504）。
- **読み方**: 短縮版の値は、通常版より精度が低く、区間が広くなります。課題は試験的なままで、短縮版も試験的な値として示します。詳しく測りたいときは通常版を受けます。

### 図を増やす（2026-12-26）

所有者の求め（2026-12-26）で、図を 12 個から 57 個に増やしました。事前に決めた方法と条件の外にあり、「事前に決めた条件」と凍結したファイルは変えていません。

- **足した図**: 同じ生成器が残した 133 の形のうち、鏡像も 8 つの角度のどれでも隠れる立方体を持たないものを、互いに鏡像の形は一つだけにして、すべて足しました（45 個。`src/core/mental-rotation/figures.ts` の `addedFigures`）。乱数も手での選び分けも使いません。はじめの 12 個はそのまま残し、鏡像が隠れる 3 つの組も変わりません。
- **出し方**: 受けるたびに、57 個からシードで 12 個を引き（`content.ts` の `sittingFigures`）、その 12 個を練習とすべてのブロックで使います。1 回に使う図の数は元の研究と同じです。
- **採点は変えない**: パラメータはブロックごとの得点の値で、図ごとの値を持ちません。図の見込み幅 σ_Δ は「12 の図を引いたときのずれ」の大きさなので（`MARGIN.OWN_FIGURES`）、1 回に 12 個を引く限り同じ値を使います。補正表と受け入れの判定は、版の番号のほかは変わりません。
- **限界**: 足した図も、はじめの 12 個と同じく、まだ誰も答えていません。σ_Δ は元の図の間のばらつきからの値です。受けるたびに図が変わるので、同じ人の 2 回の値の差にも、図の違いによるずれが入ります。図ごとの難しさは、回答を集めれば確かめられます（#11）。

### 作り直し

```bash
node tools/mental-rotation/prereg-check.ts          # 事前の登録の固定を確かめる
npm run gen:mental-rotation:estimate                # 推定し直して tools/mental-rotation/estimates.json を書く
npm run gen:mental-rotation:estimate -- --check     # 求め直して比べるだけ（手で実行する sim:mental-rotation:heavy も同じ確認をする）
npm run gen:mental-rotation                         # public/data/mental-rotation/ と generation-record.json を書く
npm run gen:mental-rotation -- --check              # 作り直して比べるだけ（CI）
npm run sim:mental-rotation:calibration             # ブートストラップそのものの確認を求め、calibration-record.json を書く
npm run sim:mental-rotation:heavy                   # CI に重すぎる 3 つの確認を求め、heavy-record.json を書く
npx vitest run tools/mental-rotation src/core/mental-rotation
```

- **手で実行する重い確認**: 推定の全体の求め直し（`estimate --check`）、シードを固定した 1 組の判定（838 人、`CALIBRATION.REFITS` 回）、小さな検出力の確認（設計ごとに `CALIBRATION.SMALL_POWER_DATASETS` 組、`CALIBRATION.SMALL_POWER_REFITS` 回）は、`npm run sim:mental-rotation:heavy`（`tools/mental-rotation/heavy.ts`）で手で実行し、値、合否、秒数を `heavy-record.json` に書きます。記録は実行したコードのハッシュ `codeHash` を持ち、`heavy-record.test.ts`（`npm test`）が今のファイルとの一致、3 つの合格、`estimates.json`・`calibration-record.json` と重なる値（シードを固定した 1 組の p は、全体の確認の検出力の最初の組と同じデータなので同じ値）の一致を確かめます。

- どのコマンドも、最初に事前の登録の固定を確かめ、外れれば何も求めません。止める条件に当たったときは、条件の id を示して 0 以外で終わり、何も書きません。
- `calibration-record.json` は手で実行して書くので、確認が実行するコードのファイル（`calibration.ts` の `CALIBRATION_CODE_FILES`）の SHA-256（改行を LF にそろえる）を `codeHash` に持ちます。`calibration-record.test.ts` が今のファイルと比べ、コードを変えたのに記録を作り直していなければ失敗します。
- `.github/CODEOWNERS` は、対称スパン課題の行（`CODEOWNERS` 自身、`package.json`、テストの設定、`tools/markdown-section.ts`）に加えて、`tools/mental-rotation/` のすべて、`src/core/mental-rotation/acceptance.ts`、状態のファイルを受け入れるかと試験的かどうかを決める `src/core/mental-rotation/schemas.ts` とそのテスト、ds-010 を所有者のものにしています。`prereg-check.test.ts` がこの範囲と、「事前に決めた条件」の見出しが心的回転課題の節の中にちょうど 1 回だけあることを確かめます。
- 実装は、ブロックの得点からの EAP が `src/core/mental-rotation/totals.ts`、正確な数え上げと見込み幅の混ぜ方が `exact.ts`、図の生成器が `figures.ts`、描画が `projection.ts`、ファイルの形と検証が `schemas.ts`、まれなカテゴリの規則が `tools/mental-rotation/collapse.ts`、推定が `estimate.ts`、適合の統計量が `fit.ts`、ブートストラップの 1 回が `gof.ts`、スレッドが `tasks.ts` と `worker.ts`、基準集団が `norms.ts`、図の見込み幅が `figure-margin.ts`、全体と記録が `estimates.ts`、正確な表が `tables.ts`、データの生成が `generate.ts`、確認が `calibration.ts`、コマンドが `cli.ts`、固定の確かめが `prereg-check.ts` です。
- 実行時間（手元の 24 コア）: 推定は 163 秒、生成は 6 秒ほど、確認は 6897 秒（24 スレッド）でした。重い確認（`sim:mental-rotation:heavy`、24 スレッド、2026-12-08）は全体で 513 秒（推定の求め直し 168 秒、そのあとシードを固定した 1 組 344 秒と小さな検出力の確認 323 秒を並べて実行）で、3 つとも合格しました（推定の求め直しは差 0、シードを固定した 1 組は A1・A2 とも p = 0.01、小さな検出力は A1・A2 とも 20/20）。

## 符号置換課題の基準の推定（#13）

処理の速さ（Gs）の課題として、90 秒の符号置換課題（1〜9 の数字と記号の対応表を見ながら、出た記号に対応する数字を入れる課題）を、ほかの 3 つの課題とは別の検査として足します（#13）。記号は自前の生成器で作ります。基準は、Jaffe, Kaluszka, Ng & Schafer (2022)（doi:10.1038/s41597-022-01872-8）のデータの記録（Zenodo、doi:10.5281/zenodo.7249732、版 1.1.0、CC BY 4.0）から NORYTHIA が作ります。データは ds-011 の `sc-scores.csv` などで、2 つの `*_df.csv` から `tools/symbol-coding/extract.ts` で抜き出したものです。元のデータは 1 人に 1 つの得点しか持たないので、IRT のモデルは使いません（項目の単位がない）。基準は順位にもとづく表で、誤差は粗点の単位で外から持ってきます。

この節の「方法」と「事前に決めた条件」は、データから基準の表、頑健な標準偏差、信頼性、受け入れの条件の値のどれも計算する前に書き、`tools/symbol-coding/rule.ts`・`src/core/symbol-coding/acceptance.ts`・`glyphs.ts`・`normal.ts` と ds-011 の 7 つのファイル（`sc-scores.csv`・`score-counts.json`・`sample-totals.json`・`gate-record.json`・`linkage-gate.json`・`battery50_norms.csv`・`battery39_norms.csv`）と一緒に置きました（2026-12-08）。それまでにデータから読んだのは、下の「ファイルの形から決めたこと」と「値を求める前に見えていたこと」に書いたものだけです。`tools/symbol-coding/prereg.test.ts` がこれらのファイルと「事前に決めた条件」の節の SHA-256 を固定し、`rule.test.ts` が下の定数と `rule.ts` の値が一致することを確かめます。結果を見て、方法、条件、定数を変えません。

マージの前に所有者が確かめること:

- **基準集団の定義**: 既定の基準は v2（battery 50、subtest 45）の 311,175 人全員で、年齢、性別、学歴、国で調整しません。名前は「英語圏のオンライン標本基準」です（Q1）。見込み幅は 0 です。
- **年齢層**（Q2）: 結果の詳細で、6 つの年齢層のどれかを任意に選べます。選んだ年齢層はメモリの上にだけ持ち、その年齢層の表で値と区間を示します。
- **人ごとの得点を置くこと**（Q7）: 人ごとの行は符号化した得点と年齢層だけです。一意に結び付けられる割合の上限は 0、派生する人数で特定される人の上限は 2 です（所有者の決定、2026-12-08。ds-011 の `NOTICE.md`）。
- **SD_ref の定義**（所有者の決定、2026-12-08）: 下の「ファイルの形から決めたこと」の「SD_ref の定義を変えたこと」。
- **記号の除外の一覧**: 99 の正準形の表を所有者が見て、19 の形の除外を受け入れました（2026-12-08）。
- **計画から変えたこと**: 下の「ファイルの形から決めたこと」の終わりの「計画との違い」。

### 元の手順の確認

論文の本文で確かめたことです（2026-12-08）。Jaffe et al. (2022) はオープンアクセスの版、Morrison et al. (2015)（doi:10.3389/fpsyg.2015.01652、PMC4630791）は PubMed Central の版で読み、リポジトリには置きません。手順の事実は NORYTHIA の言葉で書き、SD_ref の決定に関わる文だけを短く引きます。補助のコード `lumos-ncpt-tools`（v1.1.0、MIT）は `ncpt_config.yaml` と `mixins.py` だけを読みました。

| 事実 | 出どころ |
| --- | --- |
| 参加者は Lumosity の利用者で、メールかアプリの中の案内で誘った。参加は任意で、サービスを使い続ける条件ではなく、報酬もない | Jaffe et al. の方法の記述 |
| パソコンのウェブブラウザで受けた。タブレットのデータは含まない。監督はない。国は米国、カナダ、オーストラリア、ニュージーランド | 同上 |
| 1 人の最初の受検だけを含む。除いたのは、24 時間を超えて中断した人（72,521）、別の検査を挟んだ人（39）、trail making に 15 分を超えた人（22）で、ほかの外れ値の除外はしていない。90 歳を超える年齢は 90 と記録した | 同上 |
| 基準のファイルは、年齢、学歴、性別のどれかが欠けた人を除いて作った。学歴は 3 つのまとまり（高校まで、大学と準学士、専門職と修士と博士）にまとめた。ほかの絞り込みは書かれていない（25 回を超えて遊んだ人の除外は Grand Index の正規化にだけ使う） | 同上 |
| 同意: 参加者は Lumosity のプライバシーポリシーで、個人を特定しないデータの利用と開示に同意している。特定の用途ごとの同意は求めていない。個人を特定しないデータの分析と公開は、WCG IRB が 45 CFR § 46.104(d)(4) の適用除外と判断した | 同上 |
| 符号置換の課題: 1〜9 の数字と抽象的な記号の対応表を課題の間ずっと示し、試行ごとに 1 つの記号に対応する数字をできるだけ速く入れる。得点は 90 秒で正しく答えた試行の数 | Jaffe et al. の課題の記述 |
| 版は subtest 38 と 45 の 2 つで、著者は実質的な違いはないと書いている。課題のソフトウェアは独自のもので公開されていない | 同上 |
| 古い版の符号置換の課題も 90 秒。そこでの主な得点は「correct responses minus number of incorrect responses」（正答の数から誤答の数を引いた値） | Morrison et al. の課題の記述 |
| 再検査の相関は、事前と事後の標本（n = 35,779、平均 78.8 日の間に訓練のゲームをした人）で、符号置換が 0.738（95% 区間 0.735〜0.740）。8 つの課題でいちばん高い | Morrison et al. の結果 |
| 0.738 は粗点ではなく、年齢の層の中で順位にした尺度得点の相関である。本文は「Test-retest reliabilities for scaled scores for each subtest were all statistically significant」と書き、尺度得点の作り方を「ranked within each age bin … scaled score」と書いている | Morrison et al. の方法と結果 |
| 事前と事後の標本の年齢は平均 50.7 歳、範囲は 13〜89 歳（表では 13.01〜89.78）。女性の割合は本文が 50.7%、表が別の値で、食い違っている | 同上 |
| 事前と事後の標本の符号置換の標準偏差は、本文にも表にもない。補足資料の年齢ごとの粗点の表は、基準の標本のもので、事前と事後の標本のものではない（補足資料は読めていない） | 同上 |
| battery 39 は subtest 29、38、28、33、39、40、30、31、battery 50 は 29、45、43、44、39、40、30、31 を持つ。38 が符号置換の v1、45 が v2 | `lumos-ncpt-tools` の `ncpt_config.yaml` |

記載なし（どれも推定や記憶で埋めていません）:

- 記号の形、入力の方法（キーボードか画面のキーパッドか）、正誤の知らせ、誤ったときの扱い、試行の間の時間。
- 端末の内訳（パソコンの種類、画面の大きさ）。
- `lumos-ncpt-tools` の基準のファイルを作るコード（読めていない。学歴のまとめ方と標準偏差の分母は、論文の本文と G4 の一致で確かめた）。

### ファイルの形から決めたこと

元のファイルの形と、ゲートに要る数だけを確かめて決めました（2026-12-08）。

- **2 つの `*_df.csv`**: 見出しは `user_id,age,gender,education_level,country,test_run_id,battery_id,specific_subtest_id,raw_score,time_of_day,grand_index` で、1 行が 1 人の 1 つの課題です。得点は `28.0`、年齢は `69.0` の形で書かれ、ツールは整数として読み、整数であることを G3 で確かめます。性別は `m`・`f`・空、学歴は `1.0`〜`8.0`・`99.0`・空、国は 4 つのどれか、時刻は 0〜23、Grand Index は空のことがあります。
- **行の数**: `battery50_df.csv` は 2,302,948 行で、subtest 45 は 311,175 行・311,175 人です。`battery39_df.csv` は 1,736,195 行で、subtest 38 は 228,022 行・228,022 人です（G2）。どちらも得点は 1 以上の整数、年齢は 18〜90 の整数で、外れた行はありません（G3）。
- **基準のファイル**: どちらも 324 行で、符号置換の課題は 36 のビン（6 つの年齢層 × 3 つの学歴 × 2 つの性別）です。いちばん上の年齢層の見出しは `70-99` ですが、データは 90 で止まります。
- **G4 の決まり**: 学歴は 1、2 を「HS/Some HS」、3、4、8 を「College/Some college/Associate's」、5、6、7 を「Professional deg./Ph.D./Master's」とし、99 と欠損、性別の欠損はどのビンにも入れません。標準偏差の分母は N です。この決まりで、両方の版の 36 のビンのすべてで N、平均、標準偏差（小数 2 桁）が著者の値と一致しました。分母を N − 1 にすると、v2 は 32、v1 は 33 のビンだけが一致します。
- **v1 の上の止まり**: v1 の得点は 69 で止まり、69 の人が 1,769 人います。v2 には上の止まりがなく、最大は 132 です。
- **端**（`ENDS`）: 全体と 6 つの年齢層の両端は次のとおりです（G8）。どの群も両端があり、頑健な標準偏差の 2 つの分位点のセルが両端の間にあり、端の境界が 2.5 以上離れています。

| 群 | 人数 | 下の端 | 上の端 | z_low | z_high | 分位点のセル（0.1587 / 0.8413） |
| --- | --- | --- | --- | --- | --- | --- |
| 全体 | 311,175 | 10 | 89 | −2.9921 | 2.983 | 34 / 54 |
| 18〜29 | 63,588 | 17 | 97 | −2.9689 | 3 | 42 / 61 |
| 30〜39 | 45,847 | 18 | 93 | −2.8538 | 2.9803 | 41 / 59 |
| 40〜49 | 48,085 | 16 | 84 | −2.9243 | 3 | 38 / 53 |
| 50〜59 | 68,366 | 12 | 72 | −3 | 2.9847 | 35 / 48 |
| 60〜69 | 59,710 | 9 | 63 | −2.9802 | 3 | 31 / 43 |
| 70〜90 | 25,579 | 3 | 54 | −2.9788 | 2.9115 | 26 / 38 |

- **v1 の年齢層の分位点のセル**（`score-counts.json` の `v1.bands`）: 0.1587 / 0.8413 のセルは、18〜29 が 42 / 60、30〜39 が 41 / 58、40〜49 が 38 / 52、50〜59 が 35 / 47、60〜69 が 31 / 43、70〜90 が 27 / 38 です。v1 の全体には、10 人に満たないセルがなく、まとめた裾はありません（G6）。
- **一意に結び付けられる割合**: 0（311,175 行のうち 0）。どの組も 10 人以上になるので、構造上 0 です（G7）。
- **派生する人数**: v2 で 1 になる得点は 79 と 81 の 2 つ、1〜9 人になる得点は 23 で合わせて 112 人です。v1 の残りのいちばん小さい 0 でない値は 940 人です（G9）。

**SD_ref の定義を変えたこと**（所有者の決定、2026-12-08）: 計画では、SD_ref を Morrison et al. の事前と事後の標本の符号置換の標準偏差とし、なければ v1 の全体の頑健な標準偏差としていました。論文を読み、0.738 が年齢の層の中で順位にした尺度得点の相関で、標本の標準偏差が載っていないと分かりました（上の表の引用）。年齢の層の中の尺度得点の相関なので、その誤差の割合が当てはまるのは年齢の層の中のばらつきで、全体のばらつきではありません。そこで SD_ref を v1 の年齢層の中のばらつき SD_ref = √(Σ_b n_b·S_b,v1² / Σ_b n_b) にしました（S_b,v1 は v1 の年齢層 b の頑健な標準偏差、n_b はその人数。年齢層と分位点の決まりは計画と同じ）。この変更は論文を読んだあとで、凍結する値をどれも計算する前に決めたもので、計算した値を見て決めたものではありません。ただし、v1 の年齢層の分位点のセル（上）は、そのとき見えていました。

- **A1 の意味**: A1 は ρ_G = 1 − (1 − 0.738) × (SD_ref / S_G)² ≥ 0.70 で、今も 2 つのばらつきの比べです。課題の信頼性を測ったものではありません。
- **A1 は見えていたセルの位置だけから満たされる**: 分位点 Q は、そのセルの得点 x について x − 0.5 ≤ Q ≤ x + 0.5 なので、v1 の各年齢層の S_b,v1 は（上のセルの差 + 1）/ 2 以下で、いちばん大きい 18〜29 でも (60 − 42 + 1) / 2 = 9.5 以下です。重みつきの二乗平均の平方根もこれを超えないので、SD_ref ≤ 9.5 です。v2 の全体の S_G は (54 − 34 − 1) / 2 = 9.5 以上です。よって SD_ref / S_G ≤ 1 で、ρ_G ≥ 0.738 になり、A1 は満たされます。構造上の結果ではありませんが、値を計算する前から分かっていたことで、結果ではそう書きます。
- **A3 の意味**: A3 は年齢層ごとの同じ比べ（S_b ≥ SD_ref / 1.070）で、誤差が年齢層のばらつきのどれだけを占めるかを表します。v2 の年齢の高い層の分位点のセルの差（60〜69 と 70〜90 で 12）は、v1 の若い層のセルの差（18 前後）より小さいので、A3 は満たさない見込みが高いことも見えていました。

**計画との違い**（どれも値を求める前に決め、得点を見て選んだものではありません）:

- **SD_ref**: 上のとおり。代わりの道（v1 の全体の頑健な標準偏差）はなくなりました。
- **v1 の年齢層の値**: SD_ref のために、`score-counts.json` の v1 に年齢層ごとの人数と 2 つの分位点のセル（得点、それより下の人数、その得点の人数）を足しました。初めに試した、年齢層ごとの得点の人数（10 人に満たない裾をまとめる）を置く形では、v1 の全体の人数との引き算で、さらに 5 人が特定されました（`--measure` で測った値）。所有者の上限 2 を超えるので、その形は使わず、SD_ref が読むセルだけを置きました。G6 には、v1 のどの年齢層にも人がいることを足し、G9 には v1 の残り（全体の人数から、同じ得点に置いた年齢層のセルを引いた値）を足しました。
- **70〜90 の上の端**: 計画には「±3 の点は 56」とありましたが、小さいセルを越えて広げた結果、上の端は 54 になりました。全体の 89 は計画と同じです。
- **解釈で決めたこと**（`rule.ts` に書いた）: 端の候補には、最小から最大までの整数を、人数が 0 の得点も含めて入れます。G8 の「間にある」は、分位点が落ちる得点のセルで判断します。ピンか見出しが合わないときは、記録を書かずに止まります。いちばん小さいセルには、著者の基準のファイルの N も含めます。記号の「4 本以上違う」は、どちらか一方にだけある線分が 4 本以上あることと読みます。
- **書誌の照合**: 2 つの論文の Crossref とデータセットの DataCite での照合は、2026-12-08 に済ませました（「文献の確認記録」）。`/sources` には、課題を足すときに載せます（Morrison et al. 2015 の論文番号とライセンスは、そのときに出版社のページで確かめます）。

### 値を求める前に見えていたこと

- 計画の調査で見たこと: 両方の版の得点の要約（v2 は平均 43.83、標準偏差 10.60、分位点 0.05 / 0.25 / 0.5 / 0.75 / 0.95 が 28 / 37 / 43 / 50 / 62、0.999 が 91、最大 132。v1 は 69 で止まり、分位点が 29 / 37 / 43 / 49 / 62）、年齢、性別、国の人数、v1 の上の止まり。
- 著者の基準のファイル（ビンごとの平均と標準偏差。平均は 18〜29 の約 52.5 から 70〜99 の約 31〜33 に下がり、標準偏差は 6.3〜10.8 で年齢とともに小さくなる）。
- 抜き出しのツールが書いた値: 全体と年齢層の両端と端の境界、分位点のセル（v2 の全体と年齢層、v1 の年齢層）、ゲート、派生する人数、性別と国ごとの得点の平均と標準偏差。
- 論文の本文（標本、手順、再検査の相関とその尺度）。
- ds-011 の得点はこの変更で置くので、凍結のあとは、どの値もここから計算できます。
- そのため、ここでいう事前の登録は「基準の表、信頼性、A1〜A3 を一つも計算する前に決めた」もので、「得点を見ずに決めた」ものではありません。A1 が満たされることは、上のとおり前から分かっていました。
- このデータで新しく決めたのは、ファイルの固定、ゲート、端の符号化、`MIN_CELL` と 2 つの上限、得点の定義、表、誤差のモデルと SD_ref、区間、年齢層、条件、手続きの定数、Q9 の定数の範囲、記号の生成器と除外の一覧、シード（`SEEDS.SEED`）と salt、基準の id です。得点の値から決めた定数はありません。

### 方法

- **データ**: ds-011 の `sc-scores.csv`（v2 の 311,175 人の符号化した得点と年齢層）と `score-counts.json`（v2 の全体の人数、v1 の全体の人数、v1 の年齢層の分位点のセル）。H1 で数を固定します。
- **基準集団**（`SCALE`）: v2 の全員です。データの作り方からして最初の受検だけで、年齢 18〜90、4 か国です。外れ値の規則は置きません。表は順位にもとづき両端で止まるので、ありそうにない得点（132 まで）は「上の端以上」に入るだけです。全体の基準（既定）は、年齢、性別、学歴、国で調整せず、見込み幅は `SCALE.ALLOWANCE` です。6 つの年齢層（`AGE_BANDS`）は、それぞれ調整のない基準集団です。v1 は 69 で止まるので混ぜず、A2 と SD_ref にだけ使います。
- **受検の得点**: 正しく、締め切りより厳密に前に記録した回答の数 x です（`PROCEDURE.DEADLINE`）。
- **基準の表**: z(x) = Φ⁻¹((x より下の人数 + x の人数の半分) / N) を小数 `MODEL.TABLE_DECIMALS` 桁に丸め、減らないようにそろえます。全体と年齢層ごとに、その群の人数から 1 つずつ作ります。表は群の下の端と上の端の間（両端を含まない）のすべての整数で定め、人数が 0 の得点も含めます。
  - **開いた端**: x = 0 と、下の端以下の得点は「z_low 以下」、上の端以上の得点は「z_high 以上」と示します。
  - **端の境界**: z_low = max(−`ENDS.Z`, Φ⁻¹(下の端以下の割合)) を小数 `ENDS.DECIMALS` 桁に切り上げ、z_high = min(`ENDS.Z`, Φ⁻¹(上の端より下の割合)) を切り下げます。表のどの値もこの間にあります。示す値は z = ±3（`SCALE.Z_MIN`・`SCALE.Z_MAX`）を超えません。
- **誤差のモデル**（値と区間に同じモデルを使う）: 受検の数は x = round(T + E)（0 より下にしない）で、T はその人の真の数、E は平均 0、標準偏差 SEM_raw の正規分布です。SEM_raw はどの得点、どの年齢でも同じで、SEM_raw = SD_ref × √(1 − `MODEL.PUBLISHED`) です。
- **SD_ref**（`MODEL.SD_REF`）: v1 の年齢層の中のばらつき √(Σ_b n_b·S_b,v1² / Σ_b n_b) です。S_b,v1 は v1 の年齢層 b の頑健な標準偏差（下）、n_b はその人数で、`score-counts.json` の `v1.bands` から求めます。`MODEL.PUBLISHED`（0.738）は年齢の層の中の尺度得点の相関なので（`MODEL.PUBLISHED_SCORE`）、年齢の層の中のばらつきに当てます。
- **頑健な標準偏差**（`ROBUST_SD`）: S = (Q(`ROBUST_SD.HIGH`) − Q(`ROBUST_SD.LOW`)) / 2 です。得点は整数なので、得点 x の人を [x − 0.5, x + 0.5] に一様に広げ、Q(p) = x − 0.5 + (p·N − x より下の人数) / (x の人数) とします。x は、累積の人数が p·N に届くいちばん小さい得点です。132 までの裾で広がりが大きくならないように使います。
- **区間**（粗点で作り、表に通す）: 半幅 h = `MODEL.Z_CRIT` × SEM_raw + `MODEL.ROUNDING`（0.5 は数の丸めの分）、lo = ⌊x − h⌋（0 より下にしない）、hi = ⌈x + h⌉ です。全体の区間は全体の表での [z(lo), z(hi)] で、開いた端に入る端は、その表の端の境界の「以下」「以上」として示します。年齢層の区間は、同じ lo と hi をその年齢層の表に通します。モデルの上では、[lo, hi] はどの T でも 0.95 以上の確率で T を含みます。表は減らないので、z の区間は [lo, hi] のどの数の表の位置も含みます。
- **示す尺度の値**: 100 + 15 z（`SCALE.MEAN`・`SCALE.SD`）で、区間の端も同じように写します。年齢層でも同じです。
- **信頼性**（粗点の尺度。A1 と A3 に使い、区間の式には使わない）: ρ_G = 1 − (SEM_raw / S_G)²（S_G は v2 の全体の頑健な標準偏差）、ρ_b = 1 − (SEM_raw / S_b)²（S_b は v2 の年齢層 b の頑健な標準偏差）です。S_b × √(1 − ρ_b) = SEM_raw なので、年齢層の区間は ρ_b の背後の誤差を年齢層の尺度で示したものです。これは粗点のばらつきの比で、示す z の信頼性ではないことを、ノートと結果の文に書きます。
- **ρ_b ≤ 0 の年齢層**は、誤差が年齢層のばらつき以上なので選べるようにせず、詳細でそう書きます。
- **数のモデルは置かない**: 人の中の反応時間のばらつきはデータにないので、数のモデルは識別できません。
- **書いておく近似**: どの得点、どの年齢でも同じ大きさの粗点の正規の誤差（データでは確かめられない）。区間は観測した数を中心にし、群の平均に縮めない。0.738 は古い版の「正答の数 − 誤答の数」の得点で、訓練をはさんだ再検査の、年齢の層の中の尺度得点の値である。SD_ref は v1 の年齢層の中のばらつきで、v2 の年齢層の中のばらつきとは違う。79 日の間があるので、1 回の受検には控えめ（区間が広め）になる。
- **移し替え**（Q8）: 区間に見込み幅を入れません。NORYTHIA の版を受けた人はまだいないこと、記号、対応表、入力、誤りの扱いが得点に与える影響は分からず、区間に入っていないことを限界に書きます。
- **手続き**（`PROCEDURE`。論文に書かれていないものは NORYTHIA のもの）: ボタンで始める 90 秒の 1 つのブロック。対応表は数字 1〜9 を記号の上に 1 行で並べ、ずっと示す。試行は記号 1 つで、数字 1 つで終わる（Q4。誤っても次に進み、得点は正答の数、課題の間は正誤を知らせない）。並びはシードつきの一様な引き方で、すぐ前と同じ記号は出さず、必要なだけ作る。対応は受検ごとに 9 つの記号のシードつきの並べ替え。練習は時間を区切らず採点しない 9 試行で、記号ごとに 1 回、本番と同じ対応で正誤を知らせる。回答の上限は `PROCEDURE.MAX_RESPONSES`。
- **練習の対応**: 練習は本番と同じ対応を使います。違う対応で練習すると、時間の始まりに 9 つの対応を覚え直すことになり、得点が分からない量だけ下がるためです。
- **回答の上限**: 900 は保存の上限で、得点の上限ではありません（90 秒に毎秒 10 回。元のデータの最高は 132）。上限に達したら、それ以上の入力は記録せず、ブロックは締め切りまで続けます。上限に達した受検には `capped` の印を立て、その数を普通の得点としては示しません。`minStepMs` がいちばん小さい 100 のとき、短すぎる間隔なしに持てる回答の数は ⌊89,999 / `minStepMs`⌋ + 1 = 900 で、そのような受検は `capped` だけで分かります。それより大きい `minStepMs` では、900 に届く受検には必ず短すぎる間隔があります。
- **Q9 の定数の範囲**（`CONSTANT_BOUNDS`。値は所有者がアプリの段階で決める）: `conditions.accuracy.min` は 0.50〜0.95（でたらめな数字の正答は約 9 分の 1）、`minStepMs` は 100〜400 の整数、`clockToleranceMs` は 500〜5,000 の整数、`maxResponses` はちょうど 900。読み込みは範囲の外の値を持つモデルのファイルを拒みます。値はデータに基づかず、範囲は印を外せないようにするためだけのものです。
- **記号の生成器**（`GENERATOR`。NORYTHIA のもの。ほかの検査の記号は見ず、写さない）:
  - 3 × 3 の格子の隣り合う点を結ぶ 20 本の線分のうち、ちょうど 4 本がつながり、箱の全体に広がる形です。
  - 正方形の 8 つの対称で正準の形にそろえ、すべての正準の形（99）を数え上げます。データは使いません。
  - 8 つの向きのどれかで文字、数字、よく使う記号に見える形を除きます（`GLYPH_EXCLUSIONS` の 19 の形。下の表）。
  - どの 2 つの記号も、どの対称でも等しくなく、どの対称でも 4 本以上（`GENERATOR.MIN_DIFFERENCE`）違うこと。
  - 除いた残りを並べ、`rngFor(SEEDS.SEED, salt)` で並べ替え、その順に、すでに取ったものと近すぎるものを飛ばしながら `GENERATOR.COUNT` 個を取ります。足りなければ止めます。
  - salt は `SEEDS.GLYPHS`、続けて `glyphs:1`、`glyphs:2` …で、最後の salt は決めません。引いた記号を所有者が見て、受け入れるか退けるかを記録する見直しのファイルは、値を求める段階で足します。退けた引きが `SEEDS.MAX_REJECTED_DRAWS` に達したら止めて所有者に戻します。記号を手で選んだり直したりしません。
  - 描画は SVG の線で、色は `--item-ink` と `--item-paper`（明暗のどちらでも同じ）、属性だけで描きます。

除外する形（正準の形の線分は `rule.ts` の `GLYPH_EXCLUSIONS`）:

| 番号 | 似ている字や記号 |
| --- | --- |
| 1 | L Γ J ∟ 「 」 |
| 2 | T ⊥ ⊢ ⊣ 丁 ト |
| 3 | 7 フ レ ∠ √ |
| 4 | + 十 t |
| 5 | X × メ |
| 6 | ↑ ↓ ← → |
| 7 | ↗ ↘ ↙ ↖ |
| 8 | U V < > コ |
| 9 | √ 1 |
| 10 | Σ M W |
| 11 | C コ [ |
| 12 | K |
| 13 | 入 人 λ |
| 14 | K k |
| 15 | Z N 2 |
| 16 | Y |
| 17 | π 冂 h |
| 18 | く < C |
| 19 | ◇ 0 O |

### 事前に決めた条件

値を計算する前に決め、結果を見て変えないことにした条件です。

定数（`tools/symbol-coding/rule.ts` と `src/core/symbol-coding/acceptance.ts`）:

- `METHOD_VERSION` = symbol-coding-rank-1
- `SOURCE.CONCEPT_DOI` = 10.5281/zenodo.6540312
- `SOURCE.DOI` = 10.5281/zenodo.7249732
- `SOURCE.VERSION` = "1.1.0"
- `SOURCE.RECORD` = https://zenodo.org/records/7249732
- `SOURCE.LICENSE` = cc-by-4.0
- `SOURCE.RETRIEVED` = 2026-12-08
- `SOURCE.ARTICLE_DOI` = 10.1038/s41597-022-01872-8
- `SOURCE.FILES.df50.NAME` = battery50_df.csv
- `SOURCE.FILES.df50.BYTES` = 139250061
- `SOURCE.FILES.df50.MD5` = a151851a3268881932b04951d4cb9b12
- `SOURCE.FILES.df50.SHA256` = d04cd60f99e31da910b26f0fc8bfa0394a00b775b2f07d314d6049da2c01ea52
- `SOURCE.FILES.df39.NAME` = battery39_df.csv
- `SOURCE.FILES.df39.BYTES` = 104965922
- `SOURCE.FILES.df39.MD5` = e997292509f86c856cdfb71d6618091e
- `SOURCE.FILES.df39.SHA256` = 0023c337bf131e6676a60c1c210cdb68dae5e52bdf7f8e13cddbf1e41ce50e9f
- `SOURCE.FILES.norms50.NAME` = battery50_norms.csv
- `SOURCE.FILES.norms50.BYTES` = 29310
- `SOURCE.FILES.norms50.MD5` = 6f45a2890f3025d1e63061bcdcdace3d
- `SOURCE.FILES.norms50.SHA256` = 95b81996f054cb064b9b333ee6dc5fd3670ff77044fdd74e774bc5e270535b8e
- `SOURCE.FILES.norms39.NAME` = battery39_norms.csv
- `SOURCE.FILES.norms39.BYTES` = 29137
- `SOURCE.FILES.norms39.MD5` = 3447f4fcfb8286896bf8f2d73615c28d
- `SOURCE.FILES.norms39.SHA256` = c9feac52598cdaead2ea7148f16490eced7d5979794e5ec0ea57e5e55a554821
- `VERSIONS.v2.FILE` = df50
- `VERSIONS.v2.NORMS` = norms50
- `VERSIONS.v2.BATTERY` = 50
- `VERSIONS.v2.SUBTEST` = 45
- `VERSIONS.v2.ROWS` = 311175
- `VERSIONS.v2.SUBTESTS` = 29, 45, 43, 44, 39, 40, 30, 31
- `VERSIONS.v1.FILE` = df39
- `VERSIONS.v1.NORMS` = norms39
- `VERSIONS.v1.BATTERY` = 39
- `VERSIONS.v1.SUBTEST` = 38
- `VERSIONS.v1.ROWS` = 228022
- `VERSIONS.v1.SUBTESTS` = 29, 38, 28, 33, 39, 40, 30, 31
- `DATASET.ID` = ds-011
- `DATASET.SCORES` = sc-scores.csv
- `DATASET.SCORE_COUNTS` = score-counts.json
- `DATASET.SAMPLE_TOTALS` = sample-totals.json
- `DATASET.GATE_RECORD` = gate-record.json
- `DATASET.LINKAGE_GATE` = linkage-gate.json
- `DATASET.NORMS` = battery50_norms.csv, battery39_norms.csv
- `DATASET.COLUMNS` = score, ageBand
- `DATASET.COUNTRIES` = US, CA, AU, NZ
- `AGE_BANDS` = 18-29, 30-39, 40-49, 50-59, 60-69, 70-90
- `AGE_BANDS.NORMS_LABEL` = 18-29, 30-39, 40-49, 50-59, 60-69, 70-99
- `RANGES.SCORE_MIN` = 1
- `RANGES.AGE_MIN` = 18
- `RANGES.AGE_MAX` = 90
- `G4.EDUCATION_GROUPS.1` = 1, 2
- `G4.EDUCATION_GROUPS.2` = 3, 4, 8
- `G4.EDUCATION_GROUPS.3` = 5, 6, 7
- `G4.GENDERS.m` = Male
- `G4.GENDERS.f` = Female
- `G4.SUBTEST_NAME` = Digit symbol coding
- `G4.SD_DENOMINATOR` = N
- `G4.DECIMALS` = 2
- `G4.BINS` = 36
- `MIN_CELL` = 10
- `ENDS.Z` = 3
- `ENDS.MIN_END_BOUND` = 2.5
- `ENDS.DECIMALS` = 4
- `ROBUST_SD.LOW` = 0.1587
- `ROBUST_SD.HIGH` = 0.8413
- `MAX_MATCHABLE_SHARE` = 0
- `MAX_RESIDUAL_SINGLES` = 2
- `MODEL.PUBLISHED` = 0.738
- `MODEL.PUBLISHED_N` = 35779
- `MODEL.PUBLISHED_DOI` = 10.3389/fpsyg.2015.01652
- `MODEL.PUBLISHED_SCORE` = age-scaled
- `MODEL.SD_REF` = v1-within-band-robust-sd
- `MODEL.Z_CRIT` = 1.96
- `MODEL.ROUNDING` = 0.5
- `MODEL.TABLE_DECIMALS` = 4
- `SCALE.MEAN` = 100
- `SCALE.SD` = 15
- `SCALE.Z_MIN` = -3
- `SCALE.Z_MAX` = 3
- `SCALE.ALLOWANCE` = 0
- `SCALE.REFERENCE_ID` = en-online-sample
- `A2.Z_LIMIT` = 2
- `A2.V1_CAP` = 69
- `H4.MAX` = 150
- `H4.STEP` = 0.25
- `H4.MIN_COVERAGE` = 0.95
- `PROCEDURE.BLOCK_SECONDS` = 90
- `PROCEDURE.DIGITS` = 9
- `PROCEDURE.LEGEND` = digits-over-glyphs-one-row
- `PROCEDURE.TRIAL` = one-glyph-one-digit
- `PROCEDURE.ERROR_RULE` = every-response-advances
- `PROCEDURE.SEQUENCE` = uniform-no-immediate-repeat
- `PROCEDURE.MAPPING` = seeded-permutation-per-session
- `PROCEDURE.PRACTICE_TRIALS` = 9
- `PROCEDURE.PRACTICE_MAPPING` = same-as-test
- `PROCEDURE.MAX_RESPONSES` = 900
- `PROCEDURE.DEADLINE` = strictly-before
- `SEEDS.SEED` = 132028
- `SEEDS.GLYPHS` = glyphs
- `SEEDS.MAX_REJECTED_DRAWS` = 10
- `GENERATOR.COUNT` = 9
- `GENERATOR.MIN_DIFFERENCE` = 4
- `GLYPH_EXCLUSIONS.1` = "0,0,0,1 0,0,1,0 0,1,0,2 1,0,2,0"
- `GLYPH_EXCLUSIONS.2` = "0,0,1,0 1,0,1,1 1,0,2,0 1,1,1,2"
- `GLYPH_EXCLUSIONS.3` = "0,0,0,1 0,1,0,2 0,2,1,1 1,1,2,0"
- `GLYPH_EXCLUSIONS.4` = "0,1,1,1 1,0,1,1 1,1,1,2 1,1,2,1"
- `GLYPH_EXCLUSIONS.5` = "0,0,1,1 0,2,1,1 1,1,2,0 1,1,2,2"
- `GLYPH_EXCLUSIONS.6` = "0,1,1,0 1,0,1,1 1,0,2,1 1,1,1,2"
- `GLYPH_EXCLUSIONS.7` = "0,1,0,2 0,2,1,1 0,2,1,2 1,1,2,0"
- `GLYPH_EXCLUSIONS.8` = "0,0,1,0 0,2,1,2 1,0,2,1 1,2,2,1"
- `GLYPH_EXCLUSIONS.9` = "0,1,1,2 1,0,1,1 1,0,2,0 1,1,1,2"
- `GLYPH_EXCLUSIONS.10` = "0,0,1,0 0,0,1,1 0,2,1,1 1,0,2,0"
- `GLYPH_EXCLUSIONS.11` = "0,1,0,2 0,1,1,0 0,2,1,2 1,0,2,0"
- `GLYPH_EXCLUSIONS.12` = "0,0,0,1 0,1,1,0 0,1,1,2 1,0,2,1"
- `GLYPH_EXCLUSIONS.13` = "0,2,1,1 1,0,1,1 1,0,2,1 1,1,1,2"
- `GLYPH_EXCLUSIONS.14` = "0,1,0,2 0,1,1,2 0,2,1,1 1,1,2,0"
- `GLYPH_EXCLUSIONS.15` = "0,2,1,1 0,2,1,2 1,0,2,0 1,1,2,0"
- `GLYPH_EXCLUSIONS.16` = "0,0,1,0 0,0,1,1 1,1,1,2 1,1,2,0"
- `GLYPH_EXCLUSIONS.17` = "0,1,0,2 0,1,1,1 1,1,1,2 1,1,2,0"
- `GLYPH_EXCLUSIONS.18` = "0,1,1,0 0,1,1,2 1,0,2,0 1,2,2,1"
- `GLYPH_EXCLUSIONS.19` = "0,1,1,0 0,1,1,2 1,0,2,1 1,2,2,1"
- `ACCEPTANCE.A1.threshold` = 0.7
- `ACCEPTANCE.A1.direction` = min
- `ACCEPTANCE.A2.threshold` = 0.1
- `ACCEPTANCE.A2.direction` = max
- `ACCEPTANCE.A3.threshold` = 0.7
- `ACCEPTANCE.A3.direction` = min
- `ACCEPTANCE_DECIMALS` = 4
- `CONSTANT_BOUNDS.accuracyMin.min` = 0.5
- `CONSTANT_BOUNDS.accuracyMin.max` = 0.95
- `CONSTANT_BOUNDS.accuracyMin.integer` = false
- `CONSTANT_BOUNDS.minStepMs.min` = 100
- `CONSTANT_BOUNDS.minStepMs.max` = 400
- `CONSTANT_BOUNDS.minStepMs.integer` = true
- `CONSTANT_BOUNDS.clockToleranceMs.min` = 500
- `CONSTANT_BOUNDS.clockToleranceMs.max` = 5000
- `CONSTANT_BOUNDS.clockToleranceMs.integer` = true
- `CONSTANT_BOUNDS.maxResponses.min` = 900
- `CONSTANT_BOUNDS.maxResponses.max` = 900
- `CONSTANT_BOUNDS.maxResponses.integer` = true

**端の符号化**（`ENDS`。各年齢層の行と v2 の全体の人数に当てる）:

1. ±`ENDS.Z` の点から始める。下の端は、中央の順位の割合が Φ(−`ENDS.Z`) 以下になるいちばん大きい得点、上の端は Φ(`ENDS.Z`) 以上になるいちばん小さい得点。候補は群の最小から最大までの整数で、人数が 0 の得点も含む。
2. 小さいセルを越えて広げる。下の端を、中央値（累積の人数が N/2 に届くいちばん小さい得点）より下で人数が 1〜`MIN_CELL` − 1 人のいちばん大きい得点まで上げ（そのほうが高ければ）、さらに「下の端以下」の人数が `MIN_CELL` 人以上になるまで 1 点ずつ上げる。上の端も同じ規則で下げる。
3. 下の端以下の得点は下の端、上の端以上の得点は上の端として書く。

v1 の全体の裾は手順 2 だけを端のない状態から当て、裾は中央値のその側に 1〜`MIN_CELL` − 1 人のセルがあるときだけできます。v1 の年齢層は得点ごとの人数を置かず、人数と 2 つの分位点のセル（得点、それより下の人数、その得点の人数）だけを置きます。

**一意に結び付けられる割合と派生する人数の定義**:

- 母集団は `battery50_df.csv` の subtest 45 の行を持つすべての利用者で、行のない利用者は数えません。v1 の利用者も数えません（数えれば割合は上がることしかない）。
- 組（符号化した得点、年齢層）は、行を書くのと同じコードで母集団のすべての人について作ります。割合は、置いた行のうち、その組を持つ人が母集団にちょうど 1 人の行の数を、置いた行の数で割った値です。
- v2 の派生する人数: 全体の両端の間の各得点 x で、x での全体の人数から、両端が x の外（厳密に）にある年齢層の x の行の数を引いた値。
- v1 の派生する人数: 年齢層の分位点のセルを置いた各得点 x（v1 の全体の裾の上と外は除く）で、x での v1 の全体の人数から、x に置いたセルの人数を引いた値と、x より下の v1 の全体の人数から、x に置いたセルの「下の人数」を引いた値。
- G9 で数えるのは、これらのうちちょうど 1 になる値の数（v2 と v1 の和）です。

**抜き出しのゲート**（`node tools/symbol-coding/extract.ts`）。ツールが求めて `gate-record.json` に書きます。どれかを外せば、ツールはゲートの記録だけを書き、この変更はマージせず、所有者に戻します。2026-12-08 の実行では、すべて満たしました（ds-011 の `NOTICE.md`）。

| id | 条件 |
| --- | --- |
| G1 | 4 つのファイルの大きさ、MD5、SHA-256 と見出しが固定したものと一致する |
| G2 | v2 の行が `VERSIONS.v2.ROWS` で同じ数の利用者、v1 の行が `VERSIONS.v1.ROWS` で同じ数の利用者 |
| G3 | どの得点も `RANGES.SCORE_MIN` 以上の整数、どの年齢も `RANGES.AGE_MIN`〜`RANGES.AGE_MAX` の整数 |
| G4 | 自前の集計が、両方の基準のファイルの符号置換の `G4.BINS` のビンの N と完全に一致し、平均と標準偏差（分母 `G4.SD_DENOMINATOR`）が小数 `G4.DECIMALS` 桁で一致する。百分位は報告だけ |
| G5 | 置いたどのセルも `MIN_CELL` 人以上。集計のセルも、人ごとの行の（得点、年齢層）の組も |
| G6 | v1 の全体のまとめた裾のどちらも v1 の Φ(−`ENDS.Z`) 以下で、v1 のどの年齢層にも人がいる |
| G7 | 一意に結び付けられる割合が `MAX_MATCHABLE_SHARE` 以下（上限と等しければ満たす） |
| G8 | 全体とどの年齢層にも両端があり、頑健な標準偏差の 2 つの分位点のセルが両端の間（両端を含まない）にあり、どの端の境界も絶対値が `ENDS.MIN_END_BOUND` 以上 |
| G9 | 派生する人数で特定される人の数が `MAX_RESIDUAL_SINGLES` 以下 |

**止める条件**（入力が正しくないか、数値の結果が使えないとき）。ツールは何も書かず、0 以外で終わり、どの条件かを示します。代わりの方法に切り替えることも、定数を変えることもしません。

| id | 条件 |
| --- | --- |
| H1 | ファイルのハッシュと形。`sc-scores.csv` が `VERSIONS.v2.ROWS` 行で 2 つの列だけ。数が `rule.ts` の定数と `sample-totals.json` と一致する。年齢層を符号化していない得点で、全体の人数が行と一致する。v1 の年齢層のセルが分位点のセルである。G7 と G9 を含むすべてのゲートが、記録した上限で満たされている |
| H2 | 全体と各年齢層の表が有限で減らない。表のどの値も、その表の 2 つの端の境界の間にある。両方の開いた端がある。どの端の境界も ±3 を超えない |
| H3 | SD_ref、S_G、どの S_b も正で有限。ρ_G が 0 と 1 の間 |
| H4 | 誤差のモデルの上で、[lo, hi] が真の数を含む正確な確率が、0 から `H4.MAX` までの `H4.STEP` 刻みのどの真の数でも `H4.MIN_COVERAGE` 以上。粗点の数だけを確かめ、表には依らない |
| H5 | 記号の見直しのファイルが受け入れた salt を持ち、それが生成器の引く salt である |

止まったときは、使える表がないので、「条件を外しても試験的なものとして出す」（Q3）は当てはまりません。結果を記録し、所有者に戻します。

**受け入れの条件**（中身の確認）。値は小数 `ACCEPTANCE_DECIMALS` 桁に丸め、しきい値ちょうどの値は満たしたものとします。外したら課題を試験的なもの（experimental）と示し、外した条件を書いたうえで出します（Q3）。

| id | 条件 | しきい値 |
| --- | --- | --- |
| A1 | ρ_G（移した、全体の粗点の信頼性） | `ACCEPTANCE.A1.threshold` 以上 |
| A2 | \|z_v2(x) − z_v1(x)\| のいちばん大きい値。x は、\|z_v2(x)\| ≤ `A2.Z_LIMIT`、x < `A2.V1_CAP` で、v2 の全体の両端の間（両端を含まない）にあり、v1 の全体のどちらのまとめた裾にも入らない整数。z_v1 は v1 の全体の人数で同じ式の表 | `ACCEPTANCE.A2.threshold` 以下 |
| A3 | 6 つの年齢層の ρ_b のいちばん小さい値（選べない年齢層も含む） | `ACCEPTANCE.A3.threshold` 以上 |

- **A1 が何か**: ρ_G = 1 − (1 − `MODEL.PUBLISHED`) × (SD_ref / S_G)² なので、A1 は SD_ref / S_G ≤ 1.070 のときちょうど満たします。2 つのばらつきの比べで、移した誤差がこの基準集団の尺度に合うかを確かめるもので、この課題の信頼性を測ったものではありません。上の「SD_ref の定義を変えたこと」のとおり、A1 は見えていたセルの位置だけから満たされることが分かっていました。結果では、ばらつきの尺度の確認として書きます。
- **A3 が何か**: 年齢層ごとの同じ比べで、どの S_b も SD_ref / 1.070 以上のときに満たします。ρ_b ≤ 0 の年齢層があれば、それがいちばん小さい値になり、A3 は満たしません。
- **判定は一つの関数**: 3 つの条件の判定は `src/core/symbol-coding/acceptance.ts` の `conditionMet` が持ち、ジェネレーターと読み込みの両方がこれを呼びます。Q9 の定数の判定は同じファイルの `withinBound` です。
- 0.70 と 0.10 は NORYTHIA が決めた値で、データから導いたものではありません。
- A1、A2、A3 のどれを外しても、課題は試験的なものとして出します（Q3）。止まるのは止める条件のときだけです。

**報告だけ（条件には入れない）**: 年齢層の平均、S_b と ρ_b。全体と各年齢層の表の z の区間の幅（群の得点にわたる中央値と 5%・95% 点）。年齢層ごとの、年齢層の区間が全体の区間より狭い人の割合と、年齢層の区間の両端が同じ開いた端に入る人の割合。H4 で見つかったいちばん低い被覆率。性別と国ごとの粗点の平均と全体の平均の差（S_G を単位にする）。得点 1 点あたりの z の刻み。各開いた端の人の割合と、各表の端の境界。G4 の百分位の比べ。

**結果を見て変えないもの**: ファイルの固定、ゲートとその限界、端の符号化、`MIN_CELL` と 2 つの上限、受検の得点と締め切りの規則、基準の表と開いた端、端の境界、誤差のモデルと SD_ref の定義、頑健な標準偏差の分位点、区間の作り方、示す尺度の値、年齢層とその扱い、上のすべてのしきい値と外したときの扱い、報告だけの定義、表示の上限と下限、手続きの定数、Q9 の定数の範囲、記号の生成器と除外の一覧、シードと salt、90 秒の制限。

**変えていないことの確かめ方**:

- `tools/symbol-coding/prereg.test.ts` が、`rule.ts`、`acceptance.ts`、記号の族と正準形と違いの数え方を持つ `src/core/symbol-coding/glyphs.ts`、端と端の境界と基準の表の Φ と Φ⁻¹ を持つ `src/core/symbol-coding/normal.ts`、ds-011 の 7 つのファイル、この「事前に決めた条件」の節（`tools/markdown-section.ts` で取り出す）の SHA-256 を持ち、`npm test` で確かめます。固定したハッシュを変えるのは、所有者の確認と、記録した理由があるときだけです。
- `.github/CODEOWNERS` は、この変更から、`tools/symbol-coding/`、`src/core/symbol-coding/acceptance.ts`・`glyphs.ts`・`normal.ts`、状態のファイルを受け入れるかと定数が範囲の内かを決める `src/core/symbol-coding/schemas.ts` とそのテスト（ファイルは値を求める段階で足す）、ds-011 を所有者のものにします。`tools/symbol-coding/codeowners.test.ts` が確かめます。
- 値を求める段階の最初のコミット（値を一つも計算する前）で、この変更のマージコミットの SHA を持つ `tools/symbol-coding/prereg.json`、それと比べる `prereg-check.ts`、CI の手順を足します。比べる元がマージコミットなので、2 つの変更の間の書き換えも見つかります。
- これは改ざんを見えるようにするもので、防ぐものではありません。
- 抜き出しは CI では元のファイルと比べません（元のファイルはリポジトリにない）。CI は `dataset.test.ts` で、ファイルの形、`rule.ts` の数、ファイルどうしの一致、ゲートの記録のハッシュと `codeHash` を確かめます。元のファイルとの比べは手元の `node tools/symbol-coding/extract.ts <フォルダ> --check` で行い、2026-12-08 に一致を確かめました（ds-011 の `NOTICE.md`）。

### 結果

上の「方法」と「事前に決めた条件」と凍結したファイルは、事前の登録のマージコミット 89e8933（2026-12-08）のまま変えていません。`node tools/symbol-coding/prereg-check.ts`（`tools/symbol-coding/prereg.json` のコミットと、凍結した 11 のファイルと「事前に決めた条件」の節を比べる）は差がないことを確かめ、生成のコマンドも何かを求める前に同じ確かめをします。計算のコード（`tools/symbol-coding/` と `src/core/symbol-coding/`）は、値を求める前に書いて、手で作った例でのテストを通しました。値は `npm run gen:symbol-coding` を実行して求めました（Node v26.7.0、数秒）。正は `tools/symbol-coding/generation-record.json` と `public/data/symbol-coding/status.v1.json` で、この節の値はそれを丸めたものです。

- **データ**: ds-011 の `sc-scores.csv`（v2 の 311,175 人）と `score-counts.json`。H1（ファイルの形、人数、ファイルどうしの一致、ゲートの記録のハッシュと上限）を満たしました。
- **誤差のモデル**: SD_ref = 7.3585（v1 の 6 つの年齢層の頑健な標準偏差の、人数で重みをつけた二乗平均の平方根）、SEM_raw = 7.3585 × √(1 − 0.738) = 3.7665、区間の半幅 h = 1.96 × 3.7665 + 0.5 = 7.8823 です。数 x の区間は [⌊x − 7.8823⌋, ⌈x + 7.8823⌉] で、両側に 8 点ずつになります。
- **H4**: 0 から 150 までの 0.25 刻みの真の数で、[lo, hi] が真の数を含む正確な確率のいちばん低い値は 0.9659（T = 8.75）で、0.95 以上です。
- **表**（H2、H3）: 全体と 6 つの年齢層の表は、どれも有限で減らず、表の値はすべて端の境界の間にあり、両方の開いた端に人がいます。

| 群 | 人数 | 下の端 | 上の端 | z_low | z_high | 頑健な標準偏差 S | ρ | 選べる |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 全体 | 311,175 | 10 | 89 | −2.9921 | 2.983 | 9.7411 | 0.8505 | — |
| 18〜29 | 63,588 | 17 | 97 | −2.9689 | 3 | 9.2614 | 0.8346 | はい |
| 30〜39 | 45,847 | 18 | 93 | −2.8538 | 2.9803 | 8.6389 | 0.8099 | はい |
| 40〜49 | 48,085 | 16 | 84 | −2.9243 | 3 | 7.5655 | 0.7521 | はい |
| 50〜59 | 68,366 | 12 | 72 | −3 | 2.9847 | 6.6115 | 0.6755 | はい |
| 60〜69 | 59,710 | 9 | 63 | −2.9802 | 3 | 6.1358 | 0.6232 | はい |
| 70〜90 | 25,579 | 3 | 54 | −2.9788 | 2.9115 | 6.3230 | 0.6452 | はい |

- 端と端の境界は、抜き出しのツールが書いた値（上の「ファイルの形から決めたこと」の表）と同じです。どの年齢層も ρ_b が 0 より大きいので、6 つとも選べます。
- **A1**: ρ_G = 0.8505。**A2**: 0.2788（x = 68。比べた得点は 44）。**A3**: 0.6232（60〜69）。
- **記号**: 見直しのファイル `tools/symbol-coding/glyph-review.json` は `{ "rejected": [], "accepted": "glyphs" }` です。最初の salt `glyphs` の引きを、所有者が見直しの表で見て、2026-12-09 に退けた引きなしで受け入れました。除外の一覧の 19 を除いた 80 の正準形から 9 つを取り、いちばん近い 2 つの違いは 4 本です（`public/data/symbol-coding/glyphs.v1.json`）。

報告だけの値（条件には入れない）:

- **年齢層の平均**（両端で符号化した得点の平均）: 51.70、49.89、45.66、41.35、37.17、32.12。
- **区間の z の幅**（群の人にわたる中央値、5%・95% 点）: 全体 1.6428（1.0193〜1.785）、年齢層は 18〜29 から順に中央値 1.692、1.8088、2.0335、2.2945、2.4721、2.4481。開いた端に入る区間の端は、その表の端の境界で数えました。
- **年齢層の区間と全体の区間**: 年齢層の区間が全体の区間より狭い人の割合は、18〜29 から順に 0.1089、0.0735、0.049、0.0133、0.0053、0.0054 です。年齢層の区間の両端が同じ開いた端に入る人は、どの年齢層にもいません（符号化した得点で数えた値）。
- **得点 1 点あたりの z の刻み**: 全体は中央値 0.0745（0.0429〜0.1149）、年齢層の中央値は 0.0691、0.0705、0.081、0.0954、0.1081、0.1238 です。
- **開いた端の人の割合**: どの群も、下と上の端でそれぞれ 0.0012〜0.0022 です。
- **性別と国の平均と全体の平均の差**（S_G を単位にする）: 女性 −0.0306、男性 0.0647、性別の欠損 −0.1395、米国 −0.0073、カナダ 0.0227、オーストラリア 0.0275、ニュージーランド 0.1139（全体の平均 43.83）。
- **G4 の百分位の比べ**: 一致したのは v2 で 180 のうち 179、v1 で 180 のうち 177 です。
- **A1 の前からの見込み**: 分位点のセルの位置だけから、SD_ref ≤ 7.7303 ≤ 9.5 ≤ S_G で、ρ_G ≥ 0.8265 でした（記録の `a1KnownBeforehand`）。

### 基準との照合

- **止める条件**: H1〜H5 のどれにも当たりませんでした。H5 は、所有者が引きを受け入れたあとに満たしました。
- **A1**（0.70 以上）: 満たします（0.8505）。
- **A2**（0.10 以下）: 満たしません（0.2788）。
- **A3**（0.70 以上）: 満たしません（0.6232）。50〜59（0.6755）、60〜69（0.6232）、70〜90（0.6452）の 3 つが下回り、18〜29、30〜39、40〜49 は上回ります。

**判定: 試験的**。A2 と A3 を外したので、事前に決めたとおり、課題は試験的なもの（experimental）として、外した条件と値を示して出します（Q3）。`status.v1.json` の `met` は A1 が真、A2・A3 が偽です。止める条件ではないので、表と区間は使えます。方法、条件、しきい値は変えません。

### 読み方

- **A1 は誤差の尺度の確認**: A1 は、移した誤差（SD_ref）と基準集団の全体の広がり（S_G）を比べたものです。上の「SD_ref の定義を変えたこと」のとおり、分位点のセルの位置だけから、値を計算する前に満たすことが分かっていました。満たしたことは、この課題の信頼性を確かめたことにはなりません。NORYTHIA の版の再検査は行っていません。
- **A2 の最大は v1 の上の止まりの隣**: 差のいちばん大きい x = 68 は、v1 の上の止まり（69）のすぐ下です。v1 の得点はそこで止まるので、v1 の上の裾は v2 と同じ形ではありません。x < 68 の最大は 0.137（x = 67）で、これもしきい値 0.10 を超えるので、判定は 68 に依りません。v1 と v2 は版の違いと、受けた人の集団の違いの両方を含むので、この比べからどちらによるかは分けられません。
- **A3 を外した形**: 年齢の高い層ほど得点の広がりが小さく（S_b は 18〜29 の 9.26 から 60〜69 の 6.14 まで）、同じ大きさの誤差が占める割合が大きくなります。年齢層の区間は、年齢層の表の刻みが大きいので、多くの人で全体の区間より広くなります（狭いのは、年齢の高い 3 つの層で 1.4% 以下）。ただし幅は数と表の端にも依るので、いつも広いとは限りません。
- **ρ は示す z の信頼性ではない**: ρ_G と ρ_b は粗点の広がりの比です。示す z の区間は、粗点の区間を表に通したもので、その幅（全体の中央値 1.64）が誤差の大きさを表します。
- **年齢の効き方**: 年齢層の平均は 18〜29 の 51.7 から 70〜90 の 32.1 まで下がります。全体の基準での値は年齢と速さを混ぜたものなので、結果の詳細で年齢層ごとの値も示します（Q2）。

### 限界

- **誤差は外から持ってきた**: 0.738 は古い版（得点は正答の数から誤答の数を引いた値）の、訓練を挟んだ平均 78.8 日の再検査の、年齢の層の中の尺度得点の相関です。どの得点、どの年齢でも同じ大きさの正規の誤差を置いていて、データではこの仮定を確かめられません。SD_ref は v1 の年齢層の中の広がりで、v2 の年齢層の中の広がりとは違います。
- **条件を外した**: A2 と A3 を外したので、課題は試験的なものとして示します。
- **移し替えは区間に入っていない**（Q8）: NORYTHIA の版を受けた人はまだいません。記号、対応表、入力、誤りの扱いが得点に与える影響は分からず、区間に入っていません。元の課題のソフトウェアと記号は公開されていません。
- **標本**: Lumosity の利用者のうち、パソコンのブラウザで監督なしに受けた 4 か国の 311,175 人で、女性が約 56%、年齢の中央値は 49 歳です。基準集団は「英語圏のオンライン標本」で、それらの国の成人全体ではありません（見込み幅 0）。
- **年齢層は自己申告**: 年齢層は受けた人が選び、確かめません。保存もしません。
- **表の端**: 年齢層の表は全体の表より短く、70〜90 では 54 以上が上の開いた端になります。
- **すべてを知らずに決めたものではない**: 上の「値を求める前に見えていたこと」のとおり、分位点のセルと端は前から見えていました。A1 を満たすことは前から分かっていて、A3 を外す見込みも高いと分かっていました。
- **事前の登録が決めていなかった実装の細部**（どれも値を求める前に決めた）:
  - `scale.v1.json` には、`rule.ts` の `METHOD_VERSION` の注記どおり最上位に `method` を持たせました（計画のデータ形式にはなかった欄です）。誤差、頑健な標準偏差、信頼性の値は丸めずに書き、読み込みは同じ式で求め直して一致を確かめます。
  - 表の z は小数 4 桁に、0 から遠い側に丸めます。A2 の z_v1 は、v1 の全体の人数から同じ式（丸めと減らないそろえを含む）で作ります。
  - 記号の生成器が 9 つを取れないときは、id `glyphs` で止めます（H1〜H5 のどれでもない止まり方）。見直しのファイルの `rejected` の各項目は、その salt が引く 9 つの記号と同じでなければ止めます（H5）。
  - H4 の計算は、真の数から SEM_raw の 12 倍の範囲の数について足し合わせます。今の SEM_raw では、半幅から 0.5 を抜いても最低の被覆率は 0.9659 のままで、確認が失敗しうることは、SEM_raw = 1 で 0.5 を抜いたとき（0.9477）と、今の SEM_raw で h − 1 にしたとき（0.936）のテストで示しています。
  - 所要時間の見込み（5 分）は NORYTHIA が決めた値で、測っていません。`generate.ts` の `ESTIMATED_MINUTES` にあり、凍結したファイルではありません。
  - 報告だけの区間の幅の分位点は、人を単位にした、累積が p·N に届くいちばん小さい値です。

### 記号の組を増やす（2026-12-26）

所有者の求め（2026-12-26）で、9 つの記号の組を 1 組から 8 組に増やしました。事前に決めた方法と条件の外にあり、「事前に決めた条件」と凍結したファイルは変えていません。

- **足した組**: 同じ生成器の、続く salt `glyphs:1`〜`glyphs:7` の引きをそのまま使います。除外の一覧と、組の中のどの 2 つも 4 本以上違う条件は同じです。8 組で、除いた残りの 80 の形のうち 47 が出ます。見直しのファイル `glyph-review.json` の `extra` に salt を書いたものだけがデータに入り、使わない組は `extra` から外します。所有者が 7 組を見直し、すべて使うと決めました（2026-12-26）。
- **出し方**: 受けるたびに、シードで 1 組を等しい確率で引き（`content.ts` の `sittingGlyphs`）、練習と本番で同じ組を使います。組をまたいで記号を混ぜません。
- **採点は変えない**: 得点は 90 秒の正答の数で、基準の表は元の研究の別の記号での得点から作っています。どの組も元の記号とは違うので、表も誤差のモデルも変えません。表と受け入れの判定は、版の番号のほかは変わりません。
- **限界**: 組によって見分けやすさが違うかもしれず、その差は区間に入っていません。回答を集めれば、組ごとの得点の差を確かめられます（#11）。

### 作り直し

```bash
node tools/symbol-coding/prereg-check.ts                  # 事前の登録の固定を確かめる（CI）
npm run gen:symbol-coding                                 # public/data/symbol-coding/ と generation-record.json を書く
npm run gen:symbol-coding -- --check                      # 作り直して比べるだけ（npm run check:data に含む）
npm run gen:symbol-coding -- --preview <リポジトリの外のファイル>  # 記号の見直しの表を書き、値を出力する（ほかは何も書かない）
npx vitest run tools/symbol-coding src/core/symbol-coding
```

- 生成は、最初に事前の登録の固定を確かめ、外れれば何も求めません。止める条件に当たったときは、条件の id を示して 0 以外で終わり、何も書きません。
- `--preview` は、書く先のファイルそのものが実際のパスでリポジトリの外にあることを確かめ、すでにあるものがシンボリックリンク、ハードリンク、普通のファイルでないもののときは書かずに止まります（リンクを通ってリポジトリの中のファイルを上書きしないため）。
- 表の引き方と区間の規則と誤差・信頼性の式の `src/core/symbol-coding/table.ts` は、H4 の被覆率と示す区間がともに使うので、そのテストとあわせて `.github/CODEOWNERS` で所有者のものにしています（`tools/symbol-coding/codeowners.test.ts`）。
- 生成の記録は、入力のファイルと見直しのファイル（CRLF を LF として読んだバイト）の SHA-256、書いたファイルの SHA-256、生成のコードのハッシュ `codeHash`、固定した 2 つのハッシュ（9 つの記号と、`dataVersion` を除いた `scale.v1.json` の基準の内容。`tools/symbol-coding/golden.test.ts` が固定）、丸める前と後のすべての値、見直しの記録、報告だけの表を持ちます。コードを変えたら `--check` が記録の違いを見つけるので、作り直します。
- 実装は、表の引き方と区間の式が `src/core/symbol-coding/table.ts`、ファイルの形と検証が `schemas.ts`、表と H2 が `tools/symbol-coding/norm.ts`、誤差のモデルと信頼性と H3 が `reliability.ts`、被覆率と H4 が `interval.ts`、記号の引き方と見直しのファイルと H5 が `glyph-draw.ts`、全体と記録が `generate.ts`、コマンドが `cli.ts`、固定の確かめが `prereg-check.ts` です。

## 語彙の課題のパラメータ推定（#13）

結晶性の知能（Gc）の課題として、英語の語彙の課題（見出しの語に意味のいちばん近い語を 4 つから選ぶ課題）を、ほかの課題とは別の検査として足します（#13）。問題と手順は WORDS（Chen, Hulme, Blott & Rodd 2024、Journal of Cognition 7(1):64、doi:10.5334/joc.391、CC BY 4.0）に従い、項目パラメータは、その研究の OSF のデータ（https://osf.io/mgsdq 、CC BY 4.0）から NORYTHIA が推定し直します。データは ds-012 の `words-responses.csv` と `words-items.csv` で、2 つの試行のファイルから `tools/vocabulary/extract.ts` で抜き出したものです。英語の語彙の課題なので、測れるのは英語を母語とする人の語彙で、日本語の表示でも一覧に出しますが、そのことを注記します（Q1）。

この節の「方法」と「事前に決めた条件」は、データから NORYTHIA の項目パラメータ、信頼性、適合の統計量、表のどれも計算する前に書き、`tools/vocabulary/rule.ts`・`src/core/vocabulary/acceptance.ts` と ds-012 の 4 つのファイル（`words-responses.csv`・`words-items.csv`・`sample-totals.json`・`gate-record.json`）と一緒に置きました（2026-12-15）。それまでにデータと論文から見ていたのは、下の「値を求める前に見えていたこと」に書いたものだけです。`tools/vocabulary/prereg.test.ts` がこれらのファイルと「事前に決めた条件」の節の SHA-256 を固定し、`rule.test.ts` が下の定数と `rule.ts` の値が一致することを確かめます。結果を見て、方法、条件、定数を変えません。

所有者の決定（2026-12-15）:

- **日本語の表示**（Q1）: 日本語の表示でも一覧に出し、英語の語彙の課題で、英語を母語とする人向けだと注記します。
- **推定の標本**（Q2）: 実験 1（109 人）と実験 2（121 人）を合わせます。実験 1 は 30 問を選ぶのに使われた標本なので、当てはまりが良く見える偏りが入ることを限界に書きます。
- **置くデータ**（Q3）: 30 問の正誤の行列だけを置き、元の id、時刻、反応時間、試行の順は置きません。
- **受け入れの条件**（Q4）: これまでの課題と同じ形としきい値にします。外したら試験的な課題として出します。
- **利用条件**: OSF のプロジェクトは CC BY 4.0、Gorilla に置かれた同じ課題の素材は CC BY-NC 4.0 です。所有者の判断で CC BY-NC 4.0 は CC BY 4.0 と同じに扱うので、この食い違いは取り込みを止める理由にしません（下の「Gc の候補の確認（#13）」）。

### 元の手順の確認

論文の本文（CC BY 4.0 のオープンアクセスの版。リポジトリには置かない）で確かめたことです（2026-12-15）。論文の文は写さず、NORYTHIA の言葉で書きます。

| 事実 | 出どころ |
| --- | --- |
| 課題は、見出しの語と 4 つの選択肢（近い意味の語 1 つと、意味の関係しない語 3 つ）を見せ、見出しの語にいちばん近い語をクリックで選ぶもの | 論文の方法の記述 |
| 1 問の制限時間は 10 秒。時間切れの試行は誤りとして数えた（実験 1 は 5,559 試行のうち 53、実験 2 は 4,235 試行のうち 36） | 論文の方法と結果の記述 |
| 実験 1: Prolific で集めた英国の 18〜69 歳、英国英語を第一言語とする人。読みと言語の障害、軽度認知障害と認知症、眼鏡で直せない視覚の障害のある人は除いた。パソコンで受け、1 時間あたり 8 ポンドの謝礼 | 論文の方法の記述 |
| 実験 1 は 114 人を集め、5 人を除いて 109 人（欠けた試行 1、平均の反応時間が 500 ms 未満 1、時間切れが試行の 25% を超えた 2、いつも 1 番目の選択肢を選ばなかった 1）。女性 82、男性 25、答えない 1、欠け 1 | 論文の方法の記述 |
| 実験 1 は 51 語（あいまいさの低い語）と、分析しないあいまいさの高い語 52 を、2 つのブロックで出した。試行の順はブロックの中で人ごとに無作為、4 つの選択肢の並びは全員で同じ | 論文の方法の記述 |
| 実験 1 の問題選び: 頻度の高い語と重なる 2 語を除き、項目と合計の相関が 0.1 未満の 3 語、Rasch の当てはめ（当て推量 0.25 に固定）で infit・outfit が 0.6〜1.4 の外の 15 語、2PL（当て推量 0.25 に固定）で識別力が 0.7 未満の 1 語を除いて 30 語にした（R の mirt） | 論文の方法と結果の記述 |
| 実験 2: Prolific で年齢層ごとに集めた英国の 18〜79 歳、英国英語を第一言語とする単一言語の人で、同じ除外の条件と Prolific の承認率 80% 以上。謝礼は同じ | 論文の方法の記述 |
| 実験 2 は 121 人（女性 83、男性 38、18〜29 歳が 21 人、ほかの年齢層が 20 人ずつ）。年齢や第一言語の答えが Prolific の記録と合わない 2 人を除いて補った。事前に登録した除外の条件（欠けたデータ、調べたと答えた、注意の確かめの 2 つ以上の誤り）で除いた人はいない | 論文の方法の記述 |
| 実験 2 は 30 語に、やさしい注意の確かめの 5 語（Big など）を等間隔に入れ、全員に同じ順で出した。選択肢は横に並べ、同じ位置の正解が 3 回続かないようにし、残り 4 秒から時間を見せ、進み具合の棒を加えた | 論文の方法の記述 |
| Interdiction の近い意味の語は、あいまいさのため実験 2 で Sanction から Ban に変えた | 論文の方法の記述 |
| 採点は正しい選択を 1、それ以外を 0 とし、正答の割合を指標にした。実験 2 の正答の分析では、反応時間が 500 ms 未満の 3 試行を除いた | 論文の方法と結果の記述 |
| 内的一貫性（KR-20）は、実験 1 で 0.87、実験 2 で 0.82 | 論文の結果の記述 |
| 倫理審査は UCL Research Ethics Committee（EP/2017/009）。実験 1 の参加者は同意の書式で参加を確かめた | 論文の倫理の記述 |
| 著者は、課題を主に研究の道具として作り、一般向けのウェブアプリとしては作っていないと書いている | 論文の考察の記述 |

記載なし（どれも推定や記憶で埋めていません）:

- 注視点の長さ（下の「ファイルの形から決めたこと」でファイルから決めた）。
- 教示の文、練習の試行の有無、課題の途中の正誤の知らせ。
- 実験 2 の端末の制限（実験 1 と同じとされる変更点の一覧には入っていない）。
- 年齢の平均と標準偏差。

### ファイルの形から決めたこと

OSF の 2 つの試行のファイルの形と、行の数だけを確かめて決めました（2026-12-15）。

| 定数 | 決め方 | ファイルか論文で分かったこと | 値 |
| --- | --- | --- | --- |
| `ITEMS.TARGETS` | 実験 2 の 30 語を、実験 2 の出した順に並べる | 実験 2 の 121 人の全員が、注意の確かめの 5 語を含む 35 語を同じ順で受けている | 30 語（下の定数） |
| `ITEMS.EXP1_MISSING` | 2 つの実験で選択肢が違う語の実験 1 の答えは、違う問題への答えとして欠測にする | Interdiction だけが違う（実験 1 は Sanction、実験 2 は Ban）。ほかの 29 語は 4 つの選択肢とその並びが同じ | Interdiction |
| `PROCEDURE.OPTION_ORDER` | ファイルで語ごとの選択肢の並びが 1 つなら、その並びのまま出す | どちらのファイルでも、どの語の選択肢の並びも 1 つ | `fixed` |
| `PROCEDURE.FIXATION_MS` | 実験 2 の注視点の記録の長さ | 実験 2 の注視点の行は 2,000 ms（4,230 行。100 ms 単位で丸めると 2,100 と 2,200 が 4 行）。実験 1 は 500 ms | 2000 |
| `SCORE.TIMEOUT` | 時間切れの記録を論文どおり誤りにする | 時間切れは `timelimit_screen` の行で記録され、どの人のどの語も、答えの行か時間切れの行のちょうど 1 つを持つ | 0 |
| `PROCEDURE.FLAG_*` | 論文の除外のうち、1 回の受検で判断できるものをアプリの印にする | 実験 1 の「時間切れが 25% を超える」と「平均の反応時間が 500 ms 未満」が当たる。「1 番目の選択肢を選ばない」は位置を固定した課題に特有なので当てない | 0.25、500 |
| `PRACTICE.TARGETS` | 練習は採点しない注意の確かめの語から作り、本番の 30 語を使わない | 注意の確かめの 5 語はやさしい語の組（論文） | Big、Woman |

ほかに、ファイルの形で確かめたことです。

- **2 つのファイル**: コンマ区切り、引用符つきの CSV です。人の id（Gorilla の参加者の id）、試行の番号、画面と区域の名前、反応時間、答え、正誤、時間切れ、見出しの語、4 つの選択肢を持ちます。実験 1 は `Ambiguity`、実験 2 は正解の列 `answer` を持ちます。年齢や性別などの人ごとの属性はありません（別のファイルにあり、使っていません）。
- **数**: 実験 1 は 109 人、実験 2 は 121 人です（G1）。実験 1 のあいまいさの低い語の試行は 5,559 で時間切れは 53、実験 2 の試行は 4,235 で時間切れは 36 で、論文と一致します（G2）。
- **人ごとの行**: 抜き出しは 1 人 1 行で、標本の番号と 30 語の正誤だけです。行は並べ替え、元の id と順を残しません。元のファイルには人ごとの属性がないので、`docs/reference/datasets/README.md` の「置かない属性があるときの抜き出し」は当たりません。一意に結び付けられる割合は測りません（下の「ds-012 の置き方」）。

**ds-012 の置き方**: 元のファイルは小さく、CC BY 4.0 で再配布できます。所有者の決定（Q3）で、モデルが使う正誤の行列だけを置きます。`docs/reference/datasets/README.md` の「再配布できる大きな元ファイルからの抜き出し」に、所有者がモデルの使う値だけを置くと決めたときを足しました。

### 値を求める前に見えていたこと

- 論文の本文（標本、手順、問題選び、内的一貫性、年齢層ごとの正答の割合の表、論文の 2PL の識別力と難しさの範囲）。
- Gc の候補を確かめたとき（下の「Gc の候補の確認（#13）」）に見たもの: OSF の `Exp2_Words_All_Info.csv` の論文の 2PL の値（b は −1.74〜3.00、a は 0.89〜38.02）、実験 2 の 30 語の合計点（平均 19.65、標準偏差 5.17、範囲 8〜30、満点 2 人）と KR-20（0.817）。
- 抜き出しのツールが書いた値: 人数、時間切れの数、欠測のセルの数（`sample-totals.json`）、実験 2 の KR-20 を小数 2 桁に丸めた値（G4）。
- そのため、ここでいう事前の登録は「NORYTHIA の項目パラメータ、信頼性、適合の統計量を一つも計算する前に決めた」もので、「得点を見ずに決めた」ものではありません。
- 定数の多くは、心的回転課題の値を、この課題の定数として持ち直したものです。このデータで新しく決めたのは、ファイルの固定、30 語と注意の確かめの語、欠測にする語、得点の定義、ゲート、2 群のモデル、合計点からの EAP、シード（`SEEDS.SEED`）と salt、ブートストラップの確認の合わない設計、基準の id、手順と練習の定数です。得点の値から決めた定数はありません。

### 方法

- **データ**: ds-012 の `words-responses.csv` の 230 行（H1 で標本ごとに 109 と 121 に固定する）。30 の列は語ごとの正誤で、実験 1 の Interdiction は欠測です。
- **得点**（`SCORE`）: 正しい選択は 1、ほかの選択と時間切れは 0 です。500 ms より速い試行も記録どおりに採点します。
- **モデル**: 当て推量を `MODEL.GUESSING` に固定した 3PL（当て推量より上の 2PL。論文と同じ形）です。語ごとに識別力 a と難しさ b を持ち、P(正) = c + (1 − c)·logistic(a(θ − b)) です。実験 2 を基準の群として θ ~ N(0, 1)、実験 1 は θ ~ N(μ₁, σ₁²) とし、μ₁ と σ₁ も推定します（`MODEL.REFERENCE_SAMPLE`・`MODEL.FREE_SAMPLE`）。欠測のセルは尤度に入れません。
- **推定**: Bock–Aitkin の EM による周辺事後最頻値で、(ln a, b) に制約を置きません。格子は `MODEL.GRID_MIN` から `MODEL.GRID_MAX` まで `MODEL.GRID_POINTS` 点、事前分布は ln a ~ N(`MODEL.LN_A_PRIOR_MEAN`, `MODEL.LN_A_PRIOR_SD`²)、b ~ N(`MODEL.B_PRIOR_MEAN`, `MODEL.B_PRIOR_SD`²) です。μ₁ と ln σ₁ には事前分布を置かず、M ステップで実験 1 の事後の重みの平均と標準偏差から求めます。始めの値、許容誤差、反復の上限、Hessian の刻み、再出発の数と範囲は `MODEL` のとおりです。
- **乱数**: すべて `rngFor(SEEDS.SEED, salt)`（`src/core/irt/rng.ts`）から取り、salt はこの課題のものです。再出発は `SEEDS.RESTART` + i、適合のブートストラップは `SEEDS.GOF` + b、基準集団は `SEEDS.NORM` + b、ブートストラップの確認は `SEEDS.CALIBRATION` + r と `SEEDS.POWER` + design + ":" + r です。
- **分散のない語**（`ZERO_VARIANCE`）: 実データでどれかの語の観測した答えがすべて同じなら止めます（H8）。ブートストラップと確認のデータでは推定し直さず、失敗した推定し直しとして数え、p から外し、失敗の割合に入れます。検出力のデータでは「棄却しない」と数えます。
- **採点**（`TABLE.SCORING`）: 示す θ は 30 語の合計点からの EAP です。Lord–Wingersky の漸化式で、格子の各点での合計点 0..30 の確率を正確に求め、N(0, 1) の事前分布で合計点ごとの事後平均を求めます。答えのパターンではなく合計点だけで決まるので、得点ごとの値は 31 通りです。時間切れは 0 として合計に入ります。
- **基準集団**: 項目パラメータを固定し、2 つの標本を合わせた 230 人（`SCALE.NORM_SAMPLES`）に N(μ̂, σ̂²) を `fitMarginal`（`tools/norms/latent.ts`）で当てはめます。実験 1 の Interdiction は欠測のまま尤度に入れません。人を単位にしたブートストラップ（`BOOTSTRAP.NORM_REPLICATIONS` 回、標本ごとに引き直す）で `meanSe`、`sdRelSe`、`corr` を求めます。1 つの基準で、見込み幅は `SCALE.ALLOWANCE`、基準の id は `SCALE.REFERENCE_ID` です。基準は「英国のオンライン標本」で、英国の成人全体ではありません。年齢層には分けません。
- **補正表と精度**: シミュレーションではなく、正確に求めます。真の θ の節点（`TABLE.THETA_MIN` から `TABLE.THETA_MAX` まで `TABLE.THETA_STEP` 刻み）のそれぞれで、合計点の分布（Lord–Wingersky）から、合計点からの EAP の平均と `TABLE.TAIL`・1 − `TABLE.TAIL` 点を求め、`correctEstimate`（`src/core/irt/correction.ts`）の形の補正表にします。平均は小数 `TABLE.DECIMALS` 桁に丸め、下限は切り下げ、上限は切り上げます。
- **出題**（`PROCEDURE`）: 30 語を `ITEMS.TARGETS` の順に、`words-items.csv` の選択肢の並びのまま出します。注視点は `PROCEDURE.FIXATION_MS`、制限は `PROCEDURE.DEADLINE_MS` で、残り `PROCEDURE.COUNTDOWN_SHOWN_MS` から時間を見せ、選択肢は横に並べます（狭い画面では折り返してよい）。注意の確かめの語は本番に入れません。
- **練習**（`PRACTICE`）: 採点しない `PRACTICE.TARGETS` の 2 問で、正しい選択肢を示します。NORYTHIA では時間を区切りません。
- **印**: 1 回の受検で、時間切れの割合が `PROCEDURE.FLAG_MAX_TIMEOUT_SHARE` を超えるか、答えた試行の反応時間の平均が `PROCEDURE.FLAG_MIN_MEAN_RT_MS` より短ければ印を立てます。採点は変えません。
- **共有するコード**: `src/core/irt/` の `probability`・`logP`・`logQ`・`makeGrid`・`rngFor`・`correctEstimate`、`tools/norms/latent.ts` の `fitMarginal`、`roundAcceptance`（`src/core/symmetry-span/acceptance.ts`）、`markdownSection`、`gitReader`（`tools/vocabulary/prereg-check.ts` だけ）を使います。対称スパン課題と心的回転課題の GPCM のコード（`estimate.ts`・`fit.ts`・`tables.ts`・`norms.ts`・`tasks.ts` など）は使わず、`tools/vocabulary/` に同じ役目のものを書きます。`src/core/vocabulary/` のファイルは `tools/` と Node のモジュールを import しません。
- **出力の丸め**: パラメータ、SE、基準集団の値、p 値、信頼性、偏りは小数 `OUTPUT.DECIMALS` 桁にします。受け入れの比べ方は丸めた値で行います。
- **`--check` の許容差**: パラメータ `CHECK.PARAMETER_TOL`、SE `CHECK.SE_TOL`、基準集団 `CHECK.NORM_TOL`、p 値 `CHECK.P_TOL`、表と状態の値 `CHECK.TABLE_TOL`。ほかは完全に一致すること。

### 事前に決めた条件

値を計算する前に決め、結果を見て変えないことにした条件です。

定数（`tools/vocabulary/rule.ts` と `src/core/vocabulary/acceptance.ts`）:

- `METHOD_VERSION` = vocabulary-3pl-fixed-c-1
- `SOURCE.ARTICLE_DOI` = 10.5334/joc.391
- `SOURCE.PROJECT` = https://osf.io/mgsdq/
- `SOURCE.LICENSE` = CC BY 4.0
- `SOURCE.RETRIEVED` = 2026-12-15
- `SOURCE.FILES.exp1.NAME` = Exp1_Data_IncludedParticipants.csv
- `SOURCE.FILES.exp1.OSF_FILE` = f2rs9
- `SOURCE.FILES.exp1.BYTES` = 3826449
- `SOURCE.FILES.exp1.SHA256` = 3800c538d5de3d2bf790f7b877bbce309a37d683ffe3f07adcb4440ead41449f
- `SOURCE.FILES.exp2.NAME` = Exp2_Data_IncludedParticipants.csv
- `SOURCE.FILES.exp2.OSF_FILE` = wfvrz
- `SOURCE.FILES.exp2.BYTES` = 1471461
- `SOURCE.FILES.exp2.SHA256` = 57812ff1ff17bc736723db1185765bf5a2dc82382297c79004de944f8e0aed5d
- `DATASET.ID` = ds-012
- `DATASET.RESPONSES` = words-responses.csv
- `DATASET.ITEMS` = words-items.csv
- `DATASET.SAMPLE_TOTALS` = sample-totals.json
- `DATASET.GATE_RECORD` = gate-record.json
- `DATASET.PERSONS.1` = 109
- `DATASET.PERSONS.2` = 121
- `ITEMS.TARGETS` = Cognizant, Pressurise, Endeavour, Superfluous, Hubris, Promulgate, Collect, Nebulous, Proscribe, Paucity, Ubiquitous, Obdurate, Despondent, Undulate, Tangential, Rescind, Abate, Tippet, Repudiate, Sinter, Proclivity, Vilify, Munificent, Interdiction, Zealot, Modicum, Mercurial, Penurious, Sanguine, Abnegation
- `ITEMS.ATTENTION` = Big, Small, Sad, Woman, Begin
- `ITEMS.EXP1_MISSING` = Interdiction
- `ITEMS.OPTIONS` = 4
- `SCORE.CORRECT` = 1
- `SCORE.WRONG` = 0
- `SCORE.TIMEOUT` = 0
- `SCORE.FAST_TRIALS` = scored
- `GATES.EXP1_TRIALS` = 5559
- `GATES.EXP1_TIMEOUTS` = 53
- `GATES.EXP2_TRIALS` = 4235
- `GATES.EXP2_TIMEOUTS` = 36
- `GATES.EXP2_KR20` = 0.82
- `GATES.KR20_DECIMALS` = 2
- `MODEL.GUESSING` = 0.25
- `MODEL.REFERENCE_SAMPLE` = "2"
- `MODEL.FREE_SAMPLE` = "1"
- `MODEL.GRID_MIN` = -6
- `MODEL.GRID_MAX` = 6
- `MODEL.GRID_POINTS` = 121
- `MODEL.LN_A_PRIOR_MEAN` = 0
- `MODEL.LN_A_PRIOR_SD` = 1
- `MODEL.B_PRIOR_MEAN` = 0
- `MODEL.B_PRIOR_SD` = 3
- `MODEL.START_A` = 1
- `MODEL.START_B` = 0
- `MODEL.START_MEAN` = 0
- `MODEL.START_SD` = 1
- `MODEL.EM_TOL` = 1e-8
- `MODEL.EM_MAX_ITER` = 5000
- `MODEL.GRADIENT_TOL` = 0.0001
- `MODEL.HESSIAN_STEP` = 0.001
- `MODEL.RESTARTS` = 20
- `MODEL.RESTART_LN_A_MIN` = -0.5
- `MODEL.RESTART_LN_A_MAX` = 0.5
- `MODEL.RESTART_B_MIN` = -2
- `MODEL.RESTART_B_MAX` = 2
- `MODEL.RESTART_TOL` = 0.000001
- `SEEDS.SEED` = 151215
- `SEEDS.RESTART` = vocab:restart:
- `SEEDS.GOF` = vocab:gof:
- `SEEDS.NORM` = vocab:norm:
- `SEEDS.CALIBRATION` = vocab:cal:
- `SEEDS.POWER` = vocab:power:
- `BOOTSTRAP.GOF_REPLICATIONS` = 1000
- `BOOTSTRAP.NORM_REPLICATIONS` = 2000
- `CALIBRATION.DATASETS` = 200
- `CALIBRATION.REFITS` = 99
- `CALIBRATION.ALPHA` = 0.05
- `CALIBRATION.SE_FACTOR` = 3
- `CALIBRATION.MAX_REJECT_SHARE` = 0.096
- `CALIBRATION.POWER_DATASETS` = 100
- `CALIBRATION.POWER_MIN_SHARE` = 0.5
- `CALIBRATION.POWER_DESIGNS` = A1, A2
- `CALIBRATION.A1_FACTOR_CORRELATION` = 0.3
- `CALIBRATION.A2_CHI_SQUARE_DF` = 4
- `TABLE.SCORING` = summed-score-eap
- `TABLE.THETA_MIN` = -4
- `TABLE.THETA_MAX` = 4
- `TABLE.THETA_STEP` = 0.1
- `TABLE.TAIL` = 0.025
- `TABLE.MIN_COVERAGE` = 0.95
- `TABLE.BIAS_THETA` = -1, 0, 1
- `TABLE.DECIMALS` = 4
- `OUTPUT.DECIMALS` = 4
- `CHECK.PARAMETER_TOL` = 0.000001
- `CHECK.SE_TOL` = 0.0001
- `CHECK.NORM_TOL` = 0.0001
- `CHECK.P_TOL` = 0.002
- `CHECK.TABLE_TOL` = 0.0001
- `SCALE.MEAN` = 100
- `SCALE.SD` = 15
- `SCALE.ALLOWANCE` = 0
- `SCALE.REFERENCE_ID` = uk-online-sample
- `SCALE.NORM_SAMPLES` = 1, 2
- `REPORT.A_MIN` = 0.2
- `REPORT.A_MAX` = 5
- `REPORT.B_MIN` = -6
- `REPORT.B_MAX` = 6
- `ZERO_VARIANCE.REAL` = stop
- `ZERO_VARIANCE.BOOTSTRAP` = failed-refit
- `ZERO_VARIANCE.POWER` = not-rejected
- `PROCEDURE.ITEM_ORDER` = fixed
- `PROCEDURE.OPTION_ORDER` = fixed
- `PROCEDURE.FIXATION_MS` = 2000
- `PROCEDURE.DEADLINE_MS` = 10000
- `PROCEDURE.COUNTDOWN_SHOWN_MS` = 4000
- `PROCEDURE.LAYOUT` = horizontal
- `PROCEDURE.FLAG_MAX_TIMEOUT_SHARE` = 0.25
- `PROCEDURE.FLAG_MIN_MEAN_RT_MS` = 500
- `PRACTICE.TARGETS` = Big, Woman
- `PRACTICE.FEEDBACK` = correct-option
- `PRACTICE.TIMED` = false
- `ACCEPTANCE.A1.threshold` = 0.05
- `ACCEPTANCE.A1.direction` = min
- `ACCEPTANCE.A2.threshold` = 0.05
- `ACCEPTANCE.A2.direction` = min
- `ACCEPTANCE.A3.threshold` = 0.7
- `ACCEPTANCE.A3.direction` = min
- `ACCEPTANCE.A4.threshold` = 0.1
- `ACCEPTANCE.A4.direction` = max
- `MAX_FAILED_REFIT_SHARE` = 0.01
- `ACCEPTANCE_DECIMALS` = 4

**抜き出しのゲート**（`node tools/vocabulary/extract.ts`）。ツールが求めて `gate-record.json` に書きます。どれかを外せば、ツールはゲートの記録だけを書き、この変更はマージせず、所有者に戻します。2026-12-15 の実行では、すべて満たしました（ds-012 の `NOTICE.md`）。

| id | 条件 |
| --- | --- |
| G1 | 実験 1 と 2 の人数が `DATASET.PERSONS`。どの人も、30 語（実験 2 は注意の確かめの 5 語も）のそれぞれに、答えの行か時間切れの行をちょうど 1 つ持つ |
| G2 | 実験 1 のあいまいさの低い語の試行と時間切れの数、実験 2 の試行と時間切れの数が `GATES` の値（論文の値） |
| G3 | どちらのファイルでも、どの語の選択肢の並びも 1 つ。2 つのファイルの並びが、`ITEMS.EXP1_MISSING` の語では違い、ほかの語では同じ。実験 2 の正解が 1 つで、選択肢のどれかと同じ |
| G4 | 実験 2 の 30 語の KR-20 を小数 `GATES.KR20_DECIMALS` 桁に丸めた値が `GATES.EXP2_KR20`（論文の値） |

**止める条件**（入力が正しくないか、数値の結果が使えないとき）。ツールは何も書かず、0 以外で終わり、どの条件かを示します。代わりの方法に切り替えることも、定数を変えることもしません。

| id | 条件 |
| --- | --- |
| H1 | `words-responses.csv` の見出しが `sample` と `ITEMS.TARGETS`、行が並べ替えてあり、標本ごとの行の数が `DATASET.PERSONS`、値が 0 か 1（実験 1 の `ITEMS.EXP1_MISSING` の列だけは空）。`words-items.csv` が `ITEMS.TARGETS` の順の 30 語で、4 つの違う選択肢と、そのどれかと同じ正解を持つ。`sample-totals.json` と `gate-record.json` が回答のファイルと一致し、ゲートがすべて満たされ、記録の `codeHash` が今の抜き出しのツールと同じ |
| H2 | EM が収束し、勾配の絶対値の最大が `MODEL.GRADIENT_TOL` 以下 |
| H3 | 推定した σ₁ が正で有限 |
| H4 | Hessian が負定値 |
| H5 | `MODEL.RESTARTS` 回の再出発のどれも、報告する最大を `MODEL.RESTART_TOL` より大きく上回らない |
| H6 | `fitMarginal` が有限の μ̂ と正の σ̂ を返す |
| H7 | 区間の正確な被覆率が、81 の節点と 80 の中点のすべてで `TABLE.MIN_COVERAGE` 以上（小数 4 桁に丸めて比べる） |
| H8 | 実データで、どの語の観測した答えにも分散がある |

止まったときは、使えるパラメータも表もないので、「条件を外しても試験的なものとして出す」（Q4）は当てはまりません。結果を記録し、所有者に戻します。

**受け入れの条件**（中身の確認）。外したら課題を試験的なもの（experimental）と示し、外した条件を書いたうえで出します（Q4）。

| id | 条件 | しきい値 |
| --- | --- | --- |
| A1 | 30 語の間の 435 の相関（φ 係数。欠測のセルを除いた組ごと、2 つの標本を合わせて）の、観測値とモデルの値の SRMSR。モデルの値は推定した 2 群の分布で混ぜたもの。パラメトリック・ブートストラップ（`BOOTSTRAP.GOF_REPLICATIONS` 回の推定し直し。標本の大きさと欠測の位置はそのまま）で判定 | p ≥ `ACCEPTANCE.A1.threshold`。p = (1 + #{T_b ≥ T_obs}) / (B + 1) |
| A2 | 合計点（実験 1 は Interdiction を除く 29 語、実験 2 は 30 語）の観測の累積分布とモデルの累積分布の、標本ごとのいちばん大きい差のうち大きいほう（尺度への換算の前提になる潜在の形の確認）。同じブートストラップ | p ≥ `ACCEPTANCE.A2.threshold` |
| A3 | 示す θ\* の周辺信頼性（正確な値、θ ~ N(0, 1)） | `ACCEPTANCE.A3.threshold` 以上 |
| A4 | θ ∈ `TABLE.BIAS_THETA` の \|E[θ\*] − θ\| の最大 | `ACCEPTANCE.A4.threshold` 以下 |

- しきい値ちょうどの値は、満たしたものとします。比べるのは小数 `ACCEPTANCE_DECIMALS` 桁に丸めた値です。
- **推定し直しの失敗**: H2、H3、H4 のどれかを満たさない推定し直しと、分散のない語のあるデータは、p の分母と分子の両方から外します。A1 と A2 は、p がしきい値以上で、かつ失敗の割合が `MAX_FAILED_REFIT_SHARE` 以下のときだけ満たします。
- **判定は一つの関数**: 4 つの条件の判定は `src/core/vocabulary/acceptance.ts` の `conditionMet` が持ち、ジェネレーターと読み込みの両方がこれを呼びます。しきい値はこの課題の表 `ACCEPTANCE` から取ります。
- A3 の 0.7 は NORYTHIA が決めた値で、データから導いたものではありません。これまでの課題と同じしきい値で、このデータに合わせていません。
- A4 は作り方からして満たすはずの条件で、表の誤りを見つけるためのものです。

**ブートストラップそのものの確認**（値を求める段階で手で実行します。定数はここで決めます）:

- **較正**: 当てはめたモデルからデータを `CALIBRATION.DATASETS` 組作り、それぞれを `CALIBRATION.REFITS` 回の推定し直しで判定します。p < `CALIBRATION.ALPHA` の割合が、A1 と A2 のそれぞれで `CALIBRATION.MAX_REJECT_SHARE`（`CALIBRATION.ALPHA` + `CALIBRATION.SE_FACTOR`·√(`CALIBRATION.ALPHA`(1 − `CALIBRATION.ALPHA`)/`CALIBRATION.DATASETS`) を小数 3 桁に丸めた値）以下であること。
- **検出力**: 合わないように作った 2 つの設計から、それぞれ `CALIBRATION.POWER_DATASETS` 組のデータを作り、同じ回数で判定します。
  - A1 の設計: `ITEMS.TARGETS` の奇数番目の語と偶数番目の語が、相関 `CALIBRATION.A1_FACTOR_CORRELATION` の 2 つの能力に載ります。
  - A2 の設計: θ = (k − χ²_k)/√(2k)、k = `CALIBRATION.A2_CHI_SQUARE_DF`。
  - 対応する条件が、`CALIBRATION.POWER_MIN_SHARE` 以上の割合のデータで p < `CALIBRATION.ALPHA` を出すこと。
- ここで外れたことは A1・A2 の結果と並べて書き、限界にも書きますが、A1・A2 の判定は変えません。

**報告だけ（条件には入れない）**: 実験 2 だけでの当てはめ、SE つきのパラメータの表、`REPORT` の範囲の外のパラメータ、μ₁ と σ₁、合計点の下の端と上の端の人の割合、θ の区間の端が開く割合、論文の 2PL の値との相関。

**結果を見て変えないもの**: 30 語と注意の確かめの語、欠測にする語、得点の定義、ゲートとその限界、モデルと 2 群の置き方、事前分布、格子、許容誤差、シードと salt、回数、丸め、`--check` の許容差、合計点からの EAP、共有するコードの規則、分散のない語の扱い、上のすべてのしきい値と外したときの扱い、報告だけの定義、表示の上限と下限（図形の課題の `norms.display`）、10 秒の制限、手順と練習の定数。

**変えていないことの確かめ方**:

- `tools/vocabulary/prereg.test.ts` が、`rule.ts`、`acceptance.ts`、ds-012 の `words-responses.csv`・`words-items.csv`・`sample-totals.json`・`gate-record.json`、この「事前に決めた条件」の節（`tools/markdown-section.ts` で取り出す）の SHA-256 を持ち、`npm test` で確かめます。
- 値を求める段階の最初のコミット（値を一つも計算する前）で、この変更のマージコミットの SHA を持つ `tools/vocabulary/prereg.json`、それと比べる `prereg-check.ts`、`.github/CODEOWNERS` の行、CI の手順を足します。`prereg-check.ts` は固定するファイルと見出しの一覧を自分で持ちます。
- これは改ざんを見えるようにするもので、防ぐものではありません。
- 抜き出しは CI では元のファイルと比べません（元のファイルはリポジトリにない）。CI は `dataset.test.ts` で、ファイルの形、`rule.ts` の数、ファイルどうしの一致、ゲートの記録のハッシュと `codeHash` を確かめます。元のファイルとの比べは手元の `node tools/vocabulary/extract.ts <フォルダ> --check` で行い、2026-12-15 に一致を確かめました（ds-012 の `NOTICE.md`）。

### 結果

上の「方法」と「事前に決めた条件」と凍結したファイルは、事前の登録のマージコミット 09fa0ea（2026-12-15）のまま変えていません。`node tools/vocabulary/prereg-check.ts` は差がないことを確かめ、推定、生成、確認のどのコマンドも、何かを求める前に同じ確かめをします。計算のコード（`tools/vocabulary/`）は、全体の実行の前に書いてシミュレーションのデータでのテストを通しました。値は `npm run gen:vocabulary:estimate`、`npm run gen:vocabulary`、`npm run sim:vocabulary:calibration` で求めました（Node v26.7.0）。正は `tools/vocabulary/estimates.json`、`generation-record.json`、`calibration-record.json` と `public/data/vocabulary/status.v1.json` で、この節の値はそれを丸めたものです。全体の実行は、下の「実行の途中で直したこと」の 2 つの直しのあとのものです。

- **データ**: 230 人（実験 1 が 109 人、実験 2 が 121 人）。H1 を満たし、どの語の答えにも分散があります（H8）。
- **推定**: EM は 212 回で止まり、勾配の絶対値の最大は 9.0 × 10⁻⁷ で H2 を満たします。σ₁ は正で有限（H3）、Hessian は負定値（H4）です。20 回の再出発はすべて収束し、目的関数の差の最大は 3.6 × 10⁻¹² です（H5）。罰則つきの周辺対数尤度は −3435.3522 です。
- **実験 1 の分布**: μ₁ = −0.5008（SE 0.1751）、σ₁ = 1.3754（ln σ₁ の SE 0.1159）。実験 2 を N(0, 1) とした尺度の上の値です。
- **項目パラメータ**（括弧の中は SE。a の SE は ln a の SE に a を掛けたもの）:

| 語 | a（SE） | b（SE） |
| --- | --- | --- |
| Cognizant | 1.4684（0.3593） | −1.7385（0.3004） |
| Pressurise | 1.1973（0.3003） | −1.7665（0.3408） |
| Endeavour | 1.3551（0.3335） | −2.1156（0.3594） |
| Superfluous | 2.7303（0.7318） | −0.8005（0.1623） |
| Hubris | 1.5875（0.4556） | 0.5524（0.1918） |
| Promulgate | 2.8770（1.3370） | 1.4677（0.2402） |
| Collect | 1.2351（0.3557） | −3.2218（0.6110） |
| Nebulous | 3.9302（1.7414） | 0.5855（0.1461） |
| Proscribe | 2.1113（0.9619） | 1.8000（0.3215） |
| Paucity | 1.8951（0.5114） | 0.1766（0.1639） |
| Ubiquitous | 1.9392（0.5221） | 0.0217（0.1623） |
| Obdurate | 1.8576（0.4445） | −0.6367（0.1771） |
| Despondent | 1.9231（0.5375） | −2.0998（0.3214） |
| Undulate | 2.5362（0.7126） | −0.0406（0.1467） |
| Tangential | 1.6451（0.3704） | −0.2535（0.1719） |
| Rescind | 2.3242（0.5448） | −0.4329（0.1516） |
| Abate | 2.9735（0.7579） | −0.4608（0.1432） |
| Tippet | 0.8444（0.3224） | 2.1757（0.6178） |
| Repudiate | 2.2940（0.5677） | −0.9117（0.1775） |
| Sinter | 1.0801（0.3945） | 2.2948（0.5944） |
| Proclivity | 2.0550（0.5953） | −0.5885（0.1826） |
| Vilify | 1.9533（0.4274） | −0.8465（0.1769） |
| Munificent | 1.5675（0.3669） | −0.1250（0.1744） |
| Interdiction | 3.3062（2.4272） | 1.6932（0.2898） |
| Zealot | 1.7551（0.4357） | −1.5518（0.2562） |
| Modicum | 2.7663（0.6816） | −0.7904（0.1558） |
| Mercurial | 0.7062（0.2072） | 0.6945（0.3353） |
| Penurious | 1.5028（0.3785） | 0.6298（0.2031） |
| Sanguine | 1.4687（0.4550） | 0.7377（0.2112） |
| Abnegation | 1.5795（0.4396） | 0.7734（0.2080） |

- **基準集団**（H6）: 230 人で μ̂ = −0.2206、σ̂ = 1.2319。標本ごとに引き直す 2,000 回のブートストラップで、meanSe = 0.0855、sdRelSe = 0.0612、corr = 0.0393 です。`scale.v1.json` にはこの値をそのまま書きました（見込み幅 0）。
- **正確な補正表**（H7）: 合計点 0..30 の 31 通りの EAP は −2.8353〜2.3252 です。区間の正確な被覆率は、81 の節点と 80 の中点で最小 0.9593（θ = −1.65）で、すべて 0.95 以上です。
- **A1**: SRMSR は 0.0622、p = 0.3214。**A2**: 統計量は 0.0541、p = 0.4239。どちらも 1,000 回の推定し直しのうち 55 回（0.055）が失敗しました（H2 が 23、H3 と H4 が 0、分散のない語のあるデータが 32）。
- **A3**: 示す θ\* の周辺信頼性は 0.6894 です。
- **A4**: θ = −1 / 0 / 1 での E[θ\*] − θ は −0.0969 / 0.0105 / 0.0130 で、絶対値の最大は 0.0969 です。

報告だけの値（条件には入れない）:

- **実験 2 だけでの当てはめ**: 収束しました。2 群で当てはめた値との相関は、b で 0.989、a で 0.891 です。
- **範囲の外のパラメータ**: a が `REPORT` の範囲の外か、b が範囲の外のものはありません。
- **下の端と上の端**: 0 点の人はどちらの標本にもいません。満点の割合は、実験 1（29 語）が 0.0092、実験 2（30 語）が 0.0165 です。
- **区間の端**: θ ~ N(0, 1) で、下の端が開く割合は 0.1451、上の端が開く割合は 0.0490（どちらかが開く割合は 0.1941）です。
- **論文の 2PL の値との相関**（OSF の `Exp2_Words_All_Info.csv`。実験 2 だけを事前分布なしで当てはめた値）: b で 0.978、a で 0.156（ln a で 0.468、順位の相関で 0.672）です。論文の a には 38.02 のような大きな値があり、事前分布を置いた NORYTHIA の a とは広がりが違います。

### 実行の途中で直したこと

1 つ目は A1・A2 の値を何も見る前の直し、2 つ目は値を見たあとの直しです。どちらも A1・A2 の判定を変えていません。何をいつ見たかを、そのまま書きます。

- **組の中の分散**（A1・A2 の値を何も見る前）: 最初の全体の実行は、ブートストラップの途中で「ある組の両方に答えた人の中で、語の答えに分散がない」データに当たり、φ 係数が求められずに止まりました。値は何も書かれていません。事前の登録の「分散のない語」は語ごとの分散だけを決めていたので、どれかの組の両方に答えた人の中で分散のない語のあるデータも「分散のない語のあるデータ」として扱う規則を足しました（`zeroVarianceItem`）。欠測は実験 1 の Interdiction だけなので、この規則が効くのは、Interdiction との組、つまり実験 2 の 121 人の中で分散がないときです。1,000 回のうちの 32 回はすべてこの規則によるもので（Collect が 30、Despondent が 2）、語ごとに分散のないデータは 0 でした。
- **1 − P の計算**（A1・A2 の値を見たあと）: 次の実行では、1,000 回のうち 87 回が失敗し（H2 が 53、H4 が 2、分散のない語が 32）、p は 0.3195 と 0.4223 でした。失敗した推定し直しを調べると、a(θ − b) が大きいところで 1 − P が倍精度で 0 に丸まり、その対数が −∞ になって EM が止まっていました（方法が決めた失敗ではなく、コードの数値の誤り）。1 − P を引き算なしで求めるように直し（`qprob`）、実データの推定、基準集団、表がどれも変わらないことを確かめてから、推定と生成をやり直しました。直したあとの失敗は 55 回で、残る H2 の 23 回は EM が反復の上限（`MODEL.EM_MAX_ITER`）に達したものです。直す前も後も、失敗の割合は上限 0.01 を超えるので、A1・A2 の判定は変わりません。直す前の記録は残していませんが、値はここに書いたとおりです。

### 基準との照合

- **止める条件**: H1〜H8 のどれにも当たりませんでした。
- **A1**（p ≥ 0.05、失敗の割合 0.01 以下）: 満たしません（p = 0.3214 ですが、失敗の割合が 0.055）。
- **A2**（同じ）: 満たしません（p = 0.4239 ですが、失敗の割合が 0.055）。
- **A3**（0.70 以上）: 満たしません（0.6894）。
- **A4**（0.10 以下）: 満たします（0.0969）。

**判定: 試験的**。A1、A2、A3 を外したので、事前に決めたとおり、課題は試験的なもの（experimental）として、外した条件と値を示して出します（Q4）。`status.v1.json` の `met` は A1〜A3 が偽、A4 が真です。止める条件ではないので、パラメータと表は使えます。方法、条件、しきい値は変えません。

**ブートストラップそのものの確認**（`calibration-record.json`。A1・A2 の判定は変えない）:

- **較正**（推定したパラメータから同じ設計で 200 組を作り、それぞれで A1・A2 のブートストラップを行う）: 最初の当てはめが失敗した組は 12、残る組の中の推定し直しの失敗の割合は 0.1325 でした。p < 0.05 の割合は A1・A2 とも 5/200 = 0.025 で、上限 0.096 以下です。**較正は合格**です。
- **検出力**（ずれを入れたデータで 100 組ずつ。最初の当てはめが失敗した組は「棄却しない」と数える）: A1 のずれでは A1 の p < 0.05 が 0.92（A2 は 0.10）で、下限 0.5 以上です。A2 のずれでは A2 の p < 0.05 が 0.19（A1 は 0.16）で、**下限 0.5 に届きません**。最初の当てはめが失敗した組は、A1 のずれで 8、A2 のずれで 17 でした。
- 較正が合格なので、A1・A2 の p は、合っているモデルを退けやすい検査ではありません。一方で、A2 の検査は、事前に決めた歪んだ潜在の分布をこの標本の大きさでは見分けにくく、A2 の p が大きいことは、潜在の分布が正規に近いことの強い証拠にはなりません。
- 合っているモデルから作ったデータでも、推定し直しの失敗の割合は 0.13 ほどでした。実データでの 0.055 はこれより小さく、失敗の割合の上限 0.01 は、このモデルと標本の大きさでは、モデルが合っていてもほとんど満たせない条件だったことになります。条件は変えず、A1・A2 は満たさないままです。

### 読み方

- **A1・A2 を外した形**: 2 つの p はどちらも 0.05 を大きく上回り、観測の相関と合計点の分布に、230 人で見分けられるずれは見えていません。外したのは、推定し直しの 5.5% が失敗したためです。失敗は、とてもやさしい語（Collect、b = −3.22）が実験 2 の 121 人の中で全員正答になるデータと、識別力の大きい語（Nebulous など）で EM の収束が遅いデータです。230 人に対して 30 語で 62 のパラメータを持つモデルは、ブートストラップのデータでは安定しきらないということです。適合を確かめたとは言えません。
- **A3 を外したこと**: 合計点からの EAP は 31 通りしかなく、θ が低いところでは区間の下の端が開く割合が 0.15 あります。30 語の多くは θ = −1〜1 の間に難しさがあり、低いところの情報が少ないためです。周辺信頼性 0.6894 は下限 0.70 にわずかに届きません。
- **A4**: θ = −1 での偏り −0.0969 は上限 0.10 の近くにあり、低いところで EAP の縮みが残っています。
- **実験 1 と実験 2 の違い**: 実験 1 は実験 2 より平均が 0.5 ほど低く、広がりが 1.4 倍ほどの尺度の上にあります。実験 1 の語は 103 試行の中で出ていて（あいまいな語を含む）、試行の順も人ごとに違います。この違いは、能力の分布の違いだけでなく、出し方の違いでもありえ、モデルでは見分けられません。

### 限界

- **適合と信頼性の条件を外した**: A1、A2、A3 を外したので、課題は試験的なものとして示します。
- **選ぶのに使った標本**: 実験 1 は 30 語を選ぶのに使われた標本で、その標本を推定に入れたので、当てはまりが良く見える向きの偏りが入ります（Q2）。
- **基準集団**: 英国の Prolific で集めた、英国英語を第一言語とする 18〜79 歳の 230 人（女性 165、男性 63。論文の数）で、監督のない実施です。基準は「英国のオンライン標本」で、英国の成人全体でも、英語を話す人全体でもありません（見込み幅 0）。年齢層に分けていません。
- **英語の課題**: 測れるのは英語を母語とする人の語彙です。日本語の表示でも一覧に出しますが、英語を母語としない人の値は、この基準と比べられません（Q1）。
- **手順の違い**: NORYTHIA は 30 語だけを実験 2 の順で出し、注意の確かめの語は練習にだけ使います。練習は時間を区切りません。論文の端末や画面の大きさは分からず、元の研究と同じ条件とは言えません。
- **ブートストラップの確認は粗い**: 較正は 200 組と 99 回、検出力は 2 つの合わない形だけです。A2 の検出力は下限に届きませんでした。
- **実行の途中で直したこと**: 上の 2 つの直しは、事前の登録が決めていなかったことと、コードの誤りです。どちらも A1・A2 の判定を変えていませんが、2 つ目は A1・A2 の値を見たあとの直しです。


### 短縮版（#18）

所有者の決定（2026-12-17）で、ノーマルモードで受ける短縮版を、事前の登録のあとに足しました。事前に決めた方法と条件の外にあり、上の「事前に決めた条件」と凍結したファイルは変えていません。

- **定義**（表を求める前に `src/core/vocabulary/schemas.ts` の `VOCAB_SHORT_INDEXES` と `tools/vocabulary/generate.ts` の `SHORT_ESTIMATED_MINUTES` に決めた）: 決まった順の 30 語のうち、奇数番目（1、3、…、29 番目）の 15 語を同じ順で出します。決まった順の難しさの幅を保つためです。所要時間の見込みは 4 分で、NORYTHIA の設計上の見込みです（測っていません）。
- **採点**: 同じ項目パラメータで、短縮版の 15 語の合計点からの EAP を求め、短縮版の語だけで作った正確な補正表（`correction.v1.json` の `forms.short`）で補正します。表の作り方は通常版と同じです。
- **表の値**（`generation-record.json` の `short`。報告だけで、条件には入れない）: 区間の正確な被覆率の最小は 0.9587（θ = −2.95）です。示す θ\* の周辺信頼性は 0.2384 で、通常版の 0.6894 よりかなり低くなります。θ = −1 / 0 / 1 での偏りの絶対値の最大は 0.1959 です（通常版 0.0969）。θ ~ N(0, 1) で区間のどちらかの端が開く割合は 0.3636 です（通常版 0.1941）。
- **読み方**: 短縮版の値は、通常版より精度がかなり低く、区間が広くなります。課題は試験的なままで、短縮版も試験的な値として示します。詳しく測りたいときは通常版を受けます。

### 問題の候補（2026-12-26）

所有者の求め（2026-12-26）で、足す問題の候補を 60 問作り、`tools/vocabulary/candidates.json` に置きました。**採点にも出題にも使っていません。** 語ごとの難しさと識別力は人の回答からしか決められないので、アプリとジェネレーターはこのファイルを読まず、サイトにも配りません。

- **作り方**: 見出しの語と、近い意味の語 1 つ、意味の関係しない同じ品詞の語 3 つを NORYTHIA が書きました。ほかの検査の問題は見ておらず、写していません。同じ語は一度しか使わず、30 語、練習、説明の例の語とも重なりません。正解の位置は 4 つの場所に同じ数ずつ置きました。
- **ねらい**: 今の 30 語は θ が低いところの情報が少ない（A3 を外した理由）ので、やさしい語 24、中くらいの語 24、難しい語 12 にしました。この区分（`intended`）は書いた人の見込みで、測っていません。
- **使うまでに要ること**: 英語を母語とする人に確かめてもらうことと、今の 30 語と一緒に受けた人の回答です。そのうえで、方法と条件を値の前に決めて推定します（#11）。

### 作り直し

```bash
node tools/vocabulary/prereg-check.ts          # 事前の登録の固定を確かめる
npm run gen:vocabulary:estimate                # 推定し直して tools/vocabulary/estimates.json を書く
npm run gen:vocabulary:estimate -- --check     # 求め直して比べるだけ
npm run gen:vocabulary                         # public/data/vocabulary/ と generation-record.json を書く
npm run gen:vocabulary -- --check              # 作り直して比べるだけ（npm run check:data に含む）
npm run sim:vocabulary:calibration             # ブートストラップそのものの確認を求め、calibration-record.json を書く
npx vitest run tools/vocabulary src/core/vocabulary
```

- どのコマンドも、最初に事前の登録の固定を確かめ、外れれば何も求めません。止める条件に当たったときは、条件の id を示して 0 以外で終わり、何も書きません。
- `calibration-record.json` は手で実行して書くので、確認が実行するコードのハッシュ `codeHash` を持ちます。`calibration-record.test.ts` が今のファイルと比べ、コードを変えたのに記録を作り直していなければ失敗します。
- 実装は、推定が `tools/vocabulary/estimate.ts`、適合の統計量が `fit.ts`、正確な表が `tables.ts`、ブートストラップの 1 回とスレッドが `tasks.ts` と `worker.ts`、全体と記録が `estimates.ts`、データの生成が `generate.ts`、確認が `calibration.ts`、コマンドが `cli.ts` です。
- 事前の登録が決めていなかった実装の細部（どれも全体の結果を見る前に決めた）: Hessian は、罰則つきの周辺対数尤度の解析的な勾配（Fisher の恒等式）の中心差分。項目の M ステップは減衰つきの Fisher のスコア法。A1 のモデルの φ は 2 群の分布を人数で混ぜたもの。A2 の合計点の分布は Lord–Wingersky で求める。被覆率では、開いた区間の端はその側で覆うものとする。確認の入れ子の推定し直しの salt は `"vocab:cal:" + r + ":" + b` と `"vocab:power:" + design + ":" + r + ":" + b`。所要時間の見込み（8 分）は NORYTHIA が置いた上の見込みで、測っていません（`generate.ts` の `ESTIMATED_MINUTES`）。練習の 2 問の選択肢は実験 2 のファイルの Big と Woman の行から取りました。

### アプリへの登録

- 課題は試験的な 5 つ目の課題として登録しました（`vocabulary`、`/vocabulary/...`）。手順の定数（注視点、制限時間、残り時間を見せ始める時点、印のしきい値）は `model.v1.json` のままで、登録のために足した定数はなく、`DATA_VERSION` も変えていません。アプリは `src/core/vocabulary/schemas.ts` で読み込み、ジェネレーターと同じ関数で `inputsHash` と `tablesHash` を求め直して確かめます。
- 時間の扱いは、語を示した時刻からの端末の時計とページの時計の大きいほうで、許容のずれは置きません（データに基づく値がないため）。端末の時計が語を示した時刻より前を指したときだけ時計のずれとして数えます。
- 練習の 2 語は時間を区切らず、答えたあとに意味のいちばん近い語を示します。元の研究の注意の確かめの語で、本番には出しません。
- `/sources` には、論文（Crossref で照合）と OSF のプロジェクト（DOI がないため OSF の記録で照合し、URL で載せる）を載せました（「文献の確認記録」の 2026-12-15 の行）。

## 呼称の基準の根拠（#10）

[呼称の受け入れ基準](../design/iq-readiness.md) の数値と観点の背景です。どれも `sources.ts` には載せません。ds-007 で求め直した Raven との相関を除き、要確認です。基準の数値は所有者の決定によるもので、下の資料の記述に依るものではありません。

- **Standards（2014）**（要確認）: *Standards for Educational and Psychological Testing*（AERA・APA・NCME、2014 年版）は、基礎の章として妥当性、信頼性と測定の誤差、公平性を置いている。APA Monitor の記事で知っただけで、本文は確かめていない。共通の基準の「妥当性」「信頼性」「公平性」の観点は、この分け方に合わせた。
- **個人についての判断と信頼性 0.90**（要確認）: 個人についての判断に使う尺度の信頼性は 0.90 以上が望ましいという目安は、Nunnally（1978）と Nunnally & Bernstein（1994）に帰されることが多い。原文の言い回しは確かめていない。あわせて、測定の標準誤差を報告すべきだという点も、同じ文脈で挙げられる。
- **個別式の知能検査の合成得点の尺度**（要確認）: WAIS-IV の合成得点は平均 100、標準偏差 15 の尺度で、標準化の標本は 2,200 人。Canivez（2010）の書評で知ったもので、マニュアルは確かめていない。
- **表示の根拠**（要確認）: 景品表示法 7 条 2 項は、表示の裏付けとなる合理的な根拠を示す資料の提出を求めることができると定めている（消費者庁のページによる）。無料のサービスに当てはまるかは確かめていない。法務の確認の代わりにはならない。
- **MaRs-IB と短縮版の Raven の相関**（ds-007 で求め直した）: 合計点との r は、12 問の検査の標本で 0.470（95% 区間 0.377〜0.554）、24 問の検査の標本で 0.598（0.520〜0.666）。#18 に記録した 0.47〜0.60 と、ds-001 の `NOTICE.md` が論文から引いている値に一致する（「検証調査のデータでの確認（#49）」）。元の問題についての値で、NORYTHIA の描画についての値ではない。
- **傾きと周辺信頼性**（自前の導出）: 「短縮版の精度（#28）」の傾き（約 0.89 と約 0.76）は、モデルの上での周辺信頼性と同じ値になる。θ ~ N(0,1) で回答をモデルから引き、θ̂ = E[θ | 回答] を同じ事前分布で求めるとき、Cov(θ̂, θ) = Var(θ̂) なので、傾き Cov(θ̂, θ)/Var(θ) は Var(θ̂) = 1 − E[事後分散] に等しい。これは項目パラメータが正しく回答が 3PL に従うという仮定の上の値で、人の回答から求めた値ではない。この一致は EAP だけで成り立つ。#38 で結果に示す θ は補正した θ\* なので、周辺信頼性を二つの定義で求める。誤差分散の形 1 − E[(θ\* − θ)²]/Var(θ)（#10 の目標はこちらで判断する）と、二乗相関 corr(θ\*, θ)²（伸び縮みを無視するので、補正してもほとんど変わらない）。値は「EAP の縮みの補正（#38）」にある。

### 年齢層の平均の誤差

日本の成人の基準の年齢層ごとの今の `meanSe`（θ の単位）です。正は `scale.v1.json` の `ageGroups` です。見込み幅を除いた値は `withoutAllowance` と同じ計算 √(meanSe² − 0.30²) です。

| 年齢層 | meanSe | 見込み幅を除いた値 |
|---|---|---|
| 16〜24 歳 | 0.3123 | 0.0868 |
| 25〜34 歳 | 0.3100 | 0.0781 |
| 35〜44 歳 | 0.3081 | 0.0702 |
| 45〜54 歳 | 0.3149 | 0.0957 |
| 55〜65 歳 | 0.3421 | 0.1644 |

- いちばん上の年齢層は、較正の標本に年齢の高い参加者が少ないため、見込み幅を除いた値だけで、すでに当面の目標の区間の値（0.16）を超えている（0.1644 > 0.16）。そのため区間の目標は成人全体の `overall.meanSe` だけにし、年齢層の値はここに並べて報告する。

### 公開データの探索の記録

当面の目標（[呼称の受け入れ基準](../design/iq-readiness.md) の「裏付けのある推定」）のうち、公開データに依る目標について、探した結果の記録です。探索ごと・目標ごとに、次の形で 1 件書きます（`tools/repo-claims.test.ts` で検査する）。`日付` は `YYYY-MM-DD`、`目標` は当面の目標の名前（「見込み幅」「橋渡しの領域」「項目の同等性」「独立した確認」など）、4 つの項目はどれも空にしません。段階の状態を「条件つきで達成」にするときは、満たしていない条件つきの目標それぞれに、この記録が要ります。

```
- 日付: YYYY-MM-DD
  - 目標: 満たせなかった条件つきの目標の名前
  - 探した場所: データの保管庫、アーカイブ、項目バンクを引用した論文
  - 検索の語: 使った語
  - 見つかった候補: 見つかった候補のすべてと、それぞれが条件に合わない理由
```

- 日付: 2026-12-01
  - 目標: 橋渡しの領域
  - 探した場所: OECD の PIAAC の個票の配布ページ、慶應義塾大学パネルデータ設計・解析センター（JHPS）、NILS-LSA の論文、Crossref、OSF、Harvard Dataverse（SAPA）、J-STAGE と CiNii の検索結果、Web 検索（英語と日本語）
  - 検索の語: PIAAC Cycle 2 adaptive problem solving Japan、Japanese adults Raven matrices norms、cross-cultural matrix reasoning Japan United States same test adults、Japan household panel survey reasoning、「レーヴン 標準漸進マトリックス 日本 成人 標準化」「レーヴン 色彩マトリックス 地域在住 中高年」「SSJDA 認知能力 推論 テスト 成人」
  - 見つかった候補: 日米の成人に同じ行列推理の課題を出し、データか表を公開したものは見つからなかった。候補と、条件に合わない理由は次のとおり。
    - PIAAC Cycle 2（2023）: 日本と米国の個票は、すでに ds-006 として推定に使っている（3 領域の平均を中心にし、領域間のばらつきを不確かさとして扱う）。どの領域も行列推理ではないので、行列推理の日米差を直接は与えない。
    - 日本版と米国版の WAIS-IV の比較（Fujii, Kaseda, & Sakamoto-Pomeroy 2024、doi:10.1093/arclin/acae080、Crossref で確認）: 行列推理の下位検査を含むが、比べているのは各国の規準で標準化した得点で、規準のデータは出版社のもので公開されていない。本文は未確認。
    - JHPS（全国の 20 歳以上の確率標本）: 推論の課題は三段論法の 5 問で、行列推理ではない。個票は利用申請制。
    - NILS-LSA: 認知の検査は WAIS-R の短縮版などで、行列推理を含むものは確認できなかった。
    - 国別の知能の推定値を集めたデータセット（Lynn、Becker）: 標本の出所がそろっておらず、比べられるかに強い批判がある。使わない。
    - ICAR の SAPA のデータ: 利用条件が合わないので対象外（「参照資料」の方針）。
    - 日本の成人のレーヴンの規準（SPM、APM）を公開した資料は見つからなかった。日本版の RCPM は小学生の規準だけ。
- 日付: 2026-12-01
  - 目標: 見込み幅
  - 探した場所: 上の「橋渡しの領域」と同じ場所に加えて、ndawlab/mars-irt の検証調査のデータ
  - 検索の語: 上と同じ語に加えて、MaRs-IB validation sample、MaRs-IB norms
  - 見つかった候補: 判断の値（標本の選ばれ方の分、日本へ当てはめる分）を、公開データからの推定値に置き換えられるものは見つからなかった。
    - 標本の選ばれ方の分: 較正の標本と同じ募集方法（米国の Prolific）の検証調査はある（下の「項目の同等性」）。ただし、米国の成人の代表標本で MaRs-IB を測ったデータはなく、選ばれ方の偏りの大きさは推定できない。
    - 日本へ当てはめる分: 「橋渡しの領域」と同じ理由で、行列推理の日米差を推定できるデータがない。
- 日付: 2026-12-01
  - 目標: 項目の同等性
  - 探した場所: GitHub（ndawlab/mars-irt、hartleylabnyu の公開リポジトリ）、OSF（Chierchia et al. 2019 の g96f4、Wang et al. 2026 の db8fz）、OpenAlex で Chierchia et al. 2019 と Zorowitz et al. 2023 を引用している文献、Europe PMC、MDPI
  - 検索の語: MaRs-IB open data、"MaRs-IB" osf.io、MaRs-IB item-level responses、MaRs-IB Japanese participants、「MaRs-IB 日本 参加者 行列推論」
  - 見つかった候補: NORYTHIA の描画の問題に人が答えた公開データはない（条件は道筋 B の「項目」）。元の問題の回答で、ds-004 に入っていないものは次のとおり。
    - ndawlab/mars-irt の検証調査（`04_Validation`、MIT、リポジトリで確認）: 較正とは別の米国の成人。12 問と 24 問の形式に答えた試行ごとの回答と、短縮版レーヴン（9 問）の回答がある。元の問題での項目パラメータの安定性と、固定形式の信頼性の確認には使える。NORYTHIA の描画ではないので、この目標は満たさない。その後 ds-007 として取り込み、確認の結果を「検証調査のデータでの確認（#49）」に書いた。取り込んだあとも、この目標は満たさない。
    - 同じリポジトリの予備調査（`01_Priors`、MIT）: 国、募集の方法、制限時間の説明がなく、補助にとどまる。
    - Wang et al. 2026（doi:10.3390/jintelligence14070117、論文は CC BY 4.0、Crossref で確認）: 英国と中国の成人 458 人に元の 80 問を出した。データは OSF で公開されているが、データのライセンスの指定がない（OSF で確認）。再配布と集計値の公開には著者の許可が要る。NORYTHIA の描画ではない。
    - Hartley lab の発達研究（Nussenbaum et al. 2020、2022）: 10 代が中心で、8 分の時間制限の形式。リポジトリにライセンスの指定がない。
    - Chierchia et al. 2019: 個人単位の回答は公開されていない（要請に応じて提供）。項目ごとの集計は OSF にあり、CC BY-NC 3.0。
- 日付: 2026-12-01
  - 目標: 独立した確認
  - 探した場所: 上の「橋渡しの領域」と同じ場所
  - 検索の語: 上の「橋渡しの領域」と同じ語
  - 見つかった候補: 推定に使っていない日本の公開データで、行列推理を測ったものは見つからなかった。PIAAC Cycle 2 の個票（日本と米国）は ds-006 として推定にすでに使っているので、独立した確認には使えない。

### 測定領域を足す候補（#13）

#13 の条件（利用条件が公開のウェブアプリでの利用と正答の公開を許し、人の回答から推定した項目パラメータが公開されている）に照らして、2026-12-01 に探した結果です（複合スパンの行は 2026-12-04、時間を区切った心的回転の行は 2026-12-08 に足し、符号置換の行は 2026-12-08 に書き直し、Gc（英語）の行は 2026-12-15 に足しました）。取り込んだのは、数列（ds-008）と、複合スパンの対称スパン課題（ds-009）と、時間を区切った心的回転課題（ds-010）と、符号置換課題（ds-011）と、英語の語彙の課題（ds-012）のデータです。

| 領域 | 候補 | 状態 |
| --- | --- | --- |
| Gf（ほかの行列課題） | OMIB（Koch et al. 2022、doi:10.3390/jintelligence10030041）、Hagen Matrices Test | 使える候補はない。OMIB はパラメータを置いた OSF が非公開。HMT は研究目的に限られ、作者への申請が要る（非商用であることは、所有者の判断（2026-12-15）で退ける理由にしない） |
| Gf・数量（数列） | ANSIG（Loe et al. 2018、doi:10.3390/jintelligence6020020、論文は CC BY 4.0） | 取り込みを始めた（2026-12-03）。重みの表（Table 4・6）と 49 問の難しさ（Table 8）がそろっていることを確かめ、ds-008 に置いた。標本は TurkPrime で集めた 570 人で、約 85% が米国、約 69% が女性、年齢は報告されていない。生成器のコード（`numGen`、GPL-3）は使わず、論文の定義から自前で作る。方法と条件は「数列の課題（#13）」。シミュレーションでは、66 問でも精度の下限を満たさず（2026-12-03）、課題は登録しない |
| Gv（心的回転） | Ganis & Kievit 2015（doi:10.5334/jopd.ai、刺激とデータは CC BY 4.0） | 確認が要る。刺激の記述から形を描ける見込みはあるが、較正の標本が小さく、IRT の値はない |
| Gv（時間を区切った心的回転） | Jost & Jansen 2024（doi:10.1177/17470218231200127、CC BY 4.0）のデータの記録（Jost 2022、PsychArchives、doi:10.23668/psycharchives.8110、CC BY 4.0。2026-12-07 に追加） | 取り込んだ（ds-010。生データと処理済みのファイルから、人ごとの 4 つのブロックの得点と集計を抜き出した。選んだ 838 人）。項目パラメータは公開されていないので、NORYTHIA の方法で推定する。図は元のライブラリーを使わず自前で作る。方法と条件は値を求める前に決めた（「心的回転課題のパラメータ推定（#13）」） |
| Gwm（記憶範囲） | 数唱、Corsi（手続きで作れる）、NCPT のノルム（Jaffe et al. 2022、データは CC BY 4.0） | 確認が要る。項目パラメータはない。NCPT のノルムは独自の実装の得点で、そのままは使えない |
| Gwm（複合スパン） | 対称スパン課題の試行ごとの得点（Wereszczyński et al. 2025、doi:10.1016/j.dib.2025.111923。データは RODBUK、doi:10.57903/UJ/JXOPW3、CC0 1.0。2026-12-04 に追加） | 取り込んだ（ds-009。生データの書庫から本番の試行を抜き出した。オンラインの選んだ 534 人）。項目パラメータは公開されていないので、NORYTHIA の方法で推定する。方法と条件は値を求める前に決めた（「対称スパン課題のパラメータ推定（#13）」） |
| Gs（符号置換） | NCPT の Digit Symbol Coding のデータ（Jaffe et al. 2022、doi:10.1038/s41597-022-01872-8。データは Zenodo、doi:10.5281/zenodo.7249732、CC BY 4.0。2026-12-08 に追加） | 取り込んだ（ds-011。2 つの `*_df.csv` から、v2 の 311,175 人の符号化した得点と年齢層、両方の版の得点ごとの人数と集計を抜き出した）。1 人に 1 つの得点しかないので、IRT のモデルは使わず、順位にもとづく表と、Morrison et al. (2015) の再検査の相関から移した粗点の誤差で基準を作る。記号は自前で作る。方法と条件は値を求める前に決めた（「符号置換課題の基準の推定（#13）」）。値を求め、A2 と A3 を外したので試験的と判定した（2026-12-09）。試験的な課題として登録した（2026-12-10） |
| Gc（日本語） | LexJP（Suzukida & Saito 2025）、分類語彙表の単語親密度（WLSP-familiarity）、JALEX（Ota & Mochizuki 2025、doi:10.3389/flang.2024.1506509。データは CC BY-NC 4.0。2026-12-15 に見直した） | 使える候補はない。JALEX は日本語を母語とする成人 1,652 人の試行ごとの語彙判断のデータで、非商用のライセンスは所有者の判断で退ける理由にしない。ただし語がやさしすぎ、得点の違いは非語への答え方が中心で、今の形では使わない（下の「Gc の候補の確認（#13）」）。LexJP と単語親密度も使えない |
| Gc（英語） | WORDS 英語の語彙テスト（Chen et al. 2024、doi:10.5334/joc.391。データは OSF、https://osf.io/mgsdq 。2026-12-15 に追加） | 英語の課題として取り込む（所有者の決定、2026-12-15）。データを ds-012 に置き、方法と条件を値を求める前に決めた（上の「語彙の課題のパラメータ推定（#13）」）。利用条件の食い違いは、所有者の判断で取り込みを止める理由にしない。基準の標本が小さい |

探した時点でいちばん有力だったのは数列（ANSIG）で、言語に依存せず、構造から問題を作れます。ただし、事前に決めた条件では精度の下限を満たしませんでした（「数列の課題（#13）」の「基準との照合」）。どの候補も、取り込む前に利用条件と書誌を一次情報で確かめ直します。

### Gc の候補の確認（#13）

2026-12-15 に、Gc の候補を探し直しました。探した場所は、ウェブ検索、Crossref と OpenAlex の記録、OSF、Gorilla Open Materials、arXiv です。検索の語は「LexJP」、「Japanese vocabulary test native speakers open data」、「日本語 語彙 テスト 母語話者 項目反応理論」、「vocabulary test IRT open data」、「general knowledge norms」などです。

- **日本語**: 使える候補はまだない。
  - LexJP（Suzukida & Saito 2025、doi:10.1016/j.rmal.2025.100208）は、論文が CC BY 4.0 で（Crossref で確認）、Gorilla の素材（https://app.gorilla.sc/openmaterials/1044655 、課題の名前は「LexTALE_JP」）も CC BY 4.0 である。2026-12-16 に、出版社のサイトで論文の本文を読んで確かめた（自動の取得は CAPTCHA で止まるので、所有者がブラウザで確認を通したページを読んだ）。日本の成人の基準も項目の値も作れないので、使わない。
    - **目的と課題**: 日本語を第二言語として学ぶ人の熟達度を測る、LexTALE 型の語彙判断。ひらがなの文字列が実在の語かどうかを「YES」「NO」で答える。最終版は 90 項目（実在の語 60、非語 30）で、Gorilla の上で受ける。
    - **標本**: 研究 1 は日本語の母語話者 25 人（平均 24.7 歳、SD 4.8、21〜41 歳）と学習者 60 人（スクリーニングで 4 人を除く前は 64 人）。研究 2 は学習者 77 人だけ。
    - **母語話者の得点**: 表 5 では 60 点満点で平均 57.3（SD 1.93、範囲 53〜60）で、満点の近くに集まる。考察には「平均 52 点（87%）」とあり、本文の中で値が食い違う。どちらでも、母語話者の間の違いを測れる難しさではない。
    - **項目の値**: IRT の難しさと識別力は、母語話者と学習者を合わせた標本からの値で、要約の統計量（表 4）だけが載っている。項目ごとの値はない。
    - **データ**: データの公開の記載はない。公開されているのは Gorilla の課題の素材と、付録 A の項目の一覧だけ。OSF にあった著者の関係するプロジェクト（osf.io/7kysx）は、2026-12-16 に API が 410（公開されていない）を返した。
    - 前に検索サービスの要約から書いた「母語話者 25 人、正答率 87%」は、本文の記載と合っていた。
  - WikiVocab（van Rijn et al. 2023、arXiv:2302.01614）は 8 言語に日本語が入っておらず、刺激のライセンスの記載もない。
  - 単語親密度や獲得年齢の評定は語彙の知識を問う課題ではない。これは前の判断のまま。
- **日本語の JALEX の見直し**: 前は、データが CC BY-NC 4.0 であることだけを理由に退けた（2026-11-30）。所有者の判断（2026-12-15）で CC BY-NC 4.0 は CC BY 4.0 と同じに扱うので、見直した。試行ごとのデータを確かめた結果、今の形では Gc の課題には使わない。
  - **出どころ**: Ota & Mochizuki 2025（Frontiers in Language Sciences 3、doi:10.3389/flang.2024.1506509。論文は CC BY 4.0、Crossref で確認）。データは OSF（https://osf.io/qr2sg ）で、`license.txt` に CC BY-NC 4.0 とある。
  - **標本**: Yahoo! クラウドソーシングで集めた、日本語を母語とする成人 1,652 人（18〜85 歳、平均 51.07 歳、SD 11.91）。男性 1,226 人、女性 407 人で、大学卒が 1,069 人。自宅のパソコンで受けた。偏りが大きく、基準にするなら「日本のクラウドソーシング標本」になる。
  - **課題**: 実在の語か作った非語かを 2 秒以内に答える語彙判断。語は分類語彙表から選んだ 5,736 語で、非語は分類語彙表の語のモーラを入れ替えて作った。語を 38 のリストに分け、1 人が 1 つのリスト（語 150〜151 と同じ数の非語）に答え、1 つのリストに約 43 人が答えた。
  - **データ**: OSF に、試行ごとの回答に年齢・性別・学歴などを人ごとに持つ `rawData.csv`（301,793,393 バイト、SHA-256 `339e9fb2175408091cea0845fe22d81db28d192bb94e0fdc9283939e6020a5d2`）と、語ごとの集計の `JALEX_v2.csv` がある。`rawData.csv` は手元に落として確かめ、リポジトリには置いていない。
  - **難しさ**: `JALEX_v2.csv` では、語の正答率は平均 0.961、中央値 0.976 で、0.85 未満の語は 188 語（0.5 未満は 4 語）しかない。母語話者の違いを測れる語は少なく、1 人が答えた中にはそのうちの約 5 語しか入らない。
  - **試行ごとのデータで確かめたこと**（練習の 20 試行を除く）:
    - 1,652 人全員が 1 つのリストだけに答え、語と非語を 151 ずつ（80 人は 150 ずつ）受けた。1 つのリストの人数は 34〜51 人。リストごとの平均年齢の散らばり（SD 1.54 歳）は、無作為に分けたときの見込み（1.81 歳）と矛盾しない。受けた日は 4 日だけ。
    - 人ごとの正答率は、語が平均 0.962（SD 0.031、5% 点 0.901）、非語が平均 0.884（SD 0.078）。両方の平均の得点は 0.923（SD 0.048）。
    - 奇数・偶数の語での折半の信頼性（Spearman-Brown で補正）は、語だけで 0.751、非語だけで 0.903、両方で 0.912。人による違いの多くは非語への答え方から来ている。
    - 答えた試行での、語を「語」と答えた割合は年齢と相関しない（r = −0.014）。非語を「語」と答えた割合は年齢とともに上がり（r = 0.160）、d′ は年齢とともにわずかに下がる（r = −0.098）。両方の平均の得点の学歴ごとの平均は 0.917〜0.936 で、ほとんど違わない。
    - 正答率 0.85 未満の語（188 語）は、1 人あたり平均 4.9 語（1〜12 語）しか入っていない。
  - **判断**: 今の形では Gc の課題に使わない。
    - 語がやさしすぎ、語への答えでは母語話者の違いをほとんど測れない。
    - 得点の違いは非語への答え方（作った語を「語」と答えるかどうか）が中心で、学歴とはほとんど関係がない。
    - 語彙の知識なら見込まれる年齢との関係も見えない。
    - 難しい語だけで課題を作ろうとしても、1 人が答えた難しい語は約 5 語で、各語の値は 34〜51 人の回答からしか推定できない。リストどうしに共通の語もない。
    - 学歴の集計は論文の記載（高校卒 21 人など）と合わず、データでは「High」が 389 人だった。
- **英語**: WORDS（Chen, Hulme, Blott & Rodd 2024、Journal of Cognition 7(1):64、doi:10.5334/joc.391）を確かめた。同義語を選ぶ 4 択の 30 問で、見出し語は SUBTLEX-UK の頻度で選ばれ、選択肢は著者が作った。既存の検査から取った問題ではない。
  - **データ**: OSF のファイルを落として確かめた。試行ごとの回答は実験 1 が 109 人 × 49 語、実験 2 が別の 121 人 × 30 語で、問題の文面（見出し語と 4 つの選択肢）を含む。
  - **項目の値**: 30 問の 2PL の a・b（c は 0.25 に固定）は、問題を選んだ実験 1 とは別の実験 2 から推定されている。b は −1.74〜3.00。a は 121 人での推定のため、38.0 と 8.1 の問題があって安定していない。
  - **得点**: 実験 2 の 30 問の得点は、平均 19.65、標準偏差 5.17、範囲 8〜30 で、満点は 2 人。KR-20 は 0.817 で、論文の値と一致した。
  - **判断**: 取り込むかどうかは、まだ決めていない。
    - OSF のプロジェクトは CC BY 4.0 だが、Gorilla に置かれた同じ課題の素材は CC BY-NC 4.0 で、どちらが問題の文面に当てはまるかの説明がない。所有者の判断（2026-12-15）で、CC BY 4.0 と CC BY-NC 4.0 は同じ判定にするので、この食い違いは取り込みを止める理由にしない。
    - 取り込んでも、基準は英国のオンライン標本 121 人（18〜79 歳）だけになる。項目の値は推定し直しが要り、英語の表示でしか出せない。
    - 日本語に訳しても使えない。語彙の問題の難しさは、その言語での単語の頻度でほぼ決まり、訳語の難しさは元の単語と別になる。同義語と誤答の関係も訳すと崩れる。項目の値も基準も移らず、日本語で較正し直すには回答を集める必要がある（#11）。
  - **その後**: 所有者の決定（2026-12-15）で、英語の語彙の課題として取り込んだ。2 つの実験の 230 人で推定し直し、日本語の表示でも英語を母語とする人向けの英語の課題だと注記して出す。方法と結果は「語彙の課題のパラメータ推定（#13）」にある。
- 一般知識の問題の基準（Tauber et al. 2013 など）は、本文と利用条件を確かめられなかったので、候補にしていない。
- **日本語の探し直し（2026-12-17）**: 日本語の Gc の候補を、もう一度探した。探した場所は、ウェブ検索（英語と日本語）、OSF、Zenodo、Figshare、J-STAGE、Gorilla Open Materials、PsyArXiv、arXiv、GitHub、Hugging Face。検索の語は「日本語 語彙テスト 母語話者 成人 IRT データ公開」、「漢字 読み テスト 成人 正答率 データ」、「ことわざ 慣用句 既知率 大学生 規範」、「Japanese vocabulary test native speakers IRT OSF」、「Japanese general knowledge norms」などである。利用者に見せてよい問題と、日本語を母語とする成人の問題ごとの回答（か、問題ごとの値）がそろうデータは、見つからなかった。
  - **国語に関する世論調査（文化庁）**: 慣用句の言い方と言葉の意味を問う設問が毎年ある。平成 20 年度（平成 21 年 3 月に実施）は、全国の 16 歳以上の男女への個別面接調査で、対象 3,480 人のうち有効回収は 1,954 人（56.1%）。言葉の意味の設問は、例文と、本来の意味（ア）とそれ以外の意味（イ）を示し、ア、イ、両方、まったく別の意味、分からない、から選ぶ。
    - 利用条件: 文化庁のサイトは文部科学省ウェブサイト利用規約に従うよう求め、その規約は公共データ利用規約（第1.0版）に準拠し、CC BY 4.0 と互換である。出典を示せば、商用の利用と翻案ができる。第三者の権利がある内容は、別に許諾が要る。
    - 公開されているのは、設問ごとの選択肢の割合（全体と年齢層ごと）だけで、個人ごとの回答は見つからなかった。割合だけでは識別力を推定できず、基準も作れない。答えも「本来の意味」かどうかで、正誤として扱えるかは設問ごとに分かれる。使わない。
  - **JAQKET**: 日本語のクイズの問題と答えのデータで、CC BY-SA 4.0。版 1.0 は 13,332 行（各行に 20 の答えの候補）、版 2.0 は 3,318 行。人の回答や正答率は入っていない。問題の文面としては使えても、項目の値を求めるには回答を集める必要がある（#11）。使わない。
  - **早押しクイズのアプリの正答率**（Sugiura et al. 2025、arXiv:2511.12300）: 約 3,968 問に、アプリの利用者の問題ごとの正答率がある。問題は利用者が作ったもので、データの公開とライセンスの記載がなく、回答者はクイズの愛好者に限られる。使わない。
  - **一般知識の問題の規範**（川口・清水 1992、doi:10.4992/jjpsy.63.209）: 大学生 363 人が答えた 216 問。日本心理学会の著作権で、補足のファイルもライセンスの表示もなく、内容も古い。使わない。
  - 漢字の読み、ことわざ、類義語の検査、語彙数推定のテストも探したが、公開データがないか、対象が子どもか中学生だった。
  - 結論は前と変わらない。日本語の Gc の課題を作るには、問題の文面を借りられても、日本語を母語とする成人の回答が要る。今の方針（#11）のままでは作らない。
- **日本語の探し直し（2026-12-21）**: 英語の文献、フランス語・スペイン語の文献（日本語を母語とする成人の標本を含む研究）、データの置き場所に分けて、もう一度探した。探した場所は、ウェブ検索（英語、日本語、フランス語、スペイン語）、OSF（SHARE の索引と API）、Zenodo、Harvard Dataverse、figshare、Hugging Face、GitHub、Item Response Warehouse、CiNii Research のデータセット、Crossref。フランス語・スペイン語は、HAL、theses.fr、Persée、SciELO、Redalyc、Dialnet などを指すウェブ検索の結果から見た。検索の語は「Japanese word prevalence megastudy」、「Multilingual Naming Test Japanese」、「kanji reading accuracy item-level」、「Japanese vocabulary test native adults IRT OSF」、「test de vocabulaire japonais locuteurs natifs adultes」、「prueba de vocabulario japonés hablantes nativos」、「日本語 語彙 テスト 回答データ」などである。使える候補はまだない。
  - **WORDS-JP**（OSF の事前の登録 https://osf.io/3rxkj 、2025-11-22 に登録。登録は CC BY 4.0）: 英語の語彙の課題に使った WORDS（Chen et al. 2024）の方法で作る日本語の語彙テストの計画。2 字の漢語の見出し語に、近い意味の語を、意味も字形も関係のない 3 つの誤答から 10 秒以内に選ぶ。登録の説明では、実験 1 で NTT の単語親密度（有料）から 120 語を選び、CrowdWorks で集めた 18〜69 歳の 104 人の回答から IRT で 50 語を残した（Cronbach の α は 0.83）。実験 2 は 120 人で確かめる計画で、テストは Gorilla Open Materials で公開すると書かれている。2026-12-21 の時点で、登録で見られるファイルは図 1 つだけで、問題、回答、項目の値は公開されていない。語は有料の単語親密度から選ばれているので、公開されたときに問題の文面の利用条件を確かめる。今は使えない。形がいちばん近いので、公開を待つ候補として残す。
  - **漢字の訓読みの項目ごとのデータ**（Kakihana、Japanese Psychological Research 68(3)、455–471、doi:10.1111/jpr.12504。データは https://osf.io/kfhaz ）: 中学・高校で習う常用漢字の訓読み 645 項目を、大学生 123 人に書いて答えさせた検査（Crossref の要旨）。OSF に、人ごとの書いた答え、誤りの一覧、項目ごとの正答数と正答率がある。要約のファイルは 620 項目で、論文の 645 項目との違いの説明は見つからなかった。正答率は平均 88.1%、中央値 96.8%で、50% 未満は 37 項目、85% 未満は 146 項目、99.9% 以上は 86 項目（要約のファイルから数えた）。OSF のプロジェクトにはライセンスが設定されておらず（API の `node_license` が空）、論文も CC のライセンスではない（Crossref の記録は Wiley の利用条件）。データを使うには著者の許可が要る。標本は大学生 123 人だけで、成人の基準にはならない。答えを書く形なので、選択式にするなら誤答を作り直す必要がある。今は使わない。
  - **PIAAC 第 2 回の日本の個票**（ds-006 で使っている `prgjpnp2.csv`）: 問題ごとの採点の列があり、日本の成人の人ごとの正誤になっている。ただし、問題の多くは公開されていない。公開された問題のページは、2026-12-21 には読めなかった（HTTP 403）。日本語版と利用条件、個票の列との対応も確かめられていない。測っているのは日常の文書を読む力で、語彙や知識ではない。使わない。
  - **使わないと分かったもの**:
    - 漢字検定のデータ（Otsuka & Murai 2020、doi:10.1038/s41598-020-59852-0）: 問題は検定の団体のもので、データは著者への請求だけ。
    - 政治知識の問題の回答と IRT のモデル（Harvard Dataverse、doi:10.7910/DVN/AFYKUZ、CC0 1.0）: 問題の答えが時とともに変わる。
    - 漢字の書き取りのテスト（https://osf.io/gver2 、CC BY 4.0）: 対象は小学生。
    - 日本語の読み書きの能力の項目（https://osf.io/2wngt ）: 対象は子ども。
    - 漢字を使った語彙の知識のデータ（https://osf.io/shp5a ）: ライセンスがなく、学習者のデータとみられる。
    - MINT の日本語版（Gorilla Open Materials 965740）: ブラジルのポルトガル語と日本語の二言語話者の課題で、データがなく、絵の命名の課題。
    - MultiPic: 32 言語に日本語が入っていない。
    - 漢字のデータベース（https://www.kanjidatabase.com/ 、CC BY-NC-SA 4.0）: コーパスの統計で、人の回答がない。
    - 単語の親密度、意味の似かた、連想、具体性などの評定（国立国語研究所の評定のデータ、JWSAN など）: 評定で、正誤のある課題ではない。
  - フランス語・スペイン語の文献では、日本語を母語とする成人の標本を持つ語彙や知識の研究は見つからなかった。この言語の文献は、日本語を学ぶ人の教育や学習者のコーパスが中心だった。
  - 確かめられなかったところ: OECD の公開問題のページ（HTTP 403）、一部の論文のページ（CAPTCHA）、漢字の訓読みの論文の本文。Mendeley Data、J-STAGE Data、ICPSR、GESIS は探していない。
  - 結論は前と変わらない。

## ノーマルモードの合成の仮定（#18）

所有者の決定（2026-12-17）で、ノーマルモードでは表示の言語で見える課題を続けて受け、それぞれの値を一つに合成して示します。はじめは図形の課題（短縮版）、対称スパン課題、符号置換課題の三つでしたが、同じ日の所有者の決定で、心的回転課題と英語の語彙の課題を足して五つにしました（`dataVersion` 2026.12.17-2）。英語の語彙の課題は日本語の表示では出さないので、日本語の表示では四つで合成します。ρ と τ の仮定は変えていません。このときは人の回答を集めない方針だったので（#11。2026-12-26 に改めた）、課題どうしの相関も、基準集団どうしの違いも、データからは求められません。そのため次の仮定を値を見る前に決め、`public/data/composite/model.v1.json` に置きました。ρ と τ の値は所有者が選んだ仮定で、資料から取った値ではありません。資料で裏付けるのは後の作業です。課題の重み w だけは、あとから（2026-12-22）、すでに記録していた信頼性から決めました。

### 仮定

- 課題どうしの相関 ρ: どの組も同じ 0.4。感度の範囲は 0.3〜0.5。
- 基準集団のずれ τ: 各課題の基準集団の平均が、合成が指す集団の平均から、その基準の標準偏差で 0.33 ほど（およそ 5 点）ずれうるとみなし、課題ごとに独立とする。
- 課題の重み w: 課題と版ごとに固定する（所有者の決定 2026-12-22。下の「重み」）。
- 図形の課題は、表示の言語の既定の基準（日本語は日本の成人、英語は米国の成人）での値を使う。対称スパン課題（ポーランドの若年成人）、心的回転課題（ドイツ語圏のオンライン標本）、符号置換課題（英語圏のオンライン標本）、英語の語彙の課題（英国のオンライン標本）は、それぞれの基準での値を使う。年齢や国の違いは τ に含めて扱い、課題ごとに直さない。

### 計算

各課題の値を、その基準の中での位置 z_i と、その 95% 区間に直します（丸める前の値）。誤差 SE_i は区間の幅を 2 × 1.96 で割った値で、片方の端が開いているときは閉じた側から求めます。受けた版の重みを w_i とし、D = (1 − ρ)Σw_i² + ρ(Σw_i)² とおくと、合成の位置は Z = Σw_i z_i / √D、誤差の分散は Σw_i²(SE_i² + τ²) / D です。重みがすべて同じなら、はじめの式（D = k + k(k − 1)ρ、k は課題の数）と同じになります。区間は、ρ を感度の範囲の両端と 0.4 にしたときの Z ± 1.96 × 誤差の外側をとります。どれかの課題の区間の端が開いているときは、合成の区間のその側も開きます。

示す値は平均 100、標準偏差 15 の尺度と、日本語の表示では平均 50、標準偏差 10 の尺度に直し、表示の上限と下限は図形の課題と同じにします。計算は `src/core/composite/` にあります。

### 重み（2026-12-22）

はじめはどの課題も同じ重みで足していました。課題の精度には大きな差があり、対称スパン課題の短縮版のように誤差がばらつきより大きい課題も、図形の課題と同じ強さで合成を動かしていました。所有者の決定（2026-12-22）で、誤差が大きいと見込まれる課題を軽く数えることにしました（`dataVersion` 2026.12.22-1）。ρ と τ の仮定は変えていません。

重みは w ∝ 1 / (1 − ρ + (1 − 信頼性) + τ²) で、図形の課題の短縮版を 1 とし、小数第 1 位に丸めます。どの課題も一つの共通の因子を同じ強さで反映すると置いたときに、その因子を推定する重みの形です。使う値は生成の記録の周辺信頼性だけで、受けた人の回答は使いません。`tools/composite-weights.test.ts` が記録との一致を確かめます。

| 課題 | 短縮版の信頼性 | 短縮版の重み | 通常版の信頼性 | 通常版の重み |
|---|---|---|---|---|
| 図形の課題 | 0.809 | 1.0 | 0.894 | 1.1 |
| 対称スパン課題 | −0.191 | 0.5 | 0.266 | 0.6 |
| 心的回転課題 | 0.456 | 0.7 | 0.761 | 0.9 |
| 符号置換課題 | （版は一つ） | — | 0.623 | 0.8 |
| 英語の語彙の課題 | 0.238 | 0.6 | 0.689 | 0.9 |

- 符号置換課題は、全体の信頼性 0.850 ではなく年齢層ごとの最小を使いました。全体の値は外から移した誤差によるもので、確かめた証拠ではないためです。
- 人ごとの区間の幅で重みを変える方法はとりません。同じ課題でも答え方で重みが変わり、端の開いた区間では重みが決まらないためです。
- 表の短縮版の信頼性（符号置換課題は、重みと同じ年齢層ごとの最小の 0.623）を誤差に使い、ρ = 0.4 と τ = 0.33 を置いた試算では、短縮版での 95% 区間の半幅（ρ の範囲の外側をとる前）は、日本語の表示の四つで約 16.4 点から約 14.7 点に、英語の表示の五つで約 15.5 点から約 14.1 点になります。実際に示す区間は、受けた人の課題ごとの区間から求めるので、この試算とは違います。
- 重みを付けると、合成が表すものは均等な和から、図形の課題と符号置換課題に寄った和に変わります。区間が狭くなる分にはこの違いも含まれます。共通の因子との相関は、同じ仮定の試算でわずかに上がるだけなので、能力をより正確に測れるとは書きません。

### 示す名前と限界

完全な名前は「推定 IQ（参考値・課題を合成したおおよその値）」と、日本語の表示での「推定偏差値（参考値・課題を合成したおおよその値）」です。所有者の決定（#18）で、ノーマルモードの結果では基準の名前を省いた短い名前で数字を大きく示し、完全な名前、仮定、限界は同じ画面の「計算のしかたと注意」に置きます。

- 五つの基準集団は、国も年齢も集め方も違います。仮定 τ はその違いをおおまかに区間に足すだけで、ずれの向きは直しません。
- 図形の課題のほかの四つは、受け入れの条件の一部を満たさない試験的な課題です。合成の値もいつも試験的な値として示します。
- ρ を大きくすると合成の値は 0 に近づき、小さくすると離れます。感度の範囲の外の相関は区間に含みません。
- この値は、呼称の解禁の基準（[呼称の基準](../design/iq-readiness.md)）のどの行も満たしません。

## シンプルモードとノーマルモードの値のずれ（#18）

シンプルモード（図形の課題の短縮版 24 問だけ）の値が、ノーマルモード（日本語の表示では四つの課題の合成）の値とどれくらい違うかを、シミュレーションで求めました（2026-12-26、`npm run sim:simple-mode`）。人の回答ではなく、上の「ノーマルモードの合成の仮定」が正しいとしたときの見込みです。採点、出題、データは変えていません。

### 方法

- 10 万人分の本当の位置を、課題ごとに平均 0、標準偏差 1、どの組も相関 ρ = 0.4 で作る。基準集団のずれは、課題ごとに標準偏差 τ = 0.33 で独立に加える。
- 図形の課題、対称スパン課題、心的回転課題、英語の語彙の課題の回答は、公開している項目のパラメータから作る。符号置換課題は回答のモデルがないので、信頼性 0.623（重みと同じ、年齢層ごとの最小）の得点とみなす。
- 採点、基準での換算、合成は、アプリと同じ関数で行う。同じ人の図形の 24 問を両方のモードに使う（アプリも引き継ぐ）。
- 課題ごとの誤差が、生成の記録の信頼性と合うことを `compare.test.ts` で確かめる。

### 結果

差は「シンプルモード − ノーマルモード」で、平均 100、標準偏差 15 の尺度の点です。「区間に入る割合」は、ノーマルモードの値がシンプルモードの 95% 区間に入る人の割合です。

| 仮定 | 差の平均 | 差の大きさの平均 | 10 点以内 | 20 点以内 | 区間に入る割合 |
|---|---|---|---|---|---|
| 主な仮定（ρ = 0.4、τ = 0.33、日本語の表示） | −0.8 | 9.8 | 61% | 90% | 90% |
| ρ = 0.3 | −0.7 | 10.1 | 59% | 89% | 89% |
| ρ = 0.5 | −0.8 | 9.4 | 63% | 91% | 91% |
| ρ = 0.6 | −0.8 | 9.1 | 65% | 93% | 92% |
| ρ = 0.7 | −0.8 | 8.7 | 67% | 94% | 93% |
| τ = 0 | −0.8 | 9.3 | 63% | 92% | 92% |
| 符号置換課題の信頼性 0.850 | −0.7 | 9.8 | 61% | 90% | 90% |
| 英語の表示（語彙を足した五つ） | −0.8 | 10.2 | 59% | 89% | 75% |

- 主な仮定での差の標準偏差は 12.3 点で、誤差がまったくなくても 9.4 点は残る。図形の課題で測る力と、四つを合わせた力が違うためで、図形の問題を増やしても減らない。
- シンプルモードで高い値や低い値の人は、ノーマルモードでは 100 寄りの値になりやすい。シンプルモードで 130 前後の人のノーマルモードの値は中央値 122（80% の範囲は 108〜137）、70 前後の人は中央値 80（67〜95）。
- 四つを合わせた力の真の値からの誤差（二乗平均の平方根）は、シンプルモードが 13.1 点、ノーマルモードが 7.8 点。図形の課題で測る力の真の値からの誤差は、シンプルモードで 9.1 点。

### 限界

- ρ、τ と、すべての組で相関が同じという形は仮定で、データで確かめていない。
- 練習の効果、疲れ、途中の離脱、年齢による違いは入れていない。

## 足す図形の問題の候補（#18）

図形の問題を 64 構造から増やすために、48 構造（96 問）の候補を作りました（2026-12-26）。難しさは人の回答で決めるまで分からないので、本番の出題と採点には使っていません。回答の提供を選んだ人への、採点しない追加の問題（#11）でだけ出します。図形の課題のデータと `dataVersion` は変えていません。

### 構造

| 種類 | 構造の数 | 番号 | 決まり方 |
|---|---|---|---|
| 今と同じ構造コード | 32 | 101〜132 | 図形、塗り、大きさ、位置が、行か列に沿って、またはラテン方格で変わる |
| 数 | 4 | 133〜136 | 図形の数が、行か列に沿って、またはラテン方格で変わる |
| 数の増加 | 3 | 137〜139 | 右と下へ進むごとに、図形が 1 つずつ増える |
| 合わせる | 3 | 140〜142 | 3 つ目のマスは、前の 2 つのマスの図形を重ねたもの |
| 取り除く | 2 | 143〜144 | 3 つ目のマスは、1 つ目から 2 つ目の図形を除いたもの |
| 共通だけ残す | 2 | 145〜146 | 3 つ目のマスは、前の 2 つに共通する図形だけ |
| 重なりを消す | 2 | 147〜148 | 3 つ目のマスは、前の 2 つの一方だけにある図形 |

- 今と同じ構造コードの 32 構造は、今の 64 構造とも練習問題とも重なりません（要素の順序の違いは同じ構造とみなします）。今のバンクにやさしい問題が少ないので、変わる属性の少ない構造を多めにしました。
- 新しい決まり方の 16 構造は、解き方の種類を広げるためのものです。今の問題と同じ能力を測るかは分からないので、較正で合わなければ外します。外しても、同じ構造コードの 32 構造が残れば 96 構造になります。
- 1 構造につき、誤答の種類が違う MD と PD の 2 問を作ります。8 マスは同じで、選択肢だけが違います。正答の位置は、MD と PD のそれぞれで 4 か所に 12 問ずつです。
- 図形はすべて自前の生成器で描きます。既存の検査の問題や画像は使っていません。

### 確かめたこと

- **答えが一つに決まる**: 作った規則を使わず、描いた 8 マスだけから答えを求める確認（`solve.ts`）を別に書きました。行か列に沿う変化、ラテン方格、等間隔の増加、2 つのマスの数の和と差、2 つのマスの重ね合わせ（場所ごとに決まるすべての規則）を試し、8 マスに合う読み方がどれも正答だけを指すことを、96 問すべてで確かめました。ここに挙げていない読み方は調べていません。
- 同じ確認を今の 128 問と練習問題にも当てはめ、どれも正答だけを指しました。
- 1 つの図形で 2 つ以上の属性が変わるときは、少なくとも 2 通りの変わり方が見えるシードを選びます。いつも一緒に変わる属性は、見つける規則としては 1 つだからです。

### 難しさの見込み

同じ構造コードの 32 構造だけ、ds-001 の 64 構造の困難度（MD と PD の平均）を、図形の数と変わる属性の数で直線回帰して見込みを出しました（`forecast.ts`）。1 構造ずつ外した確認で決定係数 0.53、誤差の二乗平均平方根 0.70 で、1 問ずつの値としては使えない粗さです。見込みの中央値は −1.35（今の 64 構造の中央値は 0.42）で、32 構造のうち 31 構造が今の中央値より易しい側でした。

この見込みは、やさしい側に寄せられたかを見るためだけのものです。項目のファイルには書かず、採点に使いません。新しい決まり方の 16 構造には、比べる元がないので見込みを出していません。

### 本番に入れるまでに要るもの

- 同意した人の回答で、難しさ、識別力、言語や端末による不公平を確かめること。今の 64 構造も同じ回答で推定し直すと、尺度がそろいます。
- 本番の項目の形式は、1 マスの図形を 4 つまでにしています。数と重ね合わせの問題は 7 つまで使うので、入れるときに形式を広げます。
- 正答はリポジトリで公開されます。今の問題と同じ扱いです。

## 既存の無料のオンライン検査（#18）

全体の計画（#18）に残した企画の調査項目のうち、企画が競合として挙げた 3 つのサイトを 2026-12-17 に確かめた。読んだのは各サイトの検査のページと、そこからたどれる出典やプライバシーのページだけで、検査は受けていない。下はページに書かれていることだけで、書かれていないことは「記載なし」とした。

| | fixmind.net の ICAR-16（日本語のページ） | iqtestopen.com | openpsychometrics.org |
|---|---|---|---|
| 費用 | 無料。結果の課金の記載なし | 受けるのは無料。得点の報告は 1.99 米ドルの支払いのあとにだけ示す | 価格の記載なし（娯楽と学習のためと書く） |
| 問題 | ICAR-16 の 16 問（4 領域 × 4 問）を自前で日本語に訳したもの。時間制限なし | ICAR、Open Psychometrics の保管資料（IQ1 の行列、語彙の検査 VIQT、FSIQ のアルファ版）と自前の問題 | FSIQ（6 つの部分、上限 20 分）と語彙の検査 VIQT |
| 問題の利用条件の記載 | ICAR を「パブリックドメイン」とする | ICAR を「public domain」とし、ほかは保管資料へのリンクだけ | FSIQ のページの末尾が CC BY-NC-SA 4.0 |
| 採点と示す値 | 正答数（16 点、領域ごとに 4 点）。平均 100・標準偏差 15 の尺度の値と百分位には換算しないと書く。区間の記載なし | 正答数を、基準の標本の平均と標準偏差で平均 100・標準偏差 15 の尺度に換算する。自前の問題は基準の標本がなく、意図した難しさで換算する。区間は二項分布の標準誤差からの約 95% | 平均 100 にそろえた値。方法、基準の標本、区間の記載なし |
| 信頼性・妥当性の記載 | 他の研究の WAIS-IV の一般因子との相関を引く。信頼性の記載なし | FSIQ のアルファ版の α = 0.85 を引く | 数値の記載なし |
| 注意書き | 研究用の認知課題で、臨床の知能検査ではなく、診断でもないと書く | 臨床の検査ではなく、推定だと書く | 臨床で実施したものではなく、教育と娯楽のためだけだと書く。最初の 1 回だけ有効とも書く |
| 回答と外部への送信 | 採点はブラウザの中だけで、回答は送らず保存しないと書く。アクセスの計測に Cloudflare Web Analytics を使う | 正答はブラウザに送らないと書く（採点はサーバー）。回答の扱い、計測、広告の記載なし | 回答を記録し、匿名で研究に使ったり配ったりすることがあると書く。Google AdSense の広告、Facebook と Disqus の部品を使う |
| 言語 | 9 言語の切り替え | 11 言語の切り替え。語彙の問題は英語だけ | 英語 |

読み方:

- **問題の利用条件**: 2 つのサイトは ICAR をパブリックドメインとしている。これは NORYTHIA が一次資料で確かめた今の利用条件（問題は学術利用に限られ、配布も認められない。「データの候補」の ICAR の行）と食い違う。iqtestopen.com は Open Psychometrics の問題も使っているが、NORYTHIA の確認では、そのデータのページに利用条件の記載はなく、FSIQ は非商用に限られる。NORYTHIA は今の決定（ICAR と Open Psychometrics の問題を使わない）を保つ。
- **示す値**: どのサイトも、項目反応理論や適応型の出題を使うとは書いていない。区間を示すのは iqtestopen.com だけで、正答数の二項分布から求めている。基準の標本の名前を値に添えるサイトはない。NORYTHIA の今の示し方（補正した θ と区間、基準の名前を添えた推定値、算出方法への導線）は変えない。
- **回答の扱い**: 回答を外に送らないと書くのは fixmind.net だけで、それでもアクセスの計測を使っている。NORYTHIA は計測も広告も足さない今の方針を保つ。
- **注意書き**: どのサイトも、臨床の検査ではなく推定や学習のためのものだと書いている。openpsychometrics.org の「最初の 1 回だけ有効」は、NORYTHIA の再受検の注記（「実施条件の規則（#16）」）と同じ考え方にあたる。
- ここから NORYTHIA の設計に足すことは見つからなかった。

## (b) 仮説

現在の設計で置いている仮定です。どれも検証していません。

- **パラメータの転用**: 同じ構造・同じ誤答の種類から作った NORYTHIA の問題は、元の問題の clone の平均に近い難しさと識別力を持つ。
- **当て推量**: 4 択で c = 0.25 に固定した較正の値は、NORYTHIA の描画でもそのまま当てはまる。
- **色の冗長化**: 元の問題の色の規則を塗りと色の組で描いても、課題の難しさは大きく変わらない。色覚の違いによる差も生じない。
- **項目バンクの大きさ**: 64 構造 × MD・PD の 128 問から適応型で 64 問を選べば、補正した θ\* の周辺信頼性は約 0.89 になる（「適応型の出題（#44）」）。どちらの問題を出すかを真の θ で決めた場合の上限（Σ max(I_md, I_pd)、`docs/design/implementation-design.md` の「測定の精度」）には届かない。
- **短縮版の精度**: 適応型の最初の 24 問の短縮版の θ\* の信頼性と偏りは、「適応型の出題（#44）」のシミュレーションの値に近い。シミュレーションは、項目パラメータが正しく、回答が 3PL に従うと仮定しているので、パラメータの転用が外れれば実際の精度は違う。CAT はパラメータの誤差を取り込みやすいので、実際の利得はシミュレーションより小さい見込みが大きい。
- **続きを受けた結果**: 短縮版のあとに間を空けて残りを受けても、通しで 64 問を受けた場合と同じ θ が得られる（疲れ、練習、時間の空き方の影響を確かめていない）。
- **時間制限**: 1 問 30 秒は較正の条件と同じで、NORYTHIA の描画でも同じように働く。
- **反応時間**: 端末と入力の遅延の差が大きいため、MVP の環境では反応時間を採点に使っても精度は上がらない。
- **選択肢の並べ替え**: セッションごとに選択肢の順序を変えれば、位置の偏りは推定に影響しない。
- **出題順**: 適応型の出題では、どの問題を何番目に出すかが回答で決まる。疲れや位置の影響は問題ごとに違いうるが、項目パラメータはその影響がないものとして使っている。
- **基準集団ごとの推定値**: 推定のつながりの仮定（正規分布、年齢と学歴での補正、PIAAC の差・標準偏差の比・年齢による違いの移転など）は、上の「日本の成人を基準にした推定値（#26）」の「仮定」と、「米国の成人を基準にした推定値（#22）」の「日本の成人の基準との違い」にまとめています。

## (c) 開発上の提案

### 目標と道筋

推定 IQ（参考値・日本の成人基準）と推定偏差値（参考値・日本の成人基準）の精度を上げ、IQ テストを目指します（#18）。保証はできません。

- 足りないのは、標準化（日本の成人の標本で NORYTHIA の問題を測った基準）と、妥当性の検証です。「IQ テスト」の呼称は、受け入れ基準を満たすまで使用しない。基準は [呼称の受け入れ基準](../design/iq-readiness.md) に、解禁の作業は #17 にあります。
- 精度を上げる手段は公開データと自動の処理に限り、人によるデータ入力は行いません。
- 下の提案は、この道筋の候補です。

### 提案

- **較正の研究**: 本サービスとは別の研究として、同意を得た回答を集め、R の `mirt` で 2PL と 3PL を当てはめる。NORYTHIA の描画での a・b・c が ds-001 の値とどれだけ違うかを確かめ、適合度チェックと、言語・端末の間の DIF チェックを行い、新しい `dataVersion` として公開する。
- **項目バンクの拡充**: 正答が公開されているため露出が大きい。較正済みの項目を増やし、露出の管理を強める。足す候補の 48 構造（96 問）は作ってあり、較正を待っている（上の「足す図形の問題の候補（#18）」）。
- **標準化**: いま示している基準集団ごとの値は、公開データからの推定で、基準の名前を添えて参考値として示すだけにし、`normed` は `false` のままにする。標本を明示した研究で基準表を作るまで、標準化した値としての表示は行わない。作る場合は、日本の成人の標本で NORYTHIA の問題を受けてもらい、今回の推定のつながり（特に見込み幅と、PIAAC の差が行列推理に移るという仮定）を確かめたうえで、`scale.v1.json` の `norms` の形を見直す。解禁までの二つの道筋と、当面の目標「裏付けのある推定」は [呼称の受け入れ基準](../design/iq-readiness.md) にある。
- **推定値の見直し**: 較正の研究で NORYTHIA の問題のパラメータを推定し直したら、`npm run gen:norms` の前提（ds-001 のパラメータで較正の回答を採点していること）が変わるので、推定のつながりも組み直す。
- **時間の扱い**: タブを閉じたときや `/test` 以外の画面に移ったときに時計が止まる制限を、較正データで影響の大きさを見たうえで見直す。
- **反応時間のモデル**: 較正データがそろった段階で、反応時間を補助情報として使えるかを検討する。
- **他の能力**: Gv、Gwm、Gc（英語）、Gs の課題は、同じ方針（独自の課題、ブラウザ内での処理、暫定の明示）で試験的な課題として足した（#13）。領域を合わせた値は、ノーマルモードで、仮定を置いた合成の参考値として示している（上の「ノーマルモードの合成の仮定（#18）」）。日本語の Gc の課題と、同じ人が複数の課題を受けたデータで裏付けた合成の得点は、`docs/design/implementation-design.md` の「ロードマップ」の「次の候補と、進めるのに要るもの」にある。
- **文献の確認**: 未確認の Schneider & McGrew 2012 の書誌情報を出版社（Guilford Press）のページなどで確認し、確認できたら `/sources` に掲載する。
