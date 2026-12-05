# ds-009 の出典とライセンス

## 内容

| ファイル | 内容 |
|---|---|
| `symspan-trials.csv` | RODBUK のデータセット（ds-002 と同じもの）の生データの書庫 `Data_raw_Online-Lab.zip` にある、Symmetry Span（対称スパン課題）の 3 つの生データ（オンライン 1 回と実験室 2 回）から、本番の試行ごとに 1 行を抜き出したもの。11,773 行（オンライン 6,793、実験室 1 回目 2,496、2 回目 2,484） |

元の書庫は大きいため置いていない。抜き出しは `tools/symmetry-span/extract.ts` が元の書庫から書いたもので、手で直していない（下の「作り方」）。置き方は `docs/reference/datasets/README.md` の「再配布できる大きな元ファイルからの抜き出し」による。

列:

| 列 | 意味 |
|---|---|
| `session` | `online`、`L1`、`L2`（元のファイル。オンライン、実験室の 1 回目、2 回目） |
| `subjectid` | 元のファイルの参加者の番号（オンラインは `subjectid`、実験室は `subject` の列）。元のまま |
| `trial` | その人のその実施での本番の試行の順番（1 から） |
| `setSize` | セットの大きさ（`currentsetsize`、2〜5） |
| `scoreCumulative` | 正しい位置で思い出した四角の数。試行の終わりの行（`square_feedback`）の `totalcorrectsquares` の、同じ回の 1 つ前の終わりの行（なければ 0）からの差 |
| `scoreEvents` | 同じ数を、提示（`show_square`）と再生（`recall_square`）の行から作り直したもの |
| `judgmentsCorrect` | その試行の対称の判断（`solve_symmetry`）のうち正しかった数 |
| `judgmentsLate` | その試行で、制限時間までに判断しなかった数（`show_symmetry` の応答が `0` の行） |
| `deadlineMs` | その回の判断の制限時間（`symmetrytimeout`、ms。元の文字のまま） |

## 出典

- 取得元: Jagiellonian University の RODBUK（Dataverse）、データセット「Working memory (capacity) behavioral tasks in online and laboratory settings: data from SymSPAN and OSPAN tasks」、https://doi.org/10.57903/UJ/JXOPW3 （版 1.1、2025-07-29T05:17:17Z 公開）
- 取得したファイル: `Data_raw_Online-Lab.zip`（Dataverse のファイルの id 33560）。取得日 2026-12-04
- 書庫の大きさ: 104,064,821 バイト
- 書庫の MD5: `fdead33d945e4d6ea26946f411c42fbb`（取得元の記録の値と一致）
- 書庫の SHA-256: `9d1f5e80ad118c157b6eee506cafb9586f953d56ed71a0a0982bf2af1652d0fa`
- 論文: Wereszczyński, M., Chwiłka, P., Smołka, E., Ilczuk, E., Öner, S., & Barzykowski, K. (2025). Data from SymSPAN and OSPAN working memory capacity tasks in online and laboratory settings. *Data in Brief*, 62, 111923. https://doi.org/10.1016/j.dib.2025.111923 （CC BY 4.0 の公開の論文。書誌情報の確認は ds-002 の `NOTICE.md` と `docs/reference/research-notes.md` の「文献の確認記録」）
- データセット: *Working memory (capacity) behavioral tasks in online and laboratory settings: data from SymSPAN and OSPAN tasks*（版 1.1）、RODBUK、https://doi.org/10.57903/UJ/JXOPW3 。DataCite の記録（`https://api.datacite.org/dois/10.57903/UJ/JXOPW3`、2026-12-04）で題名、作成者 6 名、公開者（Jagiellonian University in Kraków）、年（2025）、版（1.1）、ライセンスを照合し、一致

読んだのは、書庫の 12 のファイルのうち次の 3 つだけ（どれも 1 枚のシート「Inquisit Data」）。大きさと SHA-256 は `tools/symmetry-span/rule.ts` の `SOURCE.MEMBERS` に固定してあり、ツールは読む前に確かめる。

| ファイル（書庫の中の名前） | 大きさ（バイト） | SHA-256 |
|---|---|---|
| `data in brief_raw data/ONLINE_SYMSPAN_raw.xlsx` | 20,230,309 | `37329a361dea257ffb7adee0292518165f58dc24e2c0959f333ef17de5263c04` |
| `data in brief_raw data/L1_SYMSPAN_raw.xlsx` | 8,970,245 | `7eb591f18215c6af632de6480c39c41db084435bdd47d4c4da6963f17ec31082` |
| `data in brief_raw data/L2_SYMSPAN_raw.xlsx` | 8,924,865 | `5b01dc99aec28f197a41e0c496e131217c12bca05237e042f2d70c784c4e91ca` |

