# ds-012 の出典とライセンス

## 内容

| ファイル | 内容 |
|---|---|
| `words-responses.csv` | WORDS の 2 つの実験の 230 人（実験 1 が 109 人、実験 2 が 121 人）の、1 人 1 行の 30 語の正誤。行は値の文字列の順に並べ、元の順や id は残していない |
| `words-items.csv` | 30 語の見出しの語、4 つの選択肢（全員に同じ並び）、正解。実験 2 の文面で、実験 2 の出した順に並べた |
| `sample-totals.json` | 標本ごとの人数、語の数、欠測のセルの数、0 として採点した時間切れの数 |
| `gate-record.json` | 抜き出しのゲート（G1〜G4）の値と結果、2 つの元のファイルの大きさと SHA-256、書いたファイルの SHA-256、抜き出しのコードのハッシュ（`codeHash`） |

どれも、元のファイルを置かずに `tools/vocabulary/extract.ts` が元のファイルから書いたもので、手で直していない（下の「作り方」）。置き方は `docs/reference/datasets/README.md` の「再配布できる大きな元ファイルからの抜き出し」による（所有者がモデルの使う値だけを置くと決めたとき。2026-12-15、Q3）。

`words-responses.csv` の列:

| 列 | 意味 |
|---|---|
| `sample` | 1 = 実験 1（30 語を選ぶのに使われた標本）、2 = 実験 2 |
| `Cognizant` ほか 30 列 | 語ごとの正誤。1 = 正しい選択肢を選んだ、0 = ほかの選択肢を選んだか、10 秒の時間切れ。実験 1 の `Interdiction` は空（実験 1 は選択肢が違ったため欠測。下の「作り方」） |

## 出典

- 取得元: OSF のプロジェクト「WORDS」（https://osf.io/mgsdq/ ）の 2 つのファイル。`Exp1_Data_IncludedParticipants.csv`（https://osf.io/download/f2rs9/ ）と `Exp2_Data_IncludedParticipants.csv`（https://osf.io/download/wfvrz/ ）
- 取得日: 2026-12-15（所有者の許可を得て取得）
- 論文: Chen, Hulme, Blott & Rodd (2024), "The Web-based Open-access Reliable Decision on Synonyms (WORDS) English Vocabulary Test", *Journal of Cognition*, 7(1), 64. https://doi.org/10.5334/joc.391 （オープンアクセス、CC BY 4.0）
- 同じ課題の素材は Gorilla の公開の素材（https://app.gorilla.sc/openmaterials/694887 ）にもあり、そこでは CC BY-NC 4.0 と示されている。ここに置いたのは OSF のデータから書いたものだけで、Gorilla の素材は取得していない

書誌情報は 2026-12-15 に Crossref で照合した（著者 Po-Heng Chen、Rachael C. Hulme、Lena M. Blott、Jennifer M. Rodd、7 巻 1 号、論文番号 64、2024 年）。

取得したファイル。大きさと SHA-256 は `tools/vocabulary/rule.ts` の `SOURCE.FILES` に固定してあり、ツールは読む前に確かめる。

| ファイル | 大きさ（バイト） | SHA-256 |
|---|---|---|
| `Exp1_Data_IncludedParticipants.csv` | 3,826,449 | `3800c538d5de3d2bf790f7b877bbce309a37d683ffe3f07adcb4440ead41449f` |
| `Exp2_Data_IncludedParticipants.csv` | 1,471,461 | `57812ff1ff17bc736723db1185765bf5a2dc82382297c79004de944f8e0aed5d` |

2 つの元のファイルは、ここに置いていない。OSF のプロジェクトのほかのファイル（刺激の表、語ごとの値）は、Gc の候補を確かめたときに読んだが、ここには置いていない。

## 作り方

```bash
node tools/vocabulary/extract.ts <2 つの元のファイルを置いたフォルダ>
node tools/vocabulary/extract.ts <同じフォルダ> --check   # 作り直して比べるだけ
```

