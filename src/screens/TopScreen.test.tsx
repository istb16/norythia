// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { RESULT_TTL_MS, SESSION_TTL_MS } from "../config.ts";
import { correctEstimate } from "../core/irt/correction.ts";
import { estimateNormed } from "../core/norms/norms.ts";
import { formLength, maxFormMinutes } from "../core/session/engine.ts";
import { formatTheta } from "./format.ts";
import { SAMPLE_EAP } from "./top/examples.ts";
import type { LoadedData } from "../core/data/load.ts";
import { extendSession } from "../core/session/engine.ts";
import type { Norms, ReferenceId } from "../core/data/schemas.ts";
import { normsFixture, normsFixtureWith } from "../core/norms/testing.ts";
import { findCatalogViolations, findShortFormsWithoutNaming, REFERENCE_NAMES } from "../i18n/claims.ts";
import { format, type Locale } from "../i18n/index.ts";
import { en } from "../i18n/messages/en.ts";
import { ja } from "../i18n/messages/ja.ts";
import { useAppState } from "./AppState.tsx";
import { TopScreen } from "./TopScreen.tsx";
import { HISTORY_KEY, SESSION_KEY, recordCompletion, utcDay } from "../core/session/storage.ts";
import { MATRIX_ONLY, finishedSession, renderScreen, savedSession, shippedData } from "./testing.tsx";

// The guide and end entry load on demand and then render at once. Load them
// first, so every test sees them whatever ran before it.
beforeAll(async () => {
  renderScreen(<TopScreen />);
  await waitFor(() => expect(document.querySelector("[data-top-end]")).not.toBeNull());
  cleanup();
});
beforeEach(() => localStorage.clear());

/** The page without the guide and the end entry, which repeat the entry's text and links. */
function entryPart(container: HTMLElement): HTMLElement {
  const copy = container.cloneNode(true) as HTMLElement;
  for (const el of copy.querySelectorAll("[data-top-guide], [data-top-end]")) el.remove();
  return copy;
}

/** The one element of `found` outside the end entry. */
function inEntry(found: HTMLElement[]): HTMLElement {
  // The end entry and the modes (#18) repeat the figural task's starts.
  // Other tasks' cards have short forms too (#18): only the figural task's card counts here.
  const own = found.filter((el) => el.closest("[data-top-end], [data-top-mode]") === null && (el.closest("[data-test-card]")?.getAttribute("data-test-card") ?? "matrix") === "matrix");
  expect(own).toHaveLength(1);
  return own[0] as HTMLElement;
}
afterEach(cleanup);

const CATALOG = { ja, en } as const;

function withNorms(norms: Norms | null): LoadedData {
  const data = shippedData();
  return { ...data, scale: { ...data.scale, norms } };
}

function noteText(locale: Locale, norms: Norms | null): string | null {
  const { container } = renderScreen(<TopScreen />, { path: "/", data: withNorms(norms), locale });
  const text = container.querySelector("[data-norm-note]")?.textContent ?? null;
  cleanup();
  return text;
}