ほかの 9 つ（Operation Span の生データ 3 つ、両課題の Inquisit の集計 6 つ）は読んでいない。

## 作り方

```bash
node tools/symmetry-span/extract.ts <Data_raw_Online-Lab.zip のパス>          # 書き出す
node tools/symmetry-span/extract.ts <Data_raw_Online-Lab.zip のパス> --check  # 作り直して、置いたファイルとバイト単位で比べる
```

- ツールは、書庫の大きさ、MD5、SHA-256 と、3 つのファイルの大きさと SHA-256 を確かめてから読む。書庫は展開せず、メモリの上で中のファイルを読み、シートは展開しながら行ごとに読む（`tools/norms/xlsx.ts` の zip の読み取りを使う）。
- 見出しの行は、オンラインは 31 列、実験室は 37 列（id の列名が `subject` で、n-back の 6 列が加わる）で、ツールに固定した名前と順番にちょうど一致しなければ止める。
- 1 回の実施（「回」）は、同じ id と同じ `group` の値が続く行のまとまりとした。`scoreCumulative` は回ごとに 0 から数え直し、`trial` は同じ id の回をまたいで続けて数える。
- `scoreEvents` は、試行の中の `show_square` の行の四角（`R1C1` の形）を提示の順に並べ、`recall_square` の応答を、最後の `clear`（盤を消す）の後から `exit`（再生の終わり）の前まで並べて、位置ごとに比べた数。`_` は飛ばした位置で、その位置を占め、点にならない。k 番目より後の応答は数えない。本番の再生にこれら以外の応答があれば止める。
- 練習の対称の判断（`PracSymmetry` の `prac_show_symmetry`）の反応時間がちょうど 15 ある回では、その平均 + 2.5 × 標準偏差（n − 1）が、その回の `symmetrytimeout` と 1e-6 ms の内で一致することを確かめ、外れれば止める。2026-12-04 の実行で、本番のある回のうち、オンライン 566、実験室の 1 回目 208、2 回目 207 で一致した。確かめられなかったのは、オンラインの id 321（練習の判断の行が 1 つだけ）と、id のない断片の 1 回（下の「元のファイルの形」）の 2 回だけ。
- ツールは統計量を計算しない。書くのは試行ごとの値だけ。
- 出力は CSV（引用符なし。どの値にもコンマ、引用符、改行がないことを確かめる）、UTF-8、改行は LF。行は回ごとの順ではなく、元のファイルの順に、id ごとにまとめて並ぶ（オンライン、L1、L2 の順）。
- 2026-12-04 に、上の 2 つのコマンドを取得した書庫に対して実行し、置いたファイル（SHA-256 `8d38e03a0b285214b412e26fd129c201c60f3006e902dd852d218c724760adcf`、`tools/symmetry-span/rule.ts` の `DATASET.SHA256`）と一致することを確かめた。CI は書庫を持たないので、このファイルの SHA-256 と形（入力の確認 H1）だけを確かめる。

**残した列と除いた列**

- 残したのは、上の 9 列を作るのに要る値だけ。元の列からは `subjectid`（`subject`）、`blockcode`、`trialcode`、`response`、`correct`、`latency`（練習の反応時間の確認にだけ使い、書かない）、`currentsetsize`、`list.TestSquareList.nextvalue`、`symmetrytimeout`、`totalcorrectsquares`、`group`（回の区切りにだけ使い、書かない）を読んだ。
- 除いたのは、日時（`date`、`time`）、端末（`computer.platform`）、Inquisit の版（`build`）、実験室の n-back の条件と気分・疲れの評定（6 列）、そのほかの Inquisit の集計の列。分析に要らず、人に関わる情報を減らすため。
- 練習の試行、説明の画面、反応時間、提示された四角とパターンの画像名は書いていない。

## 元のファイルの形

ファイルの形と、選び方に要る人数だけを確かめた（得点の度数、合計、平均は数えていない）。