- 答えの試行は、`display` が `recognition` で `Zone.Type` が `response_button_text` の行、時間切れの試行は、同じ `display` で `Zone.Type` が `timelimit_screen` の行。どの人のどの語も、このどちらかをちょうど 1 つ持つ（G1）。
- 正誤は元の `Correct` の値。時間切れは 0。
- 30 語は実験 2 の注意の確かめの 5 語（Big、Small、Sad、Woman、Begin）を除いたもので、実験 2 の出した順に並べた（`tools/vocabulary/rule.ts` の `ITEMS.TARGETS`）。実験 1 のほかの語（選ばれなかった語と、あいまいさの高い語）は置いていない。
- `Interdiction` は、実験 1 と 2 で選択肢が違う（実験 1 は Sanction、実験 2 は Ban が正解）。実験 1 の答えは違う問題への答えなので、空にした。ほかの 29 語は、2 つの実験で 4 つの選択肢とその並びが同じ（G3）。
- 行は値の文字列の順に並べた。元の id、試行の番号、画面と区域の名前、反応時間、答えの文字列、試行の順は置いていない。

ゲート（`tools/vocabulary/rule.ts` の `GATES` と `DATASET`）。2026-12-15 の実行では、すべて満たした。

| id | 条件 | 結果 |
|---|---|---|
| G1 | 人数が 109 と 121。どの人も、30 語（実験 2 は注意の確かめの 5 語も）のそれぞれに、答えか時間切れの行をちょうど 1 つ持つ | 109、121、外れ 0 |
| G2 | 実験 1 のあいまいさの低い語の試行と時間切れ、実験 2 の試行と時間切れの数が論文の値 | 5,559 と 53、4,235 と 36 |
| G3 | 語ごとの選択肢の並びが 1 つ。2 つの実験で、`Interdiction` だけが違う。実験 2 の正解が選択肢のどれか | 外れなし |
| G4 | 実験 2 の 30 語の KR-20 を小数 2 桁に丸めた値が論文の 0.82 | 0.82 |

2026-12-15 に、手元の元のファイルで `--check` を実行し、置いた 4 つのファイルと一致することを確かめた。CI は元のファイルを持たないので、`tools/vocabulary/dataset.ts` がファイルの形、人数、ファイルどうしの一致、ゲートの記録の出力のハッシュと `codeHash` だけを確かめる。

## 元のファイルの形

コンマ区切り、引用符つきの CSV（UTF-8）。1 行が Gorilla の 1 つの区域の記録で、列は先頭の番号、`Participant.Private.ID`、`Trial.Number`、`Screen.Number`、`Screen.Name`、`Zone.Name`、`Zone.Type`、`Reaction.Time`、`Response`、`Attempt`、`Correct`、`Incorrect`、`Timed.Out`、`display`、`text1`（見出しの語）、`option1`〜`option4`、`metadata`。実験 1 はほかに `Ambiguity`、実験 2 は `answer`（正解）を持つ。年齢、性別などの人ごとの属性の列はない（論文の著者は別のファイルに持つが、取得していない）。

## 標本と手続き

論文の方法の記述による（詳しくは `docs/reference/research-notes.md` の「語彙の課題のパラメータ推定（#13）」の「元の手順の確認」）。

- どちらの実験も、Prolific で集めた英国の成人で、英国英語を第一言語とする人（実験 1 は 18〜69 歳、実験 2 は 18〜79 歳を年齢層ごとに集め、単一言語の人に限った）。読みと言語の障害、軽度認知障害と認知症のある人は除いた。
- 1 問の制限は 10 秒で、時間切れは誤りとして数えた。実験 1 は試行の順を人ごとに無作為にし、実験 2 は全員に同じ順で出した。選択肢の並びは全員で同じ。
- 実験 1 は 114 人から 5 人を除いて 109 人、実験 2 は 121 人。

