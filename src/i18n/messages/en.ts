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
    "This removes all NORYTHIA progress, results and the completion date record saved in this browser. This cannot be undone.",
  "common.deleteConfirm.body.contributed":
    "This removes all NORYTHIA progress, results and the completion date record saved in this browser, and the numbers that delete the answers you contributed. To delete those answers too, use \"Delete my contributed answers\" first. This cannot be undone.",
  "common.deleteConfirm.confirm": "Delete",
  "common.deleted": "Saved data has been deleted.",
  "common.newTab": "(opens in a new tab)",

  "header.home": "NORYTHIA home",
  "header.locale.label": "Language",
  "header.locale.ja": "日本語",
  "header.locale.en": "English",
  "header.locale.failed": "The language could not be changed. Please check your connection and reload the page.",

  "footer.label": "Site information",
  "footer.more": "More about this",
  "footer.guide": "What it measures",
  "footer.tasks": "Take the tasks one at a time",
  "footer.about": "About the measurement",
  "footer.sources": "Sources and method",
  "footer.privacy": "Privacy and terms",
  "footer.version": "Version {version}",

  "disclaimer.main": "Values are estimates from public data, for reference only. This is not a normed IQ test, and it is not for medical or clinical diagnosis.",
  "disclaimer.estimate":
    "The Estimated IQ (reference only) is an estimate shown with the name of its reference population, derived by chaining public data. It is not guaranteed. It is not a value measured by an intelligence test, and it is not for any medical or clinical diagnosis.",

  "notice.sessionDiscarded":
    "Your saved progress could no longer be used, for example because the item data was updated, so it was removed.",
  "notice.resultExpired":
    "The result was past its retention period, so it was removed. The remaining items can no longer be continued.",

  "form.standard.name": "Detailed",
  "form.short.name": "Standard",
  "task.form.taken": "Form taken: {version}",
  "task.start.short": "With a shorter test, the result's interval is wider than the Detailed form's.",

  "top.start": "Begin the Detailed form",
  "top.startShort": "Begin the Standard form",
  "top.form.note": "{version}: {count} items, at most {maxMinutes} minutes of answering",
  "top.form.compare":
    "The Standard form ends after the first part of the same selection as the Detailed form. With fewer items, its result has a wider interval. Afterwards you can continue with the rest to get the Detailed result.",
  "top.about": "About the measurement",
  "std.header.start": "Start",
  "std.hero.title": "Estimated IQ Test",
  "std.hero.catch": "Try puzzle-like tasks and see how you think.",
  "std.hero.meta": "{count} tasks · about {minutes} minutes",
  "std.hero.continue": "Continue",
  "std.hero.result": "See your result",
  "std.hero.busy": "A task is in progress. Continue it, or stop it before you start.",
  "std.point.quick.title": "Results right away",
  "std.point.quick.body": "Your result appears as soon as you finish.",
  "std.point.private.title": "Nothing is sent",
  "std.point.private.body": "Your answers and results stay in this browser.",
  "std.point.private.title.optional": "Sending is up to you",
  "std.point.private.body.optional": "Unless you choose otherwise, your answers and results stay in this browser.",
  "std.point.free.title": "No sign-up",
  "std.point.free.body": "No name or email address needed.",
  "std.tasks.heading": "What you will do",
  "std.tasks.modes": "Normal mode takes them all; Simple mode takes only number 1.",
  "std.task.matrix": "Find the rule in the shapes",
  "std.task.symmetrySpan": "Remember places while checking shapes",
  "std.task.mentalRotation": "Turn shapes in your head",
  "std.task.symbolCoding": "Match symbols and numbers quickly",
  "std.task.vocabulary": "Pick what an English word means",
  "std.steps.heading": "How it goes",
  "std.step.start.title": "Start",
  "std.step.start.body": "Choose a mode and begin.",
  "std.step.tasks.title": "Answer the tasks",
  "std.step.tasks.body": "Follow the screen and answer in order.",
  "std.step.result.title": "See your result",
  "std.step.result.body": "An estimated value, shown with its interval.",
  "std.more.heading": "Want to know more?",
  "std.more.guide.title": "What does it measure?",
  "std.more.guide.body": "See, task by task, what each one measures.",
  "std.more.tasks.title": "Take the tasks one at a time",
  "std.more.tasks.body":
    "Take any task in its Detailed or Standard form.",
  "std.run.title": "Normal mode",
  "std.mode.choose": "Choose a mode to start.",
  "std.simple.title": "Simple mode",
  "std.simple.meta": "{count} shape puzzles · about {minutes} minutes",
  "std.simple.lead": "You will answer {count} shape puzzles. It takes about {minutes} minutes, practice included.",
  "std.simple.image.title": "Result from the shape puzzles",
  "std.simple.end": "Stop Simple mode",
  "std.simple.end.note": "If you stop, your answers so far stay for {sessionHours} hours and you can continue from the top page.",
  "std.simple.done": "Well done.",
  "std.simple.more.heading": "Try the other tasks too",
  "std.simple.more.body": "Take the other {count} tasks (about {minutes} minutes) for a result that combines them all. You will not repeat the shape puzzles.",
  "std.simple.more.start": "Go on to Normal mode",
  "std.simple.scope": "This value is estimated from the shape puzzles alone. Normal mode combines the other tasks too, so the value may change. In simulations, the two values typically differ by about {points} points on the scale with a mean of {mean}.",
  "std.run.doneTitle": "Your result",
  "std.run.lead":
    "You will do {count} tasks in about {minutes} minutes, practice included. If you stop partway, you can pick up where you left off within {sessionHours} hours.",
  "std.run.conditions": "You answer by looking at figures and symbols, so the tasks cannot be done with a screen reader. Find a quiet place, use a large screen if you can, and keep going without a break.",
  "std.run.done": "Well done. You have finished every task.",
  "std.run.again": "Take it again",
  "std.run.again.title": "Take the test again?",
  "std.run.again.body": "You go back to the first page, and this result page is gone. To keep the result, save the image first.",
  "std.consent.heading": "Before you start",
  "std.consent.unaided": "In every task I will not use notes, photos, a dictionary, translation, search, AI or help from other people",
  "std.consent.covered": "Please keep to what you confirmed at the start in this task too.",
  "std.start.begin": "Practise",
  "std.start.details": "Full instructions and notes",
  "std.start.clock": "Once the test starts, the time keeps running even if you leave the page.",
  "std.start.matrix.what": "Find the rule in the shapes and choose the one that fits the empty cell.",
  "std.start.matrix.time": "There are {count} items, up to {itemSeconds} seconds each.",
  "std.start.matrix.back": "You cannot go back to an earlier item.",
  "std.start.sspan.what": "Remember where the squares appear, in order. In between, say whether a pattern is symmetric left to right.",
  "std.start.sspan.practice": "Practice builds up step by step before the test.",
  "std.start.sspan.leave": "The test has {count} trials. If you leave the page during one, that trial starts again.",
  "std.start.mrot.what": "Choose the figures that are the model turned. Do not choose mirror images.",
  "std.start.mrot.time": "The test has {blocks} parts of {blockSeconds} seconds each. What you answer in time counts.",
  "std.start.scode.what": "Look at the key and enter the digit that goes with each symbol.",
  "std.start.scode.time": "The test lasts {limitSeconds} seconds. The number of right answers in that time counts.",
  "std.start.scode.keyboard": "If you have a keyboard, answer with the digit keys. If not, use the buttons on screen.",
  "std.start.vocab.what": "Choose the word closest in meaning to the word shown.",
  "std.start.vocab.time": "There are {count} words, up to {deadlineSeconds} seconds each.",
  "std.start.vocab.language": "This task is made for native speakers of English.",
  "std.run.begin": "Start",
  "std.next.label": "Next task",
  "std.next.body": "Next: {name}.",
  "std.row.done": "Done",
  "std.row.about": "{line} · about\u00a0{minutes}\u00a0min",
  "std.row.minutes": "About\u00a0{minutes}\u00a0min",
  "std.context.body": "Task {index} of {total}",
  "std.context.left": "{done} of {total} done. About {minutes} minutes left.",
  "std.context.back": "Back to the list of tasks",
  "std.run.progress": "{done} of {total} tasks done",
  "std.run.progressLabel": "Progress through the tasks",
  "std.next.link": "Go to the next task",
  "std.next.summary": "See your result",
  "std.result.iq": "Estimated IQ",
  "std.result.deviation": "Estimated IQ",
  "std.result.range": "About 95% interval: {lo} to {hi}",
  "std.result.rangeOutside": "Rough interval: {lo} to {hi}",
  "std.result.caution": "An estimate from public data, for reference only, with no guarantee.",
  "std.result.reason.buttons": "Some answers were given with the buttons on screen, so the interval is rough.",
  "std.result.reason.paused": "A task was interrupted or the clock was off, so the interval is rough.",
  "std.result.reason.timeouts": "Some items ran out of time, so the interval is rough.",
  "std.result.reason.fast": "Many answers came very quickly, so the interval is rough.",
  "std.result.reason.accuracy": "One task had few correct answers, so the interval is rough.",
  "std.result.reason.position": "The same position was chosen many times in a row, so the interval is rough.",
  "std.result.reason.limit": "A task reached the number of answers that can be stored, so the interval is rough.",
  "std.result.reason.continued": "A task was continued after its result was seen, so the interval is rough.",
  "std.result.reason.retake": "A task had been taken before, so the interval is rough.",
  "std.result.each": "Each task's result",
  "std.result.taskValue": "{value} (about 95% interval {lo} to {hi})",
  "std.result.taskValueOutside": "{value} (rough interval {lo} to {hi})",
  "std.result.taskValueEdge": "{value} ({edge})",
  "std.result.details": "About this result",
  "std.result.standard": "Take the Detailed form",
  "std.result.standardNote": "If you take a task's Detailed form, that task's result is recomputed from it.",
  "std.result.more": "How it is computed, and cautions",
  "std.share.line": "I tried the puzzle-like tasks on NORYTHIA.",
  "std.share.iqPlain": "Estimated IQ {value}",
  "std.share.deviationPlain": "Estimated IQ {value}",
  "std.share.iq": "Estimated IQ {value} (about 95% interval {lo} to {hi})",
  "std.share.iqOutside": "Estimated IQ {value} (rough interval {lo} to {hi})",
  "std.share.iqEdge": "Estimated IQ {value} ({edge})",
  "std.share.deviation": "Estimated IQ {value} (about 95% interval {lo} to {hi})",
  "std.share.deviationOutside": "Estimated IQ {value} (rough interval {lo} to {hi})",
  "std.share.deviationEdge": "Estimated IQ {value} ({edge})",
  "std.share.caution": "An estimate from public data, for reference only.",
  "std.share.image.title": "The tasks, combined",
  "std.guide.title": "What the tasks measure",
  "std.guide.lead": "What each task of the Estimated IQ Test measures.",
  "std.guide.toTasks": "Take the tasks one at a time",
  "std.tasks.title": "Take the tasks one at a time",
  "std.tasks.lead": "Take any task in its Standard form or its Detailed form. Each task's result is an estimate against that task's own reference group.",
  "guide.abilities.heading": "What the tasks measure",
  "guide.ability.matrix": "Fluid reasoning (Gf): finding a rule in a new problem and reasoning with it.",
  "guide.ability.symmetrySpan": "Working memory (Gwm): keeping things in mind while making other judgements.",
  "guide.ability.mentalRotation": "Visual-spatial processing (Gv): turning shapes in your mind and comparing them.",
  "guide.ability.symbolCoding": "Processing speed (Gs): keeping up a simple task quickly and accurately.",
  "guide.ability.vocabulary": "Crystallized ability (Gc): using the knowledge of words you have learned. This task uses English vocabulary and is meant for native speakers of English.",
  "guide.gf.heading": "What fluid reasoning is",
  "guide.gf.known.title": "Using what you know",
  "guide.gf.known.body": "Recalling words and facts you have learned (crystallized ability, Gc). The figural reasoning tasks are made so that they do not rely on it.",
  "guide.gf.novel.title": "Finding the rule in a new problem",
  "guide.gf.novel.body": "Finding a rule in a sequence you have not seen and working out what comes next (fluid reasoning, Gf). This is what the figural reasoning tasks measure.",
  "guide.gf.figure": "Two panels side by side. On the left, a book stands for answering from knowledge. On the right, shapes that grow and an empty cell stand for finding a rule and working out what comes next.",
  "guide.examples.heading": "What the problems look like",
  "guide.examples.note": "These figures are made for this explanation and appear in neither the practice nor the test.",
  "guide.example.matrix.body": "Choose, from {options} options, the figure that belongs in the bottom-right cell of a {size} × {size} grid.",
  "guide.example.matrix.figure": "An example of the figural reasoning tasks. Along each row the shape changes from circle to square to triangle; down each column it grows. The bottom-right cell is empty.",
  "guide.example.matrix.options": "Options",
  "guide.example.matrix.option": "Option {n}",
  "guide.example.matrix.row": "Along each row, the shape changes.",
  "guide.example.matrix.column": "Down each column, the size changes.",
  "guide.example.matrix.answer": "The bottom-right cell takes option {n}, the large triangle.",
  "guide.example.span.body": "Judge whether black-and-white patterns are symmetric left to right; in between, remember where a square appears in a {rows} × {cols} grid, and at the end choose the positions in order.",
  "guide.example.span.judge": "Judge the symmetry",
  "guide.example.span.remember": "Remember the square",
  "guide.example.span.recall": "Choose the positions in order",
  "guide.example.span.patternLabel": "An example of a left-right symmetric black-and-white pattern",
  "guide.example.span.gridLabel": "An example of the position of square {n} to remember",
  "guide.example.span.recallLabel": "An example of the two remembered positions numbered in order",
  "guide.example.rotation.body": "Choose the turned versions of the model figure, telling them apart from mirror images.",
  "guide.example.rotation.target": "Model",
  "guide.example.rotation.turned": "Turned (choose)",
  "guide.example.rotation.mirrored": "Mirrored (do not choose)",
  "guide.example.coding.body": "Using the key, enter the digit that goes with the symbol shown.",
  "guide.example.coding.key": "Key",
  "guide.example.coding.asked": "Symbol shown",
  "guide.example.coding.answer": "The answer is {digit}.",
  "guide.example.coding.glyph": "Symbol {n}",
  "guide.example.vocabulary.body": "Choose, among the options, the word closest in meaning to an English target word.",
  "guide.example.vocabulary.word": "Target word",
  "guide.example.vocabulary.options": "Options",
  "guide.example.vocabulary.answer": "The answer is {answer}.",
  "guide.flow.heading": "How a session goes",
  "guide.flow.body": "Every task goes from practice to the test to the results.",
  "guide.flow.practice": "Practice",
  "guide.flow.test": "Test",
  "guide.flow.result": "Results",
  "guide.flow.matrix.practice": "{count} items. Not scored and not timed.",
  "guide.flow.matrix.test": "Detailed: {standardCount} items; Standard: {shortCount} items. Each item has a time limit of {itemSeconds} seconds, with a warning after {warningSeconds} seconds. An item not answered in time is scored as incorrect.",
  "guide.flow.matrix.order": "Each next item is chosen one at a time from your answers so far. You cannot go back to an earlier item.",
  "guide.flow.matrix.duration": "Answering takes at most {standardMinutes} minutes for the Detailed version and at most {shortMinutes} minutes for the Standard version (practice and instructions not included).",
  "guide.flow.symmetrySpan.practice": "Three parts: remembering square positions, judging patterns, and both together. Not scored.",
  "guide.flow.symmetrySpan.test": "{count} trials in all. Each trial asks you to remember {minSize} to {maxSize} squares.",
  "guide.flow.mentalRotation.practice": "{trials} items. Not scored and not timed.",
  "guide.flow.mentalRotation.test": "{count} trials in {parts} timed parts of {partSeconds} seconds each. Only answers given in time are scored.",
  "guide.flow.symbolCoding.practice": "{trials} items. Not scored and not timed.",
  "guide.flow.symbolCoding.test": "{limitSeconds} seconds. The score is the number of correct answers given in time.",
  "guide.flow.vocabulary.practice": "{practice} words. Not scored and not timed.",
  "guide.flow.vocabulary.test": "{count} words. Each word has a time limit of {deadlineSeconds} seconds; the score is the number of words answered correctly in time.",
  "guide.flow.result.body": "When you finish, the results page opens right away. The result stays in this browser for {resultDays} days after you finish.",
  "guide.result.heading": "How results are shown",
  "guide.result.body": "The figural reasoning result shows θ and an estimate named with its reference, each as a point with an approximate 95% interval.",
  "guide.result.sample": "Sample",
  "guide.result.note": "The values in the figure are a sample made for this explanation and are not anyone's result.",
  "guide.result.axis": "A sample figure of {label}. On a number line, the point {value} and a band for the approximate 95% interval from {lo} to {hi}.",
  "guide.result.theta": "θ is a value on the NORYTHIA scale and is not compared with any group. The scale is not standardized.",
  "guide.result.iq": "The {label} places θ within the distribution of its reference group. It is an estimate from public data and is not guaranteed. Percentiles are not shown.",
  "guide.privacy.heading": "What happens to your answers and results",
  "guide.privacy.browser": "Your browser",
  "guide.privacy.browser.score": "Scoring and estimation",
  "guide.privacy.browser.store": "Storing answers and results",
  "guide.privacy.site": "This site's hosting",
  "guide.privacy.site.data": "Serves the item data",
  "guide.privacy.site.logs": "The hosting provider receives standard access logs (such as IP addresses)",
  "guide.privacy.toBrowser": "Item data",
  "guide.privacy.notSent": "Answers and results are not sent",
  "guide.privacy.notSent.optional": "Answers are sent to a store only if you choose to contribute them",
  "guide.privacy.periods": "Progress expires {sessionHours} hours after its last update and results {resultDays} days after you finish; expired data is deleted the next time you open this site.",
  "top.end.sources": "References",
  "test.matrix.name": "Figural reasoning tasks",
  "test.symmetrySpan.name": "Symmetry span task",
  "test.mentalRotation.name": "Mental rotation task",
  "test.symbolCoding.name": "Symbol coding task",
  "test.vocabulary.name": "Vocabulary task (English)",
  "top.resume.heading": "You have an unfinished session",
  "top.resume.body":
    "You can continue where you left off, or discard it and start over. Discarding removes only the unfinished test; the completion date record stays (deleting saved data removes it).",
  "top.resume.continue": "Continue",
  "top.resume.discard": "Discard",
  "top.result.heading": "Your last result is available",
  "top.result.view": "View result",
  "run.top.busy": "Finish or discard the task in progress to begin.",
  "run.end": "Stop taking them in a row",
  "run.end.note": "If you stop, each finished result stays for its usual period.",
  "run.step.todo": "Not taken yet",
  "run.step.inProgress": "In progress",
  "run.step.finished": "Finished",
  "run.step.start": "Begin this task",
  "run.summary.toResult": "View this task's result",
  "run.next.done": "You have finished all the tasks.",
  "composite.iq": "Estimated IQ (reference only, approximate composite of the tasks)",
  "composite.experimental": "It includes experimental tasks, so this value is shown as experimental too.",
  "composite.assumptions": "Assumptions: a correlation of {rho} between the tasks (the interval covers {rhoLo} to {rhoHi}), and each reference population off by up to {tau} of its SD. Differences in age and country are treated roughly within that.",
  "composite.limits": "This is neither a standardized test value nor a value checked with people's answers. Read each task's values and the notes on its result page too.",
  "composite.formula": "Each task's value is turned into its place within the task's reference, multiplied by the task's weight and added up, and the sum is brought back to the spread of one score using the assumed correlation. The interval adds each task's error and the assumed shift of the reference populations, and takes the widest result over the assumed range of the correlation. When a task's interval is open at an end, the composite's interval is open on that side too.",
  "composite.weights": "Each task's weight (the figural task's Standard form is {base}): a task expected to have a larger error counts for less. The weights were set in advance from public data and do not change with your answers. A task taken in its Detailed form counts with that form's weight.",
  "composite.loading": "Computing the composite.",
  "composite.loadFailed": "The combined result could not be loaded. Each task's result is linked below.",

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
    "NORYTHIA measures several aspects of thinking, one task for each: finding a rule in figures (fluid reasoning, Gf), judging while remembering (working memory, Gwm), turning figures in the mind (visual processing, Gv), replacing symbols with digits (processing speed, Gs) and, in the English display, English vocabulary (crystallized ability, Gc).",
  "about.how.heading": "How it works",
  "about.how.body":
    "In the figural task, each item is chosen from the answers so far, so different people see different items; the Standard form ends after the first part of the same selection. The other tasks follow a form fixed for each task. In every task, the result is an ability estimate together with an interval that shows its uncertainty.",
  "about.limits.heading": "Limitations",
  "about.limits.body":
    "The figural task's item parameters come from a calibration of the original items with adults living in the United States recruited online, and are applied approximately to NORYTHIA's own drawings. Whether the two are equally difficult has not been verified, and the scale is not normed. Values for each reference population are only shown as reference-only estimates, derived by chaining public data and always with the name of the reference population, and they are not guaranteed. The other tasks are experimental; their limits are on each result page and in the sources.",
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
  "sources.usage.conditions": "Referenced when deciding the administration conditions.",
  "sources.usage.symmetrySpanTask": "Referenced when designing the procedure of the symmetry span task.",
  "sources.usage.symmetrySpanParameters":
    "Referenced when estimating the item parameters and the reference population of the symmetry span task.",
  "sources.usage.mentalRotationTask": "Referenced when designing the procedure of the mental rotation task.",
  "sources.usage.mentalRotationParameters":
    "Referenced when estimating the item parameters and the reference population of the mental rotation task.",
  "sources.usage.symbolCodingTask": "Referenced for the procedure and the error estimate of the symbol coding task.",
  "sources.usage.symbolCodingNorm": "Referenced when building the reference population table of the symbol coding task.",
  "sources.usage.vocabularyTask": "Referenced for the words and the procedure of the vocabulary task.",
  "sources.usage.vocabularyParameters": "Referenced when estimating the item parameters and the reference population of the vocabulary task.",
  "sources.note":
    "No images from these materials are reproduced. The item structures and parameters of the figural reasoning tasks are derived from the MIT-licensed dataset published with one of them, and every figure is drawn by NORYTHIA. The only text reproduced is the words and choices of the vocabulary task: the WORDS words, published under CC BY 4.0, used with attribution.",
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
  "sources.section.order": "How items are chosen",
  "sources.section.short": "Standard form",
  "sources.section.timing": "Time limit",
  "sources.section.conditions": "Administration conditions",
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
    "Each item is a figural matrix that NORYTHIA draws itself from the structure of an item in the MaRs-IB item bank: which of the colour, shape, size and position of each figure change along the rows and the columns. Colour always changes together with the fill pattern, so telling colours apart is never needed. You choose the option that completes the missing cell. The item bank holds {bankSize} items: each of the {standardCount} structures has two items that differ in how the wrong options are made. A session shows at most one item of each structure.",
  "method.model":
    "Responses are modelled with the 3PL (logistic) model. Each item has a discrimination a, a difficulty b and a guessing value c, which is fixed at {guess}, the chance of picking the correct option at random. The probability that a person with ability θ answers the item correctly never falls below c, and it rises as θ goes above b. The parameter a sets how steeply that probability changes with θ.",
  "method.estimation":
    "Ability θ is first estimated as the EAP, the mean of the posterior distribution. A standard normal prior N(0,1) is placed on a grid of {gridPoints} equally spaced points from θ = {gridMin} to {gridMax}, the likelihoods of all responses are multiplied on that grid to give the posterior, and its mean is the EAP. Because of the prior, the EAP is pulled toward the mean of the calibration sample, and how strongly depends on the number of items. So for each version, responses are simulated {correctionReplications} times at each of a set of points from θ = {thetaMin} to {thetaMax}, and the mean EAP at each point is stored in a table. The θ shown with the result is the θ at which the table's mean EAP equals the EAP from the responses (with straight lines between the points). Beyond the ends of the table, the end value is shown with \"or below\" or \"or above\". The estimate uses all the answers, and which items appear depends on the earlier answers.",
  "method.interval":
    "The interval comes from the same simulation. At each point, the central 95% range of the EAP is stored, and the interval collects the points whose range contains the EAP from the responses; each end is widened outward to the next point. So the interval can be wider on one side of θ than on the other, and a side beyond the end of the table is shown with \"or below\" or \"or above\". The about-95% property holds when the item parameters and the model are right, every item is answered within the time limit, and the version is taken from the start. A result with a timed-out item, and a result continued with the remaining items after the Standard form, fall outside these conditions, so their interval is shown as an \"indicative interval\".",
  "method.order":
    "The Detailed form has {standardCount} items, and which item comes next depends on the answers so far. Before each item, θ is estimated from the answers given so far. Each structure has two items that differ in the kind of wrong options. For every structure not yet used, the one of its two items that tells more about ability at the current estimate becomes a candidate, and one of the {topK} candidates that tell the most is chosen at random. So the test does not necessarily start with easy items, and different people see different items. Near the end of the Detailed form, the items left fit the estimate less well. The random choice spreads the items over more structures; it does not keep the items secret, because the correct answers are public. You cannot go back to an earlier item.",
  "method.short":
    "The Standard form ends after the first {shortCount} items chosen by the same rule. The θ and interval of the Standard form come from the Standard form's own table. Which items appear differs from session to session, and the table averages over those differences. With fewer items, the interval is wider than in the Detailed form. While the Standard result is kept, you can continue: the remaining items are chosen by the same rule, and the result comes from all {standardCount} items. A continued result uses the Detailed table, but because the choice to continue is made after seeing the Standard result, its interval is shown as indicative. A break is then possible in between, so the conditions are not exactly the same as answering in one sitting.",
  "method.timing":
    "Each item has a limit of {itemSeconds} seconds. After {warningSeconds} seconds a written warning appears and is announced once to screen readers. An item left unanswered when the time runs out counts as incorrect. The clock pauses while the tab is closed, so timing is only loosely standardised.",
  "method.conditions":
    "The test is taken without supervision, in each person's own browser. Before starting, you confirm that you will not use help from other people or tools, but this cannot be checked. A result that meets any of the following rules still shows every value; its interval is shown as an indicative interval, with a note naming the rule. First: answers (not timeouts) given in under {rapidSeconds} seconds on at least {rapidCount} in {rapidOf} of the items ({shortRapid} items on the Standard form, {standardRapid} on the Detailed form). Second: timed-out items on at least {unansweredCount} in {unansweredOf} of the items ({shortUnanswered} on the Standard form, {standardUnanswered} on the Detailed form). These two apply the rule by which the calibration study behind the item parameters excluded response sets, keeping the same share of the items. Third: a run of answers at one screen position at least as long as the shortest run whose chance is at most {maxFalseFlag} when choosing by content ({shortRun} items on the Standard form, {standardRun} on the Detailed form); this is NORYTHIA's own rule. Fourth: the test was started while this browser held a record of a test finished within {retakeDays} days; this is also NORYTHIA's own rule. A continued result is judged over all its answers with the Detailed form's numbers. The rules are checked only in this browser, from data stored in it, which can be changed or removed, so they are advisory. The effects of the device and of retaking on the result have not been studied.",
  "method.reference":
    "The values of a and b come from a published calibration of the original items with US adults recruited online. For each structure, NORYTHIA uses the mean over the original items with the same structure and the same kind of wrong options, and applies it approximately to its own drawings. Whether NORYTHIA's items are as difficult as the originals has not been verified, and the scale is not normed, so θ itself is not a comparison with that group or any other. The estimates for each reference population are derived separately, starting from the distribution of θ in that group.",
  "method.notScored":
    "The response time for each item is recorded and shown for reference on the details screen, but it is not used in the score, because device and input delays vary and there is no calibrated model for response times. Practice answers are neither recorded nor scored.",
  "method.status":
    "All item parameters are approximate and have not been calibrated with responses to NORYTHIA's own items. The scale is not normed, and no percentile is shown. Values for each reference population are shown only as estimates (reference only) derived from public data, always with the name of the reference population and an interval.",
  "method.norms":
    "The Estimated IQ (reference only) converts θ into a position z within the distribution of a reference population, and is always shown with the name of its reference population. The distribution used for the conversion is derived by chaining public data in steps. The interval combines θ's interval with the estimation error of each step and allowances that have not been validated, approximately and separately on each side.",
  "method.normsScale":
    "The value at position z is expressed as {iqMean} + {iqSd}z. The interval combines θ's interval with the estimation error of each step and allowances that have not been validated, separately on each side. When an end of θ's interval is shown with \"or below\" or \"or above\", the converted end is shown the same way. When z is at or below {zMin} or at or above {zMax}, the value at that bound is shown with \"or below\" or \"or above\".",
  "method.normsDeviation":
    "The Estimated deviation score (reference only, Japanese adults) expresses the same position z on another scale, and is shown only in the Japanese display with Japanese adults as the reference.",
  "method.normsDeviationScale": "This value is expressed as {devMean} + {devSd}z.",
  "method.normsUs":
    "The distribution for US adults aged {usAgeMin} to {usAgeMax} is derived by chaining public data in two steps. First, the distribution of θ is estimated from the responses of the US online sample used to calibrate the item parameters ({calN} people: {calRecruited} recruited, of whom {calExcluded} were excluded by the criteria of the original paper), giving a mean of {calMean} and an SD of {calSd}; blank responses count as incorrect. Next, the differences in θ by age and education are estimated and weighted by the age and education make-up of the {usYear} US population statistics, giving a US adult mean of {usMean} and an SD of {usSd}. The interval includes, besides θ's interval and the estimation error of each step, an allowance for how the calibration sample was selected ({selectionAllowance} in θ units). This allowance is a judgement that has not been validated, and the direction of any bias is unknown. How the calibration sample was selected and whether the items are equally difficult have not been verified, and no values by age group are shown.",
  "method.normsJp":
    "The distribution for Japanese adults aged {popAgeMin} to {popAgeMax} adds a third step to the two steps that give the distribution for US adults. For the three domains of the international adult skills survey PIAAC ({bridgeYear}), literacy, numeracy and adaptive problem solving, the survey gives the gap between the Japanese and US means in US SD units (mean over the three domains {gap}, SD across domains {gapDomainSd}), the ratio of the SDs (mean {sdRatio}, SD across domains {sdRatioDomainSd}) and the position of each Japanese age group; assuming that these carry over to matrix reasoning, they give the mean and SD for all Japanese adults and for each age group. The interval includes, besides θ's interval, the estimation error of each step and the differences between the three domains, an allowance made of the part for how the calibration sample was selected ({selectionAllowance} in θ units) and the part for applying the result to Japan ({transferAllowance}), added up to {jpAllowance}. Both are judgements that have not been validated. PIAAC does not measure matrix reasoning, so whether the gap between Japan and the US and the differences by age carry over to matrix reasoning has not been verified. Biases in who responded to the surveys, including differences in response rates, are not fully corrected. The US population statistics cover ages {usAgeMin} to {usAgeMax}, which differs slightly from the Japanese target ages.",
  "method.normsLimits":
    "These values are estimates and are not guaranteed. They are not measured by an intelligence test, and nothing has been normed. Whether NORYTHIA's items are as difficult as the original items has not been verified either. θ is corrected, separately for each version, for the pull toward the mean of the calibration sample caused by the prior. The correction assumes that the item parameters and the model are right and that every item was answered within the time limit. The tables of both versions average over the sets of items, which differ from person to person. Values far from the mean are less certain, and near-chance or near-perfect scores can only be shown with \"or below\" or \"or above\". The allowances are judgements that have not been validated, and the direction of any bias is unknown, so the centre is not shifted and only the interval is widened.",

  "start.title":
    "Before you begin the figural reasoning tasks",
  "start.intro": "Please read the following before you start.",
  "start.version": "You are about to begin the {version} form ({count} items).",
  "start.notice.vision":
    "The test requires vision because you answer by looking at figures, but it never requires telling colours apart.",
  "start.notice.screenReader": "The test cannot be taken with a screen reader.",
  "start.notice.duration": "Answering the test takes at most {maxMinutes} minutes, plus time for the practice and instructions.",
  "start.notice.timing":
    "Each item has a limit of {itemSeconds} seconds, and an item that runs out of time counts as incorrect.",
  "start.notice.order":
    "The {count} items are chosen one at a time from your answers so far. You cannot go back to an earlier item.",
  "start.notice.short":
    "The Standard form ends after the first {count} items, chosen the same way as the {standardCount} items of the Detailed form. With fewer items, the interval of the result is wider. While the result is kept, you can continue with the remaining {remaining} items to get the Detailed result.",
  "start.notice.screen": "Please use as large a screen as you can.",
  "start.notice.repeat":
    "Taking the test again can raise the result. A result of a repeat in this browser carries a note saying so.",
  "start.notice.retake":
    "This browser holds a record of a recently finished test. This result will carry a note that it is a repeat.",
  "start.notice.local":
    "Your answers and results are processed in your browser and are not sent to a server. A completion date record is kept in this browser to recognise repeats.",
  "start.notice.local.optional":
    "Scoring and estimation run in your browser. Your answers are sent to a store only if you choose to contribute them. A completion date record is kept in this browser to recognise repeats.",
  "start.notice.separator": " ",
  "start.notice.privacyLink": "Privacy and terms",
  "start.consent.legend": "Please confirm",
  "start.consent.adult": "I am 18 or older",
  "start.environment": "Please work in a quiet place, without interruption.",
  "start.consent.unaided": "I will work without help from other people or tools such as AI, search or notes",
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
  "practice.correctMark": "Correct answer",
  "practice.next": "Next practice item",
  "practice.toTest": "Start the test",
  "practice.toTestNote": "The test has {count} items, each with a limit of {itemSeconds} seconds.",

  "test.title": "Test",
  "test.practiceOver": "That is the end of practice. Next is the test.",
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

  "result.title": "Result",
  "result.titleNamed": "Result: {name}",
  "result.scoreLabel": "NORYTHIA Gf θ (provisional)",
  "result.interval": "About 95% interval: {lo} to {hi}",
  "result.interval.outside": "Indicative interval: {lo} to {hi}",
  "result.interval.note.extended":
    "This result comes from continuing with the remaining items after seeing the Standard result, so the interval is shown as indicative.",
  "result.interval.note.timeout":
    "An item timed out, so the interval is shown as indicative. The tables behind the interval assume that every item is answered within the time limit.",
  "result.interval.note.unanswered":
    "Many items timed out, so the interval is shown as indicative. Timed-out items are scored as incorrect.",
  "result.interval.note.rapid": "Many answers were given very quickly, so the interval is shown as indicative.",
  "result.interval.note.samePosition":
    "The option at one screen position was chosen many times in a row, so the interval is shown as indicative.",
  "result.interval.note.retake": "This result is from a repeat in this browser, so the interval is shown as indicative.",
  "result.itemCount": "Version: {version} ({count} items answered)",
  "result.referenceNote":
    "θ uses item parameters from a calibration with US adults recruited online, applied approximately. They have not been verified for NORYTHIA's items, and the scale is not normed. Values for each reference population are shown separately as estimates (reference only), with the name of the reference population.",
  "result.details": "Detailed explanation",
  "result.experimental": "This task is experimental: it does not meet some of the conditions fixed beforehand (listed in the detailed explanation).",
  "result.kept.heading": "Keeping this result",
  "result.kept.body":
    "The result stays in this browser for {resultDays} days after you finish. To keep it longer, save the image.",
  "result.extend.heading": "Continue with the remaining items",
  "result.extend.body":
    "Answering the remaining {count} items gives the Detailed result from all {total} items (at most {maxMinutes} more minutes of answering). Once you start, the Standard result is not shown again until the remaining items are finished. An interrupted session can be resumed for {sessionHours} hours. You can continue only while this result is kept.",
  "result.extend.begin": "Continue with the remaining {count} items",
  "result.share.heading": "Share",
  "result.share.includeTheta": "Include my θ",
  "result.share.textLabel": "Text to post",
  "result.share.counter": "{count} / {max}",
  "result.share.tooLong": "The text is over the limit.",
  "result.share.open": "Open the post on X",
  "result.share.image.title": "Figural reasoning tasks · {version} ({count} items)",
  "result.share.image.failed": "The image could not be shared. Save it, then attach it.",
  "result.share.image.hint": "The image is made on this device and sent nowhere. Attach the saved image in the X post window.",
  "result.share.image.save": "Save image",
  "result.share.image.share": "Share image and text",
  "result.share.line": "Tried the NORYTHIA figural reasoning challenge ({version}, {count} items).",
  "result.share.lineWithTheta": "Tried the NORYTHIA figural reasoning challenge ({version}, {count} items). Gf θ (provisional): {theta}",

  "norm.ref.jp.name": "Japanese adults",
  "norm.ref.us.name": "US adults",
  "norm.switch.legend": "Reference population",
  "norm.switch.option": "{reference} (aged {ageMin} to {ageMax})",
  "norm.result.heading": "Estimated values relative to {reference} aged {ageMin} to {ageMax} (reference only)",
  "norm.result.iq": "Estimated IQ (reference only, {reference})",
  "norm.result.deviation": "Estimated deviation score (reference only, {reference})",
  "norm.result.interval": "About 95% interval: {lo} to {hi}",
  "norm.result.interval.outside": "Indicative interval: {lo} to {hi}",
  "norm.result.edge.atOrAbove": "Highest value this test can show",
  "norm.result.edge.atOrBelow": "Lowest value this test can show",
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
    "There is no age group above {ageMax}; if you are older, please refer to the values for all adults.",
  "norm.share.include": "Include the Estimated IQ (reference only, {reference})",
  "norm.share.line": "Estimated IQ (reference only, {reference}): {iq} (about 95% interval {lo} to {hi})",
  "norm.share.line.outside": "Estimated IQ (reference only, {reference}): {iq} (indicative interval {lo} to {hi})",
  "norm.share.line.edge": "Estimated IQ (reference only, {reference}): {iq} ({edge})",
  "norm.share.scope": "Even if you choose an age group, the shared text uses the value relative to all adults.",

  "details.title": "Detailed explanation",
  "details.theta.heading": "About θ",
  "details.theta.body":
    "θ is an estimate on the scale of the item parameters. A higher value means you were estimated to be more likely to answer harder items correctly. The θ shown with the result is the estimate from your responses (the EAP), corrected with a table simulated for each version. Because of the prior, the EAP is pulled toward the mean of the calibration sample, and the correction undoes that pull for each version. The parameters come from another group and are applied approximately, so θ itself is not a comparison with other people. Your position within a reference population is shown separately as estimates (reference only) derived from public data, with the name of the reference population.",
  "details.theta.values":
    "Corrected θ: {theta} (about 95% interval {lo} to {hi}). Estimate before correction (EAP): {eap}.",
  "details.theta.values.outside":
    "Corrected θ: {theta} (indicative interval {lo} to {hi}). Estimate before correction (EAP): {eap}.",
  "details.interval.heading": "About the interval",
  "details.interval.body":
    "The interval shows the uncertainty of the estimate. It is built from a table made for each version by simulating responses at many values of θ. So it can be wider on one side of θ than on the other, and an end can be shown with \"or below\" or \"or above\". Because the number of items is limited, the interval has a certain width.",
  "details.interval.sets":
    "Different people see different items, and the table behind the interval averages over those sets of items. It does not promise that the interval contains the true value equally often for each particular set.",
  "details.interval.short":
    "The θ and interval of the Standard form come from the Standard form's own table. With fewer items, the interval is wider than in the Detailed form, and its ends are more often shown with \"or below\" or \"or above\". Continuing with the remaining items from the result screen gives the Detailed result.",
  "details.interval.extended":
    "This result was obtained by continuing with the remaining items after the Standard form. Its θ and interval come from the Detailed table, but because the choice to continue was made after seeing the Standard result, how often such an interval contains the true value has not been checked. So the interval is shown as indicative. Because a break is possible in between, the conditions are not exactly the same as taking the Detailed form in one sitting.",
  "details.interval.timeout":
    "An item timed out. The tables behind the interval assume that every item is answered within the time limit, so the interval of this result is shown as indicative. A timed-out item is scored as incorrect.",
  "details.interval.unanswered":
    "{count} items timed out (the note applies from {threshold} items). Timed-out items are scored as incorrect. The tables behind the interval assume that every item is answered within the time limit, and the calibration study behind the item parameters excluded response sets like this, so the interval of this result is shown as indicative.",
  "details.interval.rapid":
    "{count} answers were given in under {seconds} seconds (the note applies from {threshold} answers). The calibration study behind the item parameters excluded response sets like this, so the interval of this result is shown as indicative.",
  "details.interval.samePosition":
    "The option at one screen position was chosen up to {run} times in a row (the note applies from a run of {threshold}). This meets NORYTHIA's own rule for a run that almost never appears when choosing by content, so the interval of this result is shown as indicative.",
  "details.interval.retake":
    "This browser held a record of a test finished within {retakeDays} days. Taking the test again can raise the result, but how much it does for NORYTHIA's items is not known. So the interval of this result is shown as indicative.",
  "details.conditions.heading": "About the testing conditions",
  "details.conditions.body":
    "This test is taken without supervision, and its answers are public. Whether the confirmation of working without help or tools was kept cannot be checked. The effects of the device and of retaking on the result have not been studied either. The notes on answering patterns and repeats are checked only in this browser, from data stored in it, and that data can be changed or removed.",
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
    "On top of the limits of the two steps that give the distribution for US adults, the third step has limits of its own. Biases in who responded to the surveys, including differences in response rates, are not fully corrected. Whether NORYTHIA's items are as difficult as the original items has not been verified. θ is corrected, separately for each version, for the pull toward the mean of the calibration sample caused by the prior, but the correction assumes that the item parameters and the model are right and that every item was answered within the time limit. Values far from the mean are less certain, and near-chance or near-perfect scores can only be shown with \"or below\" or \"or above\". The US population statistics cover ages {usAgeMin} to {usAgeMax}, which differs slightly from the Japanese target ages ({ageMin} to {ageMax}).",
  "norm.details.limits.us.body":
    "How the calibration sample was selected is not fully corrected, and the direction of any bias is unknown. Whether NORYTHIA's items are as difficult as the original items has not been verified. θ is corrected, separately for each version, for the pull toward the mean of the calibration sample caused by the prior, but the correction assumes that the item parameters and the model are right and that every item was answered within the time limit. Values far from the mean are less certain, and near-chance or near-perfect scores can only be shown with \"or below\" or \"or above\". No values by age group are shown.",
  "norm.details.limits.sets":
    "The table that corrects θ averages over the sets of items, which differ from person to person, so differences between particular sets of items are not part of the correction.",
  "norm.details.limits.short":
    "The θ of the Standard form is corrected with the Standard form's own table. With fewer items, the interval is wider than in the Detailed form, and its ends are more often shown with \"or below\" or \"or above\".",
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
  "norm.details.sensitivity.jp.body.outside":
    "The interval includes an allowance of {allowance} in θ units. It is the sum of {selectionAllowance} for how the calibration sample was selected and {transferAllowance} for applying the result to Japan, and both are judgements that have not been validated. If the mean of the reference population were lower by this amount, the Estimated IQ (reference only, {reference}) would be {ifLower} (indicative interval {ifLowerLo} to {ifLowerHi}). If it were higher by the same amount, the Estimated IQ (reference only, {reference}) would be {ifHigher} (indicative interval {ifHigherLo} to {ifHigherHi}). These two intervals do not include the allowance, because the shift is assumed instead.",
  "norm.details.sensitivity.us.body":
    "The interval includes an allowance of {allowance} in θ units. It is for how the calibration sample was selected, and it is a judgement that has not been validated. If the mean of the reference population were lower by this amount, the Estimated IQ (reference only, {reference}) would be {ifLower} (about 95% interval {ifLowerLo} to {ifLowerHi}). If it were higher by the same amount, the Estimated IQ (reference only, {reference}) would be {ifHigher} (about 95% interval {ifHigherLo} to {ifHigherHi}). These two intervals do not include the allowance, because the shift is assumed instead.",
  "norm.details.sensitivity.us.body.outside":
    "The interval includes an allowance of {allowance} in θ units. It is for how the calibration sample was selected, and it is a judgement that has not been validated. If the mean of the reference population were lower by this amount, the Estimated IQ (reference only, {reference}) would be {ifLower} (indicative interval {ifLowerLo} to {ifLowerHi}). If it were higher by the same amount, the Estimated IQ (reference only, {reference}) would be {ifHigher} (indicative interval {ifHigherLo} to {ifHigherHi}). These two intervals do not include the allowance, because the shift is assumed instead.",

  "sources.sspan.heading": "How the symmetry span task is scored",
  "sources.sspan.intro":
    "How the symmetry span task's result, \"NORYTHIA Gwm θ (provisional)\", and the estimate relative to its reference population are calculated. Every number comes from the settings currently loaded.",
  "sspan.section.task": "Task",
  "sspan.section.short": "Standard form",
  "sspan.section.scoring": "Scoring",
  "sspan.section.model": "Response model",
  "sspan.section.estimation": "Ability estimation",
  "sspan.section.interval": "Interval",
  "sspan.section.deadline": "Judgment time limit",
  "sspan.section.conditions": "Administration conditions",
  "sspan.section.reference": "Item parameters",
  "sspan.section.status": "Pre-registered conditions",
  "sspan.section.norms": "How the estimate (reference only) is derived",
  "sspan.section.normsScale": "Scale and interval of the estimate",
  "sspan.section.limits": "Assumptions and limits",
  "sspan.method.task":
    "You remember the positions of squares shown one at a time in a {rows} × {cols} grid, in order, while judging whether a {size} × {size} black-and-white pattern shown before each square is symmetrical left to right. The number of squares to remember (the set size) is {minSize} to {maxSize}, with {occurrences} trials of each size; the {count} trials are given in {order}. Each square is shown for {squareMs} ms, followed by {gapMs} ms before the next pattern. NORYTHIA generates the patterns from each sitting's seed and does not use the original task's images. Practice has three parts (squares only, judgments only, both) and is not scored.",
  "sspan.method.short":
    "The Standard form was added after the pre-registration and is outside the method and conditions fixed before any value was computed. It shows each set size in {shortOccurrences} trials, {shortCount} trials in all, in {shortOrder}. θ is estimated with the same item parameters and corrected with an exact table built from the Standard form's trials alone. With fewer trials, the interval is wider than the Detailed form's.",
  "sspan.method.order.fixed": "a fixed order ({list})",
  "sspan.method.order.blocked": "rounds that hold each size once, in a random order within each round for each sitting",
  "sspan.method.order.shuffled": "a random order for each sitting",
  "sspan.method.scoring":
    "A trial's score is the number of squares chosen at their correct position in the order. A blank position earns nothing and does not shift later positions; a square chosen at another position earns nothing either.",
  "sspan.method.model":
    "The response model is a generalized partial credit model (GPCM) for each set size, with the parameters shared by the {occurrences} trials of a size. Score categories that are rare are merged with a neighbour by a rule fixed before any value was computed.",
  "sspan.method.estimation":
    "θ is estimated as the EAP (the posterior mean) with a standard normal prior N(0,1), on a grid of {gridPoints} equally spaced points from θ = {gridMin} to {gridMax}. The prior pulls the EAP toward the calibration sample's mean, so it is corrected with a table of the mean EAP at each point from θ = {thetaMin} to {thetaMax}, computed by enumerating every combination of scores; no simulation is used. Beyond the ends of the table the end value is shown with \"or below\" or \"or above\".",
  "sspan.method.interval":
    "The interval comes from the same enumeration. At each point the middle 95% of the EAP's distribution is found; the interval collects the points whose range contains the EAP from your answers, with each end moved out to the next point. The about-95% property holds when the item parameters and the model are right and the test was taken without interruption.",
  "sspan.method.deadline":
    "The time limit for a judgment is the mean response time of the {practiceJudgments} judgment-only practice items plus {sdMultiplier} standard deviations ({sdKind}). This is the source procedure's formula; NORYTHIA rounds it to the millisecond and keeps it within {minSeconds} to {maxSeconds} seconds. A pattern not judged in time counts as wrong.",
  "sspan.method.sd.sample": "dividing by n − 1",
  "sspan.method.sd.population": "dividing by n",
  "sspan.method.conditions":
    "This task is taken without supervision. A result that meets any of the following still shows every value, with the interval marked as indicative and a note. First, accuracy on the test's judgments (a late judgment counts as wrong) below {minAccuracy}, the same figure as the rule that selected the reference population. Second, a trial that was interrupted and restarted: an interrupted trial starts again with different content, and a trial interrupted again after {maxAttempt} restarts gets no score. Third, a test started while this browser held a record of finishing this task within the last {retakeDays} days. The use of notes or other aids cannot be detected.",
  "sspan.method.reference":
    "The item parameters were re-estimated by NORYTHIA, with a method fixed before any value was computed, from the online sessions of the RODBUK dataset described by Wereszczyński and colleagues ({n} people). They are the values for the original task's images and are applied to NORYTHIA's patterns; whether the two are equally difficult has not been checked.",
  "sspan.method.status.missed":
    "Of the conditions fixed before any value was computed, these are not met: {missed}. The task is therefore shown as experimental. The method and the conditions were not changed after the results were seen.",
  "sspan.method.status.met": "Every condition fixed before any value was computed is met. The scale is not standardized.",
  "sspan.method.norms":
    "The Estimated IQ (reference only, Polish young adults) expresses θ as a position in the distribution of the reference population. It is shown with the name of the reference population and with an interval.",
  "sspan.method.normsScale":
    "The conversion uses the θ distribution of the {normN} people of the reference population (mean {mean}, standard deviation {sd}) and expresses the position z as {iqMean} + {iqSd}z. The interval combines, on each side, the θ interval with the estimation error of the population's mean and standard deviation; the allowance is {allowance}. When an end of the θ interval is \"or below\" or \"or above\", so is the converted end. When z is at or below {zMin} or at or above {zMax}, that bound's value is shown with \"or below\" or \"or above\".",
  "sspan.method.limits":
    "The reference population is self-selected people aged {ageMin} to {ageMax} in Poland, mostly women, tested online without supervision. It is not Polish young adults in general, and with no allowance the interval does not cover that difference. The use of notes or other aids cannot be detected in the source data either. With few trials, and little difference between scores at the high end, precision is low and high values are especially uncertain. The value is not comparable with the estimates of the figural reasoning tasks.",
  "sspan.conditionName.A1": "pairwise fit",
  "sspan.conditionName.A2": "exchangeability of the trials of a size",
  "sspan.conditionName.A3": "marginal reliability of the shown θ",
  "sspan.conditionName.A4": "bias of θ",
  "sspan.conditionName.separator": ", ",
  "sspan.condition.A1": "Pairwise fit: p-value {value} (needed: at least {threshold})",
  "sspan.condition.A2": "Exchangeability of the trials of a size: p-value {value} (needed: at least {threshold})",
  "sspan.condition.A3": "Marginal reliability of the shown θ: {value} (needed: at least {threshold})",
  "sspan.condition.A4": "Largest bias of θ: {value} (needed: at most {threshold})",
  "sspan.condition.refits": "share of failed refits {share} (needed: at most {maxShare})",

  "sspan.top.what":
    "A working memory task. You remember the positions of squares shown one at a time in a {rows} × {cols} grid, in order, while judging whether black-and-white patterns shown in between are symmetrical left to right.",
  "sspan.top.begin": "Begin the symmetry span task",
  "sspan.top.length":
    "{version}: the test has {count} trials and takes about {minutes} minutes including practice.",
  "sspan.top.experimental":
    "This task is experimental: it does not meet some of the precision conditions fixed before any value was computed. The result screen lists the conditions it does not meet.",
  "sspan.top.estimate":
    "Besides θ, the result shows the Estimated IQ (reference only, Polish young adults) with an interval. It is not comparable with the estimates of the figural reasoning tasks.",

  "sspan.start.title": "Before you begin the symmetry span task (Detailed form)",
  "sspan.start.titleShort": "Before you begin the symmetry span task",
  "sspan.start.notice.what":
    "You remember the positions of squares shown one at a time in a {rows} × {cols} grid, in the order they appear. Before each square a {size} × {size} black-and-white pattern appears, and you judge whether it is symmetrical left to right. At the end you choose the squares' positions in the grid, in order.",
  "sspan.start.notice.vision":
    "You answer by looking at squares and patterns, so the task relies on vision. You do not need to tell colours apart. It cannot be answered with a screen reader.",
  "sspan.start.notice.trials": "After practice, the test has {count} trials. Each trial asks you to remember {minSize} to {maxSize} squares.",
  "sspan.start.notice.duration": "It takes about {minutes} minutes including practice.",
  "sspan.start.notice.deadline":
    "Each pattern has a time limit set from your speed in the judgment practice. A pattern not judged in time counts as wrong.",
  "sspan.start.notice.restart":
    "If you leave or reload the page during a trial, that trial starts again with different content, and the result says so.",
  "sspan.start.consent.unaided":
    "I will work from memory, without notes, photos, help from other people or tools such as AI",
  "sspan.start.begin": "Go to practice",

  "sspan.practice.title": "Practice",
  "sspan.practice.intro": "Before the test you practise in three parts. Practice is not scored.",
  "sspan.practice.progress": "{current} / {total}",
  "sspan.practice.squares.heading": "Practice: remembering squares",
  "sspan.practice.squares.body":
    "Squares appear one at a time in the grid. Remember their positions in order, then choose them in the grid in the same order. There are {trials} rounds.",
  "sspan.practice.judgments.heading": "Practice: judging patterns",
  "sspan.practice.judgments.body":
    "Judge whether each black-and-white pattern is symmetrical left to right, as quickly and accurately as you can. There are {judgments} patterns. Your speed here sets the time limit for judgments in the test.",
  "sspan.practice.combined.heading": "Practice: both together",
  "sspan.practice.combined.body":
    "Patterns to judge and squares alternate; at the end you choose the squares' positions in order. Judgments have a time limit. There are {trials} rounds.",
  "sspan.practice.start": "Start",
  "sspan.practice.next": "Next",
  "sspan.practice.judgment.correct": "Correct judgment.",
  "sspan.practice.judgment.incorrect": "Wrong judgment.",
  "sspan.practice.recall.feedback": "You chose {score} of {count} squares at their correct position in the order.",
  "sspan.practice.combined.feedback": "{correct} of {total} pattern judgments were correct and in time.",
  "sspan.practice.limit": "The time limit for judgments in the test is {seconds} seconds.",

  "sspan.trial.patternLabel": "A {size} × {size} black-and-white pattern",
  "sspan.trial.lead": "The next trial is starting.",
  "sspan.trial.question": "Is this pattern symmetrical left to right?",
  "sspan.trial.yes": "Symmetrical",
  "sspan.trial.no": "Not symmetrical",
  "sspan.trial.gridSquare": "A {rows} × {cols} grid with one square shown.",
  "sspan.trial.gridEmpty": "A {rows} × {cols} grid with no square shown.",
  "sspan.trial.watch": "Remember the position of the square.",
  "sspan.trial.recall.heading": "Choose the squares in the order they appeared.",
  "sspan.trial.recall.gridLabel": "{rows} × {cols} grid",
  "sspan.trial.recall.cell": "Row {row}, column {col}",
  "sspan.trial.recall.cellChosen": "Row {row}, column {col} (chosen as number {order})",
  "sspan.trial.recall.count": "{count} of {total} chosen.",
  "sspan.trial.recall.hint": "Move between cells with the arrow keys and choose with Enter or Space.",
  "sspan.trial.recall.hintBlank":
    "Skip a position you do not remember with \"Blank\".",
  "sspan.trial.recall.blank": "Blank",
  "sspan.trial.recall.clear": "Clear",
  "sspan.trial.recall.submit": "Submit",

  "sspan.test.heading": "Trial {current}",
  "sspan.test.progress": "Trial {current} of {max}",
  "sspan.test.readyHeading": "Trial {current}",
  "sspan.test.ready": 
    "Once started, the trials follow one after another to the last. To take a break, pause while choosing the squares' positions, before you press \"Submit\". Please stay on this page.",
  "sspan.test.begin": "Start",
  "sspan.test.restarted":
    "The previous trial was interrupted, so it starts again with different content. The result will say so.",
  "sspan.test.elsewhere":
    "This trial is running in another tab or window. To continue on this page, reload it; the trial will start again with different content.",

  "sspan.result.scoreLabel": "NORYTHIA Gwm θ (provisional)",
  "sspan.result.note.processing": "Accuracy on the pattern judgments was low, so the interval is shown as indicative.",
  "sspan.result.note.interrupted": "A trial was interrupted and restarted, so the interval is shown as indicative.",
  "sspan.result.squares": "Squares chosen at their correct position: {score} of {total} ({count} trials)",
  "sspan.result.referenceNote":
    "θ uses item parameters NORYTHIA re-estimated from records of online sessions in Poland. The patterns are NORYTHIA's own, and equivalence with the original task's patterns has not been checked. The scale is not standardized.",
  "sspan.result.norm.heading": "Estimated value relative to Polish young adults aged {ageMin} to {ageMax} (reference only)",
  "sspan.result.iq": "Estimated IQ (reference only, Polish young adults)",
  "sspan.result.norm.limits":
    "The reference is {n} self-selected people aged {ageMin} to {ageMax} in Poland, mostly women, tested online without supervision. This value is not comparable with the estimates of the figural reasoning tasks.",
  "sspan.result.norm.note": "The value shown is an estimate and is not guaranteed. It is not a value measured by an intelligence test.",
  "sspan.share.include": "Include the Estimated IQ (reference only, Polish young adults)",
  "sspan.share.image.title": "Symmetry span task ({count} trials)",
  "sspan.share.line": "Tried the NORYTHIA symmetry span task ({count} trials).",
  "sspan.share.lineWithTheta": "Tried the NORYTHIA symmetry span task ({count} trials). Gwm θ (provisional): {theta}",
  "sspan.share.lineShort": "Tried the NORYTHIA symmetry span task.",
  "sspan.share.lineShortWithTheta": "NORYTHIA symmetry span task. Gwm θ (provisional): {theta}",
  "sspan.share.value":
    "Estimated IQ (reference only, Polish young adults): {iq} (about 95% interval {lo} to {hi}).",
  "sspan.share.value.outside":
    "Estimated IQ (reference only, Polish young adults): {iq} (indicative interval {lo} to {hi}).",
  "sspan.share.value.edge": "Estimated IQ (reference only, Polish young adults): {iq} ({edge}).",
  "sspan.share.limits": "Symmetry span norm: Polish volunteers {ageMin}–{ageMax}, mostly women, online.",
  "sspan.share.notComparable": "Not comparable to figural results.",
  "sspan.share.experimental": "Experimental.",
  "sspan.share.separator": " ",
  "sspan.share.thetaDropped": "With the estimate included the text would be over the limit, so the θ value is left out.",

  "sspan.details.theta.body":
    "θ is the estimate on the scale of the item parameters. Each trial is scored as the number of squares chosen at their correct position, and the estimate (EAP) from a partial credit model for each set size is corrected with a table computed by enumerating every combination of scores. The parameters were estimated with the original task's patterns, and θ itself is not a comparison with other people.",
  "sspan.details.interval.body":
    "The interval shows the uncertainty of the estimate. With only {count} trials, and little difference between scores at the high end, the interval is wide, and its upper end often reads \"or above\".",
  "sspan.details.processing":
    "You judged {correct} of {total} patterns correctly and in time (the note appears when accuracy is below {threshold}). The reference population was limited to people at or above this accuracy in the source data, so the interval of this result is shown as indicative.",
  "sspan.details.interrupted":
    "Trials were interrupted and restarted {restarts} times, and {forfeited} trials reached the restart cap and got no score. A restarted trial is taken with different content, but the table behind the interval assumes a sitting without interruptions, so the interval of this result is shown as indicative.",
  "sspan.details.experimental.heading": "Why the task is experimental",
  "sspan.details.experimental.body":
    "Of the conditions fixed before any value was computed, the task does not meet the following. The method and the conditions were not changed after the results were seen.",
  "sspan.details.conditions.body":
    "This task is taken without supervision. Notes, photos and other aids could be used in the source data and can be used here, and neither can detect them, so the reference population may include people who used them. The source data were also collected online without supervision. Whether the confirmation of working without help or tools was kept cannot be checked.",
  "sspan.details.patterns":
    "The patterns are generated by NORYTHIA from a seed; the original task's images are not used. The colour of the squares also differs from the original. The item parameters were estimated with the original images, and whether NORYTHIA's patterns are equally difficult cannot be known without collecting data.",
  "sspan.details.procedure":
    "Each square is shown for {squareMs} ms, followed by {gapMs} ms before the next pattern. The square time follows the source data's records; the gap is NORYTHIA's choice. The time limit for a judgment is the mean response time in the judgment practice plus {sdMultiplier} standard deviations, kept by NORYTHIA within {minSeconds} to {maxSeconds} seconds. Right or wrong is shown in practice only.",
  "sspan.details.norm.heading": "About the reference population",
  "sspan.details.norm.body":
    "The reference is {n} people from the online sessions in Poland, chosen by rules fixed before any value was computed. The participants were self-selected people aged {ageMin} to {ageMax}, mostly women. The rules include an accuracy of at least {threshold} on the pattern judgments. It does not represent Polish young adults in general, and it is not standardized.",
  "sspan.details.notComparable":
    "The Estimated IQ (reference only, Polish young adults) is not comparable with the Estimated IQ (reference only, Japanese adults) or the Estimated IQ (reference only, US adults) of the figural reasoning tasks: both the task and the reference differ.",

  "sources.mrot.heading": "How the mental rotation task is scored",
  "sources.mrot.intro":
    "How the mental rotation task's result, \"NORYTHIA Gv θ (provisional)\", and the estimate relative to its reference population are calculated. Every number comes from the settings currently loaded.",
  "mrot.section.task": "Task",
  "mrot.section.short": "Standard form",
  "mrot.section.scoring": "Scoring",
  "mrot.section.timeCounts": "Time limit",
  "mrot.section.model": "Response model",
  "mrot.section.estimation": "Ability estimation",
  "mrot.section.interval": "Interval and figure margin",
  "mrot.section.conditions": "Administration conditions",
  "mrot.section.reference": "Item parameters",
  "mrot.section.status": "Pre-registered conditions",
  "mrot.section.norms": "How the estimate (reference only) is derived",
  "mrot.section.normsScale": "Scale and interval of the estimate",
  "mrot.section.limits": "Assumptions and limits",
  "mrot.method.task":
    "You choose, among the alternatives, the turned copies of a model figure. The figures are made of {cubes} joined cubes; each sitting uses {sittingFigures} of the {figures} figures NORYTHIA's generator made, and they turn about the vertical axis. Half of the alternatives are the model figure turned; the rest are its mirror image turned. Each combination of the number of alternatives ({alternativesSmall} or {alternativesLarge}) and their arrangement (mixed, or in left-right pairs) is one block: {blocks} blocks and {count} trials in all. The block order, the figures and the angles are drawn from each sitting's seed with the frequencies recorded in the source study. Practice has {practice} trials; it is not scored or timed, and shows right and wrong.",
  "mrot.method.short":
    "The Standard form was added after the pre-registration and is outside the method and conditions fixed before any value was computed. It has {shortBlockCount} blocks, {shortBlockNames}, and {shortCount} trials in all. The block order, figures and angles are drawn by the Detailed form's rules, keeping only the Standard form's blocks. θ is estimated with the same item parameters and corrected with an exact table (with the figure margin) built from the Standard form's blocks alone. With fewer trials, the interval is wider than the Detailed form's.",
  "mrot.method.short.block": "the mixed block with {alternatives} alternatives",
  "mrot.method.short.separator": " and ",
  "mrot.method.scoring":
    "A trial's score is the number of selected alternatives that are correct. A trial with {alternativesSmall} alternatives earns at most {correctSmall} point, a trial with {alternativesLarge} alternatives at most {correctLarge}; you cannot select more alternatives than are correct. A block's score is the sum over its trials, at most {blockMax} in every block. With {alternativesLarge} alternatives the source study credits a trial only when every choice is right; NORYTHIA counts the correct choices, and the reference population was rescored the same way.",
  "mrot.method.timeCounts":
    "Each block has a time limit of {blockSeconds} seconds, and only what is answered within it counts. Trials not reached earn nothing; a trial being answered when time runs out is scored on the alternatives selected by then. For this task only, the amount solved within the limit is scored, because the source study and its reference population were measured that way. Response times themselves are not scored.",
  "mrot.method.model":
    "The response model is a generalized partial credit model (GPCM) with each of the {blocks} block scores as one polytomous item. Score categories that are rare are merged with a neighbour by a rule fixed before any value was computed.",
  "mrot.method.estimation":
    "θ is estimated as the EAP (the posterior mean) with a standard normal prior N(0,1), on a grid of {gridPoints} equally spaced points from θ = {gridMin} to {gridMax}. The prior pulls the EAP toward the calibration sample's mean, so it is corrected with a table of the mean EAP at each point from θ = {thetaMin} to {thetaMax}, computed by enumerating every combination of scores; no simulation is used. Beyond the ends of the table the end value is shown with \"or below\" or \"or above\".",
  "mrot.method.interval":
    "The interval comes from the same enumeration. At each point the middle 95% of the EAP's distribution is found; the interval collects the points whose range contains the EAP from your answers, with each end moved out to the next point. Nobody has answered NORYTHIA's figures yet, so the distribution is first mixed over a figure margin estimated from how much the source study's figures differ from one another (standard deviation {sdTheta} in θ units). The margin does not cover a systematic difference between NORYTHIA's figures and the source's. The about-95% property holds when the item parameters and the model are right and the test was taken without interruption.",
  "mrot.method.conditions":
    "This task is taken without supervision. A result that meets any of the following still shows every value, with the interval marked as indicative and a note. First, a share of correct alternatives among those selected below {minAccuracy}, the figure of one of the source study's outlier procedures. Second, a block during which the page was left or reloaded, the device clock and the page's clock disagreed by more than {clockTolerance} ms or the clock went back, or two answers in a block came less than {minStep} ms apart. Third, a test started while this browser held a record of finishing this task within the last {retakeDays} days. Time is measured by this device's clock and is not verified. The use of notes or other aids cannot be detected.",
  "mrot.method.reference":
    "The item parameters were re-estimated by NORYTHIA, with a method fixed before any value was computed, from the PsychArchives dataset of the study by Jost and Jansen ({n} people). They are the values for the source study's figures and are applied to NORYTHIA's figures.",
  "mrot.method.status.missed":
    "Of the conditions fixed before any value was computed, these are not met: {missed}. The task is therefore shown as experimental. The method and the conditions were not changed after the results were seen.",
  "mrot.method.status.met": "Every condition fixed before any value was computed is met. The scale is not standardized.",
  "mrot.method.norms":
    "The Estimated IQ (reference only, German-speaking online sample) expresses θ as a position in the distribution of the reference population. It is shown with the name of the reference population and with an interval.",
  "mrot.method.normsScale":
    "The conversion uses the θ distribution of the {normN} people of the reference population (mean {mean}, standard deviation {sd}) and expresses the position z as {iqMean} + {iqSd}z. The interval combines, on each side, the θ interval with the estimation error of the population's mean and standard deviation; the allowance is {allowance}. When an end of the θ interval is \"or below\" or \"or above\", so is the converted end. When z is at or below {zMin} or at or above {zMax}, that bound's value is shown with \"or below\" or \"or above\".",
  "mrot.method.limits":
    "The reference population is people aged {ageMin} to {ageMax} from online panels in German-speaking countries, about half women and half men, tested without supervision. It is not German-speaking adults in general, and with no allowance the interval does not cover that difference. The source study also applied outlier procedures that use values of the whole sample; NORYTHIA cannot apply them, so its users are screened less than the reference population. Speed counts, so screen size, input method and device speed change the value, and the devices of the source study were not recorded. The value is not comparable with the estimates of the figural reasoning tasks or the symmetry span task.",
  "mrot.conditionName.A1": "fit of the correlations between blocks",
  "mrot.conditionName.A2": "fit of the distribution of the summed score",
  "mrot.conditionName.A3": "marginal reliability of the shown θ",
  "mrot.conditionName.A4": "bias of θ",
  "mrot.conditionName.separator": ", ",
  "mrot.condition.A1": "Fit of the correlations between blocks: p-value {value} (needed: at least {threshold})",
  "mrot.condition.A2": "Fit of the distribution of the summed score: p-value {value} (needed: at least {threshold})",
  "mrot.condition.A3": "Marginal reliability of the shown θ: {value} (needed: at least {threshold})",
  "mrot.condition.A4": "Largest bias of θ: {value} (needed: at most {threshold})",
  "mrot.condition.refits": "share of failed refits {share} (needed: at most {maxShare})",

  "mrot.top.what":
    "A visuospatial task. You pick the turned copies of a figure and tell them apart from its mirror image. It runs in timed blocks, and speed counts.",
  "mrot.top.begin": "Begin the mental rotation task",
  "mrot.top.length":
    "{version}: the test has {blocks} blocks and {count} trials and takes about {minutes} minutes including practice.",
  "mrot.top.experimental":
    "This task is experimental: it does not meet some of the conditions fixed before any value was computed. The result screen lists the conditions it does not meet.",
  "mrot.top.estimate":
    "Besides θ, the result shows the Estimated IQ (reference only, German-speaking online sample) with an interval. It is not comparable with the estimates of the other tasks.",

  "mrot.start.title": "Before you begin the mental rotation task (Detailed form)",
  "mrot.start.titleShort": "Before you begin the mental rotation task",
  "mrot.start.notice.what":
    "A model figure made of joined cubes appears on the left. Among the alternatives on the right, choose the ones that are the model figure turned. The others are its mirror image turned, which cannot be turned to match the model.",
  "mrot.start.notice.vision":
    "You answer by looking at figures, so the task relies on vision. You do not need to tell colours apart. It cannot be answered with a screen reader.",
  "mrot.start.notice.blocks":
    "After practice, the test has {blocks} blocks and {count} trials. Each block has a time limit of {blockSeconds} seconds, and only what you answer within it counts.",
  "mrot.start.notice.duration":
    "It takes about {minutes} minutes including practice.",
  "mrot.start.notice.device":
    "Speed counts, so a small screen, touch input or a slow device can lower the value. A computer with a large screen is recommended.",
  "mrot.start.notice.clock":
    "Once a block has started, its time keeps running if you leave or reload the page, and the block cannot be taken again. If you leave during a block, the result says so. You can rest between blocks as long as you like.",
  "mrot.start.consent.unaided": "I will work without notes, photos, help from other people or tools such as AI",
  "mrot.start.begin": "Go to practice",

  "mrot.practice.title": "Practice",
  "mrot.practice.intro":
    "First, {trials} practice trials, not scored or timed. After each one you see which answers were right.",
  "mrot.practice.progress": "{current} / {total}",
  "mrot.practice.feedback": "Selected: {selected}. Of those, correct: {correct} (correct alternatives in all: {needed}).",
  "mrot.practice.next": "Next",

  "mrot.trial.instruction": "Select every alternative that is the model figure turned ({correct} in all).",
  "mrot.trial.target": "Model figure",
  "mrot.trial.alternatives": "Alternatives",
  "mrot.trial.alternative": "Alternative {n}",
  "mrot.trial.count": "{count} of {needed} selected.",
  "mrot.trial.hint": "Move between alternatives with Tab, and select or unselect with Enter or Space.",
  "mrot.trial.confirm": "Submit",
  "mrot.trial.correct": "Correct",
  "mrot.trial.wrong": "Wrong",
  "mrot.trial.correctMissed": "Correct (not selected)",

  "mrot.test.heading": "Block {current}",
  "mrot.test.progress": "Block {current} of {max}",
  "mrot.test.readyHeading": "Block {current}",
  "mrot.test.ready":
    "This block has {trials} trials with {alternatives} alternatives each, {correct} of them correct. The time limit is {blockSeconds} seconds. Once started, the time keeps running if you leave the page.",
  "mrot.test.previousDone": "The previous block has ended. Start the next block when you are ready.",
  "mrot.test.begin": "Start the block",
  "mrot.test.timer": "Time left",
  "mrot.test.timeLeft": "{seconds} s left",
  "mrot.test.trial": "Trial {current} of {max}",

  "mrot.result.scoreLabel": "NORYTHIA Gv θ (provisional)",
  "mrot.result.note.accuracy": "The share of correct alternatives among those selected was low, so the interval is shown as indicative.",
  "mrot.result.note.interrupted":
    "The page was left during a block, or the clock was off or answers came too close together, so the interval is shown as indicative.",
  "mrot.result.selections": "Correct alternatives selected: {score} of {max} ({reached} of {count} trials answered)",
  "mrot.result.referenceNote":
    "θ uses item parameters NORYTHIA re-estimated from records of online sessions in German-speaking countries. The figures are NORYTHIA's own and nobody has answered them yet; the interval includes a margin for differences between figures. The scale is not standardized.",
  "mrot.result.selfTimed": "Time was measured by this device's own clock and is not verified.",
  "mrot.result.device": "Speed counts, so a small screen, touch input or a slow device can lower the value.",
  "mrot.result.norm.heading": "Estimated value relative to a German-speaking online sample aged {ageMin} to {ageMax} (reference only)",
  "mrot.result.iq": "Estimated IQ (reference only, German-speaking online sample)",
  "mrot.result.norm.limits":
    "The reference is {n} unsupervised members of online panels in German-speaking countries, aged {ageMin} to {ageMax}, about half women. This value is not comparable with the estimates of the figural reasoning tasks or the symmetry span task.",
  "mrot.result.norm.note": "The value shown is an estimate and is not guaranteed. It is not a value measured by an intelligence test.",
  "mrot.share.include": "Include the Estimated IQ (reference only, German-speaking online sample)",
  "mrot.share.image.title": "Mental rotation task ({count} trials)",
  "mrot.share.line": "Tried the NORYTHIA mental rotation task ({count} trials).",
  "mrot.share.lineWithTheta": "Tried the NORYTHIA mental rotation task ({count} trials). Gv θ (provisional): {theta}",
  "mrot.share.lineShort": "Tried the NORYTHIA mental rotation task.",
  "mrot.share.lineShortWithTheta": "NORYTHIA mental rotation task. Gv θ (provisional): {theta}",
  "mrot.share.value":
    "Estimated IQ (reference only, German-speaking online sample): {iq} (about 95% interval {lo} to {hi}).",
  "mrot.share.value.outside":
    "Estimated IQ (reference only, German-speaking online sample): {iq} (indicative interval {lo} to {hi}).",
  "mrot.share.value.edge": "Estimated IQ (reference only, German-speaking online sample): {iq} ({edge}).",
  "mrot.share.limits": "Mental rotation, German-speaking online panels, {ageMin}–{ageMax}, unsupervised.",
  "mrot.share.notComparable": "Not comparable across tasks.",
  "mrot.share.experimental": "Experimental.",
  "mrot.share.separator": " ",
  "mrot.share.thetaDropped": "With the estimate included the text would be over the limit, so the θ value is left out.",

  "mrot.details.theta.body":
    "θ is the estimate on the scale of the item parameters. Each block is scored as the number of correct alternatives selected, and the estimate (EAP) from a partial credit model for each block is corrected with a table computed by enumerating every combination of scores. The parameters were estimated with the source study's figures, and θ itself is not a comparison with other people.",
  "mrot.details.interval.body":
    "The interval shows the uncertainty of the estimate. Nobody has answered NORYTHIA's figures yet, so the interval includes a figure margin estimated from how much the source study's figures differ from one another (standard deviation {sdTheta} in θ units). It does not cover a systematic difference between NORYTHIA's figures and the source's.",
  "mrot.details.accuracy":
    "Of the {total} alternatives you selected, {correct} were correct (the note appears when the share is below {threshold}). The source study removed people with a low share as outliers, so the interval of this result is shown as indicative.",
  "mrot.details.interrupted":
    "The page was left or reloaded during a block {hidden} times, the clock was off {clock} times, and {quickSteps} answers came less than {minStep} ms after the previous one. The table behind the interval assumes a sitting without interruptions, so the interval of this result is shown as indicative.",
  "mrot.details.experimental.heading": "Why the task is experimental",
  "mrot.details.experimental.body":
    "Of the conditions fixed before any value was computed, the task does not meet the following. The method and the conditions were not changed after the results were seen.",
  "mrot.details.conditions.body":
    "This task is taken without supervision. Notes, photos and other aids could be used in the source study and can be used here, and neither can detect them. The source study was also collected online without supervision. Whether the confirmation of working without help or tools was kept cannot be checked.",
  "mrot.details.selfTimed":
    "Time was measured by this device's own clock and is not verified. Each block's start and deadline are stored once, when the block starts, and never changed. The stored data can be edited inside this browser, so impossible values are caught, but not every edit can be detected.",
  "mrot.details.device":
    "Only what is answered within the time counts, so screen size, input method and device speed change the value. The devices of the source study were not recorded. A computer with a large screen is recommended.",
  "mrot.details.figures":
    "The {figures} figures were made by NORYTHIA's own generator, and each sitting shows {sittingFigures} of them; the source study's figures are not used. Nobody has answered NORYTHIA's figures yet, and whether they are as difficult as the source's cannot be known without collecting data.",
  "mrot.details.scoring":
    "Trials with {alternativesLarge} alternatives are scored by the number of correct alternatives selected. The source study credits such a trial only when all {correctLarge} are right, so the scores it reports are not comparable with these. The reference population was rescored with NORYTHIA's scoring.",
  "mrot.details.norm.heading": "About the reference population",
  "mrot.details.norm.body":
    "The reference is the source study's analysed sample of {n} people from two online panels in German-speaking countries, aged {ageMin} to {ageMax}, about half women and half men. It does not represent German-speaking adults in general, and it is not standardized.",
  "mrot.details.notComparable":
    "The Estimated IQ (reference only, German-speaking online sample) is not comparable with the Estimated IQ (reference only, Japanese adults) or the Estimated IQ (reference only, US adults) of the figural reasoning tasks, or with the Estimated IQ (reference only, Polish young adults) of the symmetry span task: both the task and the reference differ.",

  "sources.scode.heading": "How the symbol coding task is scored",
  "sources.scode.intro":
    "How the symbol coding task's result, \"NORYTHIA Gs z (provisional)\", and the estimate relative to its reference population are calculated. Every number comes from the settings currently loaded.",
  "scode.section.task": "Task",
  "scode.section.scoring": "Scoring",
  "scode.section.timeCounts": "Time limit",
  "scode.section.interval": "Interval",
  "scode.section.conditions": "Administration conditions",
  "scode.section.reference": "Where the error comes from",
  "scode.section.status": "Pre-registered conditions",
  "scode.section.norms": "How the estimate (reference only) is derived",
  "scode.section.normsScale": "Scale and interval of the estimate",
  "scode.section.ageBands": "Values by age band",
  "scode.section.limits": "Assumptions and limits",
  "scode.method.task":
    "You look at a key that pairs digits with symbols and type, as fast as you can, the digit that goes with the symbol shown. The key stays on screen throughout the timed part. There are {digits} symbols in a sitting: one of the {glyphSets} sets NORYTHIA's generator made. The set and the pairing of digits and symbols come from each sitting's seed. The order of the symbols is drawn from the same seed, and no symbol appears twice in a row. Practice has {practice} trials with the same pairing; it is not scored or timed, and shows right and wrong.",
  "scode.method.scoring":
    "Every answer moves on to the next symbol, and the timed part does not show right or wrong. The score is the number of correct answers before the time limit. Wrong answers do not subtract. You answer with the keyboard's digits or the digit buttons on screen. At most {maxResponses} answers are stored; this is a storage limit, not a limit on the score.",
  "scode.method.timeCounts":
    "The timed part lasts {limitSeconds} seconds, and only answers recorded before the deadline count. The source study and its reference population were measured with a time limit, so this task scores the number of correct answers within it, and speed is the score itself.",
  "scode.method.interval":
    "The interval takes the same number of points {halfWidth} on both sides of the number of correct answers, rounds the lower end down and the upper end up to whole numbers, and reads both ends with the same table as the value. The number of points is {zCrit} times the raw-score error {semRaw}, plus {rounding} for rounding the count. The error is assumed to be the same at every score and every age, which the data cannot check. The interval is centred on the count itself and is not pulled toward the population mean. The about-95% property holds when this error model is right and the test was taken without interruption.",
  "scode.method.conditions":
    "This task is taken without supervision. A result that meets any of the following still shows every value, with the interval marked as indicative and a note. First, a share of correct answers below {minAccuracy}, or no answers at all; since every answer moves on, pressing keys at random raises the count, and this marks it. Second, leaving or reloading the page during the timed part, the device clock and the page's clock disagreeing by more than {clockTolerance} ms or the clock going back, or two answers coming less than {minStep} ms apart. Third, reaching the storage limit of {maxResponses} answers. Fourth, answering even once with the digit buttons on screen. Fifth, a test started while this browser held a record of finishing this task within the last {retakeDays} days. Time is measured by this device's clock and is not verified. The use of notes or other aids cannot be detected.",
  "scode.method.reference":
    "The source data hold a single score for each person, so no item-level model is used. The error applies the retest correlation {published} of an older version of the same task (a correlation of scores scaled within age bins) to the spread {sdRef} of the older version's scores within age bands in the source data, giving {semRaw} in raw-score units. The retest correlation was obtained with a different score definition (correct minus wrong answers) and with training between the two sittings.",
  "scode.method.status.missed":
    "Of the conditions fixed before any value was computed, these are not met: {missed}. The task is therefore shown as experimental. The method and the conditions were not changed after the results were seen. The check of the error's size is the ratio of the transferred error to the spread of the reference scores; it does not measure this task's reliability.",
  "scode.method.status.met":
    "Every condition fixed before any value was computed is met. The check of the error's size does not measure this task's reliability. The scale is not standardized.",
  "scode.method.norms":
    "The Estimated IQ (reference only, English-speaking online sample) expresses the number of correct answers as a position in the score distribution of the reference population. It is shown with the name of the reference population and with an interval.",
  "scode.method.normsScale":
    "The conversion uses a table built from the cumulative share of people at each score among the {normN} people of the reference population. The position z of a count is the share of people below it plus half of those at it, turned into a quantile of the standard normal distribution. The estimate is {iqMean} + {iqSd}z, and both ends of the interval are read with the same table. A count beyond the ends of the table is shown as the end value with \"or below\" or \"or above\", and z never goes outside {zMin} to {zMax}. The allowance is {allowance}.",
  "scode.method.ageBands":
    "In the result details you can pick one of {bands} age bands to also see the estimate read with that band's table. The interval uses the same number of points, read with the band's table. People differ less within one age band and its table is steeper, so the interval is usually wider, but its width depends on the count and on where the band's table ends. Age bands whose error is at least as large as the spread of their scores cannot be picked. The band you pick is used only on that screen; it is not stored and not put in the shared text.",
  "scode.method.limits":
    "The reference population is the first unsupervised sittings of people aged {ageMin} to {ageMax} who use an online training service in the US, Canada, Australia and New Zealand; about {women} are women and the median age is {ageMedian}. In this sample the scores fall steeply with age, so a value against the whole sample mixes in differences of age. It is not English-speaking adults in general, and with no allowance the interval does not cover that difference. The source study's symbols, input method and handling of errors were not recorded, and nobody has yet taken the task with NORYTHIA's symbols, key, input and handling of errors, so their effect is unknown and not in the interval. Speed is the score, so the input method, the screen and the device change the value. The value is not comparable with the estimates of the figural reasoning tasks, the symmetry span task or the mental rotation task.",
  "scode.conditionName.A1": "check of the error's size (reliability of the overall raw score)",
  "scode.conditionName.A2": "difference between the older and current versions' tables",
  "scode.conditionName.A3": "reliability of the raw score within age bands",
  "scode.conditionName.separator": ", ",
  "scode.condition.A1":
    "Check of the error's size (reliability of the overall raw score): {value} (needed: at least {threshold}). It is the ratio of the transferred error to the spread of the reference scores and does not measure this task's reliability",
  "scode.condition.A2": "Largest difference between the older and current versions' tables: {value} (needed: at most {threshold})",
  "scode.condition.A3": "Smallest reliability of the raw score within age bands: {value} (needed: at least {threshold})",

  "scode.top.what":
    "A processing speed task. You look at a key that pairs digits with symbols and type, as fast as you can, the digit that goes with the symbol shown. It is timed, and the number of correct answers within the time is the score.",
  "scode.top.begin": "Begin the symbol coding task",
  "scode.top.length":
    "The timed part lasts {limitSeconds} seconds and the task takes about {minutes} minutes including practice.",
  "scode.top.experimental":
    "This task is experimental: it does not meet some of the conditions fixed before any value was computed. The result screen lists the conditions it does not meet.",
  "scode.top.estimate":
    "Besides Gs z, the result shows the Estimated IQ (reference only, English-speaking online sample) with an interval. It is not comparable with the estimates of the other tasks.",

  "scode.start.title": "Before you begin the symbol coding task",
  "scode.start.notice.what":
    "A key that pairs digits with symbols appears at the top of the screen. Below it, symbols appear one at a time; type the digit shown above that symbol in the key. Every answer moves on to the next symbol, and the timed part does not show right or wrong.",
  "scode.start.notice.time":
    "After practice, the timed part lasts {limitSeconds} seconds. You start it with a button, and the number of correct answers within the time is the score. Wrong answers do not subtract, but if the share of correct answers is low, the result says so.",
  "scode.start.notice.duration": "It takes about {minutes} minutes including practice.",
  "scode.start.notice.device":
    "Speed is the score, so the input method, the screen and the device change the value. A device with a keyboard, answering with the digit keys, is recommended. You can also answer with the digit buttons on screen, but if you do, the result says so and shows the interval as indicative.",
  "scode.start.notice.halfWidth":
    "Type half-width digits. If a digit does not register, turn off any input method editor. You can check this in practice.",
  "scode.start.notice.vision":
    "You answer by looking at symbols, so the task relies on vision. You do not need to tell colours apart. It cannot be answered with a screen reader.",
  "scode.start.notice.clock":
    "Once the timed part has started, its time keeps running if you leave or reload the page, and it cannot be taken again. If you leave during it, the result says so.",
  "scode.start.consent.unaided": "I will work without notes, photos, help from other people or tools such as AI",
  "scode.start.begin": "Go to practice",

  "scode.practice.title": "Practice",
  "scode.practice.intro": "Before the test you practise {trials} trials with the same key. Practice is not scored or timed.",
  "scode.practice.progress": "{current} / {total}",
  "scode.practice.correct": "That was the right digit.",
  "scode.practice.wrong": "Not quite. The digit for the previous symbol was {digit}.",
  "scode.practice.unrecognized":
    "That was not recognised as a digit. Type a half-width digit; if an input method editor is on, switch to direct input.",
  "scode.practice.toTest": "Go to the test",

  "scode.trial.legend": "Key of digits and symbols",
  "scode.trial.legendItem": "Symbol for digit {digit}",
  "scode.trial.symbol": "Symbol to answer",
  "scode.trial.prompt": "Type the digit for this symbol.",
  "scode.trial.keypad": "Digit buttons",
  "scode.trial.hint": "Answer with the digit keys on the keyboard or with the digit buttons below.",

  "scode.test.heading": "Test",
  "scode.test.ready":
    "The timed part lasts {limitSeconds} seconds. Once started, its time keeps running if you leave the page. Start when you are ready.",
  "scode.test.begin": "Start the test",
  "scode.test.timer": "Time left",
  "scode.test.timeLeft": "{seconds} s left",
  "scode.test.capped": "You have reached the number of answers that can be stored. Please wait until the time is up.",

  "scode.result.scoreLabel": "NORYTHIA Gs z (provisional)",
  "scode.result.count": "Correct answers in {limitSeconds} seconds: {count} ({responses} answers)",
  "scode.result.note.accuracy": "The share of correct answers was low, or there were no answers, so the interval is shown as indicative.",
  "scode.result.note.interrupted":
    "The page was left during the timed part, or the clock was off or answers came too close together, so the interval is shown as indicative.",
  "scode.result.note.capped":
    "The storage limit for answers was reached, so the count is not treated as an ordinary score and the interval is shown as indicative.",
  "scode.result.note.pointer": "Some answers were given with the digit buttons on screen, so the interval is shown as indicative.",
  "scode.result.referenceNote":
    "z reads the number of correct answers in a table built from the cumulative share of people at each score in an English-speaking online sample. The interval takes the same number of points on both sides of the count and reads them with the same table. The scale is not standardized.",
  "scode.result.selfTimed":
    "Time was measured by this device's own clock and is not verified. The count is computed from the answers stored in this browser, which are not protected against editing.",
  "scode.result.device": "Speed is the score, so the input method, the screen and the device change the value.",
  "scode.result.age":
    "In this sample the scores fall steeply with age, so a value against the whole sample mixes in differences of age. The result details also show values by age band.",
  "scode.result.norm.heading": "Estimated value relative to an English-speaking online sample aged {ageMin} to {ageMax} (reference only)",
  "scode.result.iq": "Estimated IQ (reference only, English-speaking online sample)",
  "scode.result.norm.limits":
    "The reference is the unsupervised records of {n} people aged {ageMin} to {ageMax} who use an online training service in the US, Canada, Australia and New Zealand; about {women} are women and the median age is {ageMedian}. This value is not comparable with the estimates of the figural reasoning tasks, the symmetry span task or the mental rotation task.",
  "scode.result.norm.note": "The value shown is an estimate and is not guaranteed. It is not a value measured by an intelligence test.",
  "scode.share.include": "Include the Estimated IQ (reference only, English-speaking online sample)",
  "scode.share.image.title": "Symbol coding task ({limitSeconds} seconds)",
  "scode.share.includeZ": "Include the Gs z value",
  "scode.share.line": "Tried the NORYTHIA symbol coding task ({limitSeconds} seconds).",
  "scode.share.lineWithZ": "Tried the NORYTHIA symbol coding task ({limitSeconds} seconds). Gs z (provisional): {z}",
  "scode.share.lineShort": "Tried the NORYTHIA symbol coding task.",
  "scode.share.lineShortWithZ": "NORYTHIA symbol coding task. Gs z (provisional): {z}",
  "scode.share.value":
    "Estimated IQ (reference only, English-speaking online sample): {iq} (about 95% interval {lo} to {hi}).",
  "scode.share.value.outside":
    "Estimated IQ (reference only, English-speaking online sample): {iq} (indicative interval {lo} to {hi}).",
  "scode.share.value.edge": "Estimated IQ (reference only, English-speaking online sample): {iq} ({edge}).",
  "scode.share.atOrAbove": "≥{value}",
  "scode.share.atOrBelow": "≤{value}",
  "scode.share.limits": "Symbol coding, online sample {ageMin}–{ageMax}.",
  "scode.share.notComparable": "Not comparable.",
  "scode.share.experimental": "Experimental ({ids}).",
  "scode.share.idSeparator": ", ",
  "scode.share.notes": "Flags: {notes}.",
  "scode.share.note.accuracy": "errors",
  "scode.share.note.interrupted": "pause",
  "scode.share.note.capped": "cap",
  "scode.share.note.pointer": "keypad",
  "scode.share.note.retake": "retake",
  "scode.share.noteSeparator": ", ",
  "scode.share.separator": " ",
  "scode.share.zDropped": "With the estimate included the text would be over the limit, so the Gs z value is left out.",

  "scode.details.z.heading": "About Gs z",
  "scode.details.z.body":
    "Gs z is the position of the number of correct answers in a table built from the cumulative share of people at each score in the reference population. No item-level model is used. It is a provisional value, not a standardized scale.",
  "scode.details.z.values": "Gs z: {z} (about 95% interval {lo} to {hi}). Correct answers: {count}.",
  "scode.details.z.values.outside": "Gs z: {z} (indicative interval {lo} to {hi}). Correct answers: {count}.",
  "scode.details.interval.body":
    "The interval takes {halfWidth} points on both sides of the number of correct answers, rounds to whole numbers, and reads both ends with the same table as the value. The number of points comes from a raw-score error transferred from another study's retest correlation and is assumed to be the same at every score.",
  "scode.details.accuracy":
    "Of {total} answers, {correct} were correct (the note appears when the share is below {threshold} or there are no answers). Pressing keys at random raises the count, so the interval of this result is shown as indicative.",
  "scode.details.interrupted":
    "The page was left or reloaded during the timed part {hidden} times, the clock was off {clock} times, and {quickSteps} answers came less than {minStep} ms after the previous one. The interval assumes a sitting without interruptions, so the interval of this result is shown as indicative.",
  "scode.details.capped":
    "The storage limit of {maxResponses} answers was reached. This is a storage limit, far above every score in the source data, so the count is not treated as an ordinary score and the interval is shown as indicative.",
  "scode.details.pointer":
    "{pointer} answers were given with the digit buttons on screen. The source study's input method was not recorded, and buttons can be slower than a keyboard, so the interval of this result is shown as indicative.",
  "scode.details.experimental.heading": "Why the task is experimental",
  "scode.details.experimental.body":
    "Of the conditions fixed before any value was computed, the task does not meet the following. The method and the conditions were not changed after the results were seen.",
  "scode.details.conditions.body":
    "This task is taken without supervision. Notes and other aids could be used in the source study and can be used here, and neither can detect them. The source study was also collected online without supervision. Whether the confirmation of working without help or tools was kept cannot be checked.",
  "scode.details.selfTimed":
    "Time was measured by this device's own clock and is not verified. The start and the deadline of the timed part are stored once, when it starts, and never changed. The count is recomputed from the answers stored in this browser; the stored data can be edited, so impossible values are caught, but plausible edits cannot be detected.",
  "scode.details.device":
    "Speed is the score, so the input method, the screen and the device change the value. The devices and input methods of the source study were not recorded. A device with a keyboard is recommended.",
  "scode.details.transfer":
    "The source study's symbols, input method and handling of errors were not recorded. NORYTHIA's {digits} symbols were made by its own generator; the source symbols are not used. Nobody has yet taken the task with NORYTHIA's symbols, key, input and handling of errors, so their effect on the score is unknown and is not in the interval.",
  "scode.details.norm.heading": "About the reference population",
  "scode.details.norm.body":
    "The reference is the first unsupervised sittings of {n} users of an online training service in the source data, aged {ageMin} to {ageMax}, with a median age of {ageMedian}; about {women} are women. It does not represent English-speaking adults in general, and it is not standardized.",
  "scode.details.notComparable":
    "The Estimated IQ (reference only, English-speaking online sample) is not comparable with the Estimated IQ (reference only, Japanese adults) or the Estimated IQ (reference only, US adults) of the figural reasoning tasks, the Estimated IQ (reference only, Polish young adults) of the symmetry span task, or the Estimated IQ (reference only, German-speaking online sample) of the mental rotation task: both the task and the reference differ.",
  "scode.details.band.heading": "Values by age band",
  "scode.details.band.body":
    "In this sample the scores fall steeply with age. If you pick an age band, the estimate read with that band's table is also shown. The interval uses the same number of points, read with the band's table. People differ less within one age band, so the interval is usually wider, but its width depends on the count and on where the band's table ends. The band you pick is used only on this screen; it is not stored and not put in the shared text.",
  "scode.details.band.label": "Age band (optional)",
  "scode.details.band.none": "Not specified",
  "scode.details.band.option": "{ageMin} to {ageMax}",
  "scode.details.band.notOffered": "Some age bands cannot be picked because their error is at least as large as the spread of their scores: {bands}.",
  "scode.details.band.rowHeading": "Estimated value relative to the English-speaking online sample aged {ageMin} to {ageMax} (reference only)",
  "scode.details.band.iq": "Estimated IQ (reference only, English-speaking online sample)",
  "scode.details.band.n": "Aged {ageMin} to {ageMax}, {n} people. Gs z is shown only against the whole sample.",
  "scode.details.band.lowPrecision":
    "The reliability of the raw score in this age band is {value}, below the condition's {threshold}, so the value is less precise.",
  "scode.details.band.bothOpen":
    "The Estimated IQ (reference only, English-speaking online sample) does not resolve to a single value with this age band's table and can only be shown as the end value {bound} (interval {bound} to {bound}): the number of correct answers lies beyond one end of the band's table, and both ends of the interval go beyond the same end.",

  "sources.vocab.heading": "How the vocabulary task is scored",
  "sources.vocab.intro":
    "How the vocabulary task's result, \"NORYTHIA Gc θ (provisional)\", and the estimate relative to its reference population are calculated. Every number comes from the settings currently loaded.",
  "vocab.section.task": "Task",
  "vocab.section.short": "Standard form",
  "vocab.section.scoring": "Scoring",
  "vocab.section.timeCounts": "Time limit",
  "vocab.section.model": "Response model",
  "vocab.section.estimation": "Ability estimation",
  "vocab.section.interval": "Interval",
  "vocab.section.conditions": "Administration conditions",
  "vocab.section.reference": "Item parameters",
  "vocab.section.status": "Pre-registered conditions",
  "vocab.section.norms": "How the estimate (reference only) is derived",
  "vocab.section.normsScale": "Scale and interval of the estimate",
  "vocab.section.limits": "Assumptions and limits",
  "vocab.method.task":
    "You choose, among {options} options, the word closest in meaning to an English target word. It is an English task for native speakers of English, and the words stay in English whatever the display language. The words, options and correct options are those of the second experiment of the WORDS study: {count} words in a fixed order, each with its options in a fixed order. A fixation cross of {fixationSeconds} seconds comes before each word. Practice has {practice} words; it is not scored or timed, and shows the closest word after each answer.",
  "vocab.method.short":
    "The Standard form was added after the pre-registration and is outside the method and conditions fixed before any value was computed. It gives the odd-numbered {shortCount} of the {count} words in the fixed order, in the same order, to keep the spread of difficulty. It uses the same item parameters, the summed-score EAP over the Standard form's words, and an exact table built from those words alone. With fewer words, the interval is wider than the Detailed form's.",
  "vocab.method.scoring":
    "Every answer moves on to the next word, and the test does not show right or wrong. The score is the number of words answered correctly; a word that times out counts as wrong.",
  "vocab.method.timeCounts":
    "Each word has a time limit of {deadlineSeconds} seconds, and the time left is shown from {countdownSeconds} seconds before the end. The limit is the source study's, and a word not answered within it counts as wrong. Response times themselves are not scored.",
  "vocab.method.model":
    "Responses are modelled with the 3PL (logistic) model, with the guessing value fixed at {guessing}, the chance of picking the correct option at random. Each word has its own discrimination and difficulty.",
  "vocab.method.estimation":
    "θ is estimated as the EAP (the posterior mean) of the number of words answered correctly, with a standard normal prior N(0,1), on a grid of {gridPoints} equally spaced points from θ = {gridMin} to {gridMax}. The prior pulls the EAP toward the mean, so it is corrected with a table of the mean EAP at each point from θ = {thetaMin} to {thetaMax}, computed from the exact distribution of the number correct; no simulation is used. Beyond the ends of the table the end value is shown with \"or below\" or \"or above\".",
  "vocab.method.interval":
    "The interval comes from the same table. At each point the middle 95% of the EAP's distribution is found; the interval collects the points whose range contains the EAP from your answers, with each end moved out to the next point. The about-95% property holds when the item parameters and the model are right and the test was taken without interruption.",
  "vocab.method.conditions":
    "This task is taken without supervision. A result that meets any of the following still shows every value, with the interval marked as indicative and a note. First, a share of timed-out words above {maxTimeoutShare}; second, a mean response time of the words answered in time below {minMeanRt} ms. Both are the figures of the source study's exclusion rules. Third, a word during which the page was left or reloaded, or the device clock read earlier than the time the word was shown; a word whose deadline passed while you were away is recorded as timed out. Fourth, a test started while this browser held a record of finishing this task within the last {retakeDays} days. Time is measured by this device's clock and is not verified. The use of a dictionary or other aids cannot be detected.",
  "vocab.method.reference":
    "The item parameters were re-estimated by NORYTHIA, with a method fixed before any value was computed, from the OSF data of the WORDS study by Chen and colleagues (two experiments, {n} people).",
  "vocab.method.status.missed":
    "Of the conditions fixed before any value was computed, these are not met: {missed}. The task is therefore shown as experimental. The method and the conditions were not changed after the results were seen.",
  "vocab.method.status.met": "Every condition fixed before any value was computed is met. The scale is not standardized.",
  "vocab.method.norms":
    "The Estimated IQ (reference only, UK online sample) expresses θ as a position in the distribution of the reference population. It is shown with the name of the reference population and with an interval.",
  "vocab.method.normsScale":
    "The conversion uses the θ distribution of the {normN} people of the reference population (mean {mean}, standard deviation {sd}) and expresses the position z as {iqMean} + {iqSd}z. The interval combines, on each side, the θ interval with the estimation error of the population's mean and standard deviation; the allowance is {allowance}. When an end of the θ interval is \"or below\" or \"or above\", so is the converted end. When z is at or below {zMin} or at or above {zMax}, that bound's value is shown with \"or below\" or \"or above\".",
  "vocab.method.limits":
    "The reference population is people aged {ageMin} to {ageMax} in the UK with British English as their first language, mostly women, tested online without supervision. It is not UK adults in general, nor English speakers in general, and with no allowance the interval does not cover that difference. It is not split by age. The first experiment was the sample used to choose the words, and including it in the estimation biases the fit toward looking good. The values of people whose first language is not English are not comparable with this reference. The value is not comparable with the estimates of the figural reasoning tasks, the symmetry span task, the mental rotation task or the symbol coding task.",
  "vocab.conditionName.A1": "fit of the correlations between words",
  "vocab.conditionName.A2": "fit of the distribution of the summed score",
  "vocab.conditionName.A3": "marginal reliability of the shown θ",
  "vocab.conditionName.A4": "bias of θ",
  "vocab.conditionName.separator": ", ",
  "vocab.condition.A1": "Fit of the correlations between words: p-value {value} (needed: at least {threshold})",
  "vocab.condition.A2": "Fit of the distribution of the summed score: p-value {value} (needed: at least {threshold})",
  "vocab.condition.A3": "Marginal reliability of the shown θ: {value} (needed: at least {threshold})",
  "vocab.condition.A4": "Largest bias of θ: {value} (needed: at most {threshold})",
  "vocab.condition.refits": "share of failed refits {share} (needed: at most {maxShare})",

  "vocab.top.what":
    "An English vocabulary task. You choose, among the options, the word closest in meaning to an English target word. Each word has a time limit.",
  "vocab.top.language": "An English vocabulary task for native speakers of English. The words are shown in English.",
  "vocab.top.begin": "Begin the vocabulary task",
  "vocab.top.length": "{version}: the test has {count} words and takes about {minutes} minutes including practice.",
  "vocab.top.experimental":
    "This task is experimental: it does not meet some of the conditions fixed before any value was computed. The result screen lists the conditions it does not meet.",
  "vocab.top.estimate":
    "Besides θ, the result shows the Estimated IQ (reference only, UK online sample) with an interval. It is not comparable with the estimates of the other tasks.",

  "vocab.start.title": "Before you begin the vocabulary task (Detailed form)",
  "vocab.start.titleShort": "Before you begin the vocabulary task",
  "vocab.start.notice.what":
    "An English target word appears. Among the {options} options below it, choose the word closest in meaning to the target word.",
  "vocab.start.notice.language":
    "It is an English task for native speakers of English, and the words stay in English whatever the display language. The values of people whose first language is not English are not comparable with the reference.",
  "vocab.start.notice.time":
    "After practice, the test has {count} words. Each word has a time limit of {deadlineSeconds} seconds, and the time left is shown from {countdownSeconds} seconds before the end. A word not answered in time counts as wrong.",
  "vocab.start.notice.duration": "It takes about {minutes} minutes including practice.",
  "vocab.start.notice.clock":
    "Once the test has started, a word's time keeps running if you leave or reload the page. If you leave while a word is shown, the result says so.",
  "vocab.start.consent.unaided": "I will work without a dictionary, translation, help from other people or tools such as AI",
  "vocab.start.begin": "Go to practice",

  "vocab.practice.title": "Practice",
  "vocab.practice.intro":
    "Before the test you practise {practice} words. Practice is not scored or timed. After each answer, the closest word is shown.",
  "vocab.practice.progress": "{current} / {total}",
  "vocab.practice.correct": "The word you chose is the closest in meaning.",
  "vocab.practice.wrong": "The word closest in meaning is {answer}.",
  "vocab.practice.next": "Next",

  "vocab.trial.instruction": "Choose the word closest in meaning to the target word.",
  "vocab.trial.options": "Options",
  "vocab.trial.hint": "Move between the options with Tab and choose with Enter or Space.",
  "vocab.trial.answer": "Closest in meaning",
  "vocab.trial.chosen": "Your choice",

  "vocab.test.heading": "Vocabulary task",
  "vocab.test.ready":
    "The test has {count} words. A fixation cross of {fixationSeconds} seconds comes before each word, and each word has a time limit of {deadlineSeconds} seconds. Once started, a word's time keeps running if you leave the page.",
  "vocab.test.begin": "Begin the test",
  "vocab.test.progress": "Word {current} of {count}",
  "vocab.test.timeLeft": "{seconds} seconds left",
  "vocab.test.fixation": "Fixation cross before the next word",

  "vocab.result.scoreLabel": "NORYTHIA Gc θ (provisional)",
  "vocab.result.note.timeouts": "Many words timed out, so the interval is shown as indicative.",
  "vocab.result.note.fast": "The answers came very quickly, so the interval is shown as indicative.",
  "vocab.result.note.interrupted":
    "The page was left while a word was shown, or the clock disagreed, so the interval is shown as indicative.",
  "vocab.result.count": "Words answered correctly: {score} of {count} ({timeouts} timed out)",
  "vocab.result.referenceNote":
    "θ is computed with item parameters that NORYTHIA re-estimated from the records of online sessions in the UK. The scale is not standardized.",
  "vocab.result.language": "This is an English task for native speakers of English. The values of people whose first language is not English are not comparable with the reference.",
  "vocab.result.selfTimed": "Time is measured by this device's clock and is not verified.",
  "vocab.result.norm.heading": "Estimates (reference only) relative to a UK online sample (ages {ageMin} to {ageMax})",
  "vocab.result.iq": "Estimated IQ (reference only, UK online sample)",
  "vocab.result.norm.limits":
    "The reference is {n} people aged {ageMin} to {ageMax} in the UK with British English as their first language, mostly women, tested online without supervision. This value is not comparable with the estimates of the other tasks.",
  "vocab.result.norm.note": "The values shown are estimates and are not guaranteed. They were not measured with an intelligence test.",
  "vocab.share.include": "Include the Estimated IQ (reference only, UK online sample)",
  "vocab.share.image.title": "Vocabulary task ({count} words)",
  "vocab.share.line": "I tried the NORYTHIA English vocabulary task ({count} words).",
  "vocab.share.lineWithTheta": "I tried the NORYTHIA English vocabulary task ({count} words). Gc θ (provisional): {theta}",
  "vocab.share.lineShort": "I tried the NORYTHIA English vocabulary task.",
  "vocab.share.lineShortWithTheta": "NORYTHIA vocabulary task. Gc θ (provisional): {theta}",
  "vocab.share.value":
    "Estimated IQ (reference only, UK online sample): {iq} (about 95% interval {lo} to {hi}).",
  "vocab.share.value.outside":
    "Estimated IQ (reference only, UK online sample): {iq} (indicative interval {lo} to {hi}).",
  "vocab.share.value.edge": "Estimated IQ (reference only, UK online sample): {iq} ({edge}).",
  "vocab.share.limits": "Vocabulary task reference: UK online sample, ages {ageMin} to {ageMax}, unsupervised.",
  "vocab.share.notComparable": "Not comparable with other tasks' estimates.",
  "vocab.share.experimental": "Experimental task.",
  "vocab.share.separator": " ",
  "vocab.share.thetaDropped": "With the estimate included the post would exceed the length limit, so the θ value was left out.",

  "vocab.details.theta.body":
    "θ is an estimate on the scale of the item parameters. The estimate (EAP) from the number of words answered correctly is corrected with an exactly computed table. θ itself is not a comparison with other people.",
  "vocab.details.interval.body":
    "The interval shows the uncertainty of the estimate. With few words, and only the number correct to go on, the interval is fairly wide, and at low values its lower end can go beyond the end of the table.",
  "vocab.details.timeouts":
    "{timeouts} of {count} words timed out (a note is added when the share is above {maxShare}). The source study excluded people with a share this high, so the interval of this result is shown as indicative.",
  "vocab.details.fast":
    "The mean response time of the words answered in time was {meanMs} ms (a note is added below {minMs} ms). The source study excluded people with a mean this short, so the interval of this result is shown as indicative.",
  "vocab.details.interrupted":
    "The page was left or reloaded {hidden} times while a word was shown, and the clock disagreed {clock} times. The table behind the interval assumes an uninterrupted test, so the interval of this result is shown as indicative.",
  "vocab.details.experimental.heading": "Why this task is experimental",
  "vocab.details.experimental.body":
    "These conditions fixed before any value was computed are not met. The method and the conditions were not changed after the results were seen.",
  "vocab.details.conditions.body":
    "This task is taken without supervision. A dictionary, translation or other aids could be used both in the source study and in NORYTHIA, and cannot be detected. The source study was also collected in unsupervised online sessions. Whether the confirmation of working without help or aids was kept cannot be checked.",
  "vocab.details.language":
    "This is an English task for native speakers of English. The reference is people with British English as their first language, and the values of people whose first language is not English are not comparable with it.",
  "vocab.details.selfTimed":
    "Time is measured by this device's clock and is not verified. The time each word was shown and its deadline are saved once when the word is shown and never change. Each word has a time limit of {deadlineSeconds} seconds. Saved data can be edited inside this browser, so impossible values can be found, but not every edit can be detected.",
  "vocab.details.norm.heading": "About the reference population",
  "vocab.details.norm.body":
    "The reference is the {n} people of the two experiments of the WORDS study, aged {ageMin} to {ageMax}, collected in online sessions in the UK, with British English as their first language. Most are women; it does not represent UK adults in general, and it is not standardized.",
  "vocab.details.notComparable":
    "The Estimated IQ (reference only, UK online sample) is not comparable with the Estimated IQ (reference only, Japanese adults) or the Estimated IQ (reference only, US adults) of the figural reasoning tasks, the Estimated IQ (reference only, Polish young adults) of the symmetry span task, the Estimated IQ (reference only, German-speaking online sample) of the mental rotation task, or the Estimated IQ (reference only, English-speaking online sample) of the symbol coding task: both the task and the reference differ.",

  "analytics.label": "Visit measurement",
  "analytics.ask":
    "May we measure your visit with Google Analytics? Your answers and results are not sent.",
  "analytics.ask.optional":
    "May we measure your visit with Google Analytics? Your answers and results are not sent to Google Analytics.",
  "analytics.more": "Details",
  "analytics.allow": "Allow",
  "analytics.deny": "Don't allow",
  "analytics.stop": "Stop measuring",
  "analytics.state.on": "Measurement is allowed at the moment.",
  "analytics.state.off": "Nothing is being measured at the moment.",

  "privacy.title": "Privacy and terms",
  "privacy.local.heading": "Where processing happens",
  "privacy.local.body": "Your answers and results are processed in your browser and are never sent to any server.",
  "privacy.local.body.optional":
    "Scoring and estimation run in your browser. Your answers are sent to a store only if you choose \"Contribute my answers to improve the items\".",
  "privacy.storage.heading": "What is stored",
  "privacy.storage.body":
    "Unfinished progress, a finished result, your language setting, whether you allow visit measurement and the completion date record are stored in this browser's localStorage. Progress expires {sessionHours} hours after its last update and a result {resultDays} days after the test ends; expired data is removed the next time you open this site. While you take the tasks in a row, that record (when it began and which tasks were taken) is stored too, for the same period as progress, counted from when you last began or finished a task. Once all are finished, the record and the results stay together for the same period as a result.",
  "privacy.storage.retake":
    "The completion date record is there to recognise repeats. It keeps only the date (UTC) and the version of the last finished test, with no answers or results. It expires at the first UTC midnight after {retakeDays} days have passed since that date, and is removed the next time you open this site. Finishing another test within that period replaces it with the new date. Discarding an unfinished test on the top page keeps the record; the delete button below removes it.",
  "privacy.logs.heading": "Access logs",
  "privacy.logs.body":
    "This site is served by Firebase Hosting. The hosting provider receives ordinary access logs, such as your IP address.",
  "privacy.analytics.heading": "Visit measurement",
  "privacy.analytics.body":
    "Only if you allow it, Google Analytics (through Google Tag Manager) measures the pages you open, actions such as link clicks and scrolling, when you visit, the site you came from, your type of browser and device, and your approximate region. We use this to improve the site. The measurements are sent to Google, which also receives your IP address. Nothing is sent to Google until you allow it.",
  "privacy.analytics.never":
    "Your answers, your results such as the estimates, and the text and image you share are not included. That a task page or a result page was opened is recorded as a page.",
  "privacy.analytics.cookies":
    "If you allow it, cookies whose names begin with _ga are saved for up to two years to recognise visits from the same browser. Stopping the measurement, or deleting the saved data, stops it and removes these cookies. Use for advertising is set to denied.",
  "privacy.analytics.google": "How Google uses this information (Google's site)",
  "privacy.terms.heading": "Terms",
  "privacy.terms.body":
    "The result is a provisional guide. It is not intended for decisions about admission, hiring or personnel.",
  "privacy.delete.heading": "Delete saved data",
  "privacy.delete.body": "This removes all NORYTHIA data saved in this browser.",

  // Contributing answers (#11): shown only where they can be contributed.
  "contribute.offer.label": "(Optional) Contribute my answers to improve the items",
  "contribute.offer.body":
    "We receive your answers, the time each took, your age group and the like. We do not ask for your name or contact details. {count} unscored items are added at the end. You can delete your answers later.",
  "contribute.offer.more": "Details",
  "contribute.info.sent":
    "Sent: the items shown, your answers, the time each took, how often you left the page, the version of the items and the number that decided which were shown, the month, the kind of device (phone, tablet or computer), the display language, and the age group, sex and education you give. If you go on from the simple mode to the normal mode, your answers to the remaining tasks are sent too.",
  "contribute.info.notSent":
    "Not sent: your name, contact details, date of birth, device model, estimated values and the analytics number. Nothing is sent when, in the figural task, many answers were too fast or missing or one position was chosen again and again, or when it was a repeat.",
  "contribute.info.use":
    "Use: only to study how hard the items are, how stable results are, whether the items are fair, and how the tasks relate. One person's answers are never published; only combined figures are.",
  "contribute.info.store":
    "Store: Google's Firebase, in Tokyo. As with any connection, Google receives your IP address. The store records the time of receipt by itself.",
  "contribute.info.keep": "Period: one person's answers are kept for {years} years after they are received, then deleted within one month. Combined figures computed before then stay.",
  "contribute.info.delete":
    "Deletion: the number shown after sending deletes your answers at any time. In this browser, a button on the privacy page does so. Without the number we cannot tell which answers are yours, so they cannot be deleted.",
  "contribute.about.title": "About you",
  "contribute.about.body": "We use this to check whether the items are fair to everyone. You can choose \"Prefer not to say\" for each.",
  "contribute.about.choose": "Please choose",
  "contribute.about.none": "Prefer not to say",
  "contribute.about.age": "Age",
  "contribute.about.age.option": "{lo}–{hi}",
  "contribute.about.age.last": "70 or older",
  "contribute.about.sex": "Sex",
  "contribute.about.sex.female": "Female",
  "contribute.about.sex.male": "Male",
  "contribute.about.sex.other": "Other",
  "contribute.about.education": "Last school you finished (or attend now)",
  "contribute.about.education.school": "High school or below",
  "contribute.about.education.college": "Vocational school or two-year college",
  "contribute.about.education.university": "University or graduate school",
  "contribute.extra.title": "Extra items",
  "contribute.extra.body":
    "These are new items we plan to use later: {count} items, {minutes} minutes at most. They do not count toward your result. You can stop and go to your result at any time.",
  "contribute.extra.begin": "Answer them",
  "contribute.extra.leave": "Go to my result",
  "contribute.extra.progress": "Extra item {current} of {max}",
  "contribute.result.heading": "Your contribution",
  "contribute.result.sending": "Sending your answers.",
  "contribute.result.sent": "Your answers were received. Thank you for contributing.",
  "contribute.result.failed": "Your answers could not be sent. Your result is not affected.",
  "contribute.result.retry": "Send again",
  "contribute.result.excluded":
    "Your answers were not sent this time. By rule, we do not study a sitting with many answers that were too fast or missing, with one position chosen again and again, or that was a repeat. Your result is not affected.",
  "contribute.result.kept": "The answers you sent after the simple mode are still in the store. You can delete them with the button below.",
  "contribute.number.label": "Number that deletes your answers:",
  "contribute.number.note": "You need it to delete them from another device, or after deleting the data saved in this browser. Write it down if you may want to.",
  "contribute.delete": "Delete my contributed answers",
  "contribute.delete.title": "Delete your contributed answers?",
  "contribute.delete.body": "This removes these answers from the store. Combined figures already computed do not change. This cannot be undone.",
  "contribute.delete.done": "Your contributed answers were deleted.",
  "contribute.delete.missing": "The store has no answers with this number.",
  "contribute.delete.failed": "The answers could not be deleted. Please check your connection and try again.",
  "contribute.privacy.heading": "Contributing answers",
  "contribute.privacy.body":
    "Only if you choose it before starting, your answers are sent after you finish. If you go on from the simple mode to the normal mode, they are replaced by ones that include the remaining tasks. Without it, what you take and your result stay the same. It is separate from allowing visit measurement. This browser keeps your choice, your answers to the extra items and the numbers that delete what was sent.",
  "contribute.privacy.input": "Delete by number",

  "notFound.title": "Page not found",
  "notFound.body": "The page you are looking for does not exist or may have moved.",
  "localeOnly.title": "This page is not offered in English",
  "localeOnly.body": "This page is offered in another display language only. Switch the display language to open it.",

  "loadError.title": "The data could not be loaded",
  "loadError.body": "The item data could not be loaded. Please check your connection and reload the page.",
  "loadError.retry": "Reload",

  "screenError.title": "This screen could not be loaded",
  "screenError.body":
    "The screen for this task could not be loaded. Please check your connection and reload the page. This can also happen just after the site is updated. Your saved progress and results are not deleted.",
  "screenError.top": "Back to the top page",
};