- Inquisit の版の記録（`build`）は 6.6.1 と 6.6.3。論文の仕様の表は Inquisit Web 7.1、参考文献は Inquisit Web 6 と書いていて、ファイルと合わない。
- 本番のブロック（`TestBoth`）は、どの完全な実施でも 12 試行で、セットの大きさの順は 2、2、2、3、3、3、4、4、4、5、5、5（3 つのファイルのすべての id で同じ）。各試行は、パターンの判断と四角の提示を k 回交互に行い、再生と終わりの行（2,500 ms）が続く。四角の提示はどの行も 650 ms。
- 1 試行の中で同じ四角が 2 回提示されることはない。再生では同じ四角を 2 回選べる（そうした試行がある）。再生には、飛ばす応答 `_` と、盤を消す `clear` もある。
- 判断が遅れた行は `show_symmetry` の応答が `0` で、反応時間は制限時間を切り上げた値かその 1 少ない値になり、判断の画面（`solve_symmetry`）の行はない。
- オンラインの id は 565 通りで、そのうち 1 つは表計算の誤りの値 `#N/A` である。`#N/A` の行は 8 つの別の回（`group` の値が違う）からなり、1 つは本番の 12 試行がそろう回、1 つは本番の終わりの行 1 つだけ、残りは練習の途中までの回。合わせて本番の行は 13 になる。
- id 553 には、日付の違う 2 つの完全な回があり、本番の行は 24 になる。
- 本番の行がちょうど 12 試行（3 回ずつ）なのは、オンラインで 563 の id、実験室の 1 回目で 208、2 回目で 207。
- 論文はオンラインの標本を 566 人とする。オンラインのファイルの数字の id は 564 で、ds-002 の要約のファイルの 566 の id のうち 2 つ（53 と 588）は、このファイルにその id の行がない。`#N/A` の回のどれかがこの 2 人のものかどうかは、ファイルからは分からない。
- 実験室の 2 回目の id 168 には、練習の途中で終わった回（応答 `Ctrl+'Q'`）と、その後の完全な回がある。制限時間は後の回の練習から求めた値と一致した。
- 実験室のファイルの日付は 2024-01-23 から始まり、論文の実験室の期間（2024-02-23 から 2024-06-03）より早い。
- 表示されたパターンは Inquisit のスクリプトの画像で、ここには入っていない。NORYTHIA はこの画像を使わない。

## 標本と手続き

論文の本文による（NORYTHIA の言葉で要約した。箇所は `docs/reference/research-notes.md` の「対称スパン課題のパラメータ推定（#13）」）。

- オンラインの標本は 566 人（女性 406、男性 138、「その他」13、答えなかった人 9）。年齢は 18〜40 歳（平均 22.01、標準偏差 3.72）。Facebook、大学の告知、ちらしで集めた。オンラインの実施は 2023-05-05 から 2023-12-06。
- オンラインの得点（2 つの複合スパン課題の z 得点の平均）で 3 つの群に分け、各群から無作為に選んで実験室に招いた。招いた 226 人のうち 207 人が実験室の 2 回をどちらも終えた。実験室の 2 回は 1 週間の間をあけ、それぞれ課題の前に 1-back か 3-back の課題を行った（2 回で入れ替える）。課題の版はオンラインと実験室で同じ。
- 課題は、4 × 4 の格子の赤い四角の位置を順番どおりに覚えながら、8 × 8 の白黒のパターンが左右対称かを判断する。セットの大きさは 2〜5、本番は 12 試行。練習は、四角だけ 4 試行（大きさ 2 と 3）、判断だけ 15 回、両方 3 試行（大きさ 2）。判断の制限時間は、判断の練習の反応時間の平均 + 2.5 × 標準偏差で、遅れた判断は誤りとして記録する。
- 謝礼は 100 PLN。
- オンラインの後で実施の条件を尋ね、条件が良いと答えなかった 6 人は実験室の候補にしなかった（論文による）。ds-002 の要約のファイルの条件の列（`ONLINE_SURVEY_testing_context`）は 2 つの区分だけで、この 6 人を見分けられない。

## 使い方の注意

- 対称スパン課題の項目パラメータを NORYTHIA が推定し直すために使う（#13）。方法と条件は `docs/reference/research-notes.md` の「対称スパン課題のパラメータ推定（#13）」に、値を求める前に決めた。
- **選び方**: 較正にはオンライン（`session` が `online`）だけを使う。セットの大きさ 2〜5 を 3 試行ずつ、ちょうど 12 試行の id だけを使い、42 の判断のうち 36 以上が正しい（遅れた判断は誤り）id だけを残す。これで残るのはオンラインで 534 人（563 から 29 を除く）、実験室の 1 回目で 199（208 から 9）、2 回目で 190（207 から 17）。`#N/A`（13 試行）と 553（24 試行）は試行の数で除く。実験室の 2 回は、報告だけの再検査の確認に、同じ規則で使う。
- 得点は元の研究の手続き（Inquisit のパターン、監督のないオンラインの実施）の値で、NORYTHIA の画面での値ではない。
- 標本は自分で応募したポーランドの 18〜40 歳で、多くが女性。ポーランドの若い成人全体の代表ではない。
- id は ds-002 の要約のファイルの id の列（`ID LAB`）と同じ番号で、そこには年齢と性別がある。2 つを結び付けて個々の参加者を調べようとしない。参加者ごとの値を画面や資料に載せない。