describe("TopScreen entries", () => {
  it("offers both versions with counts and minutes from the data", () => {
    renderScreen(<TopScreen />, { path: "/" });
    const standard = inEntry(screen.getAllByRole("link", { name: en["top.start"] }));
    const short = inEntry(screen.getAllByRole("link", { name: en["top.startShort"] }));
    expect(standard.getAttribute("href")).toBe("/start");
    expect(short.getAttribute("href")).toBe("/start/short");
    const note = (link: HTMLElement) =>
      document.getElementById(link.getAttribute("aria-describedby") ?? "")?.textContent ?? null;
    expect(note(standard)).toBe("Standard: 64 items, at most 32 minutes of answering");
    expect(note(short)).toBe("Short: 24 items, at most 12 minutes of answering");
    expect(screen.getByText(en["top.form.compare"])).toBeTruthy();
  });

  it("follows a modified shortItems", () => {
    const data = shippedData();
    const two = { ...data, model: { ...data.model, cat: { ...data.model.cat, shortItems: 16 } } };
    renderScreen(<TopScreen />, { path: "/", data: two, locale: "ja" });
    expect(inEntry(screen.getAllByText("短縮版: 全 16 問、回答時間は最大 8 分"))).toBeTruthy();
    expect(inEntry(screen.getAllByText("通常版: 全 64 問、回答時間は最大 32 分"))).toBeTruthy();
  });

  it("shows the expired-result notice when the flag is set", () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 1, 12) });
    try {
      const data = shippedData();
      const short = finishedSession(data, 5, "short");
      renderScreen(
        <>
          <ExtendButton />
          <TopScreen />
        </>,
        { path: "/", data, session: short },
      );
      expect(screen.queryByText(en["notice.resultExpired"])).toBeNull();
      vi.setSystemTime(short.updatedAt + RESULT_TTL_MS);
      fireEvent.click(screen.getByRole("button", { name: "Extend" }));
      expect(screen.getByRole("status").textContent).toBe(en["notice.resultExpired"]);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("TopScreen discard", () => {
  it("removes the unfinished session and keeps the completion date record", () => {
    const data = shippedData();
    const session = savedSession(data);
    recordCompletion(utcDay(Date.now()), "short", Date.now());
    const record = localStorage.getItem(HISTORY_KEY);
    expect(record).not.toBeNull();
    // The one-test layout, where the discard button stands alone.
    renderScreen(<TopScreen />, { path: "/", data, session, tests: MATRIX_ONLY });
    expect(screen.getByText(en["top.resume.body"])).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: en["top.resume.discard"] }));
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(localStorage.getItem(HISTORY_KEY)).toBe(record);
    expect(screen.queryByText(en["top.resume.body"])).toBeNull();
  });
});

describe("TopScreen privacy statement", () => {
  it("states once above the guide that nothing is sent to a server, with no retention or delete copy", () => {
    const data = shippedData();
    for (const session of [null, finishedSession(data)]) {
      const label = session ? "finished" : "none";
      const { container } = renderScreen(<TopScreen />, { path: "/", data, session });
      expect(screen.getAllByText(en["top.intro"]), label).toHaveLength(1);
      // The guide's privacy section says where data goes and for how long; it has its own tests.
      const entry = entryPart(container);
      expect(entry.textContent?.match(/server/g), label).toHaveLength(1);
      expect(entry.textContent, label).not.toMatch(/delete|24 hours|1 hour|shared device/i);
      expect(screen.queryByRole("button", { name: en["common.deleteData"] }), label).toBeNull();
      cleanup();
      localStorage.clear();

      const ja = renderScreen(<TopScreen />, { path: "/", data, session, locale: "ja" });
      expect(entryPart(ja.container).textContent?.match(/サーバー/g), label).toHaveLength(1);
      cleanup();
      localStorage.clear();
    }
  });
});

/** Continues the session, as the result screen's button does. */
function ExtendButton() {
  const { data, session, commitSession } = useAppState();
  return (
    <button type="button" onClick={() => session && commitSession(extendSession(session, data, Date.now()))}>
      Extend
    </button>
  );
}

