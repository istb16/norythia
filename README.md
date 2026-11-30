# NORYTHIA

[日本語](./README.ja.md)

NORYTHIA is a cognitive measurement service for adults that measures fluid reasoning (Gf) with figural matrix tasks, where you find the rules behind a set of shapes. Your answers and results are processed in your browser and are never sent to a server.

**Website: [https://norythia.tk3.biz](https://norythia.tk3.biz)**

No sign-up is required. Open the site in a browser and start the test right after a couple of practice items (it takes about 20 to 35 minutes). Results are shown as a score with an interval, together with an explanation of what it means and where its limits are. The references and how the score is calculated are on the site's "[References and method](https://norythia.tk3.biz/sources)" page.

## What this service does not claim

- This service is not an IQ test.
- Next to θ, it shows only an estimated IQ (reference value) and an estimated deviation score (reference value) relative to Japanese adults, each with an interval and a link to how it is calculated. They are estimates combined from public data, not values measured by an intelligence test, and they are not guaranteed.
- It is not intended for medical or clinical use, and it does not provide a diagnosis. The estimates are not clinical, diagnostic or certified values.
- Item parameters are approximate values from a calibration with US adults recruited online, applied to NORYTHIA's own drawings. Their equivalence has not been verified and the scale has not been standardized. Percentiles are not shown.
- A result is a rough guide from a single measurement. It says nothing about a person's worth, and it does not rank people.

## Features

- 64 figural matrix items built from the calibrated item structures of the MIT-licensed MaRs-IB dataset and drawn by NORYTHIA's own renderer (4 options, 30 seconds each), plus 2 practice items
- A fixed form: everyone answers all 64 items, in an order set when each session starts
- EAP estimation with 3PL item response theory, computed in the browser
- Results shown as "NORYTHIA Gf θ (provisional)" with an approximately 95% interval and a statement about the reference group behind the item parameters
- An estimated IQ (reference value) and an estimated deviation score (reference value) relative to Japanese adults aged 16 to 65, with approximately 95% intervals, an optional age group that is never stored or sent, and the method and assumptions on the details page and `/sources`
- A references and method page (`/sources`)
- A link for posting to X (the text is editable; including the score is optional and off by default)
- Pause and resume (localStorage: progress is deleted after 24 hours, results after 1 hour), and deletion of saved data
- Japanese / English (the first visit follows the browser language)
- Dark mode following the device setting (the task figures are always drawn on the same white sheet)
- Fully operable by keyboard (number keys to choose, Enter to confirm)
- Works on smartphones

## Quick start

Requires Node 24 or later. Run the commands from the repository root.

```bash
npm ci          # install dependencies
npm run dev     # start the development server
npm test        # unit tests
npm run build   # production build (dist/)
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
| [`docs/design/implementation-design.md`](./docs/design/implementation-design.md) | Architecture, data formats, measurement specification, privacy |
| [`docs/reference/research-notes.md`](./docs/reference/research-notes.md) | References, research background, calibration plans |
| [`AGENTS.md`](./AGENTS.md) | Working rules for this repository, including the release process |
| [`CHANGELOG.md`](./CHANGELOG.md) | Change history |

## Privacy

- Answers and results are stored only in the browser's localStorage and are never sent. Progress expires after 24 hours and results after 1 hour.
- Expired data is deleted when the site is opened.
- The hosting provider receives ordinary access logs, including IP addresses.

## License

- **Code and documents**: [MIT License](./LICENSE).
- **External data**: External data used to prepare the measurement is kept under its original license in [`docs/reference/datasets/`](./docs/reference/datasets/README.md). The source, copyright notice and license of each dataset are in its `NOTICE.md`. No external item images are used; all figures are drawn by NORYTHIA's own renderer.
- **Name and logo**: The name "NORYTHIA" and its logos (`public/logo.svg`, `public/logo-mark.svg`, `public/favicon.svg`) are not covered by the license above. You are free to reuse the code, but you may not distribute or publish a service under this name or logo in a way that could be mistaken for NORYTHIA itself.