## 個人の情報の確認

### 列の一覧

`symspan-trials.csv` の 9 列がすべて（上の「列」の表）。人ごとの属性の列はない。

### 確認の結果

2026-12-04 に、置いたファイルと、抜き出しの元にした列について確かめた。

- 置いたファイルにあるのは、id、試行の番号、セットの大きさ、2 つの得点、判断の 2 つの数、制限時間だけ。名前、メールアドレス、自由記述、年齢、性別、日時、所要時間、端末、IP アドレスの列はない。日時、端末、Inquisit の版の列と、実験室の気分・疲れの評定は、抜き出しで除いた。
- id は元の研究で振られた番号（`#N/A` は表計算の誤りの値）で、名前や外部のサービスの ID の形ではない。
- ds-002 の要約のファイル（同じ取得元、CC0 1.0）には同じ id で年齢と性別がある。2 つを結び付けても、分かるのは年齢、性別と課題の値で、名簿と結び付けられるのは元の研究の実施者だけである。どちらも取得元で公開されている。
- 制限時間（ms）は人ごとに違う値だが、練習の反応時間から計算した値で、これだけから人をたどることはできない。

### 同意または倫理審査の根拠

論文の倫理の節に、大学の研究倫理委員会の承認（番号 KE/39_2021）を受け、参加の前に書面で同意を得て、参加者はいつでも参加をやめられると知らされていた、とある。データは取得元で CC0 1.0 として公開されている。

## ライセンス

CC0 1.0 Universal（パブリックドメイン相当）。取得元のデータセットの記録（2026-12-04 にファイルを取得したときの Dataverse の記録。SPDX の識別子 `CC0-1.0`）による。CC0 は複製、改変、再配布を条件なしに許すので、行単位の抜き出しを置ける。

- 取得元の記録のライセンスの表示（DataCite の記録の `rightsList`、2026-12-04 に確認）: `Creative Commons Zero v1.0 Universal`（`https://creativecommons.org/publicdomain/zero/1.0/legalcode`、SPDX の識別子 `cc0-1.0`）。Dataverse の記録の表示は `CC0 1.0`。
- CC0 1.0 の法的な文書の全文（https://creativecommons.org/publicdomain/zero/1.0/legalcode.txt 、2026-12-04 に取得）は、この節の末尾に原文のまま写す。
- CC0 は表示を求めないが、出典を明らかにするためにこの記録を残す。

