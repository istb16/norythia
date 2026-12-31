# NORYTHIA

[日本語](./README.ja.md)

NORYTHIA is a cognitive measurement service for adults that measures fluid reasoning (Gf) with figural matrix tasks, where you find the rules behind a set of shapes. Scoring runs in your browser, and your answers are sent only if you choose to contribute them.

**Website: [https://norythia.tk3.biz](https://norythia.tk3.biz)**

No sign-up is required. Open the site in a browser and start the test right after a couple of practice items (the Detailed form takes about 20 to 35 minutes; the Standard form, its first part, takes about 10 to 15 minutes). Results are shown as a score with an interval, together with an explanation of what it means and where its limits are. The references and how the score is calculated are on the site's "[References and method](https://norythia.tk3.biz/sources)" page.

## Current position, limits, and goal

- **Now**: The result is shown as θ with an interval, together with an Estimated IQ (reference only), which is always shown with the name of its reference population (US adults by default in English and Japanese adults in Japanese; the result details can switch between them). Each value comes with an interval and a link to how it is calculated (the result details and `/sources`). In Japanese with the Japanese reference, an estimated deviation score is also shown in the same way.
- **Limits**: The scale has not been standardized and has not been validated. Item parameters are approximate values from a calibration with US adults recruited online, applied to NORYTHIA's own drawings, and their equivalence has not been verified; five units that drifted in a public validation sample were re-estimated from responses to the original pictures, which does not verify equivalence either. The estimates chain public data together, include allowances that are unvalidated judgements, are not values measured by an intelligence test, and are not guaranteed. For these reasons, this service is not an IQ test; the way of taking every task with a combined estimate is named the "Estimated IQ Test" because it shows values estimated from public data (owner's decision, #18).
- **Goal**: We keep improving the accuracy of the Estimated IQ (reference only, Japanese adults) and of the estimated deviation score shown in Japanese, and aim to become an IQ test (#18). This cannot be guaranteed. Improvements come only from public data and automated processing; no data is entered by people. The criteria for the name are in [`docs/design/iq-readiness.md`](./docs/design/iq-readiness.md).
- **Unchanged**: It is not intended for medical or clinical use, and it does not provide a diagnosis. The estimates are not clinical, diagnostic or certified values. A result is a rough guide from a single measurement; it says nothing about a person's worth, and it does not rank people. Results are never sent, and answers only if you choose it.

Evidence so far: an interim technical report ([`docs/reference/technical-report.md`](./docs/reference/technical-report.md), in Japanese) judges every criterion for the name against the evidence available today. None of the criteria that need human responses is met. Reliability is model-based, from simulation; there is no human data from NORYTHIA's own drawings, no retest, no factor analysis, no fairness analysis and no Japanese norm sample.

## Features

- A bank of 128 figural matrix items (64 structures × 2 kinds of wrong options) built from the calibrated item structures of the MIT-licensed MaRs-IB dataset and drawn by NORYTHIA's own renderer (4 options, 30 seconds each), plus 2 practice items
- Adaptive item selection of fixed length: each item is chosen from the answers so far (one of the 5 most informative items at the current estimate, at random), so different people see different items; the Detailed form has 64 items, one from each structure
- A Standard form: the first 24 items chosen by the same rule, with a wider interval; while its result is kept, you can continue with the remaining 40 items, chosen by the same rule, to get the Detailed result
- EAP estimation with 3PL item response theory, computed in the browser, then corrected for its pull toward the mean with a simulated table for each version
- Results shown as "NORYTHIA Gf θ (provisional)" (the corrected θ) with an about 95% interval built from the same tables, which can be lopsided or open-ended, and a statement about the reference group behind the item parameters; a continued result or one with a timed-out item gets an "indicative interval" instead, and the details page also shows the EAP before correction
- An Estimated IQ (reference only), always shown with the name of its reference population and an interval (US adults by default in English, Japanese adults in Japanese, switchable on the details page), an estimated deviation score in Japanese with the Japanese reference, an optional age group that is never stored or sent, and the method and assumptions on the details page and `/sources`
- Conditions for unsupervised testing: a pledge to work without help or tools before starting, advice to use a larger screen, and a note on the result (with an indicative interval) for many very fast answers, many timeouts, a long run of one screen position, or a repeat in the same browser; these checks run only in the browser and are advisory ([`docs/design/administration-conditions.md`](./docs/design/administration-conditions.md))
- An experimental symmetry span task (working memory, Gwm) as a separate test: remember the positions of squares on a grid in order while judging whether black-and-white patterns are symmetrical. Its parameters were re-estimated by NORYTHIA from a public online dataset of Polish adult volunteers; it is shown as experimental because two of the conditions fixed before estimation are not met. The result is "NORYTHIA Gwm θ (provisional)" and an Estimated IQ (reference only, Polish young adults), each with an interval; neither is comparable to the figural results. An interrupted trial restarts with new content and the interval becomes indicative
- An experimental mental rotation task (visual processing, Gv) as a third test: pick the turned copies of a figure of joined cubes and tell them apart from its mirror image, in four timed parts where only what is answered in time counts. The figures are NORYTHIA's own and nobody has answered them yet, so the interval includes a margin for differences between figures; the parameters were re-estimated by NORYTHIA from a public dataset of an online study in German-speaking countries, and it is shown as experimental because two of the conditions fixed before estimation are not met. The result is "NORYTHIA Gv θ (provisional)" and an Estimated IQ (reference only, German-speaking online sample), each with an interval; neither is comparable to the other tests. Time is measured by the device's own clock; leaving the page, clock problems or answers in very quick succession make the interval indicative, and screen size, input and device speed can change the value
- An experimental symbol coding task (processing speed, Gs) as a fourth test: with a key of nine digits and NORYTHIA's own symbols on screen, type the digit of each symbol shown, for 90 seconds; the number of correct answers is the score. There is no item model: the count is read in a table built from the cumulative share of people at each score in a public online dataset of English-speaking adults, with an error transferred from a published retest correlation, and it is shown as experimental because two of the conditions fixed before computing are not met. The result is "NORYTHIA Gs z (provisional)" and an Estimated IQ (reference only, English-speaking online sample), each with an interval; the details page can also show the value for an age band, which is never stored or shared. Neither is comparable to the other tests. A low share of correct answers, leaving the page, clock problems, answers in very quick succession, the storage limit or the on-screen keypad make the interval indicative, and input method, screen and device can change the value
- An experimental English vocabulary task (crystallized ability, Gc) as a fifth test: for each of 30 words, choose the one of four options closest in meaning within a time limit; the number correct gives θ through a 3PL model with fixed guessing that NORYTHIA re-estimated from the public WORDS data (UK online sample). It is shown as experimental because three of the conditions fixed before computing are not met. The result is "NORYTHIA Gc θ (provisional)" and an Estimated IQ (reference only, UK online sample), each with an interval, not comparable to the other tests. As an English task for native speakers of English, it is shown in the English display only
- The top page offers two modes under the name above. Simple mode (`/simple`) takes the figural task's Standard form alone (24 items, about 8 minutes) and shows its estimate; from there Normal mode can be taken up with the other tasks only
- Normal mode (`/combined`): every task shown in the display language, each in its Standard form (the symbol coding task as it is), in a row, with the two checks asked once before the first task and each task leading straight to the next; about 35 minutes in English and 30 in Japanese, where the English vocabulary task is not shown. Each task's start page keeps to the essentials, with the full notes folded. The result shows the composite with its interval, and, folded, each task's value and the way to its details and its Detailed form. The post text gives the value alone, and adds the interval once a task was taken in its Detailed form. The composite rests on stated assumptions about the reference populations and the tasks (`public/data/composite/`), so it is an approximate value and never counts toward the naming criteria; the names of the reference populations, the assumptions and the limits are one step away on the same page
- An explanation of what each task measures (`/guide`), and a page for taking each task on its own in its Detailed or Standard form (`/tasks`)
- A references and method page (`/sources`)
- A link for posting to X (the text is editable; including the score is optional and off by default)
- Pause and resume (localStorage: progress is deleted after 24 hours, results after 30 days), and deletion of saved data (on the privacy page, below a result, and on the screen shown when the data cannot be loaded)
- Japanese / English (the first visit follows the browser language)
- Dark mode following the device setting (the task figures are always drawn on the same white sheet)
- Fully operable by keyboard (number keys to choose, Enter to confirm)
- Works on smartphones

## Quick start

Requires Node 26 or later. Run the commands from the repository root.

```bash
npm ci          # install dependencies
npm run dev     # start the development server
npm test        # unit tests
npm run build   # production build (dist/)
npm run check:build  # check the built chunks: sizes and what loads on demand
```

The tech stack, all commands, tests, item data generation and other development details are in [`docs/development/guide.md`](./docs/development/guide.md).

## Documentation

The documents under `docs/` are written in Japanese.

| Document | Contents |
|---|---|
| [`docs/README.md`](./docs/README.md) | Index of the documents, folder layout (`design/`, `development/`, `reference/`) and glossary |
| [`docs/development/guide.md`](./docs/development/guide.md) | Tech stack, layout, commands, tests, item data generation |
| [`docs/development/deployment.md`](./docs/development/deployment.md) | Deployment settings, site URL, pinned actions, header checks |
| [`docs/design/brand-design.md`](./docs/design/brand-design.md) | Brand, colors, copy and wording rules |
| [`docs/design/iq-readiness.md`](./docs/design/iq-readiness.md) | Acceptance criteria for the name, interim targets, standardization criteria |
| [`docs/design/administration-conditions.md`](./docs/design/administration-conditions.md) | Conditions for unsupervised testing, answering-pattern and retake notes, the completion date record |
| [`docs/design/implementation-design.md`](./docs/design/implementation-design.md) | Architecture, data formats, measurement specification, privacy |
| [`docs/reference/research-notes.md`](./docs/reference/research-notes.md) | References, research background, calibration plans |
| [`docs/reference/technical-report.md`](./docs/reference/technical-report.md) | Interim technical report: every criterion for the name judged against public-data and simulation evidence |
| [`AGENTS.md`](./AGENTS.md) | Working rules for this repository, including the release process |
| [`CHANGELOG.md`](./CHANGELOG.md) | Change history |

## Privacy

- Visits (the pages opened and what is pressed) are measured with Google Analytics only if you allow it. Answers and results are not included.
- Answers and results are stored in the browser's localStorage. Results are never sent. Progress expires after 24 hours and results after 30 days.
- If you choose it before starting, your answers, the time each took, the kind of device and the age group, sex and education you give are kept for two years in Google's Firebase (Tokyo) to improve the items, then deleted within one month. No name or contact details are asked for. The number shown after sending deletes them at any time.
- To note retakes, the browser also keeps a completion date record: the UTC date and version of the last finished test, with no answers or results. It is removed after 90 days (at the first UTC midnight once 90 days have passed), or at once with the delete button.
- Expired data is deleted when the site is opened.
- The hosting provider receives ordinary access logs, including IP addresses.

## License

- **Code and documents**: [MIT License](./LICENSE).
- **External data**: External data used to prepare the measurement is kept under its original license in [`docs/reference/datasets/`](./docs/reference/datasets/README.md). The source, copyright notice and license of each dataset are in its `NOTICE.md`. No external item images are used; all figures are drawn by NORYTHIA's own renderer.
- **Name and logo**: The name "NORYTHIA" and its logos (`public/logo.svg`, `public/logo-mark.svg`, `public/favicon.svg`) are not covered by the license above. You are free to reuse the code, but you may not distribute or publish a service under this name or logo in a way that could be mistaken for NORYTHIA itself.
