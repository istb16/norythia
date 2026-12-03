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
    "本サービスは、標準化と妥当性の検証が済んでいないため、IQ テストではありません。医療・臨床上の診断を目的とするものでもありません。項目パラメータは別の集団での較正から借りた近似値で、尺度は標準化されていません。そのうえで、推定 IQ（参考値）を、基準の名前を添えて、区間、前提と限界とともに参考として示します。",
  "disclaimer.estimate":
    "推定 IQ（参考値）は、基準の名前を添えて示す推定値で、公開データをつなげて求めたものです。保証はありません。知能検査で測った値ではなく、医療・臨床上の診断に使えるものでもありません。",

  "notice.sessionDiscarded":
    "保存されていた進行状況は、問題データの更新などにより使えなくなったため削除しました。",
  "notice.resultExpired":
    "結果の保存期間を過ぎていたため、結果を削除しました。残りの問題を続けることはできません。",

  "form.standard.name": "通常版",
  "form.short.name": "短縮版",

  "top.title": "NORYTHIA",
  "top.catch": "初めて見る問題に、どう向き合うか。",
  "top.intro":
    "NORYTHIA は、図形の規則を見抜く課題で流動性推理(Gf)を測定する、成人向けの認知測定サービスです。回答と結果はお使いのブラウザ内で処理され、サーバーに送信されることはありません。",
  "top.start": "測定を始める",
  "top.startShort": "短縮版で始める",
  "top.form.note": "{version}: 全 {count} 問、回答時間は最大 {maxMinutes} 分",
  "top.form.compare":
    "短縮版は、通常版と同じ選び方の最初の部分で終えます。問題数が少ないため、結果の区間は通常版より広くなります。終了後に残りを続けて、通常版の結果にできます。",
  "top.about": "測定について",
  "test.matrix.name": "図形の推理課題",
  "top.resume.heading": "中断した測定があります",
  "top.resume.body":
    "前回の続きから再開するか、破棄して最初からやり直せます。破棄で消えるのは途中の測定だけで、完了日の記録は残ります（保存データの削除で消えます）。",
  "top.resume.continue": "続きから再開する",
  "top.resume.discard": "破棄する",
  "top.result.heading": "前回の結果があります",
  "top.result.view": "結果を見る",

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
    "NORYTHIA は流動性推理(Gf)を測定します。初めて見る問題の中に規則を見つけ、それを当てはめて答えを導く力です。図形を並べた行列課題を使います。",
  "about.how.heading": "測り方の概要",
  "about.how.body":
    "次の問題はそれまでの回答に応じて選ぶため、出る問題は人によって違います。短縮版は、同じ選び方の最初の部分で終えます。結果は能力の推定値と、その不確かさを示す区間で表します。",
  "about.limits.heading": "限界",
  "about.limits.body":
    "項目パラメータは、オンラインで募集した米国在住の成人による元の問題の較正から取り、NORYTHIA 独自の描画に近似として当てはめています。両者の難しさが同じかどうかは確かめておらず、尺度も標準化されていません。基準にした集団ごとの値は、公開データをつなげて求めた推定値を、基準の名前を添えて参考値として示すだけで、保証はありません。",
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
  "sources.note":
    "これらの資料に含まれる画像や文章は転載していません。問題の構造と項目パラメータは、資料の一つとともに公開された MIT ライセンスのデータから導いたもので、図形はすべて NORYTHIA が描画しています。",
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
  "sources.section.short": "短縮版",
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
    "区間も同じシミュレーションから作ります。各点で EAP の分布の中央の 95% の範囲を求めておき、回答から求めた EAP がその範囲に入る点を集めて区間とします。端は隣の点まで外側に広げます。そのため、区間は θ の左右で幅が違うことがあり、表の端を越える側は「以下」「以上」で示します。約 95% という性質は、項目パラメータとモデルが正しく、すべての問題に時間内に回答し、版を最初から受けた場合のものです。時間切れの問題がある結果と、短縮版のあとに残りの問題を続けた結果はこの前提から外れるため、区間を「目安の区間」として示します。",
  "method.order":
    "通常版は {standardCount} 問で、次の問題はそれまでの回答に応じて選びます。各問題の前に、それまでの回答から θ を推定します。構造ごとに、誤りの選択肢の作り方が違う二つの問題があります。まだ出していない構造ごとに、二つのうちその時点の推定値で能力をよく見分けられる方を候補とし、見分ける力が大きい上位 {topK} 問の中から無作為に一問を選びます。そのため、易しい問題から始まるとは限らず、出る問題は人によって違います。通常版の終わりのほうでは、残った問題が推定値に合いにくくなります。無作為に選ぶのは出題を多くの構造に散らすためです。正答は公開しているため、問題を秘密にする効果はありません。前の問題には戻れません。",
  "method.short":
    "短縮版は、同じ規則で選んだ最初の {shortCount} 問で終えます。短縮版の θ と区間は、短縮版の表で求めます。どの問題が出るかは測定ごとに違うため、この表はその違いをならしたものです。問題数が少ないため、区間は通常版より広くなります。短縮版の結果が残っている間は、続けて回答できます。残りの問題も同じ規則で選び、全 {standardCount} 問の結果にします。続けた結果は通常版の表で求めますが、続けるかどうかを短縮版の結果を見てから選ぶため、区間は目安として示します。途中で間を空けられるため、通しで回答した場合と条件が完全には同じではありません。",
  "method.timing":
    "各問題の制限時間は {itemSeconds} 秒です。{warningSeconds} 秒を過ぎると文字で警告を表示し、画面読み上げソフトにも一度だけ伝えます。時間内に回答しなかった問題は不正答として扱います。タブを閉じている間は時間が止まるため、時間条件の統一は厳密ではありません。",
  "method.conditions":
    "この測定は監督のない環境で、各自のブラウザで受けるものです。始める前に、ほかの人の手助けや道具を使わないことを確認しますが、守られたかどうかは確かめられません。次の規則のどれかに当たった結果も、値はすべて示し、区間を「目安の区間」として、当たった規則を注記します。一つ目は、{rapidSeconds} 秒より短い時間での回答（時間切れを除く）が、問題数の {rapidOf} 分の {rapidCount} 以上（短縮版で {shortRapid} 問、通常版で {standardRapid} 問）あったときです。二つ目は、時間切れの問題が、問題数の {unansweredOf} 分の {unansweredCount} 以上（短縮版で {shortUnanswered} 問、通常版で {standardUnanswered} 問）あったときです。この二つは、項目パラメータを求めた較正の調査が回答の組を除いた規則を、問題数に対する割合をそろえて当てはめたものです。三つ目は、画面の同じ位置の選択肢を続けて選んだ長さが、内容で選んでいれば現れる確率が {maxFalseFlag} 以下になる長さ（短縮版で {shortRun} 問、通常版で {standardRun} 問）以上になったときで、NORYTHIA が決めた規則です。四つ目は、このブラウザで {retakeDays} 日以内に測定を終えた記録があるときに始めたときで、これも NORYTHIA が決めた規則です。続きを受けた結果は、すべての回答を通常版の数で判定します。判定はこのブラウザに保存したデータからブラウザの中だけで行い、そのデータは変えたり消したりできるため、参考の印です。端末の違いと受け直しによる結果への影響は確かめていません。",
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

  "start.title": "測定を始める前に",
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
    "短縮版は、通常版（全 {standardCount} 問）と同じ選び方で、最初の {count} 問で終えます。問題数が少ないため、結果の区間は通常版より広くなります。終了後、結果が残っている間は、残りの {remaining} 問を続けて通常版の結果にできます。",
  "start.notice.screen": "なるべく大きな画面でお受けください。端末による結果の違いは確かめていません。",
  "start.notice.repeat":
    "同じ測定を繰り返すと、結果が上がることがあります。このブラウザで受け直した結果には、その旨を添えます。",
  "start.notice.retake":
    "このブラウザには、最近この測定を終えた記録があります。今回の結果には、受け直しであることを添えます。",
  "start.notice.local":
    "回答と結果はお使いのブラウザ内で処理され、サーバーには送信されません。受け直しを見分けるため、完了日の記録をこのブラウザに残します。",
  "start.notice.separator": "",
  "start.notice.privacyLink": "プライバシーと利用条件",
  "start.consent.legend": "確認事項",
  "start.consent.adult": "18 歳以上です",
  "start.consent.environment": "静かな環境で、中断せずに取り組めます",
  "start.consent.unaided": "ほかの人の手助けや、AI・検索・メモなどの道具を使わずに取り組みます",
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

  "result.title": "結果",
  "result.scoreLabel": "NORYTHIA Gf θ（暫定）",
  "result.interval": "約 95% 区間: {lo} 〜 {hi}",
  "result.interval.outside": "目安の区間: {lo} 〜 {hi}",
  "result.interval.note.extended": "この結果は、短縮版の結果を見たあとに残りの問題を続けて求めたものです。そのため、区間は目安として示しています。",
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
  "result.extend.heading": "残りの問題を続ける",
  "result.extend.body":
    "残りの {count} 問に回答すると、全 {total} 問の通常版の結果になります（回答時間は最大 {maxMinutes} 分）。続きを始めると、残りを終えるまで短縮版の結果は表示されません。中断した測定は 24 時間以内なら再開できます。続けられるのは、この結果が残っている間だけです。",
  "result.extend.begin": "残りの {count} 問を続けて受ける",
  "result.share.heading": "共有",
  "result.share.includeTheta": "θ の値を含める",
  "result.share.textLabel": "投稿する文章",
  "result.share.counter": "{count} / {max}",
  "result.share.tooLong": "文字数が上限を超えています。",
  "result.share.open": "X で投稿画面を開く",
  "result.share.line": "NORYTHIA の{version}（{count} 問）で図形の推理課題に取り組みました。",
  "result.share.lineWithTheta": "NORYTHIA の{version}（{count} 問）で図形の推理課題に取り組みました。Gf θ（暫定）: {theta}",

  "norm.ref.jp.name": "日本の成人",
  "norm.ref.us.name": "米国の成人",
  "norm.switch.legend": "基準の切り替え",
  "norm.switch.option": "{reference}（{ageMin}〜{ageMax} 歳）",
  "norm.result.heading": "{reference}（{ageMin}〜{ageMax} 歳）を基準にした推定値（参考値）",
  "norm.result.iq": "推定 IQ（参考値・{reference}基準）",
  "norm.result.deviation": "推定偏差値（参考値・{reference}基準）",
  "norm.result.interval": "約 95% 区間: {lo} 〜 {hi}",
  "norm.result.interval.outside": "目安の区間: {lo} 〜 {hi}",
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
  "norm.share.line":
    "推定 IQ（参考値・{reference}基準）: {iq}（約 95% 区間 {lo}〜{hi}）。推定値で、保証はありません。",
  "norm.share.line.outside": "推定 IQ（参考値・{reference}基準）: {iq}（目安の区間 {lo}〜{hi}）。推定値で、保証はありません。",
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
    "短縮版の θ と区間は、短縮版の表から求めます。問題数が少ないため、区間は通常版より広く、端が「以下」「以上」の形になることも多くなります。結果の画面から残りの問題を続けると、通常版の結果になります。",
  "details.interval.extended":
    "この結果は、短縮版のあとに残りの問題を続けて求めたものです。θ と区間は通常版の表から求めていますが、続けるかどうかを短縮版の結果を見てから選んでいるため、この区間が真の値を含む割合は確かめていません。そのため、区間は目安として示しています。途中で間を空けられるため、通常版を通しで受けた場合と条件が完全に同じではありません。",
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
    "短縮版の θ は、短縮版の表で補正しています。問題数が少ないため、区間は通常版より広く、端が「以下」「以上」の形になることも多くなります。",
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

  "privacy.title": "プライバシーと利用条件",
  "privacy.local.heading": "処理の場所",
  "privacy.local.body":
    "回答と結果はお使いのブラウザ内で処理され、サーバーに送信されることはありません。",
  "privacy.storage.heading": "保存されるデータ",
  "privacy.storage.body":
    "途中の進行状況、終了後の結果、表示言語の設定、完了日の記録は、このブラウザの localStorage に保存されます。進行状況は最終更新から {sessionHours} 時間、結果は終了から {resultMinutes} 分で期限切れになり、期限切れのデータは次にこのサイトを開いたときに削除されます。",
  "privacy.storage.retake":
    "完了日の記録は、受け直しを見分けるためのもので、最後に測定を終えた日付（UTC）と版だけを残し、回答や結果は残しません。終えた日から {retakeDays} 日が過ぎたあと、最初に UTC の日付が変わった時点で期限切れになり、次にこのサイトを開いたときに削除されます。期間内にもう一度終えると、記録はその日付に置き換わります。トップで途中の測定を破棄しても記録は残り、下の削除のボタンで消せます。",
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
