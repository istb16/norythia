import type { MessageKey } from "./ja.ts";

/** English catalog. Same keys and `{placeholder}` names as `ja.ts`. */
export const en: Record<MessageKey, string> = {
  "app.name": "NORYTHIA",
  "app.tagline": "Measure reasoning, honestly.",
  "app.documentTitle": "{page} | NORYTHIA",
  "app.skipToContent": "Skip to content",
  "app.loading": "Loading.",

  "common.continue": "Continue",
  "common.cancel": "Cancel",
  "common.backToTop": "Back to top",
  "common.deleteData": "Delete saved data",
  "common.deleteConfirm.title": "Delete saved data?",
  "common.deleteConfirm.body":
    "This removes all NORYTHIA progress and results saved in this browser. This cannot be undone.",
  "common.deleteConfirm.confirm": "Delete",
  "common.deleted": "Saved data has been deleted.",
  "common.newTab": "(opens in a new tab)",

  "header.home": "NORYTHIA home",
  "header.locale.label": "Language",
  "header.locale.ja": "日本語",
  "header.locale.en": "English",

  "footer.label": "Site information",
  "footer.about": "About the measurement",
  "footer.sources": "Sources and method",
  "footer.privacy": "Privacy and terms",

  "disclaimer.main":
    "NORYTHIA is not an IQ test, because it has not been normed or validated. It is not for medical or clinical diagnosis. Item parameters are approximate values from a calibration in another group, and the scale is not normed. It shows an Estimated IQ (reference only) as a reference, always with the name of its reference population, an interval, and its assumptions and limits.",
  "disclaimer.estimate":
    "The Estimated IQ (reference only) is an estimate shown with the name of its reference population, derived by chaining public data. It is not guaranteed. It is not a value measured by an intelligence test, and it is not for any medical or clinical diagnosis.",

  "notice.sessionDiscarded":
    "Your saved progress could no longer be used, for example because the item data was updated, so it was removed.",
  "notice.resultExpired":
    "The result was past its retention period, so it was removed. The remaining items can no longer be continued.",

  "form.standard.name": "Standard",
  "form.short.name": "Short",

  "top.title": "NORYTHIA",
  "top.catch": "How do you reason through the unfamiliar?",
  "top.intro":
    "NORYTHIA measures fluid reasoning (Gf) in adults through figural rule-finding tasks. Your answers and results are processed in your browser and are never sent to any server.",
  "top.start": "Begin",
  "top.startShort": "Begin the Short form",
  "top.form.note": "{version}: {count} items, at most {maxMinutes} minutes of answering",
  "top.form.compare":
    "The Short form is the first part of the Standard form. With fewer items, its result has a wider interval. Afterwards you can continue with the rest to get the Standard result.",
  "top.about": "About the measurement",
  "top.resume.heading": "You have an unfinished session",
  "top.resume.body": "You can continue where you left off, or discard it and start over.",
  "top.resume.continue": "Continue",
  "top.resume.discard": "Discard",
  "top.result.heading": "Your last result is available",
  "top.result.view": "View result",

  "norm.top.note":
    "Along with θ, the result shows an Estimated IQ (reference only), always with the name of its reference population and an interval. It is an estimate from public data and is not guaranteed.",
  "norm.top.default": "In this language, the value relative to {reference} is shown by default.",
  "norm.top.switch": "The result details also show the value for the other reference.",
  "norm.top.deviation":
    "With the Japanese reference in the Japanese display, the Estimated deviation score (reference only, {reference}) is also shown.",
  "norm.top.link": "How the estimates are derived",
  // Between the sentences of the top note (and before its link).
  "norm.top.separator": " ",

  "about.title": "About the measurement",
  "about.what.heading": "What is measured",
  "about.what.body":
    "NORYTHIA measures fluid reasoning (Gf): the ability to find a rule in a problem you have not seen before and apply it to reach an answer. It uses figural matrix items.",
  "about.how.heading": "How it works",
  "about.how.body":
    "In the Standard form everyone answers the same set of items; the Short form uses a part of that set. The items come in an order drawn for each session so that every stretch of the test runs from easier to harder items. The result is an ability estimate together with an interval that shows its uncertainty.",
  "about.limits.heading": "Limitations",
  "about.limits.body":
    "The item parameters come from a calibration of the original items with adults living in the United States recruited online, and are applied approximately to NORYTHIA's own drawings. Whether the two are equally difficult has not been verified, and the scale is not normed. Values for each reference population are only shown as reference-only estimates, derived by chaining public data and always with the name of the reference population, and they are not guaranteed.",
  "about.sourcesLink": "Sources and method in detail",

  "sources.title": "Sources and method",
  "sources.intro":
    "This page lists the materials NORYTHIA referenced and gives NORYTHIA's own description of how the score is computed.",
  "sources.list.heading": "Referenced materials",
  "sources.list.intro":
    "For each material, only the bibliographic details and the part of NORYTHIA it was referenced for are listed.",
  "sources.usage.construct": "Referenced when defining what NORYTHIA measures.",
  "sources.usage.items": "Referenced when designing the items.",
  "sources.usage.model": "Referenced when choosing the response model.",
  "sources.usage.estimation": "Referenced when designing the ability-estimation method.",
  "sources.usage.parameters": "Referenced for the item structures and parameters.",
  "sources.usage.norms": "Referenced when deriving the estimates for each reference population.",
  "sources.note":
    "No images or text from these materials are reproduced. The item structures and parameters are derived from the MIT-licensed dataset published with one of them, and every figure is drawn by NORYTHIA.",
  "sources.empty": "No materials are listed yet.",
  "sources.doi": "DOI: {doi}",
  "sources.link": "Publisher page",
  "sources.method.heading": "How the score is computed",
  "sources.method.intro":
    "This section explains how the reported \"NORYTHIA Gf θ (provisional)\" and the estimates for each reference population are computed. Every value shown here comes from the settings currently loaded.",
  "sources.method.related": "Referenced materials: {ids}",
  "sources.section.items": "Items",
  "sources.section.model": "Response model",
  "sources.section.estimation": "Ability estimation",
  "sources.section.interval": "Standard error and interval",
  "sources.section.order": "Order of the items",
  "sources.section.short": "Short form",
  "sources.section.timing": "Time limit",
  "sources.section.reference": "Item parameters and the reference group",
  "sources.section.notScored": "What is not scored",
  "sources.section.status": "Status of parameters and scale",
  "sources.section.norms": "How the estimates (reference only) are derived",
  "sources.section.normsScale": "Scale and interval of the estimates",
  "sources.section.normsUs": "Estimates relative to US adults",
  "sources.section.normsJp": "Estimates relative to Japanese adults",
  "sources.section.normsDeviation": "Display on another scale",
  "sources.section.normsLimits": "Assumptions and limits of the estimates",

  "method.items":
    "Each item is a figural matrix that NORYTHIA draws itself from the structure of an item in the MaRs-IB item bank: which of the colour, shape, size and position of each figure change along the rows and the columns. Colour always changes together with the fill pattern, so telling colours apart is never needed. You choose the option that completes the missing cell. The item bank currently holds {bankSize} items.",
  "method.model":
    "Responses are modelled with the 3PL (logistic) model. Each item has a discrimination a, a difficulty b and a guessing value c, which is fixed at {guess}, the chance of picking the correct option at random. The probability that a person with ability θ answers the item correctly never falls below c, and it rises as θ goes above b. The parameter a sets how steeply that probability changes with θ.",
  "method.estimation":
    "Ability θ is estimated as the EAP, the mean of the posterior distribution. A standard normal prior N(0,1) is placed on a grid of {gridPoints} equally spaced points from θ = {gridMin} to {gridMax}, and the likelihoods of all responses are multiplied on that grid to give the posterior. The estimate is the posterior mean. The order of the responses does not affect the result.",
  "method.interval":
    "The standard error is the standard deviation of the posterior. The interval shown with the result is an approximate 95% interval derived from the estimate and the standard error under a normal approximation, clipped so that it stays within the grid range ({gridMin} to {gridMax}).",
  "method.order":
    "In the Standard form you answer all {bankSize} items, and the answers do not change which items follow. The items, sorted by difficulty b, are divided into {blockSize} groups of equal size. The test runs in blocks of {blockSize} items: each block takes one item from every group and shows them from easier to harder. Which items share a block is drawn at random for each session, so every stretch of the test covers the whole range of difficulty. You cannot go back to an earlier item.",
  "method.short":
    "The Short form ends after the first {shortBlocks} blocks ({shortCount} items) of the same order. Every block runs from easier to harder items, so the Short form also covers the whole range of difficulty. With fewer items, the interval is wider than in the Standard form. While the Short result is kept, you can continue with the remaining items to get the result from all {bankSize} items. A break is then possible in between, so the conditions are not exactly the same as answering in one sitting.",
  "method.timing":
    "Each item has a limit of {itemSeconds} seconds. After {warningSeconds} seconds a written warning appears and is announced once to screen readers. An item left unanswered when the time runs out counts as incorrect. The clock pauses while the tab is closed, so timing is only loosely standardised.",
  "method.reference":
    "The values of a and b come from a published calibration of the original items with US adults recruited online. For each structure, NORYTHIA uses the mean over the original items with the same structure and the same kind of wrong options, and applies it approximately to its own drawings. Whether NORYTHIA's items are as difficult as the originals has not been verified, and the scale is not normed, so θ itself is not a comparison with that group or any other. The estimates for each reference population are derived separately, starting from the distribution of θ in that group.",
  "method.notScored":
    "The response time for each item is recorded and shown for reference on the details screen, but it is not used in the score, because device and input delays vary and there is no calibrated model for response times. Practice answers are neither recorded nor scored.",
  "method.status":
    "All item parameters are approximate and have not been calibrated with responses to NORYTHIA's own items. The scale is not normed, and no percentile is shown. Values for each reference population are shown only as estimates (reference only) derived from public data, always with the name of the reference population and an interval.",
  "method.norms":
    "The Estimated IQ (reference only) converts θ into a position z within the distribution of a reference population, and is always shown with the name of its reference population. The distribution used for the conversion is derived by chaining public data in steps. The interval includes, besides the standard error of θ, the estimation error of each step and allowances that have not been validated.",
  "method.normsScale":
    "The value at position z is expressed as {iqMean} + {iqSd}z. The interval is an about 95% interval that includes, besides the standard error of θ, the estimation error of each step and allowances that have not been validated. When z is at or below {zMin} or at or above {zMax}, the value at that bound is shown with \"or below\" or \"or above\".",
  "method.normsDeviation":
    "The Estimated deviation score (reference only, Japanese adults) expresses the same position z on another scale, and is shown only in the Japanese display with Japanese adults as the reference.",
  "method.normsDeviationScale": "This value is expressed as {devMean} + {devSd}z.",
  "method.normsUs":
    "The distribution for US adults aged {usAgeMin} to {usAgeMax} is derived by chaining public data in two steps. First, the distribution of θ is estimated from the responses of the US online sample used to calibrate the item parameters ({calN} people: {calRecruited} recruited, of whom {calExcluded} were excluded by the criteria of the original paper), giving a mean of {calMean} and an SD of {calSd}; blank responses count as incorrect. Next, the differences in θ by age and education are estimated and weighted by the age and education make-up of the {usYear} US population statistics, giving a US adult mean of {usMean} and an SD of {usSd}. The interval includes, besides the standard error of θ and the estimation error of each step, an allowance for how the calibration sample was selected ({selectionAllowance} in θ units). This allowance is a judgement that has not been validated, and the direction of any bias is unknown. How the calibration sample was selected and whether the items are equally difficult have not been verified, and no values by age group are shown.",
  "method.normsJp":
    "The distribution for Japanese adults aged {popAgeMin} to {popAgeMax} adds a third step to the two steps that give the distribution for US adults. For the three domains of the international adult skills survey PIAAC ({bridgeYear}), literacy, numeracy and adaptive problem solving, the survey gives the gap between the Japanese and US means in US SD units (mean over the three domains {gap}, SD across domains {gapDomainSd}), the ratio of the SDs (mean {sdRatio}, SD across domains {sdRatioDomainSd}) and the position of each Japanese age group; assuming that these carry over to matrix reasoning, they give the mean and SD for all Japanese adults and for each age group. The interval includes, besides the estimation error of each step and the differences between the three domains, an allowance made of the part for how the calibration sample was selected ({selectionAllowance} in θ units) and the part for applying the result to Japan ({transferAllowance}), added up to {jpAllowance}. Both are judgements that have not been validated. PIAAC does not measure matrix reasoning, so whether the gap between Japan and the US and the differences by age carry over to matrix reasoning has not been verified. Biases in who responded to the surveys, including differences in response rates, are not fully corrected. The US population statistics cover ages {usAgeMin} to {usAgeMax}, which differs slightly from the Japanese target ages.",
  "method.normsLimits":
    "These values are estimates and are not guaranteed. They are not measured by an intelligence test, and nothing has been normed. Whether NORYTHIA's items are as difficult as the original items has not been verified either. Because of the prior, θ is an estimate pulled slightly toward the mean of the calibration sample, and this conversion does not correct for that. With the fewer items of the Short form, this pull is stronger than in the Standard form. The allowances are judgements that have not been validated, and the direction of any bias is unknown, so the centre is not shifted and only the interval is widened.",

  "start.title": "Before you begin",
  "start.intro": "Please read the following before you start.",
  "start.version": "You are about to begin the {version} form ({count} items).",
  "start.notice.vision":
    "The test requires vision because you answer by looking at figures, but it never requires telling colours apart.",
  "start.notice.screenReader": "The test cannot be taken with a screen reader.",
  "start.notice.duration": "Answering the test takes at most {maxMinutes} minutes, plus time for the practice and instructions.",
  "start.notice.timing":
    "Each item has a limit of {itemSeconds} seconds, and an item that runs out of time counts as incorrect.",
  "start.notice.order":
    "You answer all {count} items in an order set when you begin, and you cannot go back to an earlier item.",
  "start.notice.short":
    "The Short form is the first {count} of the {standardCount} items of the Standard form. With fewer items, the interval of the result is wider. While the result is kept, you can continue with the remaining {remaining} items to get the Standard result.",
  "start.notice.retention":
    "Unfinished progress stays in this browser for 24 hours and a finished result for 1 hour. On a shared device, delete them when you are done.",
  "start.notice.logs":
    "Your answers and results are never sent to a server, but the hosting provider receives ordinary access logs, such as your IP address.",
  "start.consent.legend": "Please confirm",
  "start.consent.adult": "I am 18 or older",
  "start.consent.environment": "I am in a quiet place and can work without interruption",
  "start.consent.local": "I understand that my answers and results are processed only in this browser",
  "start.begin": "Go to practice",

  "practice.title": "Practice",
  "practice.intro":
    "Before the test there are {total} practice items. Practice is not scored and has no time limit.",
  "practice.progress": "Practice {current} of {total}",
  "practice.submit": "Answer",
  "practice.correct": "Correct.",
  "practice.incorrect": "The answer is option {answer}.",
  "practice.explain.p1":
    "In every row, the shape changes from left to right in the same way. Check how it changes in the first two rows and apply the same change to the third row to find the missing figure.",
  "practice.explain.p2":
    "In this item, rules work along the columns as well as the rows. Check a column as well as a row, and choose the figure that fits both.",
  "practice.next": "Next practice item",
  "practice.toTest": "Start the test",
  "practice.toTestNote": "The test has {count} items, each with a limit of {itemSeconds} seconds.",

  "test.title": "Test",
  "test.heading": "Item {current}",
  "test.progress": "Item {current} of {max}",
  "test.progressLabel": "Progress",
  "test.matrixLabel": "Item {current} figure: 3 rows and 3 columns, with the bottom-right cell empty.",
  "test.optionsLegend": "Options",
  "test.option": "Option {n}",
  "test.submit": "Submit answer",
  "test.keyboardHint": "Press 1 to {count} to choose an option and Enter to answer.",
  "test.timer.label": "Time remaining",
  "test.timer.remaining": "{seconds} seconds left",
  "test.timer.announce": "{seconds} seconds left.",
  "test.timer.warning": "Time is almost up.",
  "test.timedOut": "Time ran out, so the previous item was recorded as incorrect.",
  "test.saveFailed":
    "Progress cannot be saved in this browser. If you close or reload the page, you will not be able to continue where you left off.",

  "complete.title": "The test is complete",
  "complete.body": "Thank you. Your result is ready.",
  "complete.viewResult": "View result",
  "complete.shared.heading": "Using a shared device?",
  "complete.shared.body":
    "Your result is kept in this browser for 1 hour. On a device that others use, you can delete it now.",
  "complete.shared.delete": "Delete now",

  "result.title": "Result",
  "result.scoreLabel": "NORYTHIA Gf θ (provisional)",
  "result.interval": "About 95% interval: {lo} to {hi}",
  "result.itemCount": "Version: {version} ({count} items answered)",
  "result.referenceNote":
    "θ uses item parameters from a calibration with US adults recruited online, applied approximately. They have not been verified for NORYTHIA's items, and the scale is not normed. Values for each reference population are shown separately as estimates (reference only), with the name of the reference population.",
  "result.retention":
    "This result is kept on this device for 1 hour and then removed. If you want to keep it, please note it down.",
  "result.details": "Detailed explanation",
  "result.extend.heading": "Continue with the remaining items",
  "result.extend.body":
    "Answering the remaining {count} items gives the Standard result from all {total} items (at most {maxMinutes} more minutes of answering). Once you start, the Short result is not shown again until the remaining items are finished. An interrupted session can be resumed for 24 hours. You can continue only while this result is kept.",
  "result.extend.begin": "Continue with the remaining {count} items",
  "result.share.heading": "Share",
  "result.share.includeTheta": "Include my θ",
  "result.share.textLabel": "Text to post",
  "result.share.counter": "{count} / {max}",
  "result.share.tooLong": "The text is over the limit.",
  "result.share.open": "Open the post on X",
  "result.share.line": "I worked through the NORYTHIA figural reasoning tasks ({version}, {count} items).",
  "result.share.lineWithTheta":
    "I worked through the NORYTHIA figural reasoning tasks ({version}, {count} items). Gf θ (provisional): {theta}",

  "norm.ref.jp.name": "Japanese adults",
  "norm.ref.us.name": "US adults",
  "norm.switch.legend": "Reference population",
  "norm.switch.option": "{reference} (aged {ageMin} to {ageMax})",
  "norm.switch.hint": "Your choice is neither stored nor sent.",
  "norm.result.heading": "Estimated values relative to {reference} aged {ageMin} to {ageMax} (reference only)",
  "norm.result.iq": "Estimated IQ (reference only, {reference})",
  "norm.result.deviation": "Estimated deviation score (reference only, {reference})",
  "norm.result.interval": "About 95% interval: {lo} to {hi}",
  "norm.result.note":
    "The values shown are estimates derived by chaining public data, and they are not guaranteed. They are not values measured by an intelligence test.",
  "norm.result.ageRow": "Estimated values relative to {reference} aged {ageMin} to {ageMax} (reference only)",
  "norm.result.other": "The result details also show the value relative to {reference}.",
  "norm.result.atOrAbove": "{value} or above",
  "norm.result.atOrBelow": "{value} or below",
  "norm.age.label": "Age group (optional)",
  "norm.age.none": "Not specified",
  "norm.age.option": "{ageMin} to {ageMax}",
  "norm.age.hint":
    "Your choice is neither stored nor sent. There is no age group above {ageMax}; if you are older, please refer to the values for all adults.",
  "norm.share.include": "Include the Estimated IQ (reference only, {reference})",
  "norm.share.line":
    "Estimated IQ (reference only, {reference}): {iq} (about 95% interval {lo} to {hi}). An estimate, not guaranteed.",
  "norm.share.scope": "Even if you choose an age group, the shared text uses the value relative to all adults.",

  "details.title": "Detailed explanation",
  "details.theta.heading": "About θ",
  "details.theta.body":
    "θ is an estimate on the scale of the item parameters. A higher value means you were estimated to be more likely to answer harder items correctly. The parameters come from another group and are applied approximately, so θ itself is not a comparison with other people. Your position within a reference population is shown separately as estimates (reference only) derived from public data, with the name of the reference population.",
  "details.interval.heading": "About the interval",
  "details.interval.body":
    "The interval shows the uncertainty of the estimate. Because the number of items is limited, the interval has a certain width.",
  "details.interval.short":
    "The Short form has fewer items than the Standard form, so its interval is wider. Continuing with the remaining items from the result screen gives the Standard result.",
  "details.interval.extended":
    "This result was obtained by continuing with the remaining items after the Short form. Because a break is possible in between, the conditions are not exactly the same as taking the Standard form in one sitting.",
  "details.reference.heading": "About the reference group",
  "details.reference.body":
    "The item parameters come from a calibration of the original MaRs-IB items with adults living in the United States, recruited online. NORYTHIA draws its own figures from the same structures and uses those parameters as an approximation. Whether the two sets of items are equally difficult has not been verified, and the scale is not normed, so θ itself is not a comparison with that group or any other. The estimates (reference only) for each reference population start from the distribution of θ in that group.",
  "details.rt.heading": "Response time (not scored)",
  "details.rt.median": "Median response time: {seconds} seconds",
  "details.rt.note": "Response time is shown for reference only and is not used in the score.",
  "details.timedOut": "Items that ran out of time: {count}",
  "details.sourcesLink": "How it is computed, and sources",
  "details.back": "Back to result",

  "norm.details.ageNote":
    "Even if you chose an age group, this reference has no values by age group, so the value for all adults is shown.",
  "norm.details.what.heading": "About this estimate",
  "norm.details.what.body":
    "The Estimated IQ (reference only, {reference}) is a value, for reference only, that shows, as estimated from public data, where your θ falls within the distribution of the reference population. It is not a value measured by an intelligence test, and nothing has been normed.",
  "norm.details.what.scale": "The scale of this value has a mean of {iqMean} and an SD of {iqSd}.",
  "norm.details.what.deviation":
    "The Estimated deviation score (reference only, {reference}) expresses the position within the same reference on another scale.",
  "norm.details.what.deviationScale": "The scale of this value has a mean of {devMean} and an SD of {devSd}.",
  "norm.details.chain.heading": "How they are derived",
  "norm.details.chain.jp.body":
    "θ is on the scale of the US online sample used to calibrate the item parameters. That sample is reweighted to the age and education make-up of US adults in population statistics to give the distribution for US adults, and the gap and SD ratio between Japan and the US seen in the international adult skills survey PIAAC are then applied to give the distribution for Japanese adults. The full calculation is on the method page.",
  "norm.details.chain.us.body":
    "θ is on the scale of the US online sample used to calibrate the item parameters. That sample is reweighted to the age and education make-up of US adults in the {usYear} population statistics to give the distribution for US adults. The full calculation is on the method page.",
  "norm.details.assumptions.heading": "Assumptions",
  "norm.details.assumptions.jp.body":
    "On top of the assumptions of the two steps that give the distribution for US adults, the third step assumes the following. PIAAC measures literacy, numeracy and adaptive problem solving, not matrix reasoning. The gap between the Japanese and US means, the ratio of their SDs and the position of each age group seen in those three domains are assumed to carry over to matrix reasoning. The mean over the three domains is used as the centre, and the differences between the domains are included in the width of the interval.",
  "norm.details.assumptions.us.body":
    "It is assumed that matching the age and education make-up captures the difference between the sample and US adults. Anything beyond that is covered only by an allowance of {allowance} in θ units in the interval. This allowance is a judgement that has not been validated.",
  "norm.details.limits.heading": "Limits",
  "norm.details.limits.jp.body":
    "On top of the limits of the two steps that give the distribution for US adults, the third step has limits of its own. Biases in who responded to the surveys, including differences in response rates, are not fully corrected. Whether NORYTHIA's items are as difficult as the original items has not been verified. Because of the prior, θ is an estimate pulled slightly toward the mean of the calibration sample, and this is not corrected. The US population statistics cover ages {usAgeMin} to {usAgeMax}, which differs slightly from the Japanese target ages ({ageMin} to {ageMax}).",
  "norm.details.limits.us.body":
    "How the calibration sample was selected is not fully corrected, and the direction of any bias is unknown. Whether NORYTHIA's items are as difficult as the original items has not been verified. Because of the prior, θ is an estimate pulled slightly toward the mean of the calibration sample, and this is not corrected. No values by age group are shown.",
  "norm.details.limits.short":
    "The Short form has fewer items, so θ is pulled toward the mean of the calibration sample more strongly than in the Standard form. This conversion does not correct for that.",
  "norm.details.population.heading": "The reference population",
  "norm.details.population.jp.body":
    "The reference is adults aged {ageMin} to {ageMax} living in Japan, the same target population as the Japanese part of PIAAC ({year}). If you are older than {ageMax}, please refer to the values for all adults.",
  "norm.details.population.us.body":
    "The reference is adults aged {usAgeMin} to {usAgeMax} living in the United States, the same target population as the US population statistics ({usYear}).",
  "norm.details.sensitivity.heading": "Values under other assumptions",
  "norm.details.sensitivity.scope.all": "The values below are relative to all adults in the reference (aged {ageMin} to {ageMax}).",
  "norm.details.sensitivity.scope.age": "The values below are relative to the age group you chose (aged {ageMin} to {ageMax}).",
  "norm.details.sensitivity.jp.body":
    "The interval includes an allowance of {allowance} in θ units. It is the sum of {selectionAllowance} for how the calibration sample was selected and {transferAllowance} for applying the result to Japan, and both are judgements that have not been validated. If the mean of the reference population were lower by this amount, the Estimated IQ (reference only, {reference}) would be {ifLower} (about 95% interval {ifLowerLo} to {ifLowerHi}). If it were higher by the same amount, the Estimated IQ (reference only, {reference}) would be {ifHigher} (about 95% interval {ifHigherLo} to {ifHigherHi}). These two intervals do not include the allowance, because the shift is assumed instead.",
  "norm.details.sensitivity.us.body":
    "The interval includes an allowance of {allowance} in θ units. It is for how the calibration sample was selected, and it is a judgement that has not been validated. If the mean of the reference population were lower by this amount, the Estimated IQ (reference only, {reference}) would be {ifLower} (about 95% interval {ifLowerLo} to {ifLowerHi}). If it were higher by the same amount, the Estimated IQ (reference only, {reference}) would be {ifHigher} (about 95% interval {ifHigherLo} to {ifHigherHi}). These two intervals do not include the allowance, because the shift is assumed instead.",

  "privacy.title": "Privacy and terms",
  "privacy.local.heading": "Where processing happens",
  "privacy.local.body": "Your answers and results are processed in your browser and are never sent to any server.",
  "privacy.storage.heading": "What is stored",
  "privacy.storage.body":
    "Unfinished progress is kept in this browser's localStorage for 24 hours after its last update, and a finished result for 1 hour. Your language setting is also stored.",
  "privacy.expiry.body":
    "Expired data is removed when you open this site. If you never open the site again, the data stays in your browser.",
  "privacy.shared.body": "On a shared device, use the button below to delete your saved data when you are done.",
  "privacy.logs.heading": "Access logs",
  "privacy.logs.body":
    "This site is served by Firebase Hosting. The hosting provider receives ordinary access logs, such as your IP address.",
  "privacy.terms.heading": "Terms",
  "privacy.terms.body":
    "The result is a provisional guide. It is not intended for decisions about admission, hiring or personnel.",
  "privacy.delete.heading": "Delete saved data",
  "privacy.delete.body": "This removes all NORYTHIA data saved in this browser.",

  "notFound.title": "Page not found",
  "notFound.body": "The page you are looking for does not exist or may have moved.",

  "loadError.title": "The data could not be loaded",
  "loadError.body": "The item data could not be loaded. Please check your connection and reload the page.",
  "loadError.retry": "Reload",
};