describe("TopScreen norm note", () => {
  it("is shown with a link to /sources when the scale has norms", () => {
    const { container } = renderScreen(<TopScreen />, { path: "/", data: withNorms(normsFixture()) });
    const note = container.querySelector("[data-norm-note]");
    expect(note?.textContent).toContain(en["norm.top.note"]);
    expect(screen.getByRole("link", { name: en["norm.top.link"] }).getAttribute("href")).toBe("/sources");
  });

  it("note", () => {
    const cases: readonly [Locale, readonly ReferenceId[], ReferenceId][] = [
      ["ja", ["jp", "us"], "jp"],
      ["en", ["jp", "us"], "us"],
      ["ja", ["us"], "us"],
      ["en", ["jp"], "jp"],
      ["ja", ["jp"], "jp"],
    ];
    for (const [locale, ids, expected] of cases) {
      const label = `${locale} ${ids.join("+")}`;
      const catalog = CATALOG[locale];
      const name = REFERENCE_NAMES[locale][expected];
      const text = noteText(locale, normsFixtureWith(ids)) ?? "";
      expect(text, label).toContain(catalog["norm.top.note"]);
      // The default reference of the display language is named.
      expect(text, label).toContain(format(catalog["norm.top.default"], { reference: name }));
      // The switch sentence only with two references.
      expect(text.includes(catalog["norm.top.switch"]), label).toBe(ids.length > 1);
      // The deviation sentence only in ja with the Japanese reference.
      const deviation = format(catalog["norm.top.deviation"], { reference: name });
      expect(text.includes(deviation), label).toBe(locale === "ja" && expected === "jp");
      expect(text, label).not.toMatch(/\{\w+\}/);
      if (!(locale === "ja" && expected === "jp")) expect(text, label).not.toMatch(/偏差値|deviation score/);
    }
  });

  it("note joins the sentences in order with the catalog separator", () => {
    const cases: readonly [Locale, readonly ReferenceId[], string][] = [
      [
        "ja",
        ["jp", "us"],
        ja["norm.top.note"] +
          format(ja["norm.top.default"], { reference: REFERENCE_NAMES.ja.jp }) +
          ja["norm.top.switch"] +
          format(ja["norm.top.deviation"], { reference: REFERENCE_NAMES.ja.jp }) +
          ja["norm.top.link"],
      ],
      [
        "en",
        ["jp", "us"],
        [
          en["norm.top.note"],
          format(en["norm.top.default"], { reference: REFERENCE_NAMES.en.us }),
          en["norm.top.switch"],
          en["norm.top.link"],
        ].join(" "),
      ],
      [
        "en",
        ["jp"],
        [
          en["norm.top.note"],
          format(en["norm.top.default"], { reference: REFERENCE_NAMES.en.jp }),
          en["norm.top.link"],
        ].join(" "),
      ],
    ];
    for (const [locale, ids, expected] of cases) {
      const text = noteText(locale, normsFixtureWith(ids));
      expect(text, `${locale} ${ids.join("+")}`).toBe(expected);
      // The combined paragraph passes the wording check of a general estimate text.
      expect(findCatalogViolations([["norm.top.note", text ?? ""]]), locale).toEqual([]);
      expect(findShortFormsWithoutNaming(text ?? ""), locale).toEqual([]);
    }
  });

  it("is absent when the scale has no norms", () => {
    for (const locale of ["ja", "en"] as const) {
      expect(noteText(locale, null)).toBeNull();
    }
    renderScreen(<TopScreen />, { path: "/", data: withNorms(null) });
    expect(screen.queryByText(en["norm.top.link"])).toBeNull();
  });
});

