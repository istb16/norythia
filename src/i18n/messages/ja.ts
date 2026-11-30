/**
 * Japanese catalog. This file is the source of the `MessageKey` type; `en.ts`
 * must provide the same keys with the same `{placeholder}` names.
 *
 * Wording rules: the terms checked in `../claims.ts` may appear only under
 * `disclaimer.*`. `method.*` text never contains a literal number; every value
 * comes from a placeholder filled from the loaded data.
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
    "このブラウザに保存されている NORYTHIA の進行状況と結果をすべて削除します。この操作は取り消せません。",
  "common.deleteConfirm.confirm": "削除する",
  "common.deleted": "保存データを削除しました。",
  "common.newTab": "（新しいタブで開きます）",

  "header.home": "NORYTHIA トップ",
  "header.locale.label": "表示言語",
  "header.locale.ja": "日本語",
  "header.locale.en": "English",

  "footer.label": "サイト情報",
  "footer.about": "測定について",
  "footer.sources": "参照資料と測定方法",
  "footer.privacy": "プライバシーと利用条件",

  "disclaimer.main":
    "本サービスは IQ テストではなく、医療・臨床上の診断を目的とするものでもありません。項目パラメータは別の集団での較正から借りた近似値で、標準化は行われていません。",
  "disclaimer.noIq": "NORYTHIA は IQ を算出しないため、IQ の値は表示しない設計です。",

  "notice.sessionDiscarded":
    "保存されていた進行状況は、問題データの更新などにより使えなくなったため削除しました。",

  "top.title": "NORYTHIA",
  "top.catch": "初めて見る問題に、どう向き合うか。",
  "top.intro":
    "NORYTHIA は、図形の規則を見抜く課題で流動性推理(Gf)を測定する、成人向けの認知測定サービスです。回答と結果はお使いのブラウザ内で処理され、サーバーに送信されることはありません。",
  "top.start": "測定を始める",
  "top.about": "測定について",
  "top.resume.heading": "中断した測定があります",
  "top.resume.body": "前回の続きから再開するか、破棄して最初からやり直せます。",
  "top.resume.continue": "続きから再開する",
  "top.resume.discard": "破棄する",
  "top.result.heading": "前回の結果があります",
  "top.result.view": "結果を見る",

  "about.title": "測定について",
  "about.what.heading": "何を測るか",
  "about.what.body":
    "NORYTHIA は流動性推理(Gf)を測定します。初めて見る問題の中に規則を見つけ、それを当てはめて答えを導く力です。図形を並べた行列課題を使います。",
  "about.how.heading": "測り方の概要",
  "about.how.body":
    "全員が同じ問題に回答します。出題順は測定ごとに決め、どの区間も易しい問題から難しい問題へ進むように並べます。結果は能力の推定値と、その不確かさを示す区間で表します。",
  "about.limits.heading": "限界",
  "about.limits.body":
    "項目パラメータは、オンラインで募集した米国の成人による元の問題の較正から取り、NORYTHIA 独自の描画に近似として当てはめています。両者の難しさが同じかどうかは確かめておらず、尺度も標準化されていないため、結果は特定の集団との比較ではありません。",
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
  "sources.note":
    "これらの資料に含まれる画像や文章は転載していません。問題の構造と項目パラメータは、資料の一つとともに公開された MIT ライセンスのデータから導いたもので、図形はすべて NORYTHIA が描画しています。",
  "sources.empty": "掲載している資料はまだありません。",
  "sources.doi": "DOI: {doi}",
  "sources.link": "資料のページ",
  "sources.method.heading": "スコアの計算方法",
  "sources.method.intro":
    "結果として表示する「NORYTHIA Gf θ（暫定）」の計算方法を説明します。数値はすべて現在読み込んでいる設定から表示しています。",
  "sources.method.related": "参考にした資料: {ids}",
  "sources.section.items": "問題",
  "sources.section.model": "回答モデル",
  "sources.section.estimation": "能力の推定",
  "sources.section.interval": "標準誤差と区間",
  "sources.section.order": "出題の順序",
  "sources.section.timing": "制限時間",
  "sources.section.reference": "項目パラメータと基準にした集団",
  "sources.section.notScored": "採点に使わないもの",
  "sources.section.status": "パラメータと尺度の状態",

  "method.items":
    "問題は、MaRs-IB という問題集の問題の構造（各図形の色・形・大きさ・位置のどれが行や列に沿って変わるか）を元に、NORYTHIA が独自に描画した図形の行列課題です。色は必ず塗り方と一緒に変わるため、色の違いを見分ける必要はありません。欠けたマスに入る図形を選択肢から選びます。現在の問題数は {bankSize} 問です。",
  "method.model":
    "回答のモデルには 3PL モデル（ロジスティックモデル）を使います。各項目は識別力 a、困難度 b、当て推量 c の三つの値を持ちます。c は選択肢から無作為に選んで正答する確率で、{guess} に固定しています。能力 θ の人がその項目に正答する確率は c を下回らず、θ が b より高いほど高くなります。a は、その確率が θ に応じてどれだけ急に変わるかを表します。",
  "method.estimation":
    "能力 θ は EAP（事後分布の平均）で推定します。事前分布に標準正規分布 N(0,1) を置き、θ = {gridMin} から {gridMax} までを等間隔の {gridPoints} 点で区切った格子の上で、各回答の尤度を掛け合わせて事後分布を求めます。推定値はその事後分布の平均です。回答の順序は結果に影響しません。",
  "method.interval":
    "標準誤差は事後分布の標準偏差です。結果に示す区間は、推定値と標準誤差から正規近似で求めた約 95% の区間で、格子の範囲（{gridMin} から {gridMax}）の内側に収まるように切り詰めます。",
  "method.order":
    "全員が {bankSize} 問すべてに回答し、回答の内容で後の問題は変わりません。困難度 b の順に並べた問題を同じ数ずつ {blockSize} 組に分け、{blockSize} 問ずつのブロックに各組から一問ずつを入れて、ブロックの中では易しい順に出題します。どの問題が同じブロックに入るかは測定ごとに無作為に決めるため、どの区間も易しい問題から難しい問題までを含みます。前の問題には戻れません。",
  "method.timing":
    "各問題の制限時間は {itemSeconds} 秒です。{warningSeconds} 秒を過ぎると文字で警告を表示し、画面読み上げソフトにも一度だけ伝えます。時間内に回答しなかった問題は不正答として扱います。タブを閉じている間は時間が止まるため、時間条件の統一は厳密ではありません。",
  "method.reference":
    "a と b の値は、オンラインで募集した米国の成人による、元の問題の較正の公表値から取っています。構造ごとに、構造と誤答の作り方が同じ元の問題の平均を使い、NORYTHIA 独自の描画に近似として当てはめています。NORYTHIA の問題が元の問題と同じ難しさかどうかは確かめておらず、尺度も標準化していないため、θ はその集団や他の集団との比較ではありません。",
  "method.notScored":
    "各問題の回答時間は記録し、詳細画面に参考として表示しますが、スコアには使いません。端末や入力の遅れに差があり、回答時間を扱う較正済みのモデルもないためです。練習問題の回答も記録・採点しません。",
  "method.status":
    "項目パラメータはすべて近似値で、NORYTHIA の問題への回答による較正はまだ行っていません。尺度は標準化されておらず、百分位などの集団との比較は示しません。",

  "start.title": "測定を始める前に",
  "start.intro": "次の内容を確認してから始めてください。",
  "start.notice.vision":
    "この測定では図形を見て回答するため、視覚を使います。色の違いを見分ける必要はありません。",
  "start.notice.screenReader": "画面読み上げソフトでは回答できない形式です。",
  "start.notice.duration": "本番の回答時間は最大 {maxMinutes} 分です（練習と説明の時間は別です）。",
  "start.notice.timing":
    "各問題には {itemSeconds} 秒の制限時間があり、時間切れの問題は不正答として扱います。",
  "start.notice.order": "全 {count} 問を、開始時に決まる順序で出題します。前の問題には戻れません。",
  "start.notice.retention":
    "途中の進行状況はこのブラウザに 24 時間、終了後の結果は 1 時間保存されます。共有の端末では、終わったら保存データを削除してください。",
  "start.notice.logs":
    "回答と結果はサーバーに送信されませんが、ホスティング事業者は通常のアクセスログ（IP アドレスなど）を受け取ります。",
  "start.consent.legend": "確認事項",
  "start.consent.adult": "18 歳以上です",
  "start.consent.environment": "静かな環境で、中断せずに取り組めます",
  "start.consent.local": "回答と結果がこのブラウザ内でのみ処理されることを理解しました",
  "start.begin": "練習問題へ進む",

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
  "practice.next": "次の練習問題へ",
  "practice.toTest": "本番を始める",
  "practice.toTestNote": "本番は {count} 問で、各問題に {itemSeconds} 秒の制限時間があります。",

  "test.title": "本番",
  "test.heading": "問題 {current}",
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

  "complete.title": "測定が終わりました",
  "complete.body": "お疲れさまでした。結果を確認できます。",
  "complete.viewResult": "結果を見る",
  "complete.shared.heading": "共有の端末をお使いですか",
  "complete.shared.body":
    "結果はこのブラウザに 1 時間保存されます。他の人も使う端末では、今すぐ削除できます。",
  "complete.shared.delete": "今すぐ削除する",

  "result.title": "結果",
  "result.scoreLabel": "NORYTHIA Gf θ（暫定）",
  "result.interval": "約 95% 区間: {lo} 〜 {hi}",
  "result.itemCount": "回答した問題数: {count}",
  "result.referenceNote":
    "θ は、オンラインで募集した米国の成人による較正の項目パラメータを近似的に当てはめて求めています。NORYTHIA の問題での同等性は確かめておらず、尺度も標準化していません。",
  "result.retention":
    "この結果はこの端末に 1 時間保存され、その後は削除されます。残しておきたい場合は書き留めてください。",
  "result.details": "結果の詳しい説明",
  "result.share.heading": "共有",
  "result.share.includeTheta": "θ の値を含める",
  "result.share.textLabel": "投稿する文章",
  "result.share.counter": "{count} / {max}",
  "result.share.tooLong": "文字数が上限を超えています。",
  "result.share.open": "X で投稿画面を開く",
  "result.share.line": "NORYTHIA で図形の推理課題に取り組みました。",
  "result.share.lineWithTheta": "NORYTHIA で図形の推理課題に取り組みました。Gf θ（暫定）: {theta}",

  "details.title": "結果の詳しい説明",
  "details.theta.heading": "θ について",
  "details.theta.body":
    "θ は、項目パラメータの尺度上での推定値です。値が高いほど、より難しい問題に正答しやすいと推定されたことを表します。パラメータは別の集団から取って近似的に当てはめたもので、θ は他の人との比較ではありません。",
  "details.interval.heading": "区間について",
  "details.interval.body":
    "区間は推定の不確かさを表します。問題数が限られているため、区間にはある程度の幅があります。",
  "details.reference.heading": "基準にした集団について",
  "details.reference.body":
    "項目パラメータは、オンラインで募集した米国在住の成人による、MaRs-IB の元の問題の較正から取っています。NORYTHIA は同じ構造から独自に図形を描き、そのパラメータを近似として使っています。両者の問題の難しさが同じかどうかは確かめておらず、尺度も標準化していないため、θ はその集団や他の集団との比較ではありません。",
  "details.rt.heading": "回答時間（採点対象外）",
  "details.rt.median": "回答時間の中央値: {seconds} 秒",
  "details.rt.note": "回答時間は参考として表示しており、スコアには使っていません。",
  "details.timedOut": "時間切れの問題: {count} 問",
  "details.sourcesLink": "計算方法と参照資料",
  "details.back": "結果に戻る",

  "privacy.title": "プライバシーと利用条件",
  "privacy.local.heading": "処理の場所",
  "privacy.local.body":
    "回答と結果はお使いのブラウザ内で処理され、サーバーに送信されることはありません。",
  "privacy.storage.heading": "保存されるデータ",
  "privacy.storage.body":
    "途中の進行状況は最終更新から 24 時間、終了後の結果は 1 時間、このブラウザの localStorage に保存されます。表示言語の設定も保存されます。",
  "privacy.expiry.body":
    "期限切れのデータは、このサイトを開いたときに削除されます。サイトを再び開かない場合、データはブラウザに残ります。",
  "privacy.shared.body": "共有の端末では、終わったら下のボタンで保存データを削除してください。",
  "privacy.logs.heading": "アクセスログ",
  "privacy.logs.body":
    "このサイトは Firebase Hosting で配信しています。ホスティング事業者は通常のアクセスログ（IP アドレスなど）を受け取ります。",
  "privacy.terms.heading": "利用条件",
  "privacy.terms.body":
    "結果は暫定的な目安です。進学・就職・人事などの判断材料として使うことは想定していません。",
  "privacy.delete.heading": "保存データの削除",
  "privacy.delete.body": "このブラウザに保存された NORYTHIA のデータをすべて削除します。",

  "notFound.title": "ページが見つかりません",
  "notFound.body": "お探しのページは存在しないか、移動した可能性があります。",

  "loadError.title": "データを読み込めませんでした",
  "loadError.body": "問題データを読み込めませんでした。通信状況を確認して、再読み込みしてください。",
  "loadError.retry": "再読み込み",
} as const satisfies Record<string, string>;

export type MessageKey = keyof typeof ja;