## クレジットと変更

CC BY 4.0 が求める表示として、次を添える。

```
Data from: Chen, P.-H., Hulme, R. C., Blott, L. M., & Rodd, J. M. (2024). The Web-based Open-access Reliable Decision on Synonyms (WORDS) English Vocabulary Test. Journal of Cognition, 7(1), 64. https://doi.org/10.5334/joc.391. OSF project https://osf.io/mgsdq/. Licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Changes: the trial files are not included; from them, the per-person correctness of the 30 scored items (timeouts scored as incorrect; the experiment 1 responses to Interdiction left empty), the items with their options and answers, and sample totals were computed with tools/vocabulary/extract.ts; ids, trial numbers, reaction times, response strings and trial order were dropped.
```

## 個人の情報の確認

### 列の一覧

人ごとの行は `words-responses.csv` だけで、列は `sample` と 30 語の正誤がすべて（上の「内容」の表）。ほかのファイルは、語の文面と標本ごとの集計だけを持つ。

### 確認の結果

2026-12-15 に、置いたファイルと元のファイルで確かめた。

- 置いたファイルにあるのは、標本の番号、30 語の正誤、語の文面、標本ごとの数だけ。名前、メールアドレス、自由記述、id、日時、反応時間、端末の列はない。
- 元のファイルにも、年齢、性別、学歴などの人ごとの属性はない。あるのは Gorilla の参加者の id（研究ごとに振られる番号）、試行ごとの反応時間と答えで、名簿と結び付けられるのは元の研究の実施者と Prolific だけである。
- 30 語の正誤の組は、元のファイルから求め直せば、多くの人で元の行と結び付く。結び付けて分かるのは、上の番号と試行ごとの反応時間だけで、どれも取得元で CC BY 4.0 として公開されている。置かない属性を元のファイルが持たないので、`docs/reference/datasets/README.md` の「置かない属性があるときの抜き出し」は当たらず、一意に結び付けられる割合は測っていない。
- **所有者の決定**（Q3、2026-12-15）: 推定に要る 30 語の正誤の行列だけを置き、id、時刻、反応時間、試行の順は置かない。

### 同意または倫理審査の根拠

論文の倫理の記述に、UCL Research Ethics Committee の承認（EP/2017/009）を受けたこと、実験 1 の参加者が同意の書式で参加を確かめたことが書かれている。データは取得元で CC BY 4.0 として公開されている。

## 使い方の注意

- 英語の語彙の課題の項目パラメータと基準を NORYTHIA が推定し直すために使う（#13）。方法と条件は `docs/reference/research-notes.md` の「語彙の課題のパラメータ推定（#13）」に、値を求める前に決めた。
- 実験 1 は 30 語を選ぶのに使われた標本なので、30 語の当てはまりは実験 1 で良く見える方向に偏る。
- 得点は元の研究の手続き（監督のないオンラインの実施、Gorilla の画面）での値で、NORYTHIA の画面での値ではない。
- 標本は英国英語を第一言語とする英国のオンラインパネルの成人で、英国の成人全体の代表ではない。英語を第一言語としない人の得点の解釈には使えない。
- 30 語の文面は論文と OSF で公開されている。正答はアプリでも公開される前提で扱う。
- 元のファイルから個々の参加者を調べようとしない。参加者ごとの値を画面や資料に載せない。

## ライセンス（原文のまま）

取得元の OSF のプロジェクトに示されたライセンスの名前（2026-12-15 に確認）。

```
CC-By Attribution 4.0 International
```

CC BY 4.0（https://creativecommons.org/licenses/by/4.0/ ）は、表示を条件に、複製、改変、再配布を許す（ライセンスの第 2 条 a 項）。そのため、元のファイルから作った抜き出しと集計を置ける。表示は上の「クレジットと変更」に書いた。このディレクトリのファイルは MIT ではなく、CC BY 4.0 のまま扱う。