describe("TopScreen hero and guide (#19)", () => {
  /** The guide, once its chunk has loaded. */
  async function guide(): Promise<HTMLElement> {
    return (await screen.findByRole("heading", { level: 2, name: en["guide.abilities.heading"] })).closest("[data-top-guide]") as HTMLElement;
  }

  it("names how many tasks there are and which, from the registry", () => {
    const five = renderScreen(<TopScreen />, { path: "/" });
    const points = five.container.querySelector("[data-top-points]");
    expect(points?.textContent).toContain(format(en["top.point.tests"], { count: 5 }));
    for (const name of [en["test.matrix.name"], en["test.symmetrySpan.name"], en["test.mentalRotation.name"], en["test.symbolCoding.name"], en["test.vocabulary.name"]]) {
      expect(points?.textContent).toContain(name);
    }
    expect(points?.querySelectorAll("li")).toHaveLength(3);
    cleanup();

    const one = renderScreen(<TopScreen />, { path: "/", tests: MATRIX_ONLY, locale: "ja" });
    const jaPoints = one.container.querySelector("[data-top-points]")?.textContent ?? "";
    expect(jaPoints).toContain(format(ja["top.point.tests"], { count: 1 }));
    expect(jaPoints).not.toContain(ja["test.symmetrySpan.name"]);
  });

  it("loads the guide with an ability line and an example for each registered test", async () => {
    renderScreen(<TopScreen />, { path: "/" });
    const root = await guide();
    expect([...root.querySelectorAll("[data-ability]")].map((li) => li.getAttribute("data-ability"))).toEqual([
      "matrix",
      "symmetry-span",
      "mental-rotation",
      "symbol-coding",
      "vocabulary",
    ]);
    expect([...root.querySelectorAll("[data-guide-example]")].map((el) => el.getAttribute("data-guide-example"))).toEqual([
      "matrix",
      "symmetry-span",
      "mental-rotation",
      "symbol-coding",
      "vocabulary",
    ]);
    expect(root.textContent).toContain(en["guide.examples.note"]);
    // The guide's only control is the link to the privacy page.
    expect([...root.querySelectorAll("a, button")].map((el) => el.getAttribute("href"))).toEqual(["/privacy"]);
  });

  it("with the matrix test alone: its ability, the fluid reasoning panels and its example only", async () => {
    renderScreen(<TopScreen />, { path: "/", tests: MATRIX_ONLY });
    const root = await guide();
    expect(root.querySelectorAll("[data-ability]")).toHaveLength(1);
    expect(root.querySelector('[data-guide-figure="gf"]')).not.toBeNull();
    expect([...root.querySelectorAll("[data-guide-example]")].map((el) => el.getAttribute("data-guide-example"))).toEqual(["matrix"]);
  });

  it("gives every figure an accessible name, and hides only decorative drawings", async () => {
    for (const locale of ["en", "ja"] as const) {
      renderScreen(<TopScreen />, { path: "/", locale });
      const root = await screen.findByRole("heading", { level: 2, name: CATALOG[locale]["guide.abilities.heading"] }).then((h) => h.closest("[data-top-guide]") as HTMLElement);
      const figures = [...root.querySelectorAll("[data-guide-figure]")];
      expect(figures.map((f) => f.getAttribute("data-guide-figure")).sort()).toEqual(["gf", "matrix", "pattern", "recall", "sample-iq", "sample-theta", "square"]);
      for (const svg of root.querySelectorAll("svg")) {
        const named = svg.getAttribute("role") === "img" && (svg.getAttribute("aria-label") ?? "").length > 0;
        const insideNamed = svg.closest('[role="img"][aria-label]') !== null;
        expect(named || insideNamed || svg.getAttribute("aria-hidden") === "true", svg.outerHTML.slice(0, 80)).toBe(true);
        if (!named && !insideNamed) expect(svg.closest('[role="img"]')).toBeNull();
      }
      for (const el of root.querySelectorAll('[role="img"]')) {
        expect(el.getAttribute("aria-label") ?? "", locale).not.toMatch(/\{\w+\}|^$/);
      }
      // The rotation figures and the coding symbols are named.
      expect(root.querySelectorAll('[data-rotation] [role="img"]')).toHaveLength(3);
      expect(root.querySelectorAll('[data-guide-example="symbol-coding"] [role="img"]')).toHaveLength(4);
      cleanup();
    }
  });

  it("draws the span example's grid from the task's data", async () => {
    const { mrotSlot, scodeSlot, sspanShippedData, sspanSlot, vocabSlot } = await import("./testing.tsx");
    const data = sspanShippedData();
    const wide = { ...data, model: { ...data.model, grid: { rows: 3, cols: 5 } } };
    renderScreen(<TopScreen />, { path: "/", others: [sspanSlot(wide), mrotSlot(), scodeSlot(), vocabSlot()] });
    const root = await guide();
    const grid = root.querySelector('[data-guide-figure="square"]');
    expect(grid?.getAttribute("viewBox")).toBe("0 0 5 3");
    expect(root.querySelector('[data-guide-example="symmetry-span"]')?.textContent).toContain(format(en["guide.example.span.body"], { rows: 3, cols: 5 }));
  });

  it("passes the wording checks as one block per language", async () => {
    for (const locale of ["en", "ja"] as const) {
      renderScreen(<TopScreen />, { path: "/", locale });
      const root = await screen.findByRole("heading", { level: 2, name: CATALOG[locale]["guide.abilities.heading"] }).then((h) => h.closest("[data-top-guide]") as HTMLElement);
      // One block per paragraph, list item and sample row, as the result screen's lines are checked.
      const blocks = [...root.querySelectorAll("p, li, figcaption, [data-guide-sample] > div")].map((el) => el.textContent ?? "");
      expect(blocks.length).toBeGreaterThan(20);
      expect(findCatalogViolations(blocks.map((text) => ["guide.block", text] as const)), locale).toEqual([]);
      for (const text of blocks) expect(findShortFormsWithoutNaming(text), text).toEqual([]);
      cleanup();
    }
  });
});

