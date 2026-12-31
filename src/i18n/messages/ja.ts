/**
 * Japanese catalog. This file is the source of the `MessageKey` type; `en.ts`
 * must provide the same keys with the same `{placeholder}` names.
 *
 * Wording rules: the terms checked in `../claims.ts` may appear only under
 * `norm.*`, `method.norms*` and `disclaimer.*` (see `isEstimateKey`), negated
 * or as a labelled estimate. `method.*` text never contains a literal number;
 * every value comes from a placeholder filled from the loaded data.
 */
export const ja = {
  "app.name": "NORYTHIA",
  "app.tagline": "思考のかたちを、誠実に測る。",
  "app.documentTitle": "{page} | NORYTHIA",
  "app.skipToContent": "本文へ移動",
  "app.loading": "読み込んでいます。",

  "common.continue": "次へ",
  "common.cancel": "キャンセル",
  "common.backToTop": "トップへ戻る",
  "common.deleteData": "保存データを削除",
  "common.deleteConfirm.title": "保存データを削除しますか",
  "common.deleteConfirm.body":
    "このブラウザに保存されている NORYTHIA の進行状況、結果、完了日の記録をすべて削除します。この操作は取り消せません。",
  "common.deleteConfirm.body.contributed":
    "このブラウザに保存されている NORYTHIA の進行状況、結果、完了日の記録をすべて削除します。提供した回答を消すための番号もなくなります。提供した回答も消したいときは、先に「提供した回答を消す」を押してください。この操作は取り消せません。",
  "common.deleteConfirm.confirm": "削除する",
  "common.deleted": "保存データを削除しました。",
  "common.newTab": "（新しいタブで開きます）",

  "header.home": "NORYTHIA トップ",
  "header.locale.label": "表示言語",
  "header.locale.ja": "日本語",
  "header.locale.en": "English",
  "header.locale.failed": "表示言語を切り替えられませんでした。通信状況を確認して、再読み込みしてください。",

  "footer.label": "サイト情報",
  "footer.more": "くわしく",
  "footer.guide": "はかる力の説明",
  "footer.tasks": "課題をひとつずつ受ける",
  "footer.about": "測定について",
  "footer.sources": "参照資料と測定方法",
  "footer.privacy": "プライバシーと利用条件",
  "footer.version": "版 {version}",

  "disclaimer.main": "公開データから推定した参考値を示します。標準化した IQ テストではなく、医療・臨床上の診断に使えるものではありません。",
  "disclaimer.estimate":
    "推定 IQ（参考値）は、基準の名前を添えて示す推定値で、公開データをつなげて求めたものです。保証はありません。知能検査で測った値ではなく、医療・臨床上の診断に使えるものでもありません。",

  "notice.sessionDiscarded":
    "保存されていた進行状況は、問題データの更新などにより使えなくなったため削除しました。",
  "notice.resultExpired":
    "結果の保存期間を過ぎていたため、結果を削除しました。残りの問題を続けることはできません。",

  "form.standard.name": "詳細版",
  "form.short.name": "通常版",
  "task.form.taken": "受けた版: {version}",
  "task.start.short": "本番が短いぶん、結果の区間は詳細版より広くなります。",

  "top.start": "詳細版で始める",
  "top.startShort": "通常版で始める",
  "top.form.note": "{version}: 全 {count} 問、回答時間は最大 {maxMinutes} 分",
  "top.form.compare":
    "通常版は、詳細版と同じ選び方の最初の部分で終えます。問題数が少ないため、結果の区間は詳細版より広くなります。終了後に残りを続けて、詳細版の結果にできます。",
  "top.about": "測定について",
  "std.header.start": "はじめる",
  "std.hero.title": "推定IQテスト",
  "std.hero.catch": "パズルのような問題で、考える力をはかってみよう。",
  "std.hero.meta": "{count} つの課題・約 {minutes} 分",
  "std.hero.continue": "続きから",
  "std.hero.result": "結果を見る",
  "std.hero.busy": "受けている途中の課題があります。続けるか、やめてから始めてください。",
  "std.point.quick.title": "すぐに結果",
  "std.point.quick.body": "終わったら、その場で結果が出ます。",
  "std.point.private.title": "答えは送られない",
  "std.point.private.body": "答えも結果も、このブラウザの中だけで扱います。",
  "std.point.private.title.optional": "送るかは自分で選べる",
  "std.point.private.body.optional": "何も選ばなければ、答えも結果もこのブラウザの中だけで扱います。",
  "std.point.free.title": "登録はいらない",
  "std.point.free.body": "名前もメールアドレスもいりません。",
  "std.tasks.heading": "こんな課題に挑戦します",
  "std.tasks.modes": "ノーマルモードでは全部、シンプルモードでは 1 番だけを受けます。",
  "std.task.matrix": "図形のきまりを見つける",
  "std.task.symmetrySpan": "場所をおぼえながら、形を見くらべる",
  "std.task.mentalRotation": "頭の中で形を回す",
  "std.task.symbolCoding": "記号と数字をすばやく合わせる",
  "std.task.vocabulary": "英語の単語の意味をえらぶ",
  "std.steps.heading": "すすみかた",
  "std.step.start.title": "はじめる",
  "std.step.start.body": "モードをえらんで始めます。",
  "std.step.tasks.title": "課題に答える",
  "std.step.tasks.body": "画面の案内にそって、順番に答えます。",
  "std.step.result.title": "結果を見る",
  "std.step.result.body": "推定した値を、区間といっしょに示します。",
  "std.more.heading": "もっと知りたいとき",
  "std.more.guide.title": "どんな力をはかるの？",
  "std.more.guide.body": "課題ごとに、何をはかるのかを図で説明します。",
  "std.more.tasks.title": "課題をひとつずつ受ける",
  "std.more.tasks.body":
    "それぞれの課題を、詳細版か通常版で受けられます。",
  "std.run.title": "ノーマルモード",
  "std.mode.choose": "モードをえらんではじめましょう。",
  "std.simple.title": "シンプルモード",
  "std.simple.meta": "図形の問題だけ {count} 問・約 {minutes} 分",
  "std.simple.lead": "図形の問題に {count} 問答えます。練習も入れて、約 {minutes} 分です。",
  "std.simple.image.title": "図形の問題の結果",
  "std.simple.end": "シンプルモードをやめる",
  "std.simple.end.note": "やめても、途中の回答は {sessionHours} 時間残り、トップから続けられます。",
  "std.simple.done": "おつかれさまでした。",
  "std.simple.more.heading": "ほかの課題も受けてみる",
  "std.simple.more.body": "残りの {count} つの課題（約 {minutes} 分）を受けると、全部をまとめた結果になります。図形の問題は受け直しません。",
  "std.simple.more.start": "ノーマルモードへ続ける",
  "std.simple.scope": "図形の問題だけから推定した値です。ノーマルモードでは、ほかの課題もまとめて推定するので、値が変わることがあります。シミュレーションでは、平均が {mean} の値で、{points} 点ほどの差が出るのがふつうです。",
  "std.run.doneTitle": "あなたの結果",
  "std.run.lead": "{count} つの課題に答えます。練習も入れて、約 {minutes} 分です。途中でやめても、{sessionHours} 時間以内なら続きから受けられます。",
  "std.run.conditions": "図や記号を見て答えます（画面読み上げソフトでは答えられません）。静かな場所で、なるべく大きな画面で、続けて取り組んでください。",
  "std.run.done": "おつかれさまでした。全部の課題が終わりました。",
  "std.run.again": "もう一度受ける",
  "std.run.again.title": "もう一度受けますか",
  "std.run.again.body": "はじめの画面に戻り、この結果のページは見られなくなります。残したいときは、先に画像を保存してください。",
  "std.consent.heading": "はじめる前に",
  "std.consent.unaided": "どの課題も、メモや写真、辞書や翻訳、検索、AI、ほかの人の手助けを使いません",
  "std.consent.covered": "はじめに確かめたことを、この課題でも守って取り組んでください。",
  "std.start.begin": "練習する",
  "std.start.details": "くわしい説明と注意",
  "std.start.clock": "本番を始めると、ページを離れても時間は止まりません。",
  "std.start.matrix.what": "ならんだ図形のきまりを見つけて、空いたマスに入るものを選びます。",
  "std.start.matrix.time": "全部で {count} 問、1 問 {itemSeconds} 秒までです。",
  "std.start.matrix.back": "前の問題には戻れません。",
  "std.start.sspan.what": "四角が出た場所を、出た順におぼえます。合間に、模様が左右対称かどうかを答えます。",
  "std.start.sspan.practice": "練習で、少しずつ慣れてから始めます。",
  "std.start.sspan.leave": "本番は {count} 回です。途中でページを離れると、その回はやり直しになります。",
  "std.start.mrot.what": "見本を回した図を選びます。鏡にうつした図は選びません。",
  "std.start.mrot.time": "本番は {blocks} 回に分かれ、1 回 {blockSeconds} 秒です。時間内に答えた分が得点になります。",
  "std.start.scode.what": "対応表を見て、出てきた記号に合う数字を入れます。",
  "std.start.scode.time": "本番は {limitSeconds} 秒です。時間内に正しく答えた数が得点になります。",
  "std.start.scode.keyboard": "キーボードがあれば、数字キーで答えてください。なければ、画面のボタンで答えます。",
  "std.start.vocab.what": "見出しの英単語に、意味がいちばん近い語を選びます。",
  "std.start.vocab.time": "全部で {count} 語、1 語 {deadlineSeconds} 秒までです。",
  "std.start.vocab.language": "英語を母語とする人向けの課題です。",
  "std.run.begin": "はじめる",
  "std.next.label": "次の課題",
  "std.next.body": "次は「{name}」です。",
  "std.row.done": "終わり",
  "std.row.about": "{line}・約\u00a0{minutes}\u00a0分",
  "std.row.minutes": "約\u00a0{minutes}\u00a0分",
  "std.context.body": "{total} つの課題のうち {index} つ目です",
  "std.context.left": "{total} つのうち {done} つ終わりました。あと約 {minutes} 分です。",
  "std.context.back": "課題の一覧へ戻る",
  "std.run.progress": "{done} / {total} の課題が終わりました",
  "std.run.progressLabel": "課題の進み具合",
  "std.next.link": "次の課題へ",
  "std.next.summary": "結果を見る",
  "std.result.iq": "推定 IQ",
  "std.result.deviation": "推定偏差値",
  "std.result.range": "約 95% 区間: {lo}〜{hi}",
  "std.result.rangeOutside": "目安の区間: {lo}〜{hi}",
  "std.result.caution": "公開データから推定した参考値で、保証はありません。",
  "std.result.reason.buttons": "画面のボタンで答えた課題があるので、幅はおおよそです。",
  "std.result.reason.paused": "途中で止まったか、時計がずれた課題があるので、幅はおおよそです。",
  "std.result.reason.timeouts": "時間切れの問題があったので、幅はおおよそです。",
  "std.result.reason.fast": "とても速い回答が多かったので、幅はおおよそです。",
  "std.result.reason.accuracy": "正しい回答が少ない課題があるので、幅はおおよそです。",
  "std.result.reason.position": "同じ位置の選択肢が長く続いたので、幅はおおよそです。",
  "std.result.reason.limit": "保存できる回答の数に達した課題があるので、幅はおおよそです。",
  "std.result.reason.continued": "結果を見てから続きを受けた課題があるので、幅はおおよそです。",
  "std.result.reason.retake": "前にも受けたことのある課題があるので、幅はおおよそです。",
  "std.result.each": "課題ごとの結果",
  "std.result.taskValue": "{value}（約 95% 区間 {lo}〜{hi}）",
  "std.result.taskValueOutside": "{value}（目安の区間 {lo}〜{hi}）",
  "std.result.taskValueEdge": "{value}（{edge}）",
  "std.result.details": "結果の説明",
  "std.result.standard": "詳細版で受ける",
  "std.result.standardNote": "詳細版を受けると、その課題の結果は詳細版で計算し直します。",
  "std.result.more": "計算のしかたと注意",
  "std.share.line": "NORYTHIA でパズルのような問題に挑戦してみた。",
  "std.share.iqPlain": "推定 IQ {value}",
  "std.share.deviationPlain": "推定偏差値 {value}",
  "std.share.iq": "推定 IQ {value}（約 95% 区間 {lo}〜{hi}）",
  "std.share.iqOutside": "推定 IQ {value}（目安の区間 {lo}〜{hi}）",
  "std.share.iqEdge": "推定 IQ {value}（{edge}）",
  "std.share.deviation": "推定偏差値 {value}（約 95% 区間 {lo}〜{hi}）",
  "std.share.deviationOutside": "推定偏差値 {value}（目安の区間 {lo}〜{hi}）",
  "std.share.deviationEdge": "推定偏差値 {value}（{edge}）",
  "std.share.caution": "公開データから推定した参考値です。",
  "std.share.image.title": "課題をまとめた結果",
  "std.guide.title": "どんな力をはかるのか",
  "std.guide.lead": "推定IQテストで受ける課題が、それぞれ何をはかるのかを説明します。",
  "std.guide.toTasks": "課題をひとつずつ受ける",
  "std.tasks.title": "課題をひとつずつ受ける",
  "std.tasks.lead": "課題ごとに、詳細版か通常版を選んで受けられます。課題ごとの結果は、それぞれの基準での推定値です。",
  "guide.abilities.heading": "課題が測るもの",
  "guide.ability.matrix": "流動性推理（Gf）: 初めて見る問題で規則を見つけ、当てはめて推論する力です。",
  "guide.ability.symmetrySpan": "作業記憶（Gwm）: ほかの判断をしながら、覚えたことを保つ力です。",
  "guide.ability.mentalRotation": "視空間の処理（Gv）: 形を頭の中で回して比べる力です。",
  "guide.ability.symbolCoding": "処理の速さ（Gs）: 簡単な作業を、速く正確に続ける力です。",
  "guide.ability.vocabulary": "結晶性の能力（Gc）: 覚えた言葉の知識を使う力です。この課題は英語の語彙で、英語を母語とする人向けです。",
  "guide.gf.heading": "流動性推理とは",
  "guide.gf.known.title": "知っていることを使う",
  "guide.gf.known.body": "覚えた言葉や知識を思い出して答える力です（結晶性の能力、Gc）。図形の課題は、これに頼らずに解けるように作っています。",
  "guide.gf.novel.title": "初めての問題で規則を見つける",
  "guide.gf.novel.body": "見たことのない並びから規則を見つけ、次を考える力です（流動性推理、Gf）。図形の課題が測るのはこちらです。",
  "guide.gf.figure": "二つを並べた図。左は本の絵で、知識を思い出して答える問題を表す。右は大きくなっていく図形の並びと空いたマスで、規則を見つけて次を考える問題を表す。",
  "guide.examples.heading": "どんな問題が出るか",
  "guide.examples.note": "ここの図は説明のために作ったもので、練習にも本番にも出ません。",
  "guide.example.matrix.body": "{size} × {size} の並びの右下に入る図形を、{options} つの選択肢から選びます。",
  "guide.example.matrix.figure": "図形の推理課題の例。行に沿って丸、四角、三角と形が変わり、列に沿って下ほど大きくなる。右下のマスは空いている。",
  "guide.example.matrix.options": "選択肢",
  "guide.example.matrix.option": "選択肢 {n}",
  "guide.example.matrix.row": "行に沿って、形が変わります。",
  "guide.example.matrix.column": "列に沿って、大きさが変わります。",
  "guide.example.matrix.answer": "右下に入るのは、大きな三角形の選択肢 {n} です。",
  "guide.example.span.body": "白黒の模様が左右対称かを判断し、その合間に {rows} × {cols} のマスに出る四角の位置を覚えて、最後に出た順に答えます。",
  "guide.example.span.judge": "左右対称かを判断する",
  "guide.example.span.remember": "四角の位置を覚える",
  "guide.example.span.recall": "出た順に位置を選ぶ",
  "guide.example.span.patternLabel": "左右対称な白黒の模様の例",
  "guide.example.span.gridLabel": "{n} 番目に覚える四角の位置の例",
  "guide.example.span.recallLabel": "覚えた二つの位置に、出た順の番号を付けた例",
  "guide.example.rotation.body": "見本の図を回したものを選び、鏡に映した図と見分けます。",
  "guide.example.rotation.target": "見本",
  "guide.example.rotation.turned": "回したもの（選ぶ）",
  "guide.example.rotation.mirrored": "鏡に映したもの（選ばない）",
  "guide.example.coding.body": "対応表を見て、出た記号に対応する数字を答えます。",
  "guide.example.coding.key": "対応表",
  "guide.example.coding.asked": "出た記号",
  "guide.example.coding.answer": "答えは {digit} です。",
  "guide.example.coding.glyph": "記号 {n}",
  "guide.example.vocabulary.body": "英語の見出しの語に意味のいちばん近い語を、選択肢から選びます。",
  "guide.example.vocabulary.word": "見出しの語",
  "guide.example.vocabulary.options": "選択肢",
  "guide.example.vocabulary.answer": "答えは {answer} です。",
  "guide.flow.heading": "測定の進み方",
  "guide.flow.body": "どの課題も、練習、本番、結果の順に進みます。",
  "guide.flow.practice": "練習",
  "guide.flow.test": "本番",
  "guide.flow.result": "結果",
  "guide.flow.matrix.practice": "{count} 問。採点せず、制限時間もありません。",
  "guide.flow.matrix.test": "詳細版は {standardCount} 問、通常版は {shortCount} 問。各問題の制限時間は {itemSeconds} 秒で、{warningSeconds} 秒を過ぎると警告が出ます。時間内に回答しなかった問題は不正答として扱います。",
  "guide.flow.matrix.order": "次の問題は、それまでの回答に応じて 1 問ずつ選びます。前の問題には戻れません。",
  "guide.flow.matrix.duration": "本番の回答時間は、詳細版で最大 {standardMinutes} 分、通常版で最大 {shortMinutes} 分です（練習と説明の時間は別です）。",
  "guide.flow.symmetrySpan.practice": "四角の位置を覚える練習、模様を判断する練習、両方を組み合わせる練習の三つ。採点しません。",
  "guide.flow.symmetrySpan.test": "全 {count} 試行。一度に覚える四角の数は {minSize}〜{maxSize} 個です。",
  "guide.flow.mentalRotation.practice": "{trials} 問。採点せず、時間も区切りません。",
  "guide.flow.mentalRotation.test": "全 {count} 試行を {parts} つに区切って行います。一つの区切りは {partSeconds} 秒で、時間内に答えた分だけを採点します。",
  "guide.flow.symbolCoding.practice": "{trials} 問。採点せず、時間も区切りません。",
  "guide.flow.symbolCoding.test": "{limitSeconds} 秒。時間内に正しく答えた数が得点になります。",
  "guide.flow.vocabulary.practice": "{practice} 語。採点せず、時間も区切りません。",
  "guide.flow.vocabulary.test": "全 {count} 語。各語の制限時間は {deadlineSeconds} 秒で、時間内に正しく選んだ数が得点になります。",
  "guide.flow.result.body": "終えると、すぐに結果の画面に移ります。結果は終了から {resultDays} 日間、このブラウザに残ります。",
  "guide.result.heading": "結果の見え方",
  "guide.result.body": "図形の推理課題の結果は、θ と、基準の名前を添えた推定値を、それぞれ点と約 95% 区間で示します。",
  "guide.result.sample": "見本",
  "guide.result.note": "図の値は説明のための見本で、どなたの結果でもありません。",
  "guide.result.axis": "{label}の見本の図。数直線の上に、点 {value} と、約 95% 区間 {lo} 〜 {hi} の帯を描いている。",
  "guide.result.theta": "θ は NORYTHIA の尺度の上の値で、どの集団とも比べていません。尺度は標準化されていません。",
  "guide.result.iq": "{label}は、θ を、基準にした集団の分布の中の位置に換算した参考値です。公開データから求めた推定値で、保証はありません。百分位は示しません。",
  "guide.privacy.heading": "回答と結果の扱い",
  "guide.privacy.browser": "お使いのブラウザ",
  "guide.privacy.browser.score": "採点と推定",
  "guide.privacy.browser.store": "回答と結果の保存",
  "guide.privacy.site": "このサイトの配信",
  "guide.privacy.site.data": "問題のデータを配ります",
  "guide.privacy.site.logs": "ホスティング事業者が、通常のアクセスログ（IP アドレスなど）を受け取ります",
  "guide.privacy.toBrowser": "問題のデータ",
  "guide.privacy.notSent": "回答と結果は送りません",
  "guide.privacy.notSent.optional": "協力を選んだ場合だけ、回答を保存先に送ります",
  "guide.privacy.periods": "途中の進行状況は最終更新から {sessionHours} 時間、結果は終了から {resultDays} 日で期限切れになり、期限切れのデータは次にこのサイトを開いたときに削除されます。課題を続けて受けている間は、その記録（始めた時刻と、どの課題を受けたか）も、最後に課題を始めたか終えたときから進行状況と同じ期間だけ保存します。全部を終えたら、記録と課題ごとの結果は、いっしょに結果と同じ期間だけ残ります。",
  "top.end.sources": "参照資料",
  "test.matrix.name": "図形の推理課題",
  "test.symmetrySpan.name": "対称スパン課題",
  "test.mentalRotation.name": "心的回転課題",
  "test.symbolCoding.name": "符号置換課題",
  "test.vocabulary.name": "語彙の課題（英語）",
  "top.resume.heading": "中断した測定があります",
  "top.resume.body":
    "前回の続きから再開するか、破棄して最初からやり直せます。破棄で消えるのは途中の測定だけで、完了日の記録は残ります（保存データの削除で消えます）。",
  "top.resume.continue": "続きから再開する",
  "top.resume.discard": "破棄する",
  "top.result.heading": "前回の結果があります",
  "top.result.view": "結果を見る",
  "run.top.busy": "途中の課題を終えるか破棄すると、始められます。",
  "run.end": "続けて受けるのをやめる",
  "run.end.note": "やめても、終えた課題の結果はそれぞれの決まりの期間だけ残ります。",
  "run.step.todo": "まだ受けていません",
  "run.step.inProgress": "途中です",
  "run.step.finished": "終えました",
  "run.step.start": "この課題を始める",
  "run.summary.toResult": "この課題の結果を見る",
  "run.next.done": "すべての課題を終えました。",
  "composite.iq": "推定 IQ（参考値・課題を合成したおおよその値）",
  "composite.experimental": "試験的な課題を含むので、この値も試験的な値として示します。",
  "composite.assumptions": "置いた仮定: 課題どうしの相関は {rho}（区間は {rhoLo}〜{rhoHi} の範囲で求めます）、各基準集団のずれは標準偏差の {tau} 倍まで。年齢や国の違いは、このずれに含めておおまかに扱います。",
  "composite.limits": "この値は、標準化した検査の値でも、人の回答で確かめた値でもありません。課題ごとの値と結果の画面の注記もあわせて読んでください。",
  "composite.formula": "各課題の値を、その課題の基準の中での位置に直し、課題ごとの重みを掛けて足し、課題どうしの相関を仮定して、ばらつきを一人分の大きさに戻します。区間には、各課題の誤差と基準集団のずれの仮定を足し、相関を仮定の範囲で動かしたときの外側をとります。どれかの課題の区間が端で開いているときは、合成の区間もその側を開きます。",
  "composite.weights": "課題ごとの重み（図形の課題の通常版を {base} とする）: 誤差が大きいと見込まれる課題ほど、軽く数えます。重みは公開データからの見込みで前もって決めたもので、あなたの回答では変わりません。詳細版を受けた課題は、詳細版の重みで数えます。",
  "composite.loading": "合成の値を求めています。",
  "composite.loadFailed": "まとめた結果を読み込めませんでした。課題ごとの結果は、下のリンクから見られます。",

  "norm.top.note":
    "結果には、θ に加えて、推定 IQ（参考値）を、基準の名前を添えて、区間と一緒に示します。公開データからの推定で、保証はありません。",
  "norm.top.default": "この言語の表示では、{reference}を基準にした値を既定で示します。",
  "norm.top.switch": "結果の詳しい説明では、もう一方の基準の値も見られます。",
  "norm.top.deviation":
    "日本語の表示で日本の成人を基準にしたときは、推定偏差値（参考値・{reference}基準）も示します。",
  "norm.top.link": "推定値の求め方",
  // Between the sentences of the top note (and before its link). Japanese sentences need none.
  "norm.top.separator": "",

  "about.title": "測定について",
  "about.what.heading": "何を測るか",
  "about.what.body":
    "NORYTHIA は、考える力のいくつかの面を、課題ごとに測ります。図形の中の規則を見つける課題（流動性推理、Gf）、覚えながら判断する課題（作業記憶、Gwm）、図形を頭の中で回す課題（視覚処理、Gv）、記号を数字に置き換える課題（処理の速さ、Gs）と、英語の表示では英語の語彙の課題（結晶性の能力、Gc）です。",
  "about.how.heading": "測り方の概要",
  "about.how.body":
    "図形の課題は、次の問題をそれまでの回答に応じて選ぶため、出る問題は人によって違います。通常版は、同じ選び方の最初の部分で終えます。ほかの課題は、課題ごとに決めた形で出します。どの課題も、結果は能力の推定値と、その不確かさを示す区間で表します。",
  "about.limits.heading": "限界",
  "about.limits.body":
    "図形の課題の項目パラメータは、オンラインで募集した米国在住の成人による元の問題の較正から取り、NORYTHIA 独自の描画に近似として当てはめています。両者の難しさが同じかどうかは確かめておらず、尺度も標準化されていません。基準にした集団ごとの値は、公開データをつなげて求めた推定値を、基準の名前を添えて参考値として示すだけで、保証はありません。ほかの課題は試験的な課題で、限界はそれぞれの結果の画面と参照資料に書いています。",
  "about.sourcesLink": "参照資料と測定方法の詳細",

  "sources.title": "参照資料と測定方法",
  "sources.intro":
    "このページでは、NORYTHIA が参考にした資料と、NORYTHIA 自身によるスコアの計算方法の説明を掲載しています。",
  "sources.list.heading": "参照資料",
  "sources.list.intro":
    "各資料について、書誌情報と、NORYTHIA のどの工程で参考にしたかだけを記載しています。",
  "sources.usage.construct": "測定対象の定義にあたり参考にしました。",
  "sources.usage.items": "問題の設計にあたり参考にしました。",
  "sources.usage.model": "回答モデルの選定にあたり参考にしました。",
  "sources.usage.estimation": "能力推定方法の設計にあたり参考にしました。",
  "sources.usage.parameters": "問題の構造と項目パラメータにあたり参考にしました。",
  "sources.usage.norms": "基準にした集団ごとの推定値の算出にあたり参考にしました。",
  "sources.usage.conditions": "実施の条件の決定にあたり参考にしました。",
  "sources.usage.symmetrySpanTask": "対称スパン課題の手順の設計にあたり参考にしました。",
  "sources.usage.symmetrySpanParameters": "対称スパン課題の項目パラメータと基準にした集団の推定にあたり参考にしました。",
  "sources.usage.mentalRotationTask": "心的回転課題の手順の設計にあたり参考にしました。",
  "sources.usage.mentalRotationParameters": "心的回転課題の項目パラメータと基準にした集団の推定にあたり参考にしました。",
  "sources.usage.symbolCodingTask": "符号置換課題の手順と誤差の見積もりにあたり参考にしました。",
  "sources.usage.symbolCodingNorm": "符号置換課題の基準にした集団の表を作るにあたり参考にしました。",
  "sources.usage.vocabularyTask": "語彙の課題の語と手順にあたり参考にしました。",
  "sources.usage.vocabularyParameters": "語彙の課題の項目パラメータと基準にした集団の推定にあたり参考にしました。",
  "sources.note":
    "これらの資料に含まれる画像は転載していません。図形の課題の問題の構造と項目パラメータは、資料の一つとともに公開された MIT ライセンスのデータから導いたもので、図形はすべて NORYTHIA が描画しています。文章を写しているのは語彙の課題の語と選択肢だけで、CC BY 4.0 で公開された WORDS の語を、出典を示して使っています。",
  "sources.empty": "掲載している資料はまだありません。",
  "sources.doi": "DOI: {doi}",
  "sources.link": "資料のページ",
  "sources.method.heading": "スコアの計算方法",
  "sources.method.intro":
    "結果として表示する「NORYTHIA Gf θ（暫定）」と、基準にした集団ごとの推定値の計算方法を説明します。数値はすべて現在読み込んでいる設定から表示しています。",
  "sources.method.related": "参考にした資料: {ids}",
  "sources.section.items": "問題",
  "sources.section.model": "回答モデル",
  "sources.section.estimation": "能力の推定",
  "sources.section.interval": "標準誤差と区間",
  "sources.section.order": "問題の選び方",
  "sources.section.short": "通常版",
  "sources.section.timing": "制限時間",
  "sources.section.conditions": "実施の条件",
  "sources.section.reference": "項目パラメータと基準にした集団",
  "sources.section.notScored": "採点に使わないもの",
  "sources.section.status": "パラメータと尺度の状態",
  "sources.section.norms": "推定値（参考値）の求め方",
  "sources.section.normsScale": "推定値の尺度と区間",
  "sources.section.normsUs": "米国の成人を基準にした推定値",
  "sources.section.normsJp": "日本の成人を基準にした推定値",
  "sources.section.normsDeviation": "別の尺度での表示",
  "sources.section.normsLimits": "推定値の仮定と限界",

  "method.items":
    "問題は、MaRs-IB という問題集の問題の構造（各図形の色・形・大きさ・位置のどれが行や列に沿って変わるか）を元に、NORYTHIA が独自に描画した図形の行列課題です。色は必ず塗り方と一緒に変わるため、色の違いを見分ける必要はありません。欠けたマスに入る図形を選択肢から選びます。問題は全部で {bankSize} 問あり、{standardCount} の構造のそれぞれに、誤りの選択肢の作り方が違う二つの問題があります。一回の測定で、同じ構造の問題は一問までしか出しません。",
  "method.model":
    "回答のモデルには 3PL モデル（ロジスティックモデル）を使います。各項目は識別力 a、困難度 b、当て推量 c の三つの値を持ちます。c は選択肢から無作為に選んで正答する確率で、{guess} に固定しています。能力 θ の人がその項目に正答する確率は c を下回らず、θ が b より高いほど高くなります。a は、その確率が θ に応じてどれだけ急に変わるかを表します。",
  "method.estimation":
    "能力 θ は、まず EAP（事後分布の平均）で推定します。事前分布に標準正規分布 N(0,1) を置き、θ = {gridMin} から {gridMax} までを等間隔の {gridPoints} 点で区切った格子の上で、各回答の尤度を掛け合わせて事後分布を求め、その平均を EAP とします。EAP は事前分布の影響で較正標本の平均の側に引き寄せられ、その強さは問題数で変わります。そこで、測定の版ごとに、θ = {thetaMin} から {thetaMax} までの点でそれぞれ {correctionReplications} 回の回答をシミュレーションし、各点での EAP の平均を表にしておきます。結果に示す θ は、この表で EAP の平均が回答から求めた EAP に等しくなる θ です（点の間は直線でつなぎます）。表の端を越えるときは、端の値に「以下」「以上」を付けて示します。推定にはすべての回答を使い、どの問題が出るかはそれまでの回答で決まります。",
  "method.interval":
    "区間も同じシミュレーションから作ります。各点で EAP の分布の中央の 95% の範囲を求めておき、回答から求めた EAP がその範囲に入る点を集めて区間とします。端は隣の点まで外側に広げます。そのため、区間は θ の左右で幅が違うことがあり、表の端を越える側は「以下」「以上」で示します。約 95% という性質は、項目パラメータとモデルが正しく、すべての問題に時間内に回答し、版を最初から受けた場合のものです。時間切れの問題がある結果と、通常版のあとに残りの問題を続けた結果はこの前提から外れるため、区間を「目安の区間」として示します。",
  "method.order":
    "詳細版は {standardCount} 問で、次の問題はそれまでの回答に応じて選びます。各問題の前に、それまでの回答から θ を推定します。構造ごとに、誤りの選択肢の作り方が違う二つの問題があります。まだ出していない構造ごとに、二つのうちその時点の推定値で能力をよく見分けられる方を候補とし、見分ける力が大きい上位 {topK} 問の中から無作為に一問を選びます。そのため、易しい問題から始まるとは限らず、出る問題は人によって違います。詳細版の終わりのほうでは、残った問題が推定値に合いにくくなります。無作為に選ぶのは出題を多くの構造に散らすためです。正答は公開しているため、問題を秘密にする効果はありません。前の問題には戻れません。",
  "method.short":
    "通常版は、同じ規則で選んだ最初の {shortCount} 問で終えます。通常版の θ と区間は、通常版の表で求めます。どの問題が出るかは測定ごとに違うため、この表はその違いをならしたものです。問題数が少ないため、区間は詳細版より広くなります。通常版の結果が残っている間は、続けて回答できます。残りの問題も同じ規則で選び、全 {standardCount} 問の結果にします。続けた結果は詳細版の表で求めますが、続けるかどうかを通常版の結果を見てから選ぶため、区間は目安として示します。途中で間を空けられるため、通しで回答した場合と条件が完全には同じではありません。",
  "method.timing":
    "各問題の制限時間は {itemSeconds} 秒です。{warningSeconds} 秒を過ぎると文字で警告を表示し、画面読み上げソフトにも一度だけ伝えます。時間内に回答しなかった問題は不正答として扱います。タブを閉じている間は時間が止まるため、時間条件の統一は厳密ではありません。",
  "method.conditions":
    "この測定は監督のない環境で、各自のブラウザで受けるものです。始める前に、ほかの人の手助けや道具を使わないことを確認しますが、守られたかどうかは確かめられません。次の規則のどれかに当たった結果も、値はすべて示し、区間を「目安の区間」として、当たった規則を注記します。一つ目は、{rapidSeconds} 秒より短い時間での回答（時間切れを除く）が、問題数の {rapidOf} 分の {rapidCount} 以上（通常版で {shortRapid} 問、詳細版で {standardRapid} 問）あったときです。二つ目は、時間切れの問題が、問題数の {unansweredOf} 分の {unansweredCount} 以上（通常版で {shortUnanswered} 問、詳細版で {standardUnanswered} 問）あったときです。この二つは、項目パラメータを求めた較正の調査が回答の組を除いた規則を、問題数に対する割合をそろえて当てはめたものです。三つ目は、画面の同じ位置の選択肢を続けて選んだ長さが、内容で選んでいれば現れる確率が {maxFalseFlag} 以下になる長さ（通常版で {shortRun} 問、詳細版で {standardRun} 問）以上になったときで、NORYTHIA が決めた規則です。四つ目は、このブラウザで {retakeDays} 日以内に測定を終えた記録があるときに始めたときで、これも NORYTHIA が決めた規則です。続きを受けた結果は、すべての回答を詳細版の数で判定します。判定はこのブラウザに保存したデータからブラウザの中だけで行い、そのデータは変えたり消したりできるため、参考の印です。端末の違いと受け直しによる結果への影響は確かめていません。",
  "method.reference":
    "a と b の値は、オンラインで募集した米国の成人による、元の問題の較正の公表値から取っています。構造ごとに、構造と誤答の作り方が同じ元の問題の平均を使い、NORYTHIA 独自の描画に近似として当てはめています。NORYTHIA の問題が元の問題と同じ難しさかどうかは確かめておらず、尺度も標準化していないため、θ そのものはその集団や他の集団との比較ではありません。基準にした集団ごとの推定値は、この集団の θ の分布を出発点にして別に求めています。",
  "method.notScored":
    "各問題の回答時間は記録し、詳細画面に参考として表示しますが、スコアには使いません。端末や入力の遅れに差があり、回答時間を扱う較正済みのモデルもないためです。練習問題の回答も記録・採点しません。",
  "method.status":
    "項目パラメータはすべて近似値で、NORYTHIA の問題への回答による較正はまだ行っていません。尺度は標準化されておらず、百分位は示しません。基準にした集団ごとの値は、公開データから求めた推定値（参考値）としてだけ、基準の名前を添えて、区間と一緒に示します。",
  "method.norms":
    "推定 IQ（参考値）は、θ を基準にした集団の分布の中の位置 z に換算して表した参考値で、基準の名前を添えて示します。換算に使う分布は、公開データを段階的につなげて求めています。区間は、θ の区間に、各段階の推定の誤差と、検証していない見込み幅を、左右それぞれ近似的に合わせて求めます。",
  "method.normsScale":
    "位置 z に換算した値は、{iqMean} + {iqSd}z で表します。区間は、θ の区間に、各段階の推定の誤差と、検証していない見込み幅を左右それぞれ合わせたものです。θ の区間の端が「以下」「以上」のときは、換算した区間の端もそのように示します。z が {zMin} 以下または {zMax} 以上のときは、その境界の値に「以下」「以上」を付けて示します。",
  "method.normsDeviation":
    "推定偏差値（参考値・日本の成人基準）は、同じ位置 z を別の尺度で表した参考値で、日本語の表示で日本の成人を基準にしたときだけ示します。",
  "method.normsDeviationScale": "この値は {devMean} + {devSd}z で表します。",
  "method.normsUs":
    "米国の成人（{usAgeMin}〜{usAgeMax} 歳）を基準にした分布は、公開データを次の二つの段階でつなげて求めています。まず、項目パラメータの較正に使われた米国のオンライン標本（{calRecruited} 人から、元の論文と同じ基準で {calExcluded} 人を除いた {calN} 人）の回答から、θ の分布を推定します（平均 {calMean}、標準偏差 {calSd}）。空欄の回答は不正答として扱います。次に、年齢と学歴による θ の違いを推定し、米国の {usYear} 年の人口統計の年齢と学歴の構成で重み付けして、米国の成人の平均 {usMean} と標準偏差 {usSd} を求めます。区間には、θ の区間と各段階の推定の誤差に加えて、較正標本の選ばれ方による偏りの見込み幅（θ の単位で {selectionAllowance}）を含めます。この見込み幅は検証していない判断の値で、偏りの向きも分かりません。標本の選ばれ方による偏りと、問題の難しさの同等性は確かめられておらず、年齢層ごとの値は示しません。",
  "method.normsJp":
    "日本の成人（{popAgeMin}〜{popAgeMax} 歳）を基準にした分布は、米国の成人の分布を求める二つの段階に、三つ目の段階をつなげて求めています。成人の能力に関する国際調査 PIAAC（{bridgeYear} 年）の読解力・数的思考力・問題解決能力の三つの領域について、日本と米国の平均の差（米国の標準偏差を単位として、三つの領域の平均 {gap}、領域の間の標準偏差 {gapDomainSd}）、標準偏差の比（平均 {sdRatio}、領域の間の標準偏差 {sdRatioDomainSd}）と、日本の年齢層ごとの位置を求め、これが行列推理にも当てはまると仮定して、日本の成人全体と年齢層ごとの平均と標準偏差を求めます。区間には、θ の区間と、各段階の推定の誤差と三つの領域の間の違いに加えて、見込み幅として、標本の選ばれ方の分（θ の単位で {selectionAllowance}）と日本へ当てはめる分（{transferAllowance}）を足した {jpAllowance} を含めます。どちらも検証していない判断の値です。PIAAC は行列推理を測っていないため、日米の差や年齢による違いが行列推理にも同じように当てはまるかは確かめられていません。調査に回答した人の偏りは、回答率の違いも含めて補正しきれていません。米国の人口統計は {usAgeMin}〜{usAgeMax} 歳で、日本の対象と年齢の範囲が少し違います。",
  "method.normsLimits":
    "これらの値は推定値で、保証はありません。知能検査で測った値ではなく、標準化も行っていません。NORYTHIA の問題と元の問題の難しさが同じかどうかも確かめていません。θ は、事前分布の影響による較正標本の平均の側への引き寄せを、測定の版ごとに補正した値です。この補正は、項目パラメータとモデルが正しいことと、すべての問題に時間内に回答したことを前提にしています。どちらの版の表も、人によって違う問題の組をならしたものです。平均から離れた値ほど不確かさが大きく、正答がほぼ偶然の水準のときやほぼ全問に正答したときは、「以下」「以上」の形でしか示せません。見込み幅は検証していない判断の値で、偏りの向きが分からないため、中心は動かさず、区間を広げるだけにしています。",

  "start.title":
    "図形の推理課題を始める前に",
  "start.intro": "次の内容を確認してから始めてください。",
  "start.version": "{version}（全 {count} 問）で始めます。",
  "start.notice.vision":
    "この測定では図形を見て回答するため、視覚を使います。色の違いを見分ける必要はありません。",
  "start.notice.screenReader": "画面読み上げソフトでは回答できない形式です。",
  "start.notice.duration": "本番の回答時間は最大 {maxMinutes} 分です（練習と説明の時間は別です）。",
  "start.notice.timing":
    "各問題には {itemSeconds} 秒の制限時間があり、時間切れの問題は不正答として扱います。",
  "start.notice.order": "全 {count} 問を、それまでの回答に応じて 1 問ずつ選んで出題します。前の問題には戻れません。",
  "start.notice.short":
    "通常版は、詳細版（全 {standardCount} 問）と同じ選び方で、最初の {count} 問で終えます。問題数が少ないため、結果の区間は詳細版より広くなります。終了後、結果が残っている間は、残りの {remaining} 問を続けて詳細版の結果にできます。",
  "start.notice.screen": "なるべく大きな画面でお受けください。",
  "start.notice.repeat":
    "同じ測定を繰り返すと、結果が上がることがあります。このブラウザで受け直した結果には、その旨を添えます。",
  "start.notice.retake":
    "このブラウザには、最近この測定を終えた記録があります。今回の結果には、受け直しであることを添えます。",
  "start.notice.local":
    "回答と結果はお使いのブラウザ内で処理され、サーバーには送信されません。受け直しを見分けるため、完了日の記録をこのブラウザに残します。",
  "start.notice.local.optional":
    "採点と推定はお使いのブラウザ内で行います。協力を選んだ場合だけ、回答を保存先に送ります。受け直しを見分けるため、完了日の記録をこのブラウザに残します。",
  "start.notice.separator": "",
  "start.notice.privacyLink": "プライバシーと利用条件",
  "start.consent.legend": "確認事項",
  "start.consent.adult": "18 歳以上です",
  "start.environment": "静かな環境で、中断せずに取り組んでください。",
  "start.consent.unaided": "ほかの人の手助けや、AI・検索・メモなどの道具を使わずに取り組みます",
  "start.begin":
    "練習へ進む",
  "practice.title": "練習問題",
  "practice.intro": "本番の前に {total} 問の練習をします。練習は採点せず、制限時間もありません。",
  "practice.progress": "練習 {current} / {total}",
  "practice.submit": "回答する",
  "practice.correct": "正解です。",
  "practice.incorrect": "正解は選択肢 {answer} です。",
  "practice.explain.p1":
    "どの行でも、左から右へ図形の形が同じように変わっています。上の二行で変わり方を確かめ、三行目に同じ変わり方を当てはめると、欠けたマスの図形が決まります。",
  "practice.explain.p2":
    "この問題では、行の方向にも列の方向にも規則が働いています。一つの行だけでなく列も確かめ、両方の規則に合う図形を選びます。",
  "practice.correctMark": "正解",
  "practice.next": "次の練習問題へ",
  "practice.toTest": "本番を始める",
  "practice.toTestNote": "本番は {count} 問で、各問題に {itemSeconds} 秒の制限時間があります。",

  "test.title": "本番",
  "test.practiceOver": "練習はここまでです。次は本番です。",
  "test.progress": "{current} 問目（全 {max} 問）",
  "test.progressLabel": "進み具合",
  "test.matrixLabel": "問題 {current} の図形。3 行 3 列で、右下のマスが空欄です。",
  "test.optionsLegend": "選択肢",
  "test.option": "選択肢 {n}",
  "test.submit": "回答する",
  "test.keyboardHint": "数字キー 1〜{count} で選択し、Enter キーで回答できます。",
  "test.timer.label": "残り時間",
  "test.timer.remaining": "残り {seconds} 秒",
  "test.timer.announce": "残り {seconds} 秒です。",
  "test.timer.warning": "まもなく時間切れです。",
  "test.timedOut": "時間切れのため、前の問題は不正答として記録しました。",
  "test.saveFailed":
    "このブラウザでは進行状況を保存できません。ページを閉じたり再読み込みしたりすると、途中から再開できません。",

  "result.title": "結果",
  "result.titleNamed": "{name}の結果",
  "result.scoreLabel": "NORYTHIA Gf θ（暫定）",
  "result.interval": "約 95% 区間: {lo} 〜 {hi}",
  "result.interval.outside": "目安の区間: {lo} 〜 {hi}",
  "result.interval.note.extended": "この結果は、通常版の結果を見たあとに残りの問題を続けて求めたものです。そのため、区間は目安として示しています。",
  "result.interval.note.timeout": "時間切れの問題があったため、区間は目安として示しています。区間を求める表は、すべての問題に時間内に回答した場合を前提にしています。",
  "result.interval.note.unanswered":
    "時間切れの問題が多かったため、区間は目安として示しています。時間切れの問題は不正答として扱っています。",
  "result.interval.note.rapid": "とても短い時間での回答が多かったため、区間は目安として示しています。",
  "result.interval.note.samePosition": "同じ位置の選択肢を長く続けて選んでいたため、区間は目安として示しています。",
  "result.interval.note.retake": "このブラウザで受け直した結果のため、区間は目安として示しています。",
  "result.itemCount": "測定の版: {version}（回答した問題数: {count}）",
  "result.referenceNote":
    "θ は、オンラインで募集した米国の成人による較正の項目パラメータを近似的に当てはめて求めています。NORYTHIA の問題での同等性は確かめておらず、尺度も標準化していません。基準にした集団ごとの値は、別に推定値（参考値）として、基準の名前を添えて示します。",
  "result.details": "結果の詳しい説明",
  "result.experimental": "試験的な課題です。事前に決めた条件の一部を満たしていません（条件は「結果の詳しい説明」にあります）。",
  "result.kept.heading": "結果の保存",
  "result.kept.body": "結果は、終えてから {resultDays} 日間、このブラウザに残ります。長く残したいときは、画像を保存してください。",
  "result.extend.heading": "残りの問題を続ける",
  "result.extend.body":
    "残りの {count} 問に回答すると、全 {total} 問の詳細版の結果になります（回答時間は最大 {maxMinutes} 分）。続きを始めると、残りを終えるまで通常版の結果は表示されません。中断した測定は {sessionHours} 時間以内なら再開できます。続けられるのは、この結果が残っている間だけです。",
  "result.extend.begin": "残りの {count} 問を続けて受ける",
  "result.share.heading": "共有",
  "result.share.includeTheta": "θ の値を含める",
  "result.share.textLabel": "投稿する文章",
  "result.share.counter": "{count} / {max}",
  "result.share.tooLong": "文字数が上限を超えています。",
  "result.share.open": "X で投稿画面を開く",
  "result.share.image.title": "図形の推理課題・{version}（{count} 問）",
  "result.share.image.failed": "画像を共有できませんでした。保存してから添付してください。",
  "result.share.image.hint": "画像はこの端末の中で作り、どこにも送りません。保存した画像は、X の投稿画面で添付してください。",
  "result.share.image.save": "画像を保存",
  "result.share.image.share": "画像と文を共有",
  "result.share.line": "NORYTHIA で図形の推理に挑戦してみた（{version}・{count} 問）。",
  "result.share.lineWithTheta": "NORYTHIA で図形の推理に挑戦してみた（{version}・{count} 問）。Gf θ（暫定）: {theta}",

  "norm.ref.jp.name": "日本の成人",
  "norm.ref.us.name": "米国の成人",
  "norm.switch.legend": "基準の切り替え",
  "norm.switch.option": "{reference}（{ageMin}〜{ageMax} 歳）",
  "norm.result.heading": "{reference}（{ageMin}〜{ageMax} 歳）を基準にした推定値（参考値）",
  "norm.result.iq": "推定 IQ（参考値・{reference}基準）",
  "norm.result.deviation": "推定偏差値（参考値・{reference}基準）",
  "norm.result.interval": "約 95% 区間: {lo} 〜 {hi}",
  "norm.result.interval.outside": "目安の区間: {lo} 〜 {hi}",
  "norm.result.edge.atOrAbove": "この検査で示せる上の端の値",
  "norm.result.edge.atOrBelow": "この検査で示せる下の端の値",
  "norm.result.note":
    "表示している値は、公開データをつなげて求めた推定値で、保証はありません。知能検査で測った値ではありません。",
  "norm.result.ageRow": "{ageMin}〜{ageMax} 歳の{reference}を基準にした推定値（参考値）",
  "norm.result.other": "結果の詳しい説明では、{reference}を基準にした値も見られます。",
  "norm.result.atOrAbove": "{value} 以上",
  "norm.result.atOrBelow": "{value} 以下",
  "norm.age.label": "年齢層（任意）",
  "norm.age.none": "指定しない",
  "norm.age.option": "{ageMin}〜{ageMax} 歳",
  "norm.age.hint":
    "{ageMax} 歳より上の方に当てはまる年齢層はないため、成人全体を基準にした値を参考にしてください。",
  "norm.share.include": "推定 IQ（参考値・{reference}基準）を含める",
  "norm.share.line": "推定 IQ（参考値・{reference}基準）: {iq}（約 95% 区間 {lo}〜{hi}）",
  "norm.share.line.outside": "推定 IQ（参考値・{reference}基準）: {iq}（目安の区間 {lo}〜{hi}）",
  "norm.share.line.edge": "推定 IQ（参考値・{reference}基準）: {iq}（{edge}）",
  "norm.share.scope": "年齢層を選んでいても、共有する文には成人全体を基準にした値を入れます。",

  "details.title": "結果の詳しい説明",
  "details.theta.heading": "θ について",
  "details.theta.body":
    "θ は、項目パラメータの尺度上での推定値です。値が高いほど、より難しい問題に正答しやすいと推定されたことを表します。結果に示す θ は、回答から求めた推定値（EAP）を、測定の版ごとにシミュレーションで求めた表で補正した値です。EAP は事前分布の影響で較正標本の平均の側に引き寄せられるため、その引き寄せを版ごとに戻しています。パラメータは別の集団から取って近似的に当てはめたもので、θ そのものは他の人との比較ではありません。基準にした集団の中での位置は、公開データから求めた推定値（参考値）として、基準の名前を添えて別に示しています。",
  "details.theta.values": "補正した θ: {theta}（約 95% 区間 {lo}〜{hi}）。補正前の推定値（EAP）: {eap}。",
  "details.theta.values.outside": "補正した θ: {theta}（目安の区間 {lo}〜{hi}）。補正前の推定値（EAP）: {eap}。",
  "details.interval.heading": "区間について",
  "details.interval.body":
    "区間は推定の不確かさを表します。区間は、測定の版ごとに、さまざまな θ で回答をシミュレーションして求めた表から作ります。そのため、θ の左右で幅が違うことがあり、端が「以下」「以上」の形で示されることもあります。問題数が限られているため、区間にはある程度の幅があります。",
  "details.interval.sets":
    "出る問題は人によって違い、区間を求める表はその問題の組の違いをならしたものです。受けた問題の組ごとに、区間が真の値を含む割合が同じになることまでは保証しません。",
  "details.interval.short":
    "通常版の θ と区間は、通常版の表から求めます。問題数が少ないため、区間は詳細版より広く、端が「以下」「以上」の形になることも多くなります。結果の画面から残りの問題を続けると、詳細版の結果になります。",
  "details.interval.extended":
    "この結果は、通常版のあとに残りの問題を続けて求めたものです。θ と区間は詳細版の表から求めていますが、続けるかどうかを通常版の結果を見てから選んでいるため、この区間が真の値を含む割合は確かめていません。そのため、区間は目安として示しています。途中で間を空けられるため、詳細版を通しで受けた場合と条件が完全に同じではありません。",
  "details.interval.timeout":
    "時間切れの問題がありました。区間を求める表は、すべての問題に時間内に回答した場合を前提にしているため、この結果の区間は目安として示しています。時間切れの問題は不正答として扱っています。",
  "details.interval.unanswered":
    "時間切れの問題が {count} 問ありました（注記する数は {threshold} 問以上）。時間切れの問題は不正答として扱っています。区間を求める表はすべての問題に時間内に回答した場合を前提にしており、項目パラメータを求めた較正の調査ではこのような回答の組を除いていたため、この結果の区間は目安として示しています。",
  "details.interval.rapid":
    "{seconds} 秒より短い時間での回答が {count} 問ありました（注記する数は {threshold} 問以上）。項目パラメータを求めた較正の調査ではこのような回答の組を除いていたため、この結果の区間は目安として示しています。",
  "details.interval.samePosition":
    "画面の同じ位置の選択肢を、最長で {run} 問続けて選んでいました（注記する長さは {threshold} 問以上）。内容で選んでいればほとんど現れない長さとして NORYTHIA が決めた規則に当たるため、この結果の区間は目安として示しています。",
  "details.interval.retake":
    "このブラウザで、{retakeDays} 日以内に終えた測定の記録がありました。同じ測定を繰り返すと結果が上がることがありますが、NORYTHIA の問題でどの程度上がるかは分かっていません。そのため、この結果の区間は目安として示しています。",
  "details.conditions.heading": "受検の条件について",
  "details.conditions.body":
    "この測定は監督のない環境で受けるもので、正答も公開しています。手助けや道具を使わないという確認が守られたかどうかは確かめられません。端末の違いや受け直しによる結果への影響も確かめていません。回答のパターンと受け直しの注記は、このブラウザに保存したデータから、このブラウザの中だけで判定したもので、そのデータは変えたり消したりできます。",
  "details.reference.heading": "基準にした集団について",
  "details.reference.body":
    "項目パラメータは、オンラインで募集した米国在住の成人による、MaRs-IB の元の問題の較正から取っています。NORYTHIA は同じ構造から独自に図形を描き、そのパラメータを近似として使っています。両者の問題の難しさが同じかどうかは確かめておらず、尺度も標準化していないため、θ そのものはその集団や他の集団との比較ではありません。基準にした集団ごとの推定値（参考値）は、この集団の θ の分布を出発点にして求めています。",
  "details.rt.heading": "回答時間（採点対象外）",
  "details.rt.median": "回答時間の中央値: {seconds} 秒",
  "details.rt.note": "回答時間は参考として表示しており、スコアには使っていません。",
  "details.timedOut": "時間切れの問題: {count} 問",
  "details.sourcesLink": "計算方法と参照資料",
  "details.back": "結果に戻る",

  "norm.details.ageNote":
    "年齢層を選んでいても、この基準には年齢層ごとの値がないため、成人全体を基準にした値を示します。",
  "norm.details.what.heading": "この推定値について",
  "norm.details.what.body":
    "推定 IQ（参考値・{reference}基準）は、あなたの θ が基準にした集団の分布のどのあたりにあたるかを、公開データから推定して表した参考値です。知能検査で測った値ではなく、標準化もしていません。",
  "norm.details.what.scale": "この値の尺度は平均 {iqMean}、標準偏差 {iqSd} です。",
  "norm.details.what.deviation":
    "推定偏差値（参考値・{reference}基準）は、同じ基準の分布の中での位置を、別の尺度で表した参考値です。",
  "norm.details.what.deviationScale": "この値の尺度は平均 {devMean}、標準偏差 {devSd} です。",
  "norm.details.chain.heading": "求め方の流れ",
  "norm.details.chain.jp.body":
    "θ の尺度は、項目パラメータの較正に使われた米国のオンライン標本のものです。この標本の年齢と学歴の構成を米国の人口統計に合わせて米国の成人の分布を求め、成人の能力に関する国際調査 PIAAC で見られる日本と米国の差と標準偏差の比を当てはめて、日本の成人の分布を求めています。計算の詳細は計算方法のページに載せています。",
  "norm.details.chain.us.body":
    "θ の尺度は、項目パラメータの較正に使われた米国のオンライン標本のものです。この標本の年齢と学歴の構成を、米国の {usYear} 年の人口統計の構成に合わせて重み付けし、米国の成人の分布を求めています。計算の詳細は計算方法のページに載せています。",
  "norm.details.assumptions.heading": "置いている仮定",
  "norm.details.assumptions.jp.body":
    "米国の成人の分布を求める二つの段階の仮定に加えて、三つ目の段階として次を仮定しています。PIAAC は読解力・数的思考力・問題解決能力を測る調査で、行列推理は測っていません。この三つの領域で見られる日本と米国の平均の差、標準偏差の比、年齢層ごとの位置が、行列推理にも当てはまると仮定しています。三つの領域の平均を中心に使い、領域の間の違いは区間の幅に含めています。",
  "norm.details.assumptions.us.body":
    "年齢と学歴の構成を合わせれば、標本と米国の成人の違いはとらえられると仮定しています。それで足りない分は、θ の単位で {allowance} の見込み幅として区間に含めています。この見込み幅は検証していない判断の値です。",
  "norm.details.limits.heading": "限界",
  "norm.details.limits.jp.body":
    "米国の成人の分布を求める二つの段階の限界に加えて、三つ目の段階にも限界があります。調査に回答した人の偏りは、回答率の違いも含めて補正しきれていません。NORYTHIA の問題と元の問題の難しさが同じかどうかは確かめていません。θ は、事前分布による較正標本の平均の側への引き寄せを測定の版ごとに補正した値ですが、この補正は、項目パラメータとモデルが正しいことと、すべての問題に時間内に回答したことを前提にしています。平均から離れた値ほど不確かさが大きく、正答がほぼ偶然の水準のときやほぼ全問に正答したときは、「以下」「以上」の形でしか示せません。米国の人口統計は {usAgeMin}〜{usAgeMax} 歳で、日本の対象（{ageMin}〜{ageMax} 歳）と年齢の範囲が少し違います。",
  "norm.details.limits.us.body":
    "較正標本の選ばれ方による偏りは補正しきれておらず、向きも分かりません。NORYTHIA の問題と元の問題の難しさが同じかどうかは確かめていません。θ は、事前分布による較正標本の平均の側への引き寄せを測定の版ごとに補正した値ですが、この補正は、項目パラメータとモデルが正しいことと、すべての問題に時間内に回答したことを前提にしています。平均から離れた値ほど不確かさが大きく、正答がほぼ偶然の水準のときやほぼ全問に正答したときは、「以下」「以上」の形でしか示せません。年齢層ごとの値は示しません。",
  "norm.details.limits.sets":
    "θ を補正する表は、人によって違う問題の組をならしたもので、問題の組ごとの違いは補正に含みません。",
  "norm.details.limits.short":
    "通常版の θ は、通常版の表で補正しています。問題数が少ないため、区間は詳細版より広く、端が「以下」「以上」の形になることも多くなります。",
  "norm.details.population.heading": "基準にした集団",
  "norm.details.population.jp.body":
    "基準は、PIAAC（{year} 年）の日本の調査対象と同じ、日本に住む {ageMin}〜{ageMax} 歳の成人です。{ageMax} 歳より上の方は、成人全体を基準にした値を参考にしてください。",
  "norm.details.population.us.body":
    "基準は、米国の人口統計（{usYear} 年）の対象と同じ、米国に住む {usAgeMin}〜{usAgeMax} 歳の成人です。",
  "norm.details.sensitivity.heading": "前提を変えたときの値",
  "norm.details.sensitivity.scope.all": "成人全体（{ageMin}〜{ageMax} 歳）を基準にした値で示します。",
  "norm.details.sensitivity.scope.age": "選んだ年齢層（{ageMin}〜{ageMax} 歳）を基準にした値で示します。",
  "norm.details.sensitivity.jp.body":
    "区間には、θ の単位で {allowance} の見込み幅を含めています。これは標本の選ばれ方の分 {selectionAllowance} と、日本へ当てはめる分 {transferAllowance} を足したもので、どちらも検証していない判断の値です。仮に基準にした集団の平均がこの幅だけ低かったとすると、推定 IQ（参考値・{reference}基準）は {ifLower}（約 95% 区間 {ifLowerLo}〜{ifLowerHi}）になります。同じだけ高かったとすると、推定 IQ（参考値・{reference}基準）は {ifHigher}（約 95% 区間 {ifHigherLo}〜{ifHigherHi}）になります。この二つの区間は、ずれを仮定として置いているため、見込み幅を含みません。",
  "norm.details.sensitivity.jp.body.outside":
    "区間には、θ の単位で {allowance} の見込み幅を含めています。これは標本の選ばれ方の分 {selectionAllowance} と、日本へ当てはめる分 {transferAllowance} を足したもので、どちらも検証していない判断の値です。仮に基準にした集団の平均がこの幅だけ低かったとすると、推定 IQ（参考値・{reference}基準）は {ifLower}（目安の区間 {ifLowerLo}〜{ifLowerHi}）になります。同じだけ高かったとすると、推定 IQ（参考値・{reference}基準）は {ifHigher}（目安の区間 {ifHigherLo}〜{ifHigherHi}）になります。この二つの区間は、ずれを仮定として置いているため、見込み幅を含みません。",
  "norm.details.sensitivity.us.body":
    "区間には、θ の単位で {allowance} の見込み幅を含めています。これは標本の選ばれ方の分で、検証していない判断の値です。仮に基準にした集団の平均がこの幅だけ低かったとすると、推定 IQ（参考値・{reference}基準）は {ifLower}（約 95% 区間 {ifLowerLo}〜{ifLowerHi}）になります。同じだけ高かったとすると、推定 IQ（参考値・{reference}基準）は {ifHigher}（約 95% 区間 {ifHigherLo}〜{ifHigherHi}）になります。この二つの区間は、ずれを仮定として置いているため、見込み幅を含みません。",
  "norm.details.sensitivity.us.body.outside":
    "区間には、θ の単位で {allowance} の見込み幅を含めています。これは標本の選ばれ方の分で、検証していない判断の値です。仮に基準にした集団の平均がこの幅だけ低かったとすると、推定 IQ（参考値・{reference}基準）は {ifLower}（目安の区間 {ifLowerLo}〜{ifLowerHi}）になります。同じだけ高かったとすると、推定 IQ（参考値・{reference}基準）は {ifHigher}（目安の区間 {ifHigherLo}〜{ifHigherHi}）になります。この二つの区間は、ずれを仮定として置いているため、見込み幅を含みません。",

  "sources.sspan.heading": "対称スパン課題の計算方法",
  "sources.sspan.intro":
    "対称スパン課題の結果として表示する「NORYTHIA Gwm θ（暫定）」と、基準にした集団の推定値の計算方法を説明します。数値はすべて現在読み込んでいる設定から表示しています。",
  "sspan.section.task": "課題",
  "sspan.section.short": "通常版",
  "sspan.section.scoring": "採点",
  "sspan.section.model": "回答モデル",
  "sspan.section.estimation": "能力の推定",
  "sspan.section.interval": "区間",
  "sspan.section.deadline": "判断の制限時間",
  "sspan.section.conditions": "実施の条件",
  "sspan.section.reference": "項目パラメータ",
  "sspan.section.status": "事前に決めた条件の判定",
  "sspan.section.norms": "推定値（参考値）の求め方",
  "sspan.section.normsScale": "推定値の尺度と区間",
  "sspan.section.limits": "仮定と限界",
  "sspan.method.task":
    "{rows} × {cols} のマスに出る四角の位置を、出た順に覚えながら、四角の前に出る {size} × {size} の白黒の模様が左右対称かを判断する課題です。覚える四角の数（セットの大きさ）は {minSize}〜{maxSize} で、大きさごとに {occurrences} 試行、全 {count} 試行を、{order}で出します。四角は {squareMs} ミリ秒ずつ示し、次の模様までの間は {gapMs} ミリ秒です。模様は NORYTHIA が測定ごとのシードから作り、元の課題の画像は使いません。練習は、四角だけ、判断だけ、両方の三つの部分で、採点しません。",
  "sspan.method.short":
    "通常版は、事前の登録のあとに足した版で、値を求める前に決めた方法と条件の外にあります。同じ大きさを {shortOccurrences} 試行ずつ、全 {shortCount} 試行を、{shortOrder}で出します。同じ項目パラメータで θ を求め、通常版の試行だけで作った正確な補正表で補正します。試行が少ないため、区間は詳細版より広くなります。",
  "sspan.method.order.fixed": "{list} の決まった順番",
  "sspan.method.order.blocked": "大きさをひとそろいずつ、そろいの中では測定ごとに無作為な順番",
  "sspan.method.order.shuffled": "測定ごとに無作為な順番",
  "sspan.method.scoring":
    "試行の得点は、正しい順番の位置で選んだ四角の数です。空白にした位置は点にならず、後の位置をずらしません。違う位置で選んだ四角も点になりません。",
  "sspan.method.model":
    "回答のモデルには、セットの大きさごとの一般化部分得点モデル（GPCM）を使い、同じ大きさの {occurrences} 試行でパラメータを共通にします。得点がまれなカテゴリは、値を求める前に決めた規則で隣のカテゴリとまとめます。",
  "sspan.method.estimation":
    "θ は EAP（事後分布の平均）で推定します。事前分布に標準正規分布 N(0,1) を置き、θ = {gridMin} から {gridMax} までを等間隔の {gridPoints} 点で区切った格子の上で求めます。EAP は事前分布の影響で較正標本の平均の側に引き寄せられるため、θ = {thetaMin} から {thetaMax} までの点のそれぞれで、すべての得点の組み合わせを数え上げて EAP の平均を求めた表で補正します。シミュレーションは使いません。表の端を越えるときは、端の値に「以下」「以上」を付けて示します。",
  "sspan.method.interval":
    "区間も同じ数え上げから作ります。各点で EAP の分布の中央の 95% の範囲を求めておき、回答から求めた EAP がその範囲に入る点を集めて区間とし、端は隣の点まで外側に広げます。約 95% という性質は、項目パラメータとモデルが正しく、中断せずに受けた場合のものです。",
  "sspan.method.deadline":
    "模様の判断の制限時間は、判断だけの練習 {practiceJudgments} 回の反応時間の平均に、標準偏差（{sdKind}）の {sdMultiplier} 倍を足した値です。元の手順の式をミリ秒に丸め、NORYTHIA が {minSeconds}〜{maxSeconds} 秒の範囲に収めます。時間内に判断しなかった模様は誤りとして数えます。",
  "sspan.method.sd.sample": "n − 1 で割るもの",
  "sspan.method.sd.population": "n で割るもの",
  "sspan.method.conditions":
    "この課題は監督のない環境で受けるものです。次のどれかに当たった結果も値はすべて示し、区間を「目安の区間」として注記します。一つ目は、本番の模様の判断の正答率（遅れた判断は誤り）が {minAccuracy} より低いときで、基準集団を選んだ規則と同じ値です。二つ目は、途中で中断してやり直した試行があるときです。中断した試行は別の内容で最初からやり直し、やり直しが {maxAttempt} 回に達したあとでさらに中断された試行は得点なしにします。三つ目は、このブラウザで {retakeDays} 日以内にこの課題を終えた記録があるときに始めたときです。メモなどの道具の使用は見分けられません。",
  "sspan.method.reference":
    "項目パラメータは、Wereszczyński ほかが記述した RODBUK のデータセットのオンラインの受検から、値を求める前に決めた方法で NORYTHIA が推定し直したものです（{n} 人）。パラメータは元の課題の画像での値で、NORYTHIA の模様に当てはめています。両者の難しさが同じかどうかは確かめていません。",
  "sspan.method.status.missed":
    "値を求める前に決めた条件のうち、{missed}を満たしていないため、試験的な課題として示します。方法と条件は、結果を見てから変えていません。",
  "sspan.method.status.met": "値を求める前に決めた条件をすべて満たしています。尺度は標準化していません。",
  "sspan.method.norms":
    "推定 IQ（参考値・ポーランドの若年成人基準）は、θ を基準にした集団の分布の中の位置に換算して表した参考値で、基準の名前を添えて、区間と一緒に示します。",
  "sspan.method.normsScale":
    "換算には、基準集団 {normN} 人の θ の分布（平均 {mean}、標準偏差 {sd}）を使い、位置 z を {iqMean} + {iqSd}z で表します。区間は、θ の区間に基準集団の平均と標準偏差の推定の誤差を左右それぞれ合わせて求め、見込み幅は {allowance} です。θ の区間の端が「以下」「以上」のときは、換算した区間の端もそのように示します。z が {zMin} 以下または {zMax} 以上のときは、その境界の値に「以下」「以上」を付けて示します。",
  "sspan.method.limits":
    "基準集団は、自分で応募したポーランドの {ageMin}〜{ageMax} 歳で、多くが女性、監督のないオンラインの受検です。ポーランドの若い成人全体ではなく、見込み幅を置いていないため、区間はこの違いを含みません。メモなどの道具の使用は、元のデータでも見分けられません。試行が少なく、得点の高い側では差がつきにくいため、精度は低く、とくに高い側の値は不確かです。図形の課題の推定値とは比べられません。",
  "sspan.conditionName.A1": "組ごとの適合",
  "sspan.conditionName.A2": "同じ大きさの試行の交換可能性",
  "sspan.conditionName.A3": "示す θ の周辺信頼性",
  "sspan.conditionName.A4": "θ の偏り",
  "sspan.conditionName.separator": "、",
  "sspan.condition.A1": "組ごとの適合: p 値 {value}（基準は {threshold} 以上）",
  "sspan.condition.A2": "同じ大きさの試行の交換可能性: p 値 {value}（基準は {threshold} 以上）",
  "sspan.condition.A3": "示す θ の周辺信頼性: {value}（基準は {threshold} 以上）",
  "sspan.condition.A4": "θ の偏りの最大: {value}（基準は {threshold} 以下）",
  "sspan.condition.refits": "推定し直しの失敗の割合 {share}（基準は {maxShare} 以下）",

  "sspan.top.what":
    "作業記憶の課題です。{rows} × {cols} のマスに一つずつ出る四角の位置を、出た順に覚えながら、間に出る白黒の模様が左右対称かを判断します。",
  "sspan.top.begin": "対称スパン課題を始める",
  "sspan.top.length": "{version}: 本番は全 {count} 試行で、練習を含めて約 {minutes} 分です。",
  "sspan.top.experimental":
    "この課題は試験的なものです。値を求める前に決めた精度の条件の一部を満たしていません。結果の画面で、満たしていない条件を示します。",
  "sspan.top.estimate":
    "結果には、θ に加えて、推定 IQ（参考値・ポーランドの若年成人基準）を区間と一緒に示します。図形の課題の推定値とは比べられません。",

  "sspan.start.title": "対称スパン課題（詳細版）を始める前に",
  "sspan.start.titleShort": "対称スパン課題を始める前に",
  "sspan.start.notice.what":
    "{rows} × {cols} のマスに一つずつ出る四角の位置を、出た順に覚えます。四角の前には {size} × {size} の白黒の模様が出るので、左右対称かどうかを判断します。最後に、四角の位置を出た順にマスで選びます。",
  "sspan.start.notice.vision":
    "四角と模様を見て回答するため、視覚を使います。色の違いを見分ける必要はありません。画面読み上げソフトでは回答できない形式です。",
  "sspan.start.notice.trials": "練習のあと、本番は全 {count} 試行です。一度に覚える四角の数は {minSize}〜{maxSize} 個です。",
  "sspan.start.notice.duration": "所要時間は練習を含めて約 {minutes} 分です。",
  "sspan.start.notice.deadline":
    "模様の判断には、判断の練習の速さから決める制限時間があります。時間内に判断しなかった模様は誤りとして数えます。",
  "sspan.start.notice.restart":
    "試行の途中でページを離れたり再読み込みしたりすると、その試行は別の内容で最初からやり直しになり、結果にその旨を添えます。",
  "sspan.start.consent.unaided": "メモや写真、ほかの人の手助け、AI などの道具を使わず、覚えて取り組みます",
  "sspan.start.begin": "練習へ進む",

  "sspan.practice.title": "練習",
  "sspan.practice.intro": "本番の前に、三つの部分に分けて練習します。練習は採点しません。",
  "sspan.practice.progress": "{current} / {total}",
  "sspan.practice.squares.heading": "四角の位置を覚える練習",
  "sspan.practice.squares.body":
    "マスに四角が一つずつ出ます。位置を出た順に覚え、最後にマスを出た順に選んでください。{trials} 回行います。",
  "sspan.practice.judgments.heading": "模様を判断する練習",
  "sspan.practice.judgments.body":
    "白黒の模様が左右対称かどうかを、なるべく速く正確に判断してください。{judgments} 回行います。この練習の速さから、本番の判断の制限時間を決めます。",
  "sspan.practice.combined.heading": "両方を組み合わせる練習",
  "sspan.practice.combined.body":
    "模様の判断と四角を交互に行い、最後に四角の位置を出た順に選びます。判断には制限時間があります。{trials} 回行います。",
  "sspan.practice.start": "始める",
  "sspan.practice.next": "次へ",
  "sspan.practice.judgment.correct": "正しい判断です。",
  "sspan.practice.judgment.incorrect": "誤った判断です。",
  "sspan.practice.recall.feedback": "{count} 個のうち {score} 個を、正しい順番の位置で選びました。",
  "sspan.practice.combined.feedback": "模様の判断は {total} 回のうち {correct} 回が、時間内の正しい判断でした。",
  "sspan.practice.limit": "本番の模様の判断の制限時間は {seconds} 秒です。",

  "sspan.trial.patternLabel": "{size} × {size} の白黒の模様",
  "sspan.trial.lead": "次の試行が始まります。",
  "sspan.trial.question": "この模様は左右対称ですか。",
  "sspan.trial.yes": "対称",
  "sspan.trial.no": "対称でない",
  "sspan.trial.gridSquare": "{rows} × {cols} のマス。四角が一つ出ています。",
  "sspan.trial.gridEmpty": "{rows} × {cols} のマス。四角は出ていません。",
  "sspan.trial.watch": "四角の位置を覚えてください。",
  "sspan.trial.recall.heading": "四角の位置を、出た順に選んでください。",
  "sspan.trial.recall.gridLabel": "{rows} × {cols} のマス",
  "sspan.trial.recall.cell": "{row} 行 {col} 列",
  "sspan.trial.recall.cellChosen": "{row} 行 {col} 列（{order} 番目に選択）",
  "sspan.trial.recall.count": "{total} 個のうち {count} 個を選びました。",
  "sspan.trial.recall.hint": "矢印キーでマスを移り、Enter キーかスペースキーで選べます。",
  "sspan.trial.recall.hintBlank":
    "覚えていない位置は「空白」で飛ばせます。",
  "sspan.trial.recall.blank": "空白",
  "sspan.trial.recall.clear": "選び直す",
  "sspan.trial.recall.submit": "回答する",

  "sspan.test.heading": "試行 {current}",
  "sspan.test.progress": "{current} 試行目（全 {max} 試行）",
  "sspan.test.readyHeading": "{current} 試行目",
  "sspan.test.ready": 
    "始めると、最後の試行まで続けて進みます。休むときは、四角の位置を選ぶ場面で「回答する」を押す前に休んでください。ページは離れないでください。",
  "sspan.test.begin": "始める",
  "sspan.test.restarted": "前の試行は途中で中断されたため、別の内容で最初からやり直します。結果にはその旨を添えます。",
  "sspan.test.elsewhere":
    "この試行は別のタブかウィンドウで進んでいます。このページで続けるには再読み込みしてください。試行は別の内容で最初からやり直しになります。",

  "sspan.result.scoreLabel": "NORYTHIA Gwm θ（暫定）",
  "sspan.result.note.processing": "模様の判断の正答率が低かったため、区間は目安として示しています。",
  "sspan.result.note.interrupted": "途中で中断してやり直した試行があったため、区間は目安として示しています。",
  "sspan.result.squares": "正しい順番の位置で選んだ四角: {total} 個のうち {score} 個（{count} 試行）",
  "sspan.result.referenceNote":
    "θ は、ポーランドのオンラインの受検の記録から NORYTHIA が推定し直した項目パラメータで求めています。模様は NORYTHIA が作ったもので、元の課題の模様での同等性は確かめていません。尺度も標準化していません。",
  "sspan.result.norm.heading": "ポーランドの若年成人（{ageMin}〜{ageMax} 歳）を基準にした推定値（参考値）",
  "sspan.result.iq": "推定 IQ（参考値・ポーランドの若年成人基準）",
  "sspan.result.norm.limits":
    "基準は、ポーランドで自分で応募した {ageMin}〜{ageMax} 歳の {n} 人で、多くが女性、監督のないオンラインの受検です。この値は、図形の課題の推定値とは比べられません。",
  "sspan.result.norm.note": "表示している値は推定値で、保証はありません。知能検査で測った値ではありません。",
  "sspan.share.include": "推定 IQ（参考値・ポーランドの若年成人基準）を含める",
  "sspan.share.image.title": "対称スパン課題（{count} 試行）",
  "sspan.share.line": "NORYTHIA の対称スパン課題に挑戦してみた（{count} 試行）。",
  "sspan.share.lineWithTheta": "NORYTHIA の対称スパン課題に挑戦してみた（{count} 試行）。Gwm θ（暫定）: {theta}",
  "sspan.share.lineShort": "NORYTHIA の対称スパン課題に挑戦してみた。",
  "sspan.share.lineShortWithTheta": "NORYTHIA 対称スパン課題。Gwm θ（暫定）: {theta}",
  "sspan.share.value":
    "推定 IQ（参考値・ポーランドの若年成人基準）: {iq}（約 95% 区間 {lo}〜{hi}）。",
  "sspan.share.value.outside":
    "推定 IQ（参考値・ポーランドの若年成人基準）: {iq}（目安の区間 {lo}〜{hi}）。",
  "sspan.share.value.edge": "推定 IQ（参考値・ポーランドの若年成人基準）: {iq}（{edge}）。",
  "sspan.share.limits": "対称スパン課題の基準はポーランドで自ら応募した{ageMin}〜{ageMax}歳、主に女性、オンライン。",
  "sspan.share.notComparable": "図形の課題の推定値とは比べられません。",
  "sspan.share.experimental": "試験的な課題。",
  "sspan.share.separator": "",
  "sspan.share.thetaDropped": "推定値を含めると文字数の上限を超えるため、θ の値は外しています。",

  "sspan.details.theta.body":
    "θ は、項目パラメータの尺度上での推定値です。試行ごとに、正しい順番の位置で選んだ四角の数を得点とし、セットの大きさごとの部分得点のモデルで求めた推定値（EAP）を、すべての得点の組み合わせを数え上げて求めた表で補正しています。パラメータは元の課題の模様で推定したもので、θ そのものは他の人との比較ではありません。",
  "sspan.details.interval.body":
    "区間は推定の不確かさを表します。本番は {count} 試行と少なく、得点の高い側では差がつきにくいため、区間は広く、上の端が「以上」の形になることも多くなります。",
  "sspan.details.processing":
    "模様の判断のうち、時間内に正しく判断したのは {total} 回のうち {correct} 回でした（注記するのは正答率が {threshold} より低いとき）。基準集団は、元のデータで正答率がこの値以上の人に限っているため、この結果の区間は目安として示しています。",
  "sspan.details.interrupted":
    "途中で中断して試行をやり直した回数は {restarts} 回、やり直しの上限に達して得点なしにした試行は {forfeited} 試行でした。やり直した試行は別の内容で受けていますが、区間を求める表は中断のない受検を前提にしているため、この結果の区間は目安として示しています。",
  "sspan.details.experimental.heading": "試験的な課題であること",
  "sspan.details.experimental.body":
    "値を求める前に決めた条件のうち、次のものを満たしていません。方法と条件は、結果を見てから変えていません。",
  "sspan.details.conditions.body":
    "この課題は監督のない環境で受けるものです。メモや写真などの道具は、元のデータでも NORYTHIA でも使えてしまい、見分けられません。そのため、基準集団にも道具を使った人が含まれているかもしれません。元のデータも、監督のないオンラインの受検で集めたものです。手助けや道具を使わないという確認が守られたかどうかは確かめられません。",
  "sspan.details.patterns":
    "模様は NORYTHIA がシードから作ったもので、元の課題の画像は使っていません。四角の色も元の課題と違います。項目パラメータは元の課題の画像で推定したもので、NORYTHIA の模様の難しさが同じかどうかは、データを集めないと分かりません。",
  "sspan.details.procedure":
    "四角は {squareMs} ミリ秒ずつ示し、次の模様までの間は {gapMs} ミリ秒です。四角を示す時間は元のデータの記録のとおりで、間の時間は NORYTHIA が決めました。模様の判断の制限時間は、判断の練習の反応時間の平均に標準偏差の {sdMultiplier} 倍を足した値で、NORYTHIA が {minSeconds}〜{maxSeconds} 秒の範囲に収めています。練習でだけ正誤を示します。",
  "sspan.details.norm.heading": "基準にした集団について",
  "sspan.details.norm.body":
    "基準は、ポーランドのオンラインの受検で、値を求める前に決めた規則で選んだ {n} 人です。参加者は自分で応募した {ageMin}〜{ageMax} 歳の人で、多くが女性でした。選ぶ規則には、模様の判断の正答率が {threshold} 以上であることを含みます。ポーランドの若い成人全体を表すものではなく、標準化もしていません。",
  "sspan.details.notComparable":
    "推定 IQ（参考値・ポーランドの若年成人基準）は、図形の課題の推定 IQ（参考値・日本の成人基準）や推定 IQ（参考値・米国の成人基準）とは、課題も基準も違うため比べられません。",

  "sources.mrot.heading": "心的回転課題の計算方法",
  "sources.mrot.intro":
    "心的回転課題の結果として表示する「NORYTHIA Gv θ（暫定）」と、基準にした集団の推定値の計算方法を説明します。数値はすべて現在読み込んでいる設定から表示しています。",
  "mrot.section.task": "課題",
  "mrot.section.short": "通常版",
  "mrot.section.scoring": "採点",
  "mrot.section.timeCounts": "制限時間",
  "mrot.section.model": "回答モデル",
  "mrot.section.estimation": "能力の推定",
  "mrot.section.interval": "区間と図の見込み幅",
  "mrot.section.conditions": "実施の条件",
  "mrot.section.reference": "項目パラメータ",
  "mrot.section.status": "事前に決めた条件の判定",
  "mrot.section.norms": "推定値（参考値）の求め方",
  "mrot.section.normsScale": "推定値の尺度と区間",
  "mrot.section.limits": "仮定と限界",
  "mrot.method.task":
    "見本の図と同じ図を回転させたものを、選択肢から選ぶ課題です。図は立方体 {cubes} 個をつないだもので、NORYTHIA の生成器で作った {figures} 個から測定ごとに {sittingFigures} 個を選んで使い、鉛直の軸のまわりに回します。選択肢の半分は見本の図を回転させたもの、残りは鏡に映した図を回転させたものです。選択肢の数（{alternativesSmall} 個か {alternativesLarge} 個）と並べ方（ばらばらか、左右の対）の組ごとに一つのブロックで、{blocks} ブロック、全 {count} 試行です。ブロックの順、図、角度は、元の研究で記録された度数に従って、測定ごとのシードから引きます。練習は {practice} 問で、採点せず、時間を区切らず、正誤を示します。",
  "mrot.method.short":
    "通常版は、事前の登録のあとに足した版で、値を求める前に決めた方法と条件の外にあります。{shortBlockNames}の {shortBlockCount} ブロック、全 {shortCount} 試行です。ブロックの順、図、角度は詳細版と同じ規則で引き、通常版のブロックだけを残します。同じ項目パラメータで θ を求め、通常版のブロックだけで作った正確な補正表（図の見込み幅を含む）で補正します。試行が少ないため、区間は詳細版より広くなります。",
  "mrot.method.short.block": "選択肢 {alternatives} 個のばらばらのブロック",
  "mrot.method.short.separator": "と",
  "mrot.method.scoring":
    "試行の得点は、選んだ選択肢のうち正しいものの数です。選択肢が {alternativesSmall} 個の試行は最大 {correctSmall} 点、{alternativesLarge} 個の試行は最大 {correctLarge} 点で、正しい選択肢の数より多くは選べません。ブロックの得点は試行の得点の和で、どのブロックも最大 {blockMax} 点です。選択肢が {alternativesLarge} 個の試行は、元の研究ではすべて正しいときだけ点になりますが、NORYTHIA は正しく選んだ数を得点にし、基準もこの採点で数え直しています。",
  "mrot.method.timeCounts":
    "各ブロックの制限時間は {blockSeconds} 秒で、制限時間までに答えた分だけが得点になります。届かなかった試行は得点にならず、制限時間の時点で答えている途中の試行は、それまでに選んだ選択肢で採点します。この課題に限り、元の研究とその基準が時間を区切って測ったものなので、時間内に解けた量を採点します。反応時間そのものは採点に使いません。",
  "mrot.method.model":
    "回答のモデルには、{blocks} つのブロックの得点をそれぞれ一つの多値の項目とする一般化部分得点モデル（GPCM）を使います。得点がまれなカテゴリは、値を求める前に決めた規則で隣のカテゴリとまとめます。",
  "mrot.method.estimation":
    "θ は EAP（事後分布の平均）で推定します。事前分布に標準正規分布 N(0,1) を置き、θ = {gridMin} から {gridMax} までを等間隔の {gridPoints} 点で区切った格子の上で求めます。EAP は事前分布の影響で較正標本の平均の側に引き寄せられるため、θ = {thetaMin} から {thetaMax} までの点のそれぞれで、すべての得点の組み合わせを数え上げて EAP の平均を求めた表で補正します。シミュレーションは使いません。表の端を越えるときは、端の値に「以下」「以上」を付けて示します。",
  "mrot.method.interval":
    "区間も同じ数え上げから作ります。各点で EAP の分布の中央の 95% の範囲を求めておき、回答から求めた EAP がその範囲に入る点を集めて区間とし、端は隣の点まで外側に広げます。NORYTHIA の図はまだ誰も答えたことがないため、元の研究の図どうしの違いから見積もった図の見込み幅（θ の単位で標準偏差 {sdTheta}）で分布を混ぜてから範囲を求めます。この見込み幅は、NORYTHIA の図と元の図の系統的な違いは含みません。約 95% という性質は、項目パラメータとモデルが正しく、中断せずに受けた場合のものです。",
  "mrot.method.conditions":
    "この課題は監督のない環境で受けるものです。次のどれかに当たった結果も値はすべて示し、区間を「目安の区間」として注記します。一つ目は、選んだ選択肢のうち正しいものの割合が {minAccuracy} より低いときで、元の研究の外れ値の手続きの一つと同じ値です。二つ目は、ブロックの途中でページを離れたか再読み込みしたとき、端末の時計とページの時計が {clockTolerance} ミリ秒を超えてずれたか時計が戻っていたとき、同じブロックで続けた二つの回答の間が {minStep} ミリ秒より短かったときです。三つ目は、このブラウザで {retakeDays} 日以内にこの課題を終えた記録があるときに始めたときです。時間はこの端末の時計で測っていて、確かめられていません。メモなどの道具の使用は見分けられません。",
  "mrot.method.reference":
    "項目パラメータは、Jost と Jansen の研究の PsychArchives のデータセットから、値を求める前に決めた方法で NORYTHIA が推定し直したものです（{n} 人）。パラメータは元の研究の図での値で、NORYTHIA の図に当てはめています。",
  "mrot.method.status.missed":
    "値を求める前に決めた条件のうち、{missed}を満たしていないため、試験的な課題として示します。方法と条件は、結果を見てから変えていません。",
  "mrot.method.status.met": "値を求める前に決めた条件をすべて満たしています。尺度は標準化していません。",
  "mrot.method.norms":
    "推定 IQ（参考値・ドイツ語圏のオンライン標本基準）は、θ を基準にした集団の分布の中の位置に換算して表した参考値で、基準の名前を添えて、区間と一緒に示します。",
  "mrot.method.normsScale":
    "換算には、基準集団 {normN} 人の θ の分布（平均 {mean}、標準偏差 {sd}）を使い、位置 z を {iqMean} + {iqSd}z で表します。区間は、θ の区間に基準集団の平均と標準偏差の推定の誤差を左右それぞれ合わせて求め、見込み幅は {allowance} です。θ の区間の端が「以下」「以上」のときは、換算した区間の端もそのように示します。z が {zMin} 以下または {zMax} 以上のときは、その境界の値に「以下」「以上」を付けて示します。",
  "mrot.method.limits":
    "基準集団は、ドイツ語圏のオンラインパネルで監督なしに受けた {ageMin}〜{ageMax} 歳で、女性と男性がほぼ半数ずつです。ドイツ語圏の成人全体ではなく、見込み幅を置いていないため、区間はこの違いを含みません。元の研究は、標本に対する値を使う外れ値の手続きも当てていて、NORYTHIA はそれを当てられないため、利用者の確かめは基準集団より少なくなります。速さも得点に入るため、画面の大きさ、入力の方法、端末の速さで値が変わり、元の研究の端末は記録されていません。図形の課題や対称スパン課題の推定値とは比べられません。",
  "mrot.conditionName.A1": "ブロックの間の相関の適合",
  "mrot.conditionName.A2": "得点の合計の分布の適合",
  "mrot.conditionName.A3": "示す θ の周辺信頼性",
  "mrot.conditionName.A4": "θ の偏り",
  "mrot.conditionName.separator": "、",
  "mrot.condition.A1": "ブロックの間の相関の適合: p 値 {value}（基準は {threshold} 以上）",
  "mrot.condition.A2": "得点の合計の分布の適合: p 値 {value}（基準は {threshold} 以上）",
  "mrot.condition.A3": "示す θ の周辺信頼性: {value}（基準は {threshold} 以上）",
  "mrot.condition.A4": "θ の偏りの最大: {value}（基準は {threshold} 以下）",
  "mrot.condition.refits": "推定し直しの失敗の割合 {share}（基準は {maxShare} 以下）",

  "mrot.top.what":
    "視空間の課題です。見本の図と同じ図を回転させたものを、鏡に映した図と見分けて選びます。時間を区切ったブロックで行い、速さも得点に入ります。",
  "mrot.top.begin": "心的回転課題を始める",
  "mrot.top.length":
    "{version}: 本番は {blocks} ブロック、全 {count} 試行で、練習を含めて約 {minutes} 分です。",
  "mrot.top.experimental":
    "この課題は試験的なものです。値を求める前に決めた条件の一部を満たしていません。結果の画面で、満たしていない条件を示します。",
  "mrot.top.estimate":
    "結果には、θ に加えて、推定 IQ（参考値・ドイツ語圏のオンライン標本基準）を区間と一緒に示します。ほかの課題の推定値とは比べられません。",

  "mrot.start.title": "心的回転課題（詳細版）を始める前に",
  "mrot.start.titleShort": "心的回転課題を始める前に",
  "mrot.start.notice.what":
    "左に見本の図が出ます。立方体をつないだ図です。右の選択肢のうち、見本の図を回転させたものを選んでください。残りの選択肢は、鏡に映した図を回転させたもので、回転させても見本と重なりません。",
  "mrot.start.notice.vision":
    "図を見て回答するため、視覚を使います。色の違いを見分ける必要はありません。画面読み上げソフトでは回答できない形式です。",
  "mrot.start.notice.blocks":
    "練習のあと、本番は {blocks} ブロック、全 {count} 試行です。各ブロックの制限時間は {blockSeconds} 秒で、制限時間までに答えた分だけが得点になります。",
  "mrot.start.notice.duration": "所要時間は練習を含めて約 {minutes} 分です。",
  "mrot.start.notice.device":
    "速さも得点に入るため、小さい画面、タッチでの操作、動きの遅い端末では値が低くなることがあります。大きい画面のパソコンで受けることをお勧めします。",
  "mrot.start.notice.clock":
    "ブロックを始めると、ページを離れたり再読み込みしたりしても時間は止まらず、ブロックもやり直せません。ブロックの途中で離れると、結果にその旨を添えます。ブロックの間は自分のペースで休めます。",
  "mrot.start.consent.unaided": "メモや写真、ほかの人の手助け、AI などの道具を使わずに取り組みます",
  "mrot.start.begin": "練習へ進む",

  "mrot.practice.title": "練習",
  "mrot.practice.intro":
    "本番の前に {trials} 問を練習します。練習は採点せず、時間も区切りません。答えると、選んだ選択肢が正しいかどうかを示します。",
  "mrot.practice.progress": "{current} / {total}",
  "mrot.practice.feedback": "選んだ {selected} 個のうち {correct} 個が正しい選択肢でした（正しい選択肢は {needed} 個）。",
  "mrot.practice.next": "次へ",

  "mrot.trial.instruction": "見本の図を回転させたものを、選択肢から {correct} 個選んでください。",
  "mrot.trial.target": "見本の図",
  "mrot.trial.alternatives": "選択肢",
  "mrot.trial.alternative": "選択肢 {n}",
  "mrot.trial.count": "{needed} 個のうち {count} 個を選びました。",
  "mrot.trial.hint": "Tab キーで選択肢を移り、Enter キーかスペースキーで選ぶか外せます。",
  "mrot.trial.confirm": "回答する",
  "mrot.trial.correct": "正しい",
  "mrot.trial.wrong": "誤り",
  "mrot.trial.correctMissed": "正しい（選んでいない）",

  "mrot.test.heading": "ブロック {current}",
  "mrot.test.progress": "{current} ブロック目（全 {max} ブロック）",
  "mrot.test.readyHeading": "{current} ブロック目",
  "mrot.test.ready":
    "このブロックは {trials} 試行で、選択肢は {alternatives} 個、そのうち正しいものは {correct} 個です。制限時間は {blockSeconds} 秒です。始めると、ページを離れても時間は止まりません。",
  "mrot.test.previousDone": "前のブロックが終わりました。準備ができたら次のブロックを始めてください。",
  "mrot.test.begin": "ブロックを始める",
  "mrot.test.timer": "残り時間",
  "mrot.test.timeLeft": "残り {seconds} 秒",
  "mrot.test.trial": "{current} 試行目（全 {max} 試行）",

  "mrot.result.scoreLabel": "NORYTHIA Gv θ（暫定）",
  "mrot.result.note.accuracy": "選んだ選択肢の正答率が低かったため、区間は目安として示しています。",
  "mrot.result.note.interrupted":
    "ブロックの途中でページを離れたか、時計のずれや短すぎる間隔の回答があったため、区間は目安として示しています。",
  "mrot.result.selections": "正しく選んだ選択肢: {max} のうち {score}（全 {count} 試行のうち {reached} 試行に回答）",
  "mrot.result.referenceNote":
    "θ は、ドイツ語圏のオンラインの受検の記録から NORYTHIA が推定し直した項目パラメータで求めています。図は NORYTHIA が作ったもので、まだ誰も答えたことがありません。区間には図による違いの見込み幅を含めています。尺度は標準化していません。",
  "mrot.result.selfTimed": "時間はこの端末の時計で測っていて、確かめられていません。",
  "mrot.result.device": "速さも得点に入るため、小さい画面、タッチでの操作、動きの遅い端末では値が低くなることがあります。",
  "mrot.result.norm.heading": "ドイツ語圏のオンライン標本（{ageMin}〜{ageMax} 歳）を基準にした推定値（参考値）",
  "mrot.result.iq": "推定 IQ（参考値・ドイツ語圏のオンライン標本基準）",
  "mrot.result.norm.limits":
    "基準は、ドイツ語圏のオンラインパネルで監督なしに受けた {ageMin}〜{ageMax} 歳の {n} 人で、女性と男性がほぼ半数ずつです。この値は、図形の課題や対称スパン課題の推定値とは比べられません。",
  "mrot.result.norm.note": "表示している値は推定値で、保証はありません。知能検査で測った値ではありません。",
  "mrot.share.include": "推定 IQ（参考値・ドイツ語圏のオンライン標本基準）を含める",
  "mrot.share.image.title": "心的回転課題（{count} 試行）",
  "mrot.share.line": "NORYTHIA の心的回転課題に挑戦してみた（{count} 試行）。",
  "mrot.share.lineWithTheta": "NORYTHIA の心的回転課題に挑戦してみた（{count} 試行）。Gv θ（暫定）: {theta}",
  "mrot.share.lineShort": "NORYTHIA の心的回転課題に挑戦してみた。",
  "mrot.share.lineShortWithTheta": "NORYTHIA 心的回転課題。Gv θ（暫定）: {theta}",
  "mrot.share.value":
    "推定 IQ（参考値・ドイツ語圏のオンライン標本基準）: {iq}（約 95% 区間 {lo}〜{hi}）。",
  "mrot.share.value.outside":
    "推定 IQ（参考値・ドイツ語圏のオンライン標本基準）: {iq}（目安の区間 {lo}〜{hi}）。",
  "mrot.share.value.edge": "推定 IQ（参考値・ドイツ語圏のオンライン標本基準）: {iq}（{edge}）。",
  "mrot.share.limits": "心的回転課題の基準はドイツ語圏のオンライン標本{ageMin}〜{ageMax}歳、監督なし。",
  "mrot.share.notComparable": "ほかの課題の推定値とは比べられません。",
  "mrot.share.experimental": "試験的な課題。",
  "mrot.share.separator": "",
  "mrot.share.thetaDropped": "推定値を含めると文字数の上限を超えるため、θ の値は外しています。",

  "mrot.details.theta.body":
    "θ は、項目パラメータの尺度上での推定値です。ブロックごとに、正しく選んだ選択肢の数を得点とし、ブロックごとの部分得点のモデルで求めた推定値（EAP）を、すべての得点の組み合わせを数え上げて求めた表で補正しています。パラメータは元の研究の図で推定したもので、θ そのものは他の人との比較ではありません。",
  "mrot.details.interval.body":
    "区間は推定の不確かさを表します。NORYTHIA の図はまだ誰も答えたことがないため、区間には、元の研究の図どうしの違いから見積もった図の見込み幅（θ の単位で標準偏差 {sdTheta}）を含めています。NORYTHIA の図と元の図の系統的な違いは含みません。",
  "mrot.details.accuracy":
    "選んだ選択肢 {total} 個のうち、正しいものは {correct} 個でした（注記するのは割合が {threshold} より低いとき）。元の研究は、この割合が低い人を外れ値として除いているため、この結果の区間は目安として示しています。",
  "mrot.details.interrupted":
    "ブロックの途中でページを離れたか再読み込みした回数は {hidden} 回、時計のずれは {clock} 回、{minStep} ミリ秒より短い間隔で続けた回答は {quickSteps} 回でした。区間を求める表は中断のない受検を前提にしているため、この結果の区間は目安として示しています。",
  "mrot.details.experimental.heading": "試験的な課題であること",
  "mrot.details.experimental.body":
    "値を求める前に決めた条件のうち、次のものを満たしていません。方法と条件は、結果を見てから変えていません。",
  "mrot.details.conditions.body":
    "この課題は監督のない環境で受けるものです。メモや写真などの道具は、元の研究でも NORYTHIA でも使えてしまい、見分けられません。元の研究も、監督のないオンラインの受検で集めたものです。手助けや道具を使わないという確認が守られたかどうかは確かめられません。",
  "mrot.details.selfTimed":
    "時間はこの端末の時計で測っていて、確かめられていません。各ブロックの始まりと締め切りの時刻は、ブロックを始めたときに一度だけ保存し、その後は変えません。保存データはこのブラウザの中で書き換えられるため、ありえない値は見つけられますが、すべての書き換えは見分けられません。",
  "mrot.details.device":
    "時間内に答えた分だけが得点になるため、画面の大きさ、入力の方法、端末の速さで値が変わります。元の研究の端末は記録されていません。大きい画面のパソコンで受けることをお勧めします。",
  "mrot.details.figures":
    "図は NORYTHIA が自前の生成器で作った {figures} 個で、受けるたびにその中から {sittingFigures} 個を選んで出します。元の研究の図は使っていません。NORYTHIA の図はまだ誰も答えたことがなく、元の図と同じ難しさかどうかは、データを集めないと分かりません。",
  "mrot.details.scoring":
    "選択肢が {alternativesLarge} 個の試行は、正しく選んだ数を得点にしています。元の研究は {correctLarge} つすべてが正しいときだけ点にしていて、採点が違うため、元の研究で報告された得点とは比べられません。基準は NORYTHIA の採点で数え直したものです。",
  "mrot.details.norm.heading": "基準にした集団について",
  "mrot.details.norm.body":
    "基準は、ドイツ語圏の二つのオンラインパネルで集めた元の研究の分析の標本 {n} 人で、{ageMin}〜{ageMax} 歳、女性と男性がほぼ半数ずつです。ドイツ語圏の成人全体を表すものではなく、標準化もしていません。",
  "mrot.details.notComparable":
    "推定 IQ（参考値・ドイツ語圏のオンライン標本基準）は、図形の課題の推定 IQ（参考値・日本の成人基準）や推定 IQ（参考値・米国の成人基準）、対称スパン課題の推定 IQ（参考値・ポーランドの若年成人基準）とは、課題も基準も違うため比べられません。",

  "sources.scode.heading": "符号置換課題の計算方法",
  "sources.scode.intro":
    "符号置換課題の結果として表示する「NORYTHIA Gs z（暫定）」と、基準にした集団の推定値の計算方法を説明します。数値はすべて現在読み込んでいる設定から表示しています。",
  "scode.section.task": "課題",
  "scode.section.scoring": "採点",
  "scode.section.timeCounts": "制限時間",
  "scode.section.interval": "区間",
  "scode.section.conditions": "実施の条件",
  "scode.section.reference": "誤差の出どころ",
  "scode.section.status": "事前に決めた条件の判定",
  "scode.section.norms": "推定値（参考値）の求め方",
  "scode.section.normsScale": "推定値の尺度と区間",
  "scode.section.ageBands": "年齢層ごとの値",
  "scode.section.limits": "仮定と限界",
  "scode.method.task":
    "数字と記号の対応表を見ながら、出た記号に対応する数字をできるだけ速く入れる課題です。対応表は本番のあいだずっと示します。記号は {digits} 個で、NORYTHIA の生成器で作った {glyphSets} 組のうち、測定ごとに一組を使います。どの組を使うかと、数字と記号の組み合わせは、測定ごとのシードから決めます。出る記号の順も同じシードから引き、同じ記号は続けて出しません。練習は {practice} 問で、本番と同じ組み合わせを使い、採点せず、時間を区切らず、正誤を示します。",
  "scode.method.scoring":
    "どの回答でも次の記号に進み、本番では正誤を示しません。得点は、制限時間までに正しく答えた数です。誤った回答は得点を引きません。回答はキーボードの数字か画面の数字のボタンで入れます。保存する回答は最大 {maxResponses} 件で、これは保存の上限で、得点の上限ではありません。",
  "scode.method.timeCounts":
    "本番の制限時間は {limitSeconds} 秒で、締め切りより前に記録した回答だけを数えます。元の研究とその基準が時間を区切って測ったものなので、この課題では時間内に正しく答えた数を採点し、速さが得点そのものになります。",
  "scode.method.interval":
    "区間は、正しく答えた数の両側に同じ点数 {halfWidth} をとり、下の端を切り下げ、上の端を切り上げて整数にした範囲の両端を、値と同じ表で読んだものです。点数の幅は、粗点の誤差 {semRaw} の {zCrit} 倍に、数を丸める分の {rounding} を足したものです。誤差の大きさはどの得点でもどの年齢でも同じと仮定していて、データでは確かめられません。区間は、正しく答えた数そのものに中心を置き、集団の平均の側には寄せていません。約 95% という性質は、この誤差のモデルが正しく、中断せずに受けた場合のものです。",
  "scode.method.conditions":
    "この課題は監督のない環境で受けるものです。次のどれかに当たった結果も値はすべて示し、区間を「目安の区間」として注記します。一つ目は、正しい回答の割合が {minAccuracy} より低いとき、または回答がなかったときです。どの回答でも次に進むため、でたらめにキーを押すと数が増えるので、その印です。二つ目は、本番の途中でページを離れたか再読み込みしたとき、端末の時計とページの時計が {clockTolerance} ミリ秒を超えてずれたか時計が戻っていたとき、続けた二つの回答の間が {minStep} ミリ秒より短かったときです。三つ目は、保存する回答が上限の {maxResponses} 件に達したときです。四つ目は、画面の数字のボタンで一度でも答えたときです。五つ目は、このブラウザで {retakeDays} 日以内にこの課題を終えた記録があるときに始めたときです。時間はこの端末の時計で測っていて、確かめられていません。メモなどの道具の使用は見分けられません。",
  "scode.method.reference":
    "元の研究のデータは各人の得点を一つだけ持つため、項目の単位のモデルは使いません。誤差は、古い版の同じ課題の再検査の相関 {published}（年齢の層の中で並べ替えて尺度にした得点の相関）を、元のデータの古い版の年齢層の中の得点の広がり {sdRef} に当てはめて、粗点の単位で {semRaw} と求めています。再検査の相関は、別の得点の定義（正答の数から誤答の数を引いた値）と、二回の受検のあいだの訓練のもとでの値です。",
  "scode.method.status.missed":
    "値を求める前に決めた条件のうち、{missed}を満たしていないため、試験的な課題として示します。方法と条件は、結果を見てから変えていません。誤差の大きさの確かめは、移した誤差と基準の得点の広がりの比で、この課題の信頼性を測ったものではありません。",
  "scode.method.status.met":
    "値を求める前に決めた条件をすべて満たしています。誤差の大きさの確かめは、この課題の信頼性を測ったものではありません。尺度は標準化していません。",
  "scode.method.norms":
    "推定 IQ（参考値・英語圏のオンライン標本基準）は、正しく答えた数を、基準にした集団の得点の分布の中の位置に換算して表した参考値で、基準の名前を添えて、区間と一緒に示します。",
  "scode.method.normsScale":
    "換算には、基準集団 {normN} 人の得点ごとの人数の累積の割合から作った表を使います。ある数の位置 z は、その数より下の人数とその数の人数の半分の和を全体の人数で割った割合を、標準正規分布の分位点に直したものです。推定値は {iqMean} + {iqSd}z で表し、区間の両端も同じ表で読みます。表の端より外の数は端の値に「以下」「以上」を付けて示し、z は {zMin} から {zMax} の外には出しません。見込み幅は {allowance} です。",
  "scode.method.ageBands":
    "結果の詳しい説明では、{bands} つの年齢層から一つを選ぶと、その年齢層の表で読んだ推定値も示します。区間の点数の幅は同じで、年齢層の表で読みます。一つの年齢層の中では人どうしの違いが小さく表が急になるため、区間はふつう広くなりますが、広さは数と年齢層の表の端の位置によって変わります。誤差が年齢層の得点の広がり以上になる年齢層は選べません。選んだ年齢層はこの画面の中だけで使い、保存せず、共有する文にも入れません。",
  "scode.method.limits":
    "基準集団は、米国、カナダ、オーストラリア、ニュージーランドでオンラインの訓練サービスを使う {ageMin}〜{ageMax} 歳の人が、監督なしに初めて受けた記録で、女性が約 {women}、年齢の中央値は {ageMedian} 歳です。この標本では年齢とともに得点が大きく下がるため、全体を基準にした値には年齢の違いが混ざります。英語圏の成人全体ではなく、見込み幅を置いていないため、区間はこの違いを含みません。元の研究の記号、入力の方法、誤りの扱いは記録されておらず、NORYTHIA の記号、対応表、入力、誤りの扱いではまだ誰も受けていないため、その影響は分からず、区間にも含みません。速さが得点になるため、入力の方法、画面、端末で値が変わります。図形の課題、対称スパン課題、心的回転課題の推定値とは比べられません。",
  "scode.conditionName.A1": "誤差の大きさの確かめ（全体の粗点の信頼性）",
  "scode.conditionName.A2": "古い版と今の版の表の差",
  "scode.conditionName.A3": "年齢層の中の粗点の信頼性",
  "scode.conditionName.separator": "、",
  "scode.condition.A1":
    "誤差の大きさの確かめ（全体の粗点の信頼性）: {value}（基準は {threshold} 以上）。移した誤差と基準の得点の広がりの比で、この課題の信頼性を測ったものではありません",
  "scode.condition.A2": "古い版と今の版の表の差の最大: {value}（基準は {threshold} 以下）",
  "scode.condition.A3": "年齢層の中の粗点の信頼性の最小: {value}（基準は {threshold} 以上）",

  "scode.top.what":
    "処理の速さの課題です。数字と記号の対応表を見ながら、出た記号に対応する数字をできるだけ速く入れます。時間を区切って行い、時間内に正しく答えた数が得点になります。",
  "scode.top.begin": "符号置換課題を始める",
  "scode.top.length": "本番は {limitSeconds} 秒で、練習を含めて約 {minutes} 分です。",
  "scode.top.experimental":
    "この課題は試験的なものです。値を求める前に決めた条件の一部を満たしていません。結果の画面で、満たしていない条件を示します。",
  "scode.top.estimate":
    "結果には、Gs z に加えて、推定 IQ（参考値・英語圏のオンライン標本基準）を区間と一緒に示します。ほかの課題の推定値とは比べられません。",

  "scode.start.title": "符号置換課題を始める前に",
  "scode.start.notice.what":
    "画面の上に、数字と記号の対応表が出ます。その下に記号が一つずつ出るので、対応表でその記号の上にある数字を入れてください。どの回答でも次の記号に進み、本番では正誤を示しません。",
  "scode.start.notice.time":
    "練習のあと、本番は {limitSeconds} 秒です。ボタンで始め、時間内に正しく答えた数が得点になります。誤った回答は得点を引きませんが、正しい回答の割合が低いと、結果にその旨を添えます。",
  "scode.start.notice.duration": "所要時間は練習を含めて約 {minutes} 分です。",
  "scode.start.notice.device":
    "速さが得点になるため、入力の方法、画面、端末で値が変わります。キーボードのある端末で、数字キーで答えることをお勧めします。画面の数字のボタンでも答えられますが、使うと結果にその旨を添え、区間を目安として示します。",
  "scode.start.notice.halfWidth":
    "数字は半角で入れてください。うまく入らないときは、日本語入力を切って半角入力にしてください。練習で確かめられます。",
  "scode.start.notice.vision":
    "記号を見て答えるため、視覚を使います。色の違いを見分ける必要はありません。画面読み上げソフトでは回答できない形式です。",
  "scode.start.notice.clock":
    "本番を始めると、ページを離れたり再読み込みしたりしても時間は止まらず、やり直せません。途中で離れると、結果にその旨を添えます。",
  "scode.start.consent.unaided": "メモや写真、ほかの人の手助け、AI などの道具を使わずに取り組みます",
  "scode.start.begin": "練習へ進む",

  "scode.practice.title": "練習",
  "scode.practice.intro": "本番の前に {trials} 問を練習します。採点も時間制限もありません。対応表は本番と同じです。",
  "scode.practice.progress": "{current} / {total}",
  "scode.practice.correct": "正しい数字でした。",
  "scode.practice.wrong": "違います。前の記号の数字は {digit} でした。",
  "scode.practice.unrecognized":
    "数字として受け付けられませんでした。半角の数字で入れてください。日本語入力がオンのときは、半角入力に切り替えてください。",
  "scode.practice.toTest": "本番へ進む",

  "scode.trial.legend": "数字と記号の対応表",
  "scode.trial.legendItem": "数字 {digit} の記号",
  "scode.trial.symbol": "答える記号",
  "scode.trial.prompt": "この記号の数字を入れてください。",
  "scode.trial.keypad": "数字のボタン",
  "scode.trial.hint": "キーボードの数字キーか、下の数字のボタンで答えます。",

  "scode.test.heading": "本番",
  "scode.test.ready": "本番は {limitSeconds} 秒です。始めると、ページを離れても時間は止まりません。準備ができたら始めてください。",
  "scode.test.begin": "本番を始める",
  "scode.test.timer": "残り時間",
  "scode.test.timeLeft": "残り {seconds} 秒",
  "scode.test.capped": "保存できる回答の上限に達しました。時間が終わるまでお待ちください。",

  "scode.result.scoreLabel": "NORYTHIA Gs z（暫定）",
  "scode.result.count": "{limitSeconds} 秒で正しく答えた数: {count}（回答の数 {responses}）",
  "scode.result.note.accuracy": "正しい回答の割合が低かったか、回答がなかったため、区間は目安として示しています。",
  "scode.result.note.interrupted":
    "本番の途中でページを離れたか、時計のずれや短すぎる間隔の回答があったため、区間は目安として示しています。",
  "scode.result.note.capped": "保存できる回答の上限に達したため、数はふつうの得点としては扱わず、区間は目安として示しています。",
  "scode.result.note.pointer": "画面の数字のボタンで答えた回答があるため、区間は目安として示しています。",
  "scode.result.referenceNote":
    "z は、英語圏のオンライン標本の得点ごとの人数の累積の割合から作った表で、正しく答えた数を読んだ値です。区間は、数の両側に同じ点数をとり、同じ表で読んだものです。尺度は標準化していません。",
  "scode.result.selfTimed":
    "時間はこの端末の時計で測っていて、確かめられていません。数はこのブラウザに保存した回答から求めていて、書き換えを防いではいません。",
  "scode.result.device": "速さが得点になるため、入力の方法、画面、端末で値が変わります。",
  "scode.result.age":
    "この標本では年齢とともに得点が大きく下がるため、全体を基準にした値には年齢の違いが混ざります。結果の詳しい説明では、年齢層ごとの値も見られます。",
  "scode.result.norm.heading": "英語圏のオンライン標本（{ageMin}〜{ageMax} 歳）を基準にした推定値（参考値）",
  "scode.result.iq": "推定 IQ（参考値・英語圏のオンライン標本基準）",
  "scode.result.norm.limits":
    "基準は、米国、カナダ、オーストラリア、ニュージーランドでオンラインの訓練サービスを使う {ageMin}〜{ageMax} 歳の {n} 人が監督なしに受けた記録で、女性が約 {women}、年齢の中央値は {ageMedian} 歳です。この値は、図形の課題、対称スパン課題、心的回転課題の推定値とは比べられません。",
  "scode.result.norm.note": "表示している値は推定値で、保証はありません。知能検査で測った値ではありません。",
  "scode.share.include": "推定 IQ（参考値・英語圏のオンライン標本基準）を含める",
  "scode.share.image.title": "符号置換課題（{limitSeconds} 秒）",
  "scode.share.includeZ": "Gs z の値を含める",
  "scode.share.line": "NORYTHIA の符号置換課題に挑戦してみた（{limitSeconds} 秒）。",
  "scode.share.lineWithZ": "NORYTHIA の符号置換課題に挑戦してみた（{limitSeconds} 秒）。Gs z（暫定）: {z}",
  "scode.share.lineShort": "NORYTHIA の符号置換課題に挑戦してみた。",
  "scode.share.lineShortWithZ": "NORYTHIA 符号置換課題。Gs z（暫定）: {z}",
  "scode.share.value":
    "推定 IQ（参考値・英語圏のオンライン標本基準）: {iq}（約 95% 区間 {lo}〜{hi}）。",
  "scode.share.value.outside":
    "推定 IQ（参考値・英語圏のオンライン標本基準）: {iq}（目安の区間 {lo}〜{hi}）。",
  "scode.share.value.edge": "推定 IQ（参考値・英語圏のオンライン標本基準）: {iq}（{edge}）。",
  "scode.share.atOrAbove": "≥{value}",
  "scode.share.atOrBelow": "≤{value}",
  "scode.share.limits": "符号置換の基準: 英語圏オンライン{ageMin}〜{ageMax}歳。",
  "scode.share.notComparable": "他課題と比較不可。",
  "scode.share.experimental": "試験的（未達: {ids}）。",
  "scode.share.idSeparator": "・",
  "scode.share.notes": "目安: {notes}。",
  "scode.share.note.accuracy": "正答率",
  "scode.share.note.interrupted": "中断",
  "scode.share.note.capped": "上限",
  "scode.share.note.pointer": "ボタン",
  "scode.share.note.retake": "再受検",
  "scode.share.noteSeparator": "・",
  "scode.share.separator": "",
  "scode.share.zDropped": "推定値を含めると文字数の上限を超えるため、Gs z の値は外しています。",

  "scode.details.z.heading": "Gs z について",
  "scode.details.z.body":
    "Gs z は、正しく答えた数を、基準にした集団の得点ごとの人数の累積の割合から作った表で読んだ位置です。項目の単位のモデルは使っていません。暫定の値で、標準化した尺度ではありません。",
  "scode.details.z.values": "Gs z: {z}（約 95% 区間 {lo}〜{hi}）。正しく答えた数: {count}。",
  "scode.details.z.values.outside": "Gs z: {z}（目安の区間 {lo}〜{hi}）。正しく答えた数: {count}。",
  "scode.details.interval.body":
    "区間は、正しく答えた数の両側に {halfWidth} 点をとって整数にした範囲の両端を、値と同じ表で読んだものです。点数の幅は、別の研究の再検査の相関から移した粗点の誤差から求めていて、どの得点でも同じと仮定しています。",
  "scode.details.accuracy":
    "回答 {total} 件のうち、正しいものは {correct} 件でした（注記するのは割合が {threshold} より低いときか、回答がないとき）。でたらめにキーを押すと数が増えるため、この結果の区間は目安として示しています。",
  "scode.details.interrupted":
    "本番の途中でページを離れたか再読み込みした回数は {hidden} 回、時計のずれは {clock} 回、{minStep} ミリ秒より短い間隔で続けた回答は {quickSteps} 回でした。区間は中断のない受検を前提にしているため、この結果の区間は目安として示しています。",
  "scode.details.capped":
    "保存できる回答の上限 {maxResponses} 件に達しました。これは保存の上限で、元のデータのどの得点よりはるかに多いため、数はふつうの得点としては扱わず、区間は目安として示しています。",
  "scode.details.pointer":
    "画面の数字のボタンで答えた回答が {pointer} 件ありました。元の研究の入力の方法は記録されておらず、ボタンではキーボードより遅くなることがあるため、この結果の区間は目安として示しています。",
  "scode.details.experimental.heading": "試験的な課題であること",
  "scode.details.experimental.body":
    "値を求める前に決めた条件のうち、次のものを満たしていません。方法と条件は、結果を見てから変えていません。",
  "scode.details.conditions.body":
    "この課題は監督のない環境で受けるものです。メモなどの道具は、元の研究でも NORYTHIA でも使えてしまい、見分けられません。元の研究も、監督のないオンラインの受検で集めたものです。手助けや道具を使わないという確認が守られたかどうかは確かめられません。",
  "scode.details.selfTimed":
    "時間はこの端末の時計で測っていて、確かめられていません。本番の始まりと締め切りの時刻は、始めたときに一度だけ保存し、その後は変えません。数はこのブラウザに保存した回答から求め直していて、保存データは書き換えられるため、ありえない値は見つけられますが、もっともらしい書き換えは見分けられません。",
  "scode.details.device":
    "速さが得点になるため、入力の方法、画面、端末で値が変わります。元の研究の端末と入力の方法は記録されていません。キーボードのある端末をお勧めします。",
  "scode.details.transfer":
    "元の研究の記号、入力の方法、誤りの扱いは記録されていません。NORYTHIA の {digits} 個の記号は自前の生成器で作ったもので、元の記号は使っていません。NORYTHIA の記号、対応表、入力、誤りの扱いではまだ誰も受けておらず、得点への影響は分からないため、区間にも含めていません。",
  "scode.details.norm.heading": "基準にした集団について",
  "scode.details.norm.body":
    "基準は、元の研究のデータで、オンラインの訓練サービスの利用者が監督なしに初めて受けた記録の {n} 人分です。{ageMin}〜{ageMax} 歳で、年齢の中央値は {ageMedian} 歳、女性が約 {women} です。英語圏の成人全体を表すものではなく、標準化もしていません。",
  "scode.details.notComparable":
    "推定 IQ（参考値・英語圏のオンライン標本基準）は、図形の課題の推定 IQ（参考値・日本の成人基準）や推定 IQ（参考値・米国の成人基準）、対称スパン課題の推定 IQ（参考値・ポーランドの若年成人基準）、心的回転課題の推定 IQ（参考値・ドイツ語圏のオンライン標本基準）とは、課題も基準も違うため比べられません。",
  "scode.details.band.heading": "年齢層ごとの値",
  "scode.details.band.body":
    "この標本では年齢とともに得点が大きく下がります。年齢層を選ぶと、その年齢層の表で読んだ推定値も示します。区間の点数の幅は同じで、年齢層の表で読みます。一つの年齢層の中では人どうしの違いが小さいため、区間はふつう広くなりますが、広さは数と年齢層の表の端の位置によって変わります。選んだ年齢層はこの画面の中だけで使い、保存せず、共有する文にも入れません。",
  "scode.details.band.label": "年齢層（任意）",
  "scode.details.band.none": "指定しない",
  "scode.details.band.option": "{ageMin}〜{ageMax} 歳",
  "scode.details.band.notOffered": "誤差が得点の広がり以上になるため、選べない年齢層があります: {bands}。",
  "scode.details.band.rowHeading": "{ageMin}〜{ageMax} 歳の英語圏のオンライン標本を基準にした推定値（参考値）",
  "scode.details.band.iq": "推定 IQ（参考値・英語圏のオンライン標本基準）",
  "scode.details.band.n": "{ageMin}〜{ageMax} 歳、{n} 人。Gs z は全体を基準にした値だけを示します。",
  "scode.details.band.lowPrecision": "この年齢層の粗点の信頼性は {value} で、条件の {threshold} より低いため、値の精度は低くなります。",
  "scode.details.band.bothOpen":
    "推定 IQ（参考値・英語圏のオンライン標本基準）は、この年齢層の表では一つの値に定まらず、表の端の値 {bound}（区間 {bound}〜{bound}）としてしか示せません。正しく答えた数がこの年齢層の表の端の外にあり、区間の両端がともに同じ端を越えるためです。",

  "sources.vocab.heading": "語彙の課題の計算方法",
  "sources.vocab.intro":
    "語彙の課題の結果として表示する「NORYTHIA Gc θ（暫定）」と、基準にした集団の推定値の計算方法を説明します。数値はすべて現在読み込んでいる設定から表示しています。",
  "vocab.section.task": "課題",
  "vocab.section.short": "通常版",
  "vocab.section.scoring": "採点",
  "vocab.section.timeCounts": "制限時間",
  "vocab.section.model": "回答モデル",
  "vocab.section.estimation": "能力の推定",
  "vocab.section.interval": "区間",
  "vocab.section.conditions": "実施の条件",
  "vocab.section.reference": "項目パラメータ",
  "vocab.section.status": "事前に決めた条件の判定",
  "vocab.section.norms": "推定値（参考値）の求め方",
  "vocab.section.normsScale": "推定値の尺度と区間",
  "vocab.section.limits": "仮定と限界",
  "vocab.method.task":
    "英語の見出しの語に意味のいちばん近い語を、{options} つの選択肢から選ぶ課題です。英語を母語とする人向けの英語の課題で、語は表示の言語にかかわらず英語のまま示します。語、選択肢、正しい選択肢は WORDS の研究の二つ目の実験のもので、{count} 語を決まった順に、選択肢も決まった並びで出します。各語の前に {fixationSeconds} 秒の注視点を出します。練習は {practice} 語で、採点せず、時間を区切らず、答えたあとに近い意味の語を示します。",
  "vocab.method.short":
    "通常版は、事前の登録のあとに足した版で、値を求める前に決めた方法と条件の外にあります。決まった順の {count} 語のうち奇数番目の {shortCount} 語を、同じ順で出します。難しさの幅を保つためです。同じ項目パラメータで、通常版の語の合計点からの EAP と、通常版の語だけで作った正確な補正表を使います。語が少ないため、区間は詳細版より広くなります。",
  "vocab.method.scoring":
    "どの回答でも次の語に進み、本番では正誤を示しません。得点は正しく選んだ語の数で、時間切れの語は誤りとして数えます。",
  "vocab.method.timeCounts":
    "各語の制限時間は {deadlineSeconds} 秒で、残り {countdownSeconds} 秒から残り時間を示します。元の研究と同じ制限時間で、時間内に選ばなかった語は誤りになります。反応時間そのものは採点に使いません。",
  "vocab.method.model":
    "回答のモデルには 3PL モデル（ロジスティックモデル）を使い、当て推量は選択肢から無作為に選んで正答する確率の {guessing} に固定します。語ごとに識別力と難しさを持ちます。",
  "vocab.method.estimation":
    "θ は、正しく選んだ語の数から求める EAP（事後分布の平均）で推定します。事前分布に標準正規分布 N(0,1) を置き、θ = {gridMin} から {gridMax} までを等間隔の {gridPoints} 点で区切った格子の上で求めます。EAP は事前分布の影響で平均の側に引き寄せられるため、θ = {thetaMin} から {thetaMax} までの点のそれぞれで、正しく選んだ語の数の分布を正確に求めて EAP の平均を求めた表で補正します。シミュレーションは使いません。表の端を越えるときは、端の値に「以下」「以上」を付けて示します。",
  "vocab.method.interval":
    "区間も同じ表から作ります。各点で EAP の分布の中央の 95% の範囲を求めておき、回答から求めた EAP がその範囲に入る点を集めて区間とし、端は隣の点まで外側に広げます。約 95% という性質は、項目パラメータとモデルが正しく、中断せずに受けた場合のものです。",
  "vocab.method.conditions":
    "この課題は監督のない環境で受けるものです。次のどれかに当たった結果も値はすべて示し、区間を「目安の区間」として注記します。一つ目は、時間切れの語の割合が {maxTimeoutShare} を超えたとき、二つ目は、時間内に答えた語の反応時間の平均が {minMeanRt} ミリ秒より短いときで、どちらも元の研究の除外の条件と同じ値です。三つ目は、語を示している間にページを離れたか再読み込みしたとき、または端末の時計が語を示した時刻より前に戻っていたときです。離れている間に締め切りを過ぎた語は時間切れとして記録します。四つ目は、このブラウザで {retakeDays} 日以内にこの課題を終えた記録があるときに始めたときです。時間はこの端末の時計で測っていて、確かめられていません。辞書などの道具の使用は見分けられません。",
  "vocab.method.reference":
    "項目パラメータは、Chen らの WORDS の研究の OSF のデータ（二つの実験の {n} 人）から、値を求める前に決めた方法で NORYTHIA が推定し直したものです。",
  "vocab.method.status.missed":
    "値を求める前に決めた条件のうち、{missed}を満たしていないため、試験的な課題として示します。方法と条件は、結果を見てから変えていません。",
  "vocab.method.status.met": "値を求める前に決めた条件をすべて満たしています。尺度は標準化していません。",
  "vocab.method.norms":
    "推定 IQ（参考値・英国のオンライン標本基準）は、θ を基準にした集団の分布の中の位置に換算して表した参考値で、基準の名前を添えて、区間と一緒に示します。",
  "vocab.method.normsScale":
    "換算には、基準集団 {normN} 人の θ の分布（平均 {mean}、標準偏差 {sd}）を使い、位置 z を {iqMean} + {iqSd}z で表します。区間は、θ の区間に基準集団の平均と標準偏差の推定の誤差を左右それぞれ合わせて求め、見込み幅は {allowance} です。θ の区間の端が「以下」「以上」のときは、換算した区間の端もそのように示します。z が {zMin} 以下または {zMax} 以上のときは、その境界の値に「以下」「以上」を付けて示します。",
  "vocab.method.limits":
    "基準集団は、英国のオンラインの受検で監督なしに受けた、英国英語を第一言語とする {ageMin}〜{ageMax} 歳で、女性が多い標本です。英国の成人全体でも、英語を話す人全体でもなく、見込み幅を置いていないため、区間はこの違いを含みません。年齢層には分けていません。一つ目の実験は語を選ぶのに使われた標本で、それを推定に入れたため、当てはまりが良く見える向きの偏りが入ります。英語を母語としない人の値は、この基準と比べられません。図形の課題、対称スパン課題、心的回転課題、符号置換課題の推定値とは比べられません。",
  "vocab.conditionName.A1": "語の間の相関の適合",
  "vocab.conditionName.A2": "得点の合計の分布の適合",
  "vocab.conditionName.A3": "示す θ の周辺信頼性",
  "vocab.conditionName.A4": "θ の偏り",
  "vocab.conditionName.separator": "、",
  "vocab.condition.A1": "語の間の相関の適合: p 値 {value}（基準は {threshold} 以上）",
  "vocab.condition.A2": "得点の合計の分布の適合: p 値 {value}（基準は {threshold} 以上）",
  "vocab.condition.A3": "示す θ の周辺信頼性: {value}（基準は {threshold} 以上）",
  "vocab.condition.A4": "θ の偏りの最大: {value}（基準は {threshold} 以下）",
  "vocab.condition.refits": "推定し直しの失敗の割合 {share}（基準は {maxShare} 以下）",

  "vocab.top.what":
    "英語の語彙の課題です。英語の見出しの語に意味のいちばん近い語を、選択肢から選びます。各語には制限時間があります。",
  "vocab.top.language": "英語を母語とする人向けの英語の語彙の課題です。語は英語のまま示します。",
  "vocab.top.begin": "語彙の課題を始める",
  "vocab.top.length": "{version}: 本番は {count} 語で、練習を含めて約 {minutes} 分です。",
  "vocab.top.experimental":
    "この課題は試験的なものです。値を求める前に決めた条件の一部を満たしていません。結果の画面で、満たしていない条件を示します。",
  "vocab.top.estimate":
    "結果には、θ に加えて、推定 IQ（参考値・英国のオンライン標本基準）を区間と一緒に示します。ほかの課題の推定値とは比べられません。",

  "vocab.start.title": "語彙の課題（詳細版）を始める前に",
  "vocab.start.titleShort": "語彙の課題を始める前に",
  "vocab.start.notice.what":
    "英語の見出しの語が出ます。下の {options} つの選択肢から、見出しの語に意味のいちばん近い語を選んでください。",
  "vocab.start.notice.language":
    "英語を母語とする人向けの英語の課題で、語は表示の言語にかかわらず英語のまま示します。英語を母語としない人の値は、基準と比べられません。",
  "vocab.start.notice.time":
    "練習のあと、本番は {count} 語です。各語の制限時間は {deadlineSeconds} 秒で、残り {countdownSeconds} 秒から残り時間を示します。時間内に選ばなかった語は誤りになります。",
  "vocab.start.notice.duration": "所要時間は練習を含めて約 {minutes} 分です。",
  "vocab.start.notice.clock":
    "本番を始めると、ページを離れたり再読み込みしたりしても語の時間は止まりません。語を示している間に離れると、結果にその旨を添えます。",
  "vocab.start.consent.unaided": "辞書や翻訳、ほかの人の手助け、AI などの道具を使わずに取り組みます",
  "vocab.start.begin": "練習へ進む",

  "vocab.practice.title": "練習",
  "vocab.practice.intro":
    "本番の前に {practice} 語を練習します。練習は採点せず、時間も区切りません。答えると、意味のいちばん近い語を示します。",
  "vocab.practice.progress": "{current} / {total}",
  "vocab.practice.correct": "選んだ語が、意味のいちばん近い語でした。",
  "vocab.practice.wrong": "意味のいちばん近い語は {answer} でした。",
  "vocab.practice.next": "次へ",

  "vocab.trial.instruction": "見出しの語に意味のいちばん近い語を選んでください。",
  "vocab.trial.options": "選択肢",
  "vocab.trial.hint": "Tab キーで選択肢を移り、Enter キーかスペースキーで選べます。",
  "vocab.trial.answer": "意味のいちばん近い語",
  "vocab.trial.chosen": "選んだ語",

  "vocab.test.heading": "語彙の課題",
  "vocab.test.ready":
    "本番は {count} 語です。各語の前に {fixationSeconds} 秒の注視点が出て、各語の制限時間は {deadlineSeconds} 秒です。始めると、ページを離れても語の時間は止まりません。",
  "vocab.test.begin": "本番を始める",
  "vocab.test.progress": "{current} 語目（全 {count} 語）",
  "vocab.test.timeLeft": "残り {seconds} 秒",
  "vocab.test.fixation": "次の語の前の注視点",

  "vocab.result.scoreLabel": "NORYTHIA Gc θ（暫定）",
  "vocab.result.note.timeouts": "時間切れの語が多かったため、区間は目安として示しています。",
  "vocab.result.note.fast": "答えるまでの時間がとても短かったため、区間は目安として示しています。",
  "vocab.result.note.interrupted":
    "語を示している間にページを離れたか、時計のずれがあったため、区間は目安として示しています。",
  "vocab.result.count": "正しく選んだ語: {count} 語のうち {score} 語（時間切れ {timeouts} 語）",
  "vocab.result.referenceNote":
    "θ は、英国のオンラインの受検の記録から NORYTHIA が推定し直した項目パラメータで求めています。尺度は標準化していません。",
  "vocab.result.language": "英語を母語とする人向けの英語の課題です。英語を母語としない人の値は、基準と比べられません。",
  "vocab.result.selfTimed": "時間はこの端末の時計で測っていて、確かめられていません。",
  "vocab.result.norm.heading": "英国のオンライン標本（{ageMin}〜{ageMax} 歳）を基準にした推定値（参考値）",
  "vocab.result.iq": "推定 IQ（参考値・英国のオンライン標本基準）",
  "vocab.result.norm.limits":
    "基準は、英国のオンラインの受検で監督なしに受けた、英国英語を第一言語とする {ageMin}〜{ageMax} 歳の {n} 人で、女性が多い標本です。この値は、ほかの課題の推定値とは比べられません。",
  "vocab.result.norm.note": "表示している値は推定値で、保証はありません。知能検査で測った値ではありません。",
  "vocab.share.include": "推定 IQ（参考値・英国のオンライン標本基準）を含める",
  "vocab.share.image.title": "語彙の課題（{count} 語）",
  "vocab.share.line": "NORYTHIA の英語の語彙の課題に挑戦してみた（{count} 語）。",
  "vocab.share.lineWithTheta": "NORYTHIA の英語の語彙の課題に挑戦してみた（{count} 語）。Gc θ（暫定）: {theta}",
  "vocab.share.lineShort": "NORYTHIA の英語の語彙の課題に挑戦してみた。",
  "vocab.share.lineShortWithTheta": "NORYTHIA 語彙の課題。Gc θ（暫定）: {theta}",
  "vocab.share.value":
    "推定 IQ（参考値・英国のオンライン標本基準）: {iq}（約 95% 区間 {lo}〜{hi}）。",
  "vocab.share.value.outside":
    "推定 IQ（参考値・英国のオンライン標本基準）: {iq}（目安の区間 {lo}〜{hi}）。",
  "vocab.share.value.edge": "推定 IQ（参考値・英国のオンライン標本基準）: {iq}（{edge}）。",
  "vocab.share.limits": "語彙の課題の基準は英国のオンライン標本{ageMin}〜{ageMax}歳、監督なし。",
  "vocab.share.notComparable": "ほかの課題の推定値とは比べられません。",
  "vocab.share.experimental": "試験的な課題。",
  "vocab.share.separator": "",
  "vocab.share.thetaDropped": "推定値を含めると文字数の上限を超えるため、θ の値は外しています。",

  "vocab.details.theta.body":
    "θ は、項目パラメータの尺度上での推定値です。正しく選んだ語の数から求めた推定値（EAP）を、正確に求めた表で補正しています。θ そのものは他の人との比較ではありません。",
  "vocab.details.interval.body":
    "区間は推定の不確かさを表します。語の数が少なく、正しく選んだ語の数からしか求めないため、区間は広めになり、値の低いところでは下の端が表の端を越えることがあります。",
  "vocab.details.timeouts":
    "{count} 語のうち {timeouts} 語が時間切れでした（注記するのは割合が {maxShare} を超えるとき）。元の研究は、この割合が高い人を除いているため、この結果の区間は目安として示しています。",
  "vocab.details.fast":
    "時間内に答えた語の反応時間の平均は {meanMs} ミリ秒でした（注記するのは {minMs} ミリ秒より短いとき）。元の研究は、平均がこれより短い人を除いているため、この結果の区間は目安として示しています。",
  "vocab.details.interrupted":
    "語を示している間にページを離れたか再読み込みした回数は {hidden} 回、時計のずれは {clock} 回でした。区間を求める表は中断のない受検を前提にしているため、この結果の区間は目安として示しています。",
  "vocab.details.experimental.heading": "試験的な課題であること",
  "vocab.details.experimental.body":
    "値を求める前に決めた条件のうち、次のものを満たしていません。方法と条件は、結果を見てから変えていません。",
  "vocab.details.conditions.body":
    "この課題は監督のない環境で受けるものです。辞書や翻訳などの道具は、元の研究でも NORYTHIA でも使えてしまい、見分けられません。元の研究も、監督のないオンラインの受検で集めたものです。手助けや道具を使わないという確認が守られたかどうかは確かめられません。",
  "vocab.details.language":
    "英語を母語とする人向けの英語の課題です。基準は英国英語を第一言語とする人で、英語を母語としない人の値は、この基準と比べられません。",
  "vocab.details.selfTimed":
    "時間はこの端末の時計で測っていて、確かめられていません。各語を示した時刻と締め切りの時刻は、語を示したときに一度だけ保存し、その後は変えません。各語の制限時間は {deadlineSeconds} 秒です。保存データはこのブラウザの中で書き換えられるため、ありえない値は見つけられますが、すべての書き換えは見分けられません。",
  "vocab.details.norm.heading": "基準にした集団について",
  "vocab.details.norm.body":
    "基準は、WORDS の研究の二つの実験の {n} 人で、英国のオンラインの受検で集めた、英国英語を第一言語とする {ageMin}〜{ageMax} 歳です。女性が多く、英国の成人全体を表すものではなく、標準化もしていません。",
  "vocab.details.notComparable":
    "推定 IQ（参考値・英国のオンライン標本基準）は、図形の課題の推定 IQ（参考値・日本の成人基準）や推定 IQ（参考値・米国の成人基準）、対称スパン課題の推定 IQ（参考値・ポーランドの若年成人基準）、心的回転課題の推定 IQ（参考値・ドイツ語圏のオンライン標本基準）、符号置換課題の推定 IQ（参考値・英語圏のオンライン標本基準）とは、課題も基準も違うため比べられません。",

  "analytics.label": "アクセスの計測の確認",
  "analytics.ask":
    "Google Analytics で訪問を計測してもよいですか？回答や結果は送りません。",
  "analytics.ask.optional":
    "Google Analytics で訪問を計測してもよいですか？Google Analytics に、回答や結果は送りません。",
  "analytics.more": "くわしく",
  "analytics.allow": "許可する",
  "analytics.deny": "許可しない",
  "analytics.stop": "計測をやめる",
  "analytics.state.on": "今は計測を許可しています。",
  "analytics.state.off": "今は計測していません。",

  "privacy.title": "プライバシーと利用条件",
  "privacy.local.heading": "処理の場所",
  "privacy.local.body":
    "回答と結果はお使いのブラウザ内で処理され、サーバーに送信されることはありません。",
  "privacy.local.body.optional":
    "採点と推定はお使いのブラウザ内で行います。「問題をよくするために、答えを提供する」を選んだ場合だけ、回答を保存先に送ります。",
  "privacy.storage.heading": "保存されるデータ",
  "privacy.storage.body":
    "途中の進行状況、終了後の結果、表示言語の設定、アクセスの計測を許可するかどうか、完了日の記録は、このブラウザの localStorage に保存されます。進行状況は最終更新から {sessionHours} 時間、結果は終了から {resultDays} 日で期限切れになり、期限切れのデータは次にこのサイトを開いたときに削除されます。",
  "privacy.storage.retake":
    "完了日の記録は、受け直しを見分けるためのもので、最後に測定を終えた日付（UTC）と版だけを残し、回答や結果は残しません。終えた日から {retakeDays} 日が過ぎたあと、最初に UTC の日付が変わった時点で期限切れになり、次にこのサイトを開いたときに削除されます。期間内にもう一度終えると、記録はその日付に置き換わります。トップで途中の測定を破棄しても記録は残り、下の削除のボタンで消せます。",
  "privacy.logs.heading": "アクセスログ",
  "privacy.logs.body":
    "このサイトは Firebase Hosting で配信しています。ホスティング事業者は通常のアクセスログ（IP アドレスなど）を受け取ります。",
  "privacy.analytics.heading": "アクセスの計測",
  "privacy.analytics.body":
    "許可した場合だけ、Google Analytics（Google タグ マネージャーを使用）で、開いたページ、リンクのクリックやスクロールなどの操作、訪れた日時、参照元、ブラウザと端末の種類、おおよその地域を計測し、サイトの改善に使います。計測の情報は Google に送られ、Google は IP アドレスも受け取ります。許可するまで、Google には何も送りません。",
  "privacy.analytics.never":
    "回答、推定値などの結果、共有の文と画像は計測に含めません。課題の画面や結果の画面を開いたことは、ページとして記録されます。",
  "privacy.analytics.cookies":
    "許可すると、同じブラウザからの訪問を見分けるための Cookie（_ga で始まるもの。期限は最長 2 年）が保存されます。計測をやめるか、保存データを削除すると、計測を止めてこの Cookie を消します。広告のための利用は許可しない設定にしています。",
  "privacy.analytics.google": "Google による情報の使い方（Google のサイト）",
  "privacy.terms.heading": "利用条件",
  "privacy.terms.body":
    "結果は暫定的な目安です。進学・就職・人事などの判断材料として使うことは想定していません。",
  "privacy.delete.heading": "保存データの削除",
  "privacy.delete.body": "このブラウザに保存された NORYTHIA のデータをすべて削除します。",

  // Contributing answers (#11): shown only where they can be contributed.
  "contribute.offer.label": "（任意）問題をよくするために、答えを提供する",
  "contribute.offer.body":
    "答えと答えるまでの時間、年齢層などを送ります。名前や連絡先は聞きません。最後に、採点しない問題が {count} 問増えます。あとから消せます。",
  "contribute.offer.more": "くわしく",
  "contribute.info.sent":
    "送るもの: 出た問題、選んだ答え、答えるまでの時間、ページを離れた回数、問題の版と出題を決めた番号、受けた月、端末の種類（スマートフォン、タブレット、パソコン）、表示言語、答えていただいた年齢層・性別・学歴です。シンプルモードからノーマルモードへ続けたときは、残りの課題の回答も送ります。",
  "contribute.info.notSent":
    "送らないもの: 名前、連絡先、生年月日、端末の機種名、推定した値、アクセスの計測の番号です。図形の課題で、速すぎる回答や答えなかった問題が多いとき、同じ位置ばかり選んだとき、受け直しのときは、回答を送りません。",
  "contribute.info.use":
    "使いみち: 問題の難しさ、結果の安定、公平さ、課題どうしの関係を調べることだけに使います。一人ひとりの回答は公開せず、公開するのは集計した値だけです。",
  "contribute.info.store":
    "保存先: Google の Firebase（東京）です。通信のしくみ上、Google には IP アドレスが届きます。保存先には、受け取った時刻が自動で残ります。",
  "contribute.info.keep": "期間: 一人ひとりの回答は、受け取ってから {years} 年を過ぎたら、1 か月以内に消します。それまでに求めた集計の値は残ります。",
  "contribute.info.delete":
    "消し方: 送ったあとに示す番号で、いつでも消せます。このブラウザでは、プライバシーのページのボタンで消せます。番号がなくなると、どの回答か分からないため消せません。",
  "contribute.about.title": "あなたについて",
  "contribute.about.body": "問題がだれにとっても公平かを調べるために使います。どれも「答えない」を選べます。",
  "contribute.about.choose": "えらんでください",
  "contribute.about.none": "答えない",
  "contribute.about.age": "年齢",
  "contribute.about.age.option": "{lo}〜{hi} 歳",
  "contribute.about.age.last": "70 歳以上",
  "contribute.about.sex": "性別",
  "contribute.about.sex.female": "女性",
  "contribute.about.sex.male": "男性",
  "contribute.about.sex.other": "その他",
  "contribute.about.education": "最後に卒業した学校（在学中の人は、今の学校）",
  "contribute.about.education.school": "中学校・高校",
  "contribute.about.education.college": "専門学校・短大・高専",
  "contribute.about.education.university": "大学・大学院",
  "contribute.extra.title": "追加の問題",
  "contribute.extra.body":
    "ここからは、これから使う予定の新しい問題です。{count} 問で、長くて {minutes} 分です。結果には入りません。途中でやめて、結果に進むこともできます。",
  "contribute.extra.begin": "答える",
  "contribute.extra.leave": "結果に進む",
  "contribute.extra.progress": "追加の {current} 問目（全 {max} 問）",
  "contribute.result.heading": "回答の提供",
  "contribute.result.sending": "回答を送っています。",
  "contribute.result.sent": "回答を受け取りました。ご協力ありがとうございました。",
  "contribute.result.failed": "回答を送れませんでした。結果には影響しません。",
  "contribute.result.retry": "もう一度送る",
  "contribute.result.excluded":
    "今回の回答は送っていません。速すぎる回答や答えなかった問題が多いとき、同じ位置ばかり選んだとき、受け直しのときは、問題を調べる材料にしない決まりのためです。結果には影響しません。",
  "contribute.result.kept": "シンプルモードのあとに送った回答は、保存先に残っています。下のボタンで消せます。",
  "contribute.number.label": "回答を消すための番号:",
  "contribute.number.note": "別の端末から消すときや、保存データを削除したあとに消すときに使います。必要なら控えてください。",
  "contribute.delete": "提供した回答を消す",
  "contribute.delete.title": "提供した回答を消しますか",
  "contribute.delete.body": "保存先から、この回答を消します。すでに求めた集計の値は変わりません。この操作は取り消せません。",
  "contribute.delete.done": "提供した回答を消しました。",
  "contribute.delete.missing": "この番号の回答は、保存先にありませんでした。",
  "contribute.delete.failed": "回答を消せませんでした。通信状況を確認して、もう一度試してください。",
  "contribute.privacy.heading": "回答の提供",
  "contribute.privacy.body":
    "始める前に選んだ場合だけ、終えたあとに回答を送ります。シンプルモードのあとにノーマルモードへ続けたときは、残りの課題の回答を足したものに置き換えます。選ばなくても、受けられる内容と結果は変わりません。アクセスの計測の許可とは別のものです。このブラウザには、選んだことと追加の問題への答え、送った回答を消すための番号を保存します。",
  "contribute.privacy.input": "番号を入れて消す",

  "notFound.title": "ページが見つかりません",
  "notFound.body": "お探しのページは存在しないか、移動した可能性があります。",
  "localeOnly.title": "このページは日本語では開けません",
  "localeOnly.body": "このページは、ほかの表示言語でだけ開けます。表示言語を切り替えると開けます。",

  "loadError.title": "データを読み込めませんでした",
  "loadError.body": "問題データを読み込めませんでした。通信状況を確認して、再読み込みしてください。",
  "loadError.retry": "再読み込み",

  "screenError.title": "画面を読み込めませんでした",
  "screenError.body":
    "この課題の画面を読み込めませんでした。通信状況を確認して、再読み込みしてください。サイトの更新の直後にも起こります。保存済みの進行状況と結果は削除されません。",
  "screenError.top": "トップへ戻る",
} as const satisfies Record<string, string>;

export type MessageKey = keyof typeof ja;
