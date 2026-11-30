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
    "NORYTHIA is not an IQ test and is not a medical or clinical diagnostic tool. Item parameters are approximate values from a calibration in another group, and the scale is not normed. Values relative to Japanese adults are shown only as estimates (reference values) derived from public data.",
  "disclaimer.estimate":
    "The estimated IQ (reference value) and estimated deviation score (reference value) relative to Japanese adults are estimates derived by chaining public data, and they are not guaranteed. They are not values measured by an intelligence test, and they are not for any medical or clinical diagnosis.",

  "notice.sessionDiscarded":
    "Your saved progress could no longer be used, for example because the item data was updated, so it was removed.",

  "top.title": "NORYTHIA",
  "top.catch": "How do you reason through the unfamiliar?",
  "top.intro":
    "NORYTHIA measures fluid reasoning (Gf) in adults through figural rule-finding tasks. Your answers and results are processed in your browser and are never sent to any server.",
  "top.start": "Begin",
  "top.about": "About the measurement",
  "top.resume.heading": "You have an unfinished session",
  "top.resume.body": "You can continue where you left off, or discard it and start over.",
  "top.resume.continue": "Continue",
  "top.resume.discard": "Discard",
  "top.result.heading": "Your last result is available",
  "top.result.view": "View result",

  "norm.top.note":
    "Along with θ, the result shows an estimated IQ (reference value) and an estimated deviation score (reference value) relative to Japanese adults, each with an interval. They are estimates from public data and are not guaranteed.",
  "norm.top.link": "How the estimates are derived",

  "about.title": "About the measurement",
  "about.what.heading": "What is measured",
  "about.what.body":
    "NORYTHIA measures fluid reasoning (Gf): the ability to find a rule in a problem you have not seen before and apply it to reach an answer. It uses figural matrix items.",
  "about.how.heading": "How it works",
  "about.how.body":
    "Everyone answers the same set of items, in an order drawn for each session so that every stretch of the test runs from easier to harder items. The result is an ability estimate together with an interval that shows its uncertainty.",
  "about.limits.heading": "Limitations",
  "about.limits.body":
    "The item parameters come from a calibration of the original items with US adults recruited online, and are applied approximately to NORYTHIA's own drawings. Whether the two are equally difficult has not been verified, and the scale is not normed. Values relative to Japanese adults are only added as reference values, estimated by chaining public data, and they are not guaranteed.",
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
  "sources.usage.norms": "Referenced when deriving the estimated values relative to Japanese adults.",
  "sources.note":
    "No images or text from these materials are reproduced. The item structures and parameters are derived from the MIT-licensed dataset published with one of them, and every figure is drawn by NORYTHIA.",
  "sources.empty": "No materials are listed yet.",
  "sources.doi": "DOI: {doi}",
  "sources.link": "Publisher page",
  "sources.method.heading": "How the score is computed",
  "sources.method.intro":
    "This section explains how the reported \"NORYTHIA Gf θ (provisional)\" and the estimated values relative to Japanese adults are computed. Every value shown here comes from the settings currently loaded.",
  "sources.method.related": "Referenced materials: {ids}",
  "sources.section.items": "Items",
  "sources.section.model": "Response model",
  "sources.section.estimation": "Ability estimation",
  "sources.section.interval": "Standard error and interval",
  "sources.section.order": "Order of the items",
  "sources.section.timing": "Time limit",
  "sources.section.reference": "Item parameters and the reference group",
  "sources.section.notScored": "What is not scored",
  "sources.section.status": "Status of parameters and scale",
  "sources.section.norms": "Estimated values relative to Japanese adults",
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
    "Everyone answers all {bankSize} items, and the answers do not change which items follow. The items, sorted by difficulty b, are divided into {blockSize} groups of equal size. The test runs in blocks of {blockSize} items: each block takes one item from every group and shows them from easier to harder. Which items share a block is drawn at random for each session, so every stretch of the test covers the whole range of difficulty. You cannot go back to an earlier item.",
  "method.timing":
    "Each item has a limit of {itemSeconds} seconds. After {warningSeconds} seconds a written warning appears and is announced once to screen readers. An item left unanswered when the time runs out counts as incorrect. The clock pauses while the tab is closed, so timing is only loosely standardised.",
  "method.reference":
    "The values of a and b come from a published calibration of the original items with US adults recruited online. For each structure, NORYTHIA uses the mean over the original items with the same structure and the same kind of wrong options, and applies it approximately to its own drawings. Whether NORYTHIA's items are as difficult as the originals has not been verified, and the scale is not normed, so θ itself is not a comparison with that group or any other. The estimated values relative to Japanese adults are derived separately, starting from the distribution of θ in that group.",
  "method.notScored":
    "The response time for each item is recorded and shown for reference on the details screen, but it is not used in the score, because device and input delays vary and there is no calibrated model for response times. Practice answers are neither recorded nor scored.",
  "method.status":
    "All item parameters are approximate and have not been calibrated with responses to NORYTHIA's own items. The scale is not normed, and no percentile is shown. Values relative to Japanese adults are shown only as estimates (reference values) derived from public data, always with an interval.",
  "method.norms":
    "The estimated IQ (reference value) and the estimated deviation score (reference value) convert θ into a position z within the distribution of Japanese adults aged {popAgeMin} to {popAgeMax}, and express it as {iqMean} + {iqSd}z and {devMean} + {devSd}z respectively. The distribution used for the conversion is derived by chaining public data in three steps. First, the distribution of θ is estimated from the responses of the US online sample used to calibrate the item parameters ({calN} people: {calRecruited} recruited, of whom {calExcluded} were excluded by the criteria of the original paper), giving a mean of {calMean} and an SD of {calSd}; blank responses count as incorrect. Next, the differences in θ by age and education are estimated and weighted by the age and education make-up of US adults aged {usAgeMin} to {usAgeMax} in the {usYear} population statistics, giving a US adult mean of {usMean} and an SD of {usSd}. Finally, for the three domains of the international adult skills survey PIAAC ({bridgeYear}), literacy, numeracy and adaptive problem solving, the survey gives the gap between the Japanese and US means in US SD units (mean over the three domains {gap}, SD across domains {gapDomainSd}), the ratio of the SDs (mean {sdRatio}, SD across domains {sdRatioDomainSd}) and the position of each Japanese age group; assuming that these carry over to matrix reasoning, they give the mean and SD for all Japanese adults and for each age group. The interval is an approximate 95% interval that includes, besides the standard error of θ, the estimation error of each step, the differences between the three domains and an allowance for how the calibration sample was selected ({allowance} in θ units). When z is at or below {zMin} or at or above {zMax}, the value at that bound is shown with \"or below\" or \"or above\".",
  "method.normsLimits":
    "These values are estimates and are not guaranteed. They are not measured by an intelligence test, and nothing has been normed. PIAAC does not measure matrix reasoning, so whether the gap between Japan and the US and the differences by age carry over to matrix reasoning has not been verified. Whether NORYTHIA's items are as difficult as the original items has not been verified either. Biases in who responded to the surveys, including differences in response rates, are not fully corrected. The US population statistics cover ages {usAgeMin} to {usAgeMax}, which differs slightly from the Japanese target ages ({popAgeMin} to {popAgeMax}). Because of the prior, θ is an estimate pulled slightly toward the mean of the calibration sample, and this conversion does not correct for that. The direction of any bias from how the calibration sample was selected is unknown, so the centre is not shifted and only the interval is widened by the allowance.",

  "start.title": "Before you begin",
  "start.intro": "Please read the following before you start.",
  "start.notice.vision":
    "The test requires vision because you answer by looking at figures, but it never requires telling colours apart.",
  "start.notice.screenReader": "The test cannot be taken with a screen reader.",
  "start.notice.duration": "Answering the test takes at most {maxMinutes} minutes, plus time for the practice and instructions.",
  "start.notice.timing":
    "Each item has a limit of {itemSeconds} seconds, and an item that runs out of time counts as incorrect.",
  "start.notice.order":
    "You answer all {count} items in an order set when you begin, and you cannot go back to an earlier item.",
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
  "result.interval": "Approx. 95% interval: {lo} to {hi}",
  "result.itemCount": "Items answered: {count}",
  "result.referenceNote":
    "θ uses item parameters from a calibration with US adults recruited online, applied approximately. They have not been verified for NORYTHIA's items, and the scale is not normed. Values relative to Japanese adults are shown separately as estimates (reference values).",
  "result.retention":
    "This result is kept on this device for 1 hour and then removed. If you want to keep it, please note it down.",
  "result.details": "Detailed explanation",
  "result.share.heading": "Share",
  "result.share.includeTheta": "Include my θ",
  "result.share.textLabel": "Text to post",
  "result.share.counter": "{count} / {max}",
  "result.share.tooLong": "The text is over the limit.",
  "result.share.open": "Open the post on X",
  "result.share.line": "I worked through the NORYTHIA figural reasoning tasks.",
  "result.share.lineWithTheta": "I worked through the NORYTHIA figural reasoning tasks. Gf θ (provisional): {theta}",

  "norm.result.heading": "Estimated values relative to Japanese adults aged {ageMin} to {ageMax} (reference values)",
  "norm.result.iq": "Estimated IQ (reference value)",
  "norm.result.deviation": "Estimated deviation score (reference value)",
  "norm.result.interval": "Approx. 95% interval: {lo} to {hi}",
  "norm.result.note":
    "These are estimates derived by chaining public data, and they are not guaranteed. They are not values measured by an intelligence test.",
  "norm.result.ageRow": "Estimated values relative to Japanese adults aged {ageMin} to {ageMax} (reference values)",
  "norm.result.atOrAbove": "{value} or above",
  "norm.result.atOrBelow": "{value} or below",
  "norm.age.label": "Age group (optional)",
  "norm.age.none": "Not specified",
  "norm.age.option": "{ageMin} to {ageMax}",
  "norm.age.hint":
    "Your choice is neither stored nor sent. There is no age group above {ageMax}; if you are older, please refer to the values for all adults.",
  "norm.share.include": "Include the estimated IQ (reference value) relative to Japanese adults",
  "norm.share.line":
    "Estimated IQ (reference value), Japanese adults aged {ageMin} to {ageMax}: {iq} (about 95% interval {lo} to {hi}). An estimate, not guaranteed.",
  "norm.share.scope": "Even if you choose an age group, the shared text uses the value relative to all adults.",

  "details.title": "Detailed explanation",
  "details.theta.heading": "About θ",
  "details.theta.body":
    "θ is an estimate on the scale of the item parameters. A higher value means you were estimated to be more likely to answer harder items correctly. The parameters come from another group and are applied approximately, so θ itself is not a comparison with other people. Your position relative to Japanese adults is shown separately as estimates (reference values) derived from public data.",
  "details.interval.heading": "About the interval",
  "details.interval.body":
    "The interval shows the uncertainty of the estimate. Because the number of items is limited, the interval has a certain width.",
  "details.reference.heading": "About the reference group",
  "details.reference.body":
    "The item parameters come from a calibration of the original MaRs-IB items with adults living in the United States, recruited online. NORYTHIA draws its own figures from the same structures and uses those parameters as an approximation. Whether the two sets of items are equally difficult has not been verified, and the scale is not normed, so θ itself is not a comparison with that group or any other. The estimates (reference values) relative to Japanese adults start from the distribution of θ in that group.",
  "details.rt.heading": "Response time (not scored)",
  "details.rt.median": "Median response time: {seconds} seconds",
  "details.rt.note": "Response time is shown for reference only and is not used in the score.",
  "details.timedOut": "Items that ran out of time: {count}",
  "details.sourcesLink": "How it is computed, and sources",
  "details.back": "Back to result",

  "norm.details.what.heading": "About the estimated IQ (reference value) and estimated deviation score (reference value)",
  "norm.details.what.body":
    "Both are reference values that show, as estimated from public data, where your θ falls within the distribution of Japanese adults aged {ageMin} to {ageMax}. The estimated IQ (reference value) uses a scale with mean {iqMean} and SD {iqSd}, and the estimated deviation score (reference value) a scale with mean {devMean} and SD {devSd}. They are not values measured by an intelligence test, and nothing has been normed.",
  "norm.details.chain.heading": "How they are derived",
  "norm.details.chain.body":
    "θ is on the scale of the US online sample used to calibrate the item parameters. That sample is reweighted to the age and education make-up of US adults in population statistics to give the distribution for US adults, and the gap and SD ratio between Japan and the US seen in the international adult skills survey PIAAC are then applied to give the distribution for Japanese adults. The full calculation is on the method page.",
  "norm.details.assumptions.heading": "Assumptions",
  "norm.details.assumptions.body":
    "PIAAC measures literacy, numeracy and adaptive problem solving, not matrix reasoning. The gap between the Japanese and US means, the ratio of their SDs and the position of each age group seen in those three domains are assumed to carry over to matrix reasoning. The mean over the three domains is used as the centre, and the differences between the domains are included in the width of the interval.",
  "norm.details.limits.heading": "Limits",
  "norm.details.limits.body":
    "Biases in who responded to the surveys, including differences in response rates, are not fully corrected. Whether NORYTHIA's items are as difficult as the original items has not been verified. Because of the prior, θ is an estimate pulled slightly toward the mean of the calibration sample, and this is not corrected. The US population statistics cover ages {usAgeMin} to {usAgeMax}, which differs slightly from the Japanese target ages ({ageMin} to {ageMax}).",
  "norm.details.population.heading": "The reference population",
  "norm.details.population.body":
    "The reference is adults aged {ageMin} to {ageMax} living in Japan, the same target population as the Japanese part of PIAAC ({year}). If you are older than {ageMax}, please refer to the values for all adults.",
  "norm.details.sensitivity.heading": "Values under other assumptions",
  "norm.details.sensitivity.body":
    "How the calibration sample was selected may bias the result in a way that is not known, so the interval includes an allowance of {allowance} in θ units. This allowance has not been validated, and the direction of any bias is unknown. If the mean of US adults were {allowance} lower, your estimated IQ (reference value) relative to all adults would be {ifLower}; if it were {allowance} higher, it would be {ifHigher}.",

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
