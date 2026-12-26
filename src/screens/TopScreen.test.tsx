// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { RESULT_DAYS, RESULT_TTL_MS, SESSION_TTL_MS } from "../config.ts";
import { correctEstimate } from "../core/irt/correction.ts";
import { estimateNormed } from "../core/norms/norms.ts";
import { newRun, readRun, saveRun, withBegun } from "../core/battery/run.ts";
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
import { GuideScreen } from "./GuideScreen.tsx";
import { TasksScreen } from "./TasksScreen.tsx";
import { TopScreen } from "./TopScreen.tsx";
import { HISTORY_KEY, SESSION_KEY, recordCompletion, utcDay } from "../core/session/storage.ts";
import { MATRIX_ONLY, finishedSession, renderScreen, savedSession, shippedData } from "./testing.tsx";

// The guide loads on demand and then renders at once. Load it first, so
// every test sees it whatever ran before it.
beforeAll(async () => {
  renderScreen(<GuideScreen />);
  await waitFor(() => expect(document.querySelector("[data-top-guide]")).not.toBeNull());
  cleanup();
});
beforeEach(() => localStorage.clear());

/** The one element of `found` in the figural task's card. */
function inEntry(found: HTMLElement[]): HTMLElement {
  // Other tasks' cards have short forms too (#18): only the figural task's card counts here.
  const own = found.filter((el) => (el.closest("[data-test-card]")?.getAttribute("data-test-card") ?? "matrix") === "matrix");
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
  const { container } = renderScreen(<TasksScreen />, { path: "/tasks", data: withNorms(norms), locale });
  const text = container.querySelector("[data-norm-note]")?.textContent ?? null;
  cleanup();
  return text;
}