describe("TopScreen flow, results sample, privacy and end entry (#19)", () => {
  async function guideOf(locale: Locale = "en"): Promise<HTMLElement> {
    const heading = await screen.findByRole("heading", { level: 2, name: CATALOG[locale]["guide.flow.heading"] });
    return heading.closest("[data-top-guide]") as HTMLElement;
  }

  it("states the figural flow's counts and times from the data", async () => {
    const data = shippedData();
    const changed: LoadedData = {
      ...data,
      practice: { ...data.practice, items: data.practice.items.slice(0, 1) },
      model: { ...data.model, timing: { itemSeconds: 40, warningSeconds: 30 }, cat: { ...data.model.cat, shortItems: 16 } },
    };
    for (const [d, practice, seconds, warning, short] of [
      [data, data.practice.items.length, data.model.timing.itemSeconds, data.model.timing.warningSeconds, data.model.cat.shortItems],
      [changed, 1, 40, 30, 16],
    ] as const) {
      renderScreen(<TopScreen />, { path: "/", data: d });
      const flow = (await guideOf()).querySelector('[data-guide-flow="matrix"]')?.textContent ?? "";
      expect(flow).toContain(format(en["guide.flow.matrix.practice"], { count: practice }));
      expect(flow).toContain(
        format(en["guide.flow.matrix.test"], {
          standardCount: formLength(d, "standard"),
          shortCount: short,
          itemSeconds: seconds,
          warningSeconds: warning,
        }),
      );
      expect(flow).toContain(
        format(en["guide.flow.matrix.duration"], { standardMinutes: maxFormMinutes(d, "standard"), shortMinutes: maxFormMinutes(d, "short") }),
      );
      expect(flow).toContain(format(en["guide.flow.result.body"], { resultMinutes: RESULT_TTL_MS / 60_000 }));
      cleanup();
    }
  });

  it("gives each registered test a flow of practice, test and results", async () => {
    renderScreen(<TopScreen />, { path: "/" });
    const guide = await guideOf();
    const flows = [...guide.querySelectorAll("[data-guide-flow]")];
    expect(flows.map((f) => f.getAttribute("data-guide-flow"))).toEqual(["matrix", "symmetry-span", "mental-rotation", "symbol-coding", "vocabulary"]);
    for (const flow of flows) expect(flow.querySelectorAll("ol > li")).toHaveLength(3);
    expect(guide.textContent).not.toMatch(/\{\w+\}/);
  });

  it("states the retention periods from the settings, and links to /privacy", async () => {
    renderScreen(<TopScreen />, { path: "/", locale: "ja" });
    const guide = await guideOf("ja");
    expect(guide.textContent).toContain(format(ja["guide.privacy.periods"], { sessionHours: SESSION_TTL_MS / 3_600_000, resultMinutes: RESULT_TTL_MS / 60_000 }));
    expect(guide.querySelector('a[href="/privacy"]')?.textContent).toBe(ja["start.notice.privacyLink"]);
    // Only answers and results are said not to be sent; the site's own data and logs are named.
    expect(guide.textContent).toContain(ja["guide.privacy.site.logs"]);
    expect(guide.textContent).not.toContain("何も送");
  });

  it("draws the results sample from the shipped correction table and norms, marked as a sample", async () => {
    const data = shippedData();
    renderScreen(<TopScreen />, { path: "/", locale: "ja", data });
    const sample = (await guideOf("ja")).querySelector("[data-guide-sample]") as HTMLElement;
    const estimate = correctEstimate(SAMPLE_EAP, data.correction.forms.standard, data.correction.theta);
    const norms = data.scale.norms as Norms;
    const reference = norms.references.find((r) => r.id === norms.defaultReference.ja) as Norms["references"][number];
    const iq = estimateNormed(estimate, reference.overall, norms).iq;
    expect(sample.textContent).toContain(ja["guide.result.sample"]);
    expect(sample.textContent).toContain(ja["guide.result.note"]);
    expect(sample.textContent).toContain(formatTheta(estimate.theta.value));
    expect(sample.textContent).toContain(format(ja["result.interval"], { lo: formatTheta(estimate.lo.value), hi: formatTheta(estimate.hi.value) }));
    expect(sample.textContent).toContain(format(ja["norm.result.iq"], { reference: ja[`norm.ref.${reference.id}.name`] }));
    expect(sample.textContent).toContain(format(ja["result.interval"], { lo: String(iq.lo.value), hi: String(iq.hi.value) }));
    expect(sample.textContent).not.toMatch(/百分位|パーセンタイル/);
  });

  it("shows only the θ sample when the scale has no norms", async () => {
    renderScreen(<TopScreen />, { path: "/", data: withNorms(null) });
    const guide = await guideOf();
    expect(guide.querySelector('[data-guide-figure="sample-theta"]')).not.toBeNull();
    expect(guide.querySelector('[data-guide-figure="sample-iq"]')).toBeNull();
  });

  describe("end entry", () => {
    async function endOf(): Promise<HTMLElement> {
      return (await screen.findByRole("heading", { level: 2, name: en["top.end.heading"] })).closest("[data-top-end]") as HTMLElement;
    }
    const hrefs = (root: ParentNode, selector = "a") => [...root.querySelectorAll(selector)].map((a) => a.getAttribute("href"));

    it("no session: two links to /start and /start/short, with the method and the references", async () => {
      const { container } = renderScreen(<TopScreen />, { path: "/", tests: MATRIX_ONLY });
      const end = await endOf();
      expect(hrefs(container).filter((h) => h === "/start")).toHaveLength(2);
      expect(hrefs(container).filter((h) => h === "/start/short")).toHaveLength(2);
      expect(hrefs(end)).toEqual(["/start", "/start/short", "/about", "/sources"]);
      const ids = [...container.querySelectorAll("[id]")].map((el) => el.id);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it("in progress: no link to /start anywhere, and continue and discard in both places", async () => {
      const data = shippedData();
      const { container } = renderScreen(<TopScreen />, { path: "/", data, session: savedSession(data), tests: MATRIX_ONLY });
      const end = await endOf();
      expect(hrefs(container).filter((h) => h?.startsWith("/start"))).toEqual([]);
      expect(screen.getAllByRole("button", { name: new RegExp(`^${en["top.resume.continue"]}`) })).toHaveLength(2);
      expect(screen.getAllByRole("button", { name: new RegExp(`^${en["top.resume.discard"]}`) })).toHaveLength(2);
      const name = within(end).getByRole("button", { name: `${en["top.resume.continue"]} ${en["test.matrix.name"]}` });
      expect(name).toBeTruthy();
      fireEvent.click(within(end).getByRole("button", { name: `${en["top.resume.discard"]} ${en["test.matrix.name"]}` }));
      expect(localStorage.getItem(SESSION_KEY)).toBeNull();
      expect(hrefs(container).filter((h) => h === "/start")).toHaveLength(2);
    });

    it("with another test in progress: that test's continue, and no figural start", async () => {
      const { sspanSlot, sspanShippedData, mrotSlot, scodeSlot, vocabSlot } = await import("./testing.tsx");
      const { startSspanSession } = await import("../core/symmetry-span/engine.ts");
      const span = sspanShippedData();
      const running = startSspanSession(span.manifest.dataVersion, 4242, Date.now());
      const { container } = renderScreen(<TopScreen />, { path: "/", others: [sspanSlot(span, running), mrotSlot(), scodeSlot(), vocabSlot()] });
      const end = await endOf();
      expect(end.querySelector('[data-end-resume="symmetry-span"]')).not.toBeNull();
      expect(hrefs(container).filter((h) => h?.startsWith("/start"))).toEqual([]);
    });

    it("finished: a link to the result in both places", async () => {
      const data = shippedData();
      const { container } = renderScreen(<TopScreen />, { path: "/", data, session: finishedSession(data), tests: MATRIX_ONLY });
      const end = await endOf();
      expect(hrefs(container).filter((h) => h === "/result")).toHaveLength(2);
      expect(within(end).getByRole("link", { name: `${en["top.result.view"]} ${en["test.matrix.name"]}` }).getAttribute("href")).toBe("/result");
    });
  });
});

describe("TopScreen modes (#18)", () => {
  it("comes first: the combined mode's start and time, then the figural task's forms", () => {
    renderScreen(<TopScreen />, { path: "/" });
    const mode = document.querySelector("[data-top-mode]") as HTMLElement;
    const first = document.querySelector("[data-top-mode], [data-top-run], [data-test-card]");
    expect(first).toBe(mode);
    const combined = within(mode.querySelector("[data-top-mode-combined]") as HTMLElement);
    expect(combined.getByRole("link", { name: en["top.mode.combined.start"] }).getAttribute("href")).toBe("/combined");
    expect(combined.getByText(en["combined.minutes"].replace("{minutes}", "24"))).toBeTruthy();
    const certain = within(mode.querySelector("[data-top-mode-certain]") as HTMLElement);
    expect(certain.getByRole("link", { name: en["top.start"] }).getAttribute("href")).toBe("/start");
    expect(certain.getByRole("link", { name: en["top.startShort"] }).getAttribute("href")).toBe("/start/short");
  });

  it("offers no start while a test is in progress", () => {
    renderScreen(<TopScreen />, { path: "/", session: savedSession(shippedData(), 3) });
    const mode = within(document.querySelector("[data-top-mode]") as HTMLElement);
    expect(mode.queryByRole("link", { name: en["top.mode.combined.start"] })).toBeNull();
    expect(mode.queryByRole("link", { name: en["top.start"] })).toBeNull();
    expect(mode.getAllByText(en["run.top.busy"])).toHaveLength(2);
  });

  it("is absent with the figural task alone", () => {
    renderScreen(<TopScreen />, { path: "/", tests: MATRIX_ONLY });
    expect(document.querySelector("[data-top-mode]")).toBeNull();
  });
});

describe("TopScreen display languages (#18)", () => {
  it("leaves the English vocabulary task out of the Japanese display: no card, no name, not counted", async () => {
    renderScreen(<TopScreen />, { path: "/", locale: "ja" });
    await waitFor(() => expect(document.querySelector("[data-top-guide]")).not.toBeNull());
    expect(document.querySelector('[data-test-card="vocabulary"]')).toBeNull();
    expect(document.querySelector('[data-ability="vocabulary"]')).toBeNull();
    expect(document.body.textContent).not.toContain(ja["test.vocabulary.name"]);
    expect(document.querySelector("[data-top-points]")?.textContent).toContain(format(ja["top.point.tests"], { count: 4 }));
  });

  it("shows it in the English display", async () => {
    renderScreen(<TopScreen />, { path: "/" });
    await waitFor(() => expect(document.querySelector("[data-top-guide]")).not.toBeNull());
    expect(document.querySelector('[data-test-card="vocabulary"]')).not.toBeNull();
    expect(document.querySelector('[data-ability="vocabulary"]')).not.toBeNull();
    expect(document.querySelector("[data-top-points]")?.textContent).toContain(format(en["top.point.tests"], { count: 5 }));
  });
});
