# ds-002 の出典とライセンス

## 内容

| ファイル | 内容 |
|---|---|
| `Data_Base_WMC_Lab-Online.xlsx` | 作業記憶の 2 課題（Symmetry Span・Operation Span）の参加者ごとの集計（年齢、性別、各課題の得点と誤りの数、実施の場所など）。オンライン実施と実験室での実施 |
| `00_readme.docx` | 取得元に付いていた説明（列の意味、課題の出典、ファイル構成） |

ファイルは取得したまま変更していない（MD5: `Data_Base_WMC_Lab-Online.xlsx` は `3e69cbd8330404a8b0153f5027faf6a3`、`00_readme.docx` は `307e10f9611c012a0456b4adbd635e42`。取得元の記録と一致）。

生データ（`Data_raw_Online-Lab.zip`、約 104 MB）は大きいため保存していない。必要なら下の取得元から入手する。

## 出典

- 取得元: Jagiellonian University の RODBUK（Dataverse）、データセット「Working memory (capacity) behavioral tasks in online and laboratory settings: data from SymSPAN and OSPAN tasks」、https://doi.org/10.57903/UJ/JXOPW3 （版 1.1、2025-07-29 公開）
- 取得日: 2026-11-30
- 論文: Wereszczyński, M., Chwiłka, P., Smołka, E., Ilczuk, E., Öner, S., & Barzykowski, K. (2025). Data from SymSPAN and OSPAN working memory capacity tasks in online and laboratory settings. *Data in Brief*, 62, 111923. https://doi.org/10.1016/j.dib.2025.111923 （2026-11-30 に Crossref で書誌情報を確認）

## 標本と課題

- 566 人がオンラインで実施し、作業記憶の低・中・高から選んだ一部が、1 週間の間隔で 2 回、実験室でも実施した（論文より）。所属機関はポーランドのヤギェウォ大学。
- 課題は Millisecond 社の Inquisit 用の Symmetry Span と Operation Span（説明ファイルより）。NORYTHIA は課題の手順を参考に自前で実装し、Inquisit のスクリプトは使わない。

## 使い方の注意

- 作業記憶（Gwm）を測る課題を足すとき（#13）の、課題の設計と得点の分布の参考に使う。
- 生データの書庫から抜き出した対称スパン課題の試行ごとの値は ds-009 にある。ds-002 の id の列（`ID LAB`）は、ds-009 の `subjectid` と同じ番号で、オンラインと実験室の 2 回のどれにも共通である（2026-12-04 に、列の名前と id の集合だけで確かめた）。
- 対称スパン課題（#13）では、報告だけの確認に次の列を読む。オンラインの OSPAN の部分得点（`ONLINE_OSPAN_totalcorrectletters`）との相関と、ds-009 の 12 試行の合計とオンラインの `ONLINE_SYMSPAN_totalcorrectsquares` の一致。どちらも条件の判定とデータのファイルには関わらない（`docs/reference/research-notes.md` の「対称スパン課題のパラメータ推定（#13）」）。
- 標本はポーランドの成人で、日本の成人を代表しない。

## ライセンス

CC0 1.0 Universal（パブリックドメイン相当。取得元のデータセットの記載、2026-11-30 確認）。https://creativecommons.org/publicdomain/zero/1.0/

CC0 は表示を求めないが、出典を明らかにするためにこの記録を残す。
