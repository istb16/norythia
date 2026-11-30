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
    "NORYTHIA is not an IQ test and is not a medical or clinical diagnostic tool. Item parameters are provisional and the scale is not normed.",
  "disclaimer.noIq": "NORYTHIA does not compute an IQ and never reports an IQ value.",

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

  "about.title": "About the measurement",
  "about.what.heading": "What is measured",
  "about.what.body":
    "NORYTHIA measures fluid reasoning (Gf): the ability to find a rule in a problem you have not seen before and apply it to reach an answer. It uses figural matrix items.",
  "about.how.heading": "How it works",
  "about.how.body":
    "The test is adaptive: each next item is chosen based on your answers so far. The result is an ability estimate together with an interval that shows its uncertainty.",
  "about.limits.heading": "Limitations",
  "about.limits.body":
    "Item parameters are provisional and the scale is not normed. The result is a guide relative to the difficulty of the item bank, not a comparison with any population.",
  "about.sourcesLink": "Sources and method in detail",

  "sources.title": "Sources and method",
  "sources.intro":
    "This page lists the materials NORYTHIA referenced and gives NORYTHIA's own description of how the score is computed.",
  "sources.list.heading": "Referenced materials",
  "sources.list.intro":
    "For each material, only the bibliographic details and the part of NORYTHIA it was referenced for are listed.",
  "sources.usage.construct": "Referenced when defining what NORYTHIA measures.",
  "sources.usage.items": "Referenced when designing the rule types of our original items.",
  "sources.usage.model": "Referenced when choosing the response model.",
  "sources.usage.estimation": "Referenced when designing the ability-estimation method.",
  "sources.usage.selection": "Referenced when designing the item-selection procedure.",
  "sources.note":
    "No items, text or data from these materials are reproduced. All NORYTHIA items are original.",
  "sources.empty": "No materials are listed yet.",
  "sources.doi": "DOI: {doi}",
  "sources.link": "Publisher page",
  "sources.method.heading": "How the score is computed",
  "sources.method.intro":
    "This section explains how the reported \"NORYTHIA Gf θ (provisional)\" is computed. Every value shown here comes from the settings currently loaded.",
  "sources.method.related": "Referenced materials: {ids}",
  "sources.section.items": "Items",
  "sources.section.model": "Response model",
  "sources.section.estimation": "Ability estimation",
  "sources.section.interval": "Standard error and interval",
  "sources.section.selection": "Item selection",
  "sources.section.stopping": "When the test ends",
  "sources.section.timing": "Time limit",
  "sources.section.band": "Provisional band",
  "sources.section.notScored": "What is not scored",
  "sources.section.status": "Status of parameters and scale",

  "method.items":
    "Each item is an original figural matrix generated from rules. The rules are step-by-step changes in count, rotation or size, the same set of figures rearranged in each row, overlays of figures, and combinations of these. You choose the option that completes the missing cell. The item bank currently holds {bankSize} items.",
  "method.model":
    "Responses are modelled with the 2PL (logistic) model. Each item has a discrimination a and a difficulty b. The probability that a person with ability θ answers the item correctly is exactly one half when θ equals b, and it rises as θ goes above b. The parameter a sets how steeply that probability changes with θ.",
  "method.estimation":
    "Ability θ is estimated as the EAP, the mean of the posterior distribution. A standard normal prior N(0,1) is placed on a grid of {gridPoints} equally spaced points from θ = {gridMin} to {gridMax}, and the likelihoods of all responses are multiplied on that grid to give the posterior. The estimate is the posterior mean. The order of the responses does not affect the result.",
  "method.interval":
    "The standard error is the standard deviation of the posterior. The interval shown with the result is an approximate 95% interval derived from the estimate and the standard error under a normal approximation, clipped so that it stays within the grid range ({gridMin} to {gridMax}).",
  "method.selection":
    "The next item is chosen among the unused items that give the most information at the current estimate. So that the same items do not always appear, one item is picked at random from the top {topK} by information. Items with the same primary rule are given at most {maxSameRule} times in a row, unless no other item is available.",
  "method.stopping":
    "At least {minItems} items are given. After that, the test ends when the standard error reaches {seTarget} or below, or when {maxItems} items have been given. With the current provisional parameters the standard error rarely falls to that target, so the test normally runs to {maxItems} items.",
  "method.timing":
    "Each item has a limit of {itemSeconds} seconds. An item left unanswered when the time runs out counts as incorrect. The clock pauses while the tab is closed, so timing is only loosely standardised.",
  "method.band":
    "The provisional band is set by dividing the estimate at the cutpoints {c1}, {c2}, {c3} and {c4}. A value exactly at a cutpoint belongs to the higher band. When the interval spans more than one band, the span is shown. Bands are relative to the difficulty of the item bank, not to other people.",
  "method.notScored":
    "The response time for each item is recorded and shown for reference on the details screen, but it is not used in the score, because device and input delays vary and there is no calibrated model for response times. Practice answers are neither recorded nor scored.",
  "method.status":
    "All item parameters are provisional and have not yet been calibrated with real response data. The scale is not normed, so no percentile or other population comparison is shown.",

  "start.title": "Before you begin",
  "start.intro": "Please read the following before you start.",
  "start.notice.vision":
    "The test requires vision because you answer by looking at figures, but it never requires telling colours apart.",
  "start.notice.screenReader": "The test cannot be taken with a screen reader.",
  "start.notice.duration": "It typically takes about 15 minutes and up to about 35 minutes.",
  "start.notice.timing":
    "Each item has a limit of {itemSeconds} seconds, and an item that runs out of time counts as incorrect.",
  "start.notice.adaptive":
    "Each next item is chosen based on your answers, so you cannot go back to an earlier item.",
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
    "In each row, the figures change from left to right by a fixed rule. Check the rule in the first two rows and apply it to the third row to find the missing figure.",
  "practice.explain.p2":
    "In this item, rules work along the columns as well as the rows. Check a column as well as a row, and choose the figure that fits both.",
  "practice.next": "Next practice item",
  "practice.toTest": "Start the test",
  "practice.toTestNote": "In the test, each item has a limit of {itemSeconds} seconds.",

  "test.title": "Test",
  "test.heading": "Item {current}",
  "test.progress": "Item {current} of up to {max}",
  "test.progressLabel": "Progress",
  "test.matrixLabel": "Item {current} figure: 3 rows and 3 columns, with the bottom-right cell empty.",
  "test.optionsLegend": "Options",
  "test.option": "Option {n}",
  "test.submit": "Submit answer",
  "test.keyboardHint": "Press 1 to 8 to choose an option and Enter to answer.",
  "test.timer.label": "Time remaining",
  "test.timer.remaining": "{seconds} seconds left",
  "test.timer.announce": "{seconds} seconds left.",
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
  "result.band": "Provisional band: {band}",
  "result.bandSpan": "Provisional band: {from} to {to} (the interval spans more than one band)",
  "result.bandNote": "Bands are a guide relative to the difficulty of the item bank, not a comparison with other people.",
  "result.itemCount": "Items answered: {count}",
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

  "details.title": "Detailed explanation",
  "details.theta.heading": "About θ",
  "details.theta.body":
    "θ is an estimate on a scale anchored to the difficulty of this item bank. A higher value means you were estimated to be more likely to answer harder items correctly.",
  "details.interval.heading": "About the interval",
  "details.interval.body":
    "The interval shows the uncertainty of the estimate. Because the number of items is limited, the interval has a certain width.",
  "details.rt.heading": "Response time (not scored)",
  "details.rt.median": "Median response time: {seconds} seconds",
  "details.rt.note": "Response time is shown for reference only and is not used in the score.",
  "details.timedOut": "Items that ran out of time: {count}",
  "details.sourcesLink": "How it is computed, and sources",
  "details.back": "Back to result",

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