```text
Creative Commons Legal Code

CC0 1.0 Universal

    CREATIVE COMMONS CORPORATION IS NOT A LAW FIRM AND DOES NOT PROVIDE
    LEGAL SERVICES. DISTRIBUTION OF THIS DOCUMENT DOES NOT CREATE AN
    ATTORNEY-CLIENT RELATIONSHIP. CREATIVE COMMONS PROVIDES THIS
    INFORMATION ON AN "AS-IS" BASIS. CREATIVE COMMONS MAKES NO WARRANTIES
    REGARDING THE USE OF THIS DOCUMENT OR THE INFORMATION OR WORKS
    PROVIDED HEREUNDER, AND DISCLAIMS LIABILITY FOR DAMAGES RESULTING FROM
    THE USE OF THIS DOCUMENT OR THE INFORMATION OR WORKS PROVIDED
    HEREUNDER.

Statement of Purpose

The laws of most jurisdictions throughout the world automatically confer
exclusive Copyright and Related Rights (defined below) upon the creator
and subsequent owner(s) (each and all, an "owner") of an original work of
authorship and/or a database (each, a "Work").

Certain owners wish to permanently relinquish those rights to a Work for
the purpose of contributing to a commons of creative, cultural and
scientific works ("Commons") that the public can reliably and without fear
of later claims of infringement build upon, modify, incorporate in other
works, reuse and redistribute as freely as possible in any form whatsoever
and for any purposes, including without limitation commercial purposes.
These owners may contribute to the Commons to promote the ideal of a free
culture and the further production of creative, cultural and scientific
works, or to gain reputation or greater distribution for their Work in
part through the use and efforts of others.

For these and/or other purposes and motivations, and without any
expectation of additional consideration or compensation, the person
associating CC0 with a Work (the "Affirmer"), to the extent that he or she
is an owner of Copyright and Related Rights in the Work, voluntarily
elects to apply CC0 to the Work and publicly distribute the Work under its
terms, with knowledge of his or her Copyright and Related Rights in the
Work and the meaning and intended legal effect of CC0 on those rights.

1. Copyright and Related Rights. A Work made available under CC0 may be
protected by copyright and related or neighboring rights ("Copyright and
Related Rights"). Copyright and Related Rights include, but are not
limited to, the following:

  i. the right to reproduce, adapt, distribute, perform, display,
     communicate, and translate a Work;
 ii. moral rights retained by the original author(s) and/or performer(s);
iii. publicity and privacy rights pertaining to a person's image or
     likeness depicted in a Work;
 iv. rights protecting against unfair competition in regards to a Work,
     subject to the limitations in paragraph 4(a), below;
  v. rights protecting the extraction, dissemination, use and reuse of data
     in a Work;
 vi. database rights (such as those arising under Directive 96/9/EC of the
     European Parliament and of the Council of 11 March 1996 on the legal
     protection of databases, and under any national implementation
     thereof, including any amended or successor version of such
     directive); and
vii. other similar, equivalent or corresponding rights throughout the
     world based on applicable law or treaty, and any national
     implementations thereof.

2. Waiver. To the greatest extent permitted by, but not in contravention
of, applicable law, Affirmer hereby overtly, fully, permanently,
irrevocably and unconditionally waives, abandons, and surrenders all of
Affirmer's Copyright and Related Rights and associated claims and causes
of action, whether now known or unknown (including existing as well as
future claims and causes of action), in the Work (i) in all territories
worldwide, (ii) for the maximum duration provided by applicable law or
treaty (including future time extensions), (iii) in any current or future
medium and for any number of copies, and (iv) for any purpose whatsoever,
including without limitation commercial, advertising or promotional
purposes (the "Waiver"). Affirmer makes the Waiver for the benefit of each
member of the public at large and to the detriment of Affirmer's heirs and
successors, fully intending that such Waiver shall not be subject to
revocation, rescission, cancellation, termination, or any other legal or
equitable action to disrupt the quiet enjoyment of the Work by the public
as contemplated by Affirmer's express Statement of Purpose.

3. Public License Fallback. Should any part of the Waiver for any reason
be judged legally invalid or ineffective under applicable law, then the
Waiver shall be preserved to the maximum extent permitted taking into
account Affirmer's express Statement of Purpose. In addition, to the
extent the Waiver is so judged Affirmer hereby grants to each affected
person a royalty-free, non transferable, non sublicensable, non exclusive,
irrevocable and unconditional license to exercise Affirmer's Copyright and
Related Rights in the Work (i) in all territories worldwide, (ii) for the
maximum duration provided by applicable law or treaty (including future
time extensions), (iii) in any current or future medium and for any number
of copies, and (iv) for any purpose whatsoever, including without
limitation commercial, advertising or promotional purposes (the
"License"). The License shall be deemed effective as of the date CC0 was
applied by Affirmer to the Work. Should any part of the License for any
reason be judged legally invalid or ineffective under applicable law, such
partial invalidity or ineffectiveness shall not invalidate the remainder
of the License, and in such case Affirmer hereby affirms that he or she
will not (i) exercise any of his or her remaining Copyright and Related
Rights in the Work or (ii) assert any associated claims and causes of
action with respect to the Work, in either case contrary to Affirmer's
express Statement of Purpose.

4. Limitations and Disclaimers.

 a. No trademark or patent rights held by Affirmer are waived, abandoned,
    surrendered, licensed or otherwise affected by this document.
 b. Affirmer offers the Work as-is and makes no representations or
    warranties of any kind concerning the Work, express, implied,
    statutory or otherwise, including without limitation warranties of
    title, merchantability, fitness for a particular purpose, non
    infringement, or the absence of latent or other defects, accuracy, or
    the present or absence of errors, whether or not discoverable, all to
    the greatest extent permissible under applicable law.
 c. Affirmer disclaims responsibility for clearing rights of other persons
    that may apply to the Work or any use thereof, including without
    limitation any person's Copyright and Related Rights in the Work.
    Further, Affirmer disclaims responsibility for obtaining any necessary
    consents, permissions or other rights required for any use of the
    Work.
 d. Affirmer understands and acknowledges that Creative Commons is not a
    party to this document and has no duty or obligation with respect to
    this CC0 or use of the Work.
```