describe("TasksScreen entries (#18)", () => {
  it("offers both versions with counts and minutes from the data", () => {
    renderScreen(<TasksScreen />, { path: "/tasks" });
    const standard = inEntry(screen.getAllByRole("link", { name: en["top.start"] }));
    const short = inEntry(screen.getAllByRole("link", { name: en["top.startShort"] }));
    expect(standard.getAttribute("href")).toBe("/start");
    expect(short.getAttribute("href")).toBe("/start/short");
    const note = (link: HTMLElement) =>
      document.getElementById(link.getAttribute("aria-describedby") ?? "")?.textContent ?? null;
    expect(note(standard)).toBe("Detailed: 64 items, at most 32 minutes of answering");
    expect(note(short)).toBe("Standard: 24 items, at most 12 minutes of answering");
    expect(screen.getByText(en["top.form.compare"])).toBeTruthy();
  });

  it("follows a modified shortItems", () => {
    const data = shippedData();
    const two = { ...data, model: { ...data.model, cat: { ...data.model.cat, shortItems: 16 } } };
    renderScreen(<TasksScreen />, { path: "/tasks", data: two, locale: "ja" });
    expect(inEntry(screen.getAllByText("通常版: 全 16 問、回答時間は最大 8 分"))).toBeTruthy();
    expect(inEntry(screen.getAllByText("詳細版: 全 64 問、回答時間は最大 32 分"))).toBeTruthy();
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
    fireEvent.click(screen.getByRole("button", { name: `${en["top.resume.discard"]} ${en["test.matrix.name"]}` }));
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(localStorage.getItem(HISTORY_KEY)).toBe(record);
    expect(screen.queryByText(en["top.resume.body"])).toBeNull();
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

describe("TasksScreen norm note", () => {
  it("is shown with a link to /sources when the scale has norms", () => {
    const { container } = renderScreen(<TasksScreen />, { path: "/tasks", data: withNorms(normsFixture()) });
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
    renderScreen(<TasksScreen />, { path: "/tasks", data: withNorms(null) });
    expect(screen.queryByText(en["norm.top.link"])).toBeNull();
  });
});

describe("GuideScreen (#19, moved off the top page in #18)", () => {
  /** The guide, once its chunk has loaded. */
  async function guide(): Promise<HTMLElement> {
    return (await screen.findByRole("heading", { level: 2, name: en["guide.abilities.heading"] })).closest("[data-top-guide]") as HTMLElement;
  }

  it("loads the guide with an ability line and an example for each registered test", async () => {
    renderScreen(<GuideScreen />, { path: "/guide" });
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
    renderScreen(<GuideScreen />, { path: "/guide", tests: MATRIX_ONLY });
    const root = await guide();
    expect(root.querySelectorAll("[data-ability]")).toHaveLength(1);
    expect(root.querySelector('[data-guide-figure="gf"]')).not.toBeNull();
    expect([...root.querySelectorAll("[data-guide-example]")].map((el) => el.getAttribute("data-guide-example"))).toEqual(["matrix"]);
  });

  it("gives every figure an accessible name, and hides only decorative drawings", async () => {
    for (const locale of ["en", "ja"] as const) {
      renderScreen(<GuideScreen />, { path: "/guide", locale });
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
    renderScreen(<GuideScreen />, { path: "/guide", others: [sspanSlot(wide), mrotSlot(), scodeSlot(), vocabSlot()] });
    const root = await guide();
    const grid = root.querySelector('[data-guide-figure="square"]');
    expect(grid?.getAttribute("viewBox")).toBe("0 0 5 3");
    expect(root.querySelector('[data-guide-example="symmetry-span"]')?.textContent).toContain(format(en["guide.example.span.body"], { rows: 3, cols: 5 }));
  });

  it("passes the wording checks as one block per language", async () => {
    for (const locale of ["en", "ja"] as const) {
      renderScreen(<GuideScreen />, { path: "/guide", locale });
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

describe("GuideScreen flow, results sample and privacy (#19)", () => {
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
      renderScreen(<GuideScreen />, { path: "/guide", data: d });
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
      expect(flow).toContain(format(en["guide.flow.result.body"], { resultDays: RESULT_DAYS }));
      cleanup();
    }
  });

  it("gives each registered test a flow of practice, test and results", async () => {
    renderScreen(<GuideScreen />, { path: "/guide" });
    const guide = await guideOf();
    const flows = [...guide.querySelectorAll("[data-guide-flow]")];
    expect(flows.map((f) => f.getAttribute("data-guide-flow"))).toEqual(["matrix", "symmetry-span", "mental-rotation", "symbol-coding", "vocabulary"]);
    for (const flow of flows) expect(flow.querySelectorAll("ol > li")).toHaveLength(3);
    expect(guide.textContent).not.toMatch(/\{\w+\}/);
  });

  it("states the retention periods from the settings, and links to /privacy", async () => {
    renderScreen(<GuideScreen />, { path: "/guide", locale: "ja" });
    const guide = await guideOf("ja");
    expect(guide.textContent).toContain(format(ja["guide.privacy.periods"], { sessionHours: SESSION_TTL_MS / 3_600_000, resultDays: RESULT_DAYS }));
    expect(guide.querySelector('a[href="/privacy"]')?.textContent).toBe(ja["start.notice.privacyLink"]);
    // Only answers and results are said not to be sent; the site's own data and logs are named.
    expect(guide.textContent).toContain(ja["guide.privacy.site.logs"]);
    expect(guide.textContent).not.toContain("何も送");
  });

  it("draws the results sample from the shipped correction table and norms, marked as a sample", async () => {
    const data = shippedData();
    renderScreen(<GuideScreen />, { path: "/guide", locale: "ja", data });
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
    renderScreen(<GuideScreen />, { path: "/guide", data: withNorms(null) });
    const guide = await guideOf();
    expect(guide.querySelector('[data-guide-figure="sample-theta"]')).not.toBeNull();
    expect(guide.querySelector('[data-guide-figure="sample-iq"]')).toBeNull();
  });

});

describe("TopScreen (#18, owner's decision 2026-12-17)", () => {
  const hrefs = (root: ParentNode) => [...root.querySelectorAll("a")].map((a) => a.getAttribute("href"));

  it("leads with the two modes, what each takes, the tasks, and two links on (owner's decision 2026-12-25)", () => {
    const { container } = renderScreen(<TopScreen />, { path: "/" });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(en["std.hero.title"]);
    const hero = container.querySelector("[data-top-hero]") as HTMLElement;
    const modes = within(within(hero).getByRole("group", { name: en["std.mode.choose"] })).getAllByRole("link");
    expect(modes.map((a) => a.getAttribute("href"))).toEqual(["/simple", "/combined"]);
    expect(modes.map((a) => a.querySelector("strong")?.textContent)).toEqual([en["std.simple.title"], en["std.run.title"]]);
    expect(modes[0]?.textContent).toContain(format(en["std.simple.meta"], { count: 24, minutes: 8 }));
    // Every task's short form with its practice: 8 + 7 + 10 + 5 + 4 minutes in the English display, to the nearest 5.
    expect(modes[1]?.textContent).toContain(format(en["std.hero.meta"], { count: 5, minutes: 35 }));
    expect([...container.querySelectorAll("[data-top-task]")].map((li) => li.getAttribute("data-top-task"))).toEqual([
      "matrix",
      "symmetry-span",
      "mental-rotation",
      "symbol-coding",
      "vocabulary",
    ]);
    expect(container.querySelectorAll("[data-top-points] li")).toHaveLength(3);
    expect(hrefs(container.querySelector("[data-top-more]") as HTMLElement)).toEqual(["/guide", "/tasks"]);
    // No task card and no start of a single task here: they are on /tasks.
    expect(container.querySelector("[data-test-card]")).toBeNull();
    expect(hrefs(container).filter((h) => h?.includes("start"))).toEqual([]);
  });

  it("draws the band with its pattern and picture, a picture and a line for each task, and three steps with pictures (2026-12-18)", () => {
    const { container } = renderScreen(<TopScreen />, { path: "/" });
    // The heading, the start and the picture share the band.
    const band = container.querySelector("[data-page-lead]") as HTMLElement;
    expect(band.querySelector("h1")?.textContent).toBe(en["std.hero.title"]);
    expect(band.querySelectorAll("[data-top-mode]")).toHaveLength(2);
    expect(band.querySelector('[data-top-art="hero"]')).toBeTruthy();
    expect(band.querySelector('[data-top-art="pattern"] pattern')).toBeTruthy();
    // Each task: its picture, its name and its one line.
    const lines = { matrix: "std.task.matrix", "symmetry-span": "std.task.symmetrySpan", "mental-rotation": "std.task.mentalRotation", "symbol-coding": "std.task.symbolCoding", vocabulary: "std.task.vocabulary" } as const;
    for (const [id, key] of Object.entries(lines)) {
      const card = container.querySelector(`[data-top-task="${id}"]`) as HTMLElement;
      expect(card.querySelector(`[data-top-art="task-${id}"]`), id).toBeTruthy();
      expect(card.textContent, id).toContain(en[key]);
    }
    // The three steps, in order, each with its picture.
    const steps = [...container.querySelectorAll("[data-top-step]")];
    expect(steps.map((s) => s.querySelector("strong")?.textContent)).toEqual([
      `1 ${en["std.step.start.title"]}`,
      `2 ${en["std.step.tasks.title"]}`,
      `3 ${en["std.step.result.title"]}`,
    ]);
    steps.forEach((s, i) => expect(s.querySelector(`[data-top-art="step-${i + 1}"]`)).toBeTruthy());
    // Every picture is decoration beside its words.
    const arts = [...container.querySelectorAll("[data-top-art]")];
    expect(arts.length).toBe(1 + 1 + 5 + 3);
    for (const art of arts) {
      expect(art.getAttribute("aria-hidden")).toBe("true");
      expect(art.getAttribute("focusable")).toBe("false");
    }
  });

  it("keeps the words few: no reference name, no number of a value, and the wording checks pass", () => {
    for (const locale of ["en", "ja"] as const) {
      const { container } = renderScreen(<TopScreen />, { path: "/", locale });
      const text = container.textContent ?? "";
      for (const name of [...Object.values(REFERENCE_NAMES.ja), ...Object.values(REFERENCE_NAMES.en)]) expect(text, locale).not.toContain(name);
      expect(text, locale).not.toMatch(/偏差値|deviation score/);
      const blocks = [...container.querySelectorAll("h1, h2, p, li, a")].map((el) => el.textContent ?? "");
      expect(findCatalogViolations(blocks.map((b) => ["std.block", b] as const)), locale).toEqual([]);
      cleanup();
    }
  });

  it("in the Japanese display leaves the English vocabulary task out: four tasks, no name", () => {
    const { container } = renderScreen(<TopScreen />, { path: "/", locale: "ja" });
    expect(container.querySelector('[data-top-mode="combined"]')?.textContent).toContain(format(ja["std.hero.meta"], { count: 4, minutes: 30 }));
    expect(container.querySelector('[data-top-task="vocabulary"]')).toBeNull();
    expect(container.textContent).not.toContain(ja["test.vocabulary.name"]);
  });

  it("while a run exists, the one way on is its own mode's page (2026-12-25)", () => {
    for (const [plan, path] of [["simple", "/simple"], ["combined", "/combined"]] as const) {
      for (const [finishedAt, label] of [[null, en["std.hero.continue"]], [Date.now(), en["std.hero.result"]]] as const) {
        saveRun({ ...newRun(Date.now(), true, plan), finishedAt });
        const { container } = renderScreen(<TopScreen />, { path: "/" });
        const start = container.querySelector("[data-top-start]");
        expect([start?.textContent, start?.getAttribute("href")]).toEqual([label, path]);
        expect(container.querySelector("[data-top-mode]")).toBeNull();
        cleanup();
      }
    }
  });

  it("the simple mode's task in progress: the band goes straight back to it, and discarding it brings the modes back", () => {
    const session = savedSession(shippedData(), 3, "short");
    saveRun(withBegun(newRun(Date.now(), true, "simple"), "matrix", session, Date.now()));
    const { container } = renderScreen(<TopScreen />, { path: "/", session });
    expect(container.querySelector("[data-top-start]")?.getAttribute("href")).toBe("/test");
    fireEvent.click(screen.getByRole("button", { name: `${en["top.resume.discard"]} ${en["test.matrix.name"]}` }));
    expect(readRun()).toBeNull();
    expect(container.querySelectorAll("[data-top-mode]")).toHaveLength(2);
  });

  it("the normal mode's task in progress: the band goes to the mode's page, and discarding keeps the run", () => {
    const session = savedSession(shippedData(), 3, "short");
    saveRun(withBegun(newRun(Date.now(), true, "combined"), "matrix", session, Date.now()));
    const { container } = renderScreen(<TopScreen />, { path: "/", session });
    expect(container.querySelector("[data-top-start]")?.getAttribute("href")).toBe("/combined");
    fireEvent.click(screen.getByRole("button", { name: `${en["top.resume.discard"]} ${en["test.matrix.name"]}` }));
    expect(readRun()?.plan).toBe("combined");
  });

  it("while a test is in progress: no start, and that test's continue and discard", () => {
    const { container } = renderScreen(<TopScreen />, { path: "/", session: savedSession(shippedData(), 3) });
    expect(container.querySelector("[data-top-start]")).toBeNull();
    expect(container.querySelector("[data-top-mode]")).toBeNull();
    expect(screen.getByText(en["std.hero.busy"])).toBeTruthy();
    expect(screen.getByRole("button", { name: `${en["top.resume.continue"]} ${en["test.matrix.name"]}` })).toBeTruthy();
    expect(hrefs(container).filter((h) => h?.includes("start"))).toEqual([]);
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

describe("TasksScreen display languages (#18)", () => {
  it("leaves the English vocabulary task out of the Japanese display", () => {
    renderScreen(<TasksScreen />, { path: "/tasks", locale: "ja" });
    expect(document.querySelector('[data-test-card="vocabulary"]')).toBeNull();
    expect(document.body.textContent).not.toContain(ja["test.vocabulary.name"]);
  });

  it("shows it in the English display, without the retired run of every task (2026-12-21)", () => {
    renderScreen(<TasksScreen />, { path: "/tasks" });
    expect(document.querySelector('[data-test-card="vocabulary"]')).not.toBeNull();
    expect(document.querySelector("[data-top-run]")).toBeNull();
  });

  it("with the figural task alone: its own entry, and no run of every task", () => {
    renderScreen(<TasksScreen />, { path: "/tasks", tests: MATRIX_ONLY });
    expect(screen.getByRole("link", { name: en["top.start"] }).getAttribute("href")).toBe("/start");
    expect(document.querySelector("[data-top-run]")).toBeNull();
  });
});

describe("GuideScreen display languages (#18)", () => {
  it("leaves the vocabulary task out of the Japanese display, and shows it in English", async () => {
    renderScreen(<GuideScreen />, { path: "/guide", locale: "ja" });
    await waitFor(() => expect(document.querySelector("[data-top-guide]")).not.toBeNull());
    expect(document.querySelector('[data-ability="vocabulary"]')).toBeNull();
    cleanup();
    renderScreen(<GuideScreen />, { path: "/guide" });
    await waitFor(() => expect(document.querySelector("[data-top-guide]")).not.toBeNull());
    expect(document.querySelector('[data-ability="vocabulary"]')).not.toBeNull();
  });
});
