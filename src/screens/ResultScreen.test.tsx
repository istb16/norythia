// @vitest-environment jsdom
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { useEffect, useState, type ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../App.tsx";
import { RESULT_TTL_MS, RETAKE_DAYS, SITE_URL } from "../config.ts";
import type { LoadedData } from "../core/data/load.ts";
import { OPTION_COUNT, type NormGroup, type NormReference, type Norms, type ReferenceId } from "../core/data/schemas.ts";
import type { CorrectedEstimate } from "../core/irt/correction.ts";
import { estimateNormed, referenceById, sensitivity, type NormedScore } from "../core/norms/norms.ts";
import { normsFixture, normsFixtureWith } from "../core/norms/testing.ts";
import { claimNotes, type ClaimNote } from "../core/session/conditions.ts";
import {
  answer,
  computeResult,
  extendSession,
  formLength,
  isFinished,
  isOutsideClaim,
  startSession,
  type Session,
  type SessionResult,
} from "../core/session/engine.ts";
import { SESSION_KEY, saveSession } from "../core/session/storage.ts";
import { REFERENCE_NAMES } from "../i18n/claims.ts";
import { format, useLocale, type FormatVars, type Locale, type MessageKey } from "../i18n/index.ts";
import { en } from "../i18n/messages/en.ts";
import { ja as jaMessages } from "../i18n/messages/ja.ts";
import { useAppState } from "./AppState.tsx";
import { formatScoreBound, formatTheta, formatThetaBound } from "./format.ts";
import { ResultDetailsScreen } from "./ResultDetailsScreen.tsx";
import { ResultScreen } from "./ResultScreen.tsx";
import {
  MIXED,
  finishedSession,
  rapidSession,
  renderScreen,
  retakeSession,
  samePositionSession,
  shippedData,
  storedSession,
  timedOutSession,
  unansweredSession,
  preloadScreens,
} from "./testing.tsx";

// Test screens load on demand (#74); load them once so routes render at once.
beforeAll(() => preloadScreens());

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const OPEN = "Open the post on X";
const CATALOG = { ja: jaMessages, en } as const;
const LOCALES = ["ja", "en"] as const;
const PLACEHOLDER = /\{\w+\}/;

/** Formats a catalog text as the screens do. */
function tr(locale: Locale) {
  return (key: MessageKey, vars?: FormatVars) => format(CATALOG[locale][key], vars);
}

/** The corrected estimate of a finished result; throws if there is none. */
function corr(result: SessionResult): CorrectedEstimate {
  if (!result.corrected) throw new Error("the result has no corrected value");
  return result.corrected;
}

function refName(locale: Locale, id: ReferenceId): string {
  return REFERENCE_NAMES[locale][id];
}

function setup() {
  const data = shippedData();
  const session = finishedSession(data, 12345, "standard", MIXED);
  const theta = formatThetaBound(corr(computeResult(session, data)).theta, tr("en"));
  renderScreen(<ResultScreen />, { path: "/result", data, session });
  return { theta };
}

/** The post text box; its label is looked up in both languages. */
function textarea(): HTMLTextAreaElement {
  const names = LOCALES.map((locale) => CATALOG[locale]["result.share.textLabel"]);
  const box = names.map((name) => screen.queryByRole("textbox", { name })).find((el) => el !== null);
  if (!box) throw new Error("no post text box");
  return box as HTMLTextAreaElement;
}

/** The post link; its name is looked up in both languages. */
function shareLink(): HTMLAnchorElement {
  const names = LOCALES.map((locale) => CATALOG[locale]["result.share.open"]);
  const link = names
    .map((name) => screen.queryByRole("link", { name: (accessible) => accessible.startsWith(name) }))
    .find((el) => el !== null);
  if (!link) throw new Error("no post link");
  return link as HTMLAnchorElement;
}

function decodedText(): string {
  const href = shareLink().getAttribute("href") ?? "";
  const url = new URL(href);
  expect(url.host).toBe("x.com");
  return url.searchParams.get("text") ?? "";
}

describe("ResultScreen", () => {
  it("share link", () => {
    setup();
    const link = shareLink();
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
    expect(decodedText()).toBe(textarea().value);
    expect(textarea().value).toContain(SITE_URL);
    expect(textarea().value).toContain("#NORYTHIA");

    fireEvent.change(textarea(), { target: { value: "edited text" } });
    expect(decodedText()).toBe("edited text");
  });

  it("theta opt-in", () => {
    const { theta } = setup();
    const box = screen.getByRole("checkbox", { name: "Include my θ" }) as HTMLInputElement;
    expect(box.checked).toBe(false);
    expect(decodedText()).not.toContain(theta);
    expect(decodedText()).not.toContain("θ");

    fireEvent.click(box);
    expect(textarea().value).toContain(theta);
    expect(decodedText()).toContain(theta);

    fireEvent.click(box);
    expect(textarea().value).not.toContain(theta);
    expect(decodedText()).not.toContain(theta);
  });

  it("length limit", () => {
    setup();
    fireEvent.change(textarea(), { target: { value: "a".repeat(280) } });
    expect(shareLink()).toBeTruthy();
    expect(screen.getByText("280 / 280")).toBeTruthy();

    fireEvent.change(textarea(), { target: { value: "a".repeat(281) } });
    expect(screen.queryByRole("link", { name: new RegExp(OPEN) })).toBeNull();
    expect((screen.getByRole("button", { name: OPEN }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/281 \/ 280/)).toBeTruthy();

    // CJK counts 2: 140 characters reach exactly 280.
    fireEvent.change(textarea(), { target: { value: "推".repeat(140) } });
    expect(shareLink()).toBeTruthy();
  });

  it("shows the score and interval, with no retention notice or delete button", () => {
    const { theta } = setup();
    expect(screen.getByText(theta)).toBeTruthy();
    expect(screen.queryByRole("button", { name: en["common.deleteData"] })).toBeNull();
    expect(document.body.textContent).not.toMatch(/kept on this device/);
    expect(screen.getByRole("link", { name: en["result.details"] }).getAttribute("href")).toBe("/result/details");
  });

  it("shows θ, the interval and the reference line, and no band", () => {
    const data = shippedData();
    const session = finishedSession(data, 12345, "standard", MIXED);
    const result = computeResult(session, data);
    expect(result.itemCount).toBe(formLength(data, "standard"));
    expect(Object.keys(result).filter((key) => key.startsWith("band"))).toEqual([]);
    const corrected = corr(result);
    const lo = formatThetaBound(corrected.lo, tr("en"));
    const hi = formatThetaBound(corrected.hi, tr("en"));

    const { container } = renderScreen(<ResultScreen />, { path: "/result", data, session });
    // The corrected θ is shown, not the EAP.
    expect(screen.getByText(formatThetaBound(corrected.theta, tr("en")))).toBeTruthy();
    expect(formatTheta(corrected.theta.value)).not.toBe(formatTheta(result.eap.theta));
    expect(container.textContent).not.toContain(formatTheta(result.eap.theta));
    expect(screen.getByText(format(en["result.interval"], { lo, hi }))).toBeTruthy();
    expect(container.querySelector("[data-interval-note]")).toBeNull();
    expect(screen.getByText(`Version: Standard (${formLength(data, "standard")} items answered)`)).toBeTruthy();
    expect(screen.getByText(en["result.referenceNote"])).toBeTruthy();
    expect(container.textContent).not.toMatch(/band/i);
    // The score, the estimate and the share sections have headings.
    const us = fixtureReference(data, "us");
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      en["result.scoreLabel"],
      format(en["norm.result.heading"], {
        reference: refName("en", "us"),
        ageMin: us.population.ageMin,
        ageMax: us.population.ageMax,
      }),
      en["result.share.heading"],
    ]);
    cleanup();

    const ja = renderScreen(<ResultScreen />, { path: "/result", data, session, locale: "ja" });
    const jaLo = formatThetaBound(corrected.lo, tr("ja"));
    const jaHi = formatThetaBound(corrected.hi, tr("ja"));
    expect(screen.getByText(`約 95% 区間: ${jaLo} 〜 ${jaHi}`)).toBeTruthy();
    expect(screen.getByText(jaMessages["result.referenceNote"])).toBeTruthy();
    expect(ja.container.textContent).not.toContain("段階");
  });
});

/**
 * A finished short form continued and answered to the end, with rotating
 * display positions (so no answering-pattern flag is set).
 */
function extendedFinished(data: LoadedData, short: Session): Session {
  let session = extendSession(short, data, Date.now());
  while (!isFinished(session)) session = answer(session, data, session.responses.length % OPTION_COUNT, 4000);
  return session;
}

describe("ResultScreen versions and continuing", () => {
  const NOW = Date.UTC(2026, 11, 1, 12);
  const SHORT = 24;

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function renderShort(path = "/result") {
    const data = shippedData();
    const session = finishedSession(data, 12345, "short");
    const view = renderScreen(<AppRoutes />, { path, data, session });
    return { ...view, data, session };
  }

  function continueButton(count = 64 - SHORT) {
    return screen.queryByRole("button", { name: format(en["result.extend.begin"], { count }) });
  }

  it("names the version and offers continuing only for the short form", () => {
    const { data, container } = renderShort();
    expect(container.querySelector("[data-item-count]")?.textContent).toBe(`Version: Short (${SHORT} items answered)`);
    expect(screen.getByRole("heading", { level: 2, name: en["result.extend.heading"] })).toBeTruthy();
    expect(screen.getByText(format(en["result.extend.body"], { count: 40, total: 64, maxMinutes: 20 }))).toBeTruthy();
    expect(continueButton()).toBeTruthy();
    // The share text names the version and count.
    expect(textarea().value).toContain(format(en["result.share.line"], { version: "Short", count: SHORT }));
    cleanup();

    const standard = finishedSession(data);
    renderScreen(<ResultScreen />, { path: "/result", data, session: standard });
    expect(screen.getByText("Version: Standard (64 items answered)")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: en["result.extend.heading"] })).toBeNull();
    expect(screen.queryByRole("button", { name: /Continue with the remaining/ })).toBeNull();
    cleanup();

    renderScreen(<ResultScreen />, { path: "/result", data, session: extendedFinished(data, finishedSession(data, 12345, "short")), locale: "ja" });
    expect(screen.getByText("測定の版: 通常版（回答した問題数: 64）")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: jaMessages["result.extend.heading"] })).toBeNull();
  });

  it("continuing stores the extended session and moves to the test at item 25 of 64", () => {
    renderShort();
    fireEvent.click(continueButton() as HTMLElement);
    expect(window.location.pathname).toBe("/test");
    expect(storedSession()).toMatchObject({ mode: "standard", extended: true, status: "in-progress" });
    expect(storedSession()?.responses).toHaveLength(SHORT);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      format(en["test.progress"], { current: SHORT + 1, max: 64 }),
    );
  });

  it("continues just inside the result's retention", () => {
    renderShort();
    vi.setSystemTime(NOW + RESULT_TTL_MS - 1);
    fireEvent.click(continueButton() as HTMLElement);
    expect(window.location.pathname).toBe("/test");
    expect(storedSession()?.extended).toBe(true);
  });

  it("an expired result in an open tab is removed instead of continued, with a notice on the top screen", () => {
    renderShort();
    vi.setSystemTime(NOW + RESULT_TTL_MS);
    fireEvent.click(continueButton() as HTMLElement);
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(window.location.pathname).toBe("/");
    expect(screen.getByText(en["notice.resultExpired"])).toBeTruthy();
  });

  it("continuing after another tab continued first follows that tab's state to the test", () => {
    const { data, session } = renderShort();
    // Another tab continued and has spent 3 s on item 25; this tab has not heard yet.
    saveSession({ ...extendSession(session, data, Date.now()), currentElapsedMs: 3000 }, Date.now());
    const entries = window.history.length;
    fireEvent.click(continueButton() as HTMLElement);
    expect(window.location.pathname).toBe("/test");
    // The guard replaced `/result`; the screen did not push `/test` itself.
    expect(window.history.length).toBe(entries);
    expect(storedSession()).toMatchObject({ mode: "standard", extended: true, currentElapsedMs: 3000 });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      format(en["test.progress"], { current: SHORT + 1, max: 64 }),
    );
  });

  it("continuing while storage refuses the write still moves to the test", () => {
    const { session } = renderShort();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    fireEvent.click(continueButton() as HTMLElement);
    expect(window.location.pathname).toBe("/test");
    // Storage still holds the finished short form.
    expect(storedSession()).toMatchObject({ mode: "short", status: "finished" });
    expect(storedSession()?.responses).toEqual(session.responses);
  });
});

describe("ResultDetailsScreen versions", () => {
  function kinds(data: LoadedData): [string, Session][] {
    const short = finishedSession(data, 12345, "short");
    return [
      ["standard", finishedSession(data, 777)],
      ["short", short],
      ["extended", extendedFinished(data, short)],
    ];
  }

  it("shows the version line and the paragraphs of each kind, in both languages", () => {
    for (const locale of LOCALES) {
      const t = tr(locale);
      const data = shippedData();
      for (const [kind, session] of kinds(data)) {
        const label = `${locale} ${kind}`;
        const { container } = renderScreen(<ResultDetailsScreen />, { path: "/result/details", data, session, locale });
        const mode = kind === "short" ? "short" : "standard";
        expect(container.querySelector("[data-item-count]")?.textContent, label).toBe(
          t("result.itemCount", { version: t(`form.${mode}.name`), count: session.responses.length }),
        );
        expect(container.querySelector("[data-interval-short]")?.textContent ?? null, label).toBe(
          kind === "short" ? t("details.interval.short") : null,
        );
        expect(container.querySelector("[data-interval-extended]")?.textContent ?? null, label).toBe(
          kind === "extended" ? t("details.interval.extended") : null,
        );
        expect(container.querySelector("[data-norm-limits-short]")?.textContent ?? null, label).toBe(
          kind === "short" ? t("norm.details.limits.short") : null,
        );
        // Every version's tables average over the item sets, so these appear for all kinds.
        expect(container.querySelector("[data-interval-sets]")?.textContent, label).toBe(t("details.interval.sets"));
        expect(container.querySelector("[data-norm-limits-sets]")?.textContent, label).toBe(
          t("norm.details.limits.sets"),
        );
        expect(container.textContent, label).not.toMatch(PLACEHOLDER);
        cleanup();
      }
    }
  });

  it("the short form's estimate limits are hidden with the estimates when norms is null", () => {
    for (const locale of LOCALES) {
      const base = shippedData();
      const data: LoadedData = { ...base, scale: { ...base.scale, norms: null } };
      const session = finishedSession(data, 12345, "short");
      const { container } = renderScreen(<ResultDetailsScreen />, { path: "/result/details", data, session, locale });
      // The version's own interval paragraph does not depend on the estimates.
      expect(container.querySelector("[data-interval-short]")?.textContent, locale).toBe(tr(locale)("details.interval.short"));
      expect(container.querySelector("[data-interval-sets]")?.textContent, locale).toBe(tr(locale)("details.interval.sets"));
      expect(container.querySelector("[data-norms]"), locale).toBeNull();
      expect(container.querySelector("[data-norm-limits-sets]"), locale).toBeNull();
      expect(container.querySelectorAll("[data-norm-details]"), locale).toHaveLength(0);
      expect(container.querySelector("[data-norm-limits-short]"), locale).toBeNull();
      expect(container.textContent, locale).not.toContain(tr(locale)("norm.details.limits.short"));
      cleanup();
    }
  });
});

/** The reference `id` of the data's norms; throws if absent. */
function fixtureReference(data: LoadedData, id: ReferenceId): NormReference {
  const norms = data.scale.norms;
  const reference = norms ? referenceById(norms, id) : undefined;
  if (!reference) throw new Error(`the data has no reference ${id}`);
  return reference;
}

/** Test data with `norms` (the fixture with both references by default), a finished session and its result. */
function withNorms(norms: Norms | null = normsFixture()) {
  const base = shippedData();
  const data: LoadedData = { ...base, scale: { ...base.scale, norms } };
  const session = finishedSession(data, 12345, "standard", MIXED);
  const result = computeResult(session, data);
  return { data, session, result };
}

/** Switches the display language, as the header does. */
function LocaleSwitch() {
  const [, setLocale] = useLocale();
  return (
    <>
      <button type="button" onClick={() => setLocale("ja")}>
        to-ja
      </button>
      <button type="button" onClick={() => setLocale("en")}>
        to-en
      </button>
    </>
  );
}

/** Sets the app-level age group once, as choosing it on `/result` does. */
function CarryAge({ id, children }: { readonly id: string; readonly children: ReactNode }) {
  const { setAgeGroupId } = useAppState();
  useEffect(() => setAgeGroupId(id), [id, setAgeGroupId]);
  return <>{children}</>;
}

type RenderOptions = { readonly locale?: Locale; readonly norms?: Norms | null; readonly age?: string };

function renderResult(options: RenderOptions = {}) {
  const { data, session, result } = withNorms(options.norms);
  const view = renderScreen(
    <>
      <LocaleSwitch />
      <ResultScreen />
    </>,
    { path: "/result", data, session, locale: options.locale ?? "en" },
  );
  return { ...view, data, session, result };
}

function renderDetails(options: RenderOptions = {}) {
  const { data, session, result } = withNorms(options.norms);
  const screenUi = <ResultDetailsScreen />;
  const view = renderScreen(
    <>
      <LocaleSwitch />
      {options.age === undefined ? screenUi : <CarryAge id={options.age}>{screenUi}</CarryAge>}
    </>,
    { path: "/result/details", data, session, locale: options.locale ?? "en" },
  );
  return { ...view, data, session, result };
}

/** Label, value and interval of one displayed score. */
function scoreTexts(block: Element, kind: "iq" | "deviation"): string[] {
  const row = block.querySelector(`[data-norm="${kind}"]`);
  return [...(row?.querySelectorAll("p") ?? [])].map((p) => p.textContent ?? "");
}

function expectedScore(locale: Locale, label: string, score: NormedScore): string[] {
  const t = tr(locale);
  return [
    label,
    formatScoreBound(score.value, t),
    t("norm.result.interval", { lo: formatScoreBound(score.lo, t), hi: formatScoreBound(score.hi, t) }),
  ];
}

function iqLabel(locale: Locale, id: ReferenceId): string {
  return tr(locale)("norm.result.iq", { reference: refName(locale, id) });
}

function deviationLabel(locale: Locale, id: ReferenceId): string {
  return tr(locale)("norm.result.deviation", { reference: refName(locale, id) });
}

function includeLabel(locale: Locale, id: ReferenceId): string {
  return tr(locale)("norm.share.include", { reference: refName(locale, id) });
}

function ageSelect(locale: Locale = "en"): HTMLSelectElement {
  return screen.getByRole("combobox", { name: CATALOG[locale]["norm.age.label"] }) as HTMLSelectElement;
}

function normBlock(container: HTMLElement): Element {
  const block = container.querySelector("[data-norms]");
  if (!block) throw new Error("no estimate block");
  return block;
}

describe("ResultScreen order (#20)", () => {
  it("puts the details link right after the estimates and before sharing, and folds the age choice away", () => {
    const { container } = renderResult({ locale: "ja" });
    const link = container.querySelector("[data-details-link]");
    const norms = normBlock(container);
    const share = screen.getByRole("heading", { name: jaMessages["result.share.heading"] });
    expect(link?.textContent).toBe(jaMessages["result.details"]);
    expect(link?.getAttribute("href")).toBe("/result/details");
    expect(norms.compareDocumentPosition(link as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect((link as Node).compareDocumentPosition(share) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The note and the pointer to the other reference stay next to the values, before the age choice.
    const disclosure = norms.querySelector("[data-norm-age-disclosure]") as HTMLDetailsElement;
    expect(disclosure.open).toBe(false);
    expect(disclosure.querySelector("summary")?.textContent).toBe(jaMessages["norm.age.label"]);
    const other = norms.querySelector("[data-norm-other]");
    expect(other).not.toBeNull();
    expect((other as Node).compareDocumentPosition(disclosure) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("opens the age choice when an age group is already chosen, as on coming back from the details", () => {
    const { data, session } = withNorms(undefined);
    function Remount() {
      const [shown, setShown] = useState(true);
      return (
        <>
          <button type="button" onClick={() => setShown((value) => !value)}>
            remount
          </button>
          {shown && <ResultScreen />}
        </>
      );
    }
    const { container } = renderScreen(<Remount />, { path: "/result", data, session, locale: "ja" });
    const select = ageSelect("ja");
    fireEvent.change(select, { target: { value: select.options[1]?.value } });
    fireEvent.click(screen.getByRole("button", { name: "remount" }));
    fireEvent.click(screen.getByRole("button", { name: "remount" }));
    const disclosure = container.querySelector("[data-norm-age-disclosure]") as HTMLDetailsElement;
    expect(disclosure.open).toBe(true);
    expect(ageSelect("ja").value).toBe(select.options[1]?.value);
  });
});

describe("ResultScreen order without age groups (#20)", () => {
  it("en (US adults, no age groups) has no age choice and keeps the details link before sharing", () => {
    const { container } = renderResult({ locale: "en" });
    expect(container.querySelector("[data-norm-age-disclosure]")).toBeNull();
    const link = container.querySelector("[data-details-link]") as Node;
    const share = screen.getByRole("heading", { name: en["result.share.heading"] });
    expect(normBlock(container).compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(link.compareDocumentPosition(share) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("ResultScreen age disclosure state (#20)", () => {
  function Remount() {
    const [shown, setShown] = useState(true);
    return (
      <>
        <button type="button" onClick={() => setShown((value) => !value)}>
          remount
        </button>
        {shown && <ResultScreen />}
      </>
    );
  }
  const remount = () => {
    fireEvent.click(screen.getByRole("button", { name: "remount" }));
    fireEvent.click(screen.getByRole("button", { name: "remount" }));
  };
  const disclosure = (container: HTMLElement) => container.querySelector("[data-norm-age-disclosure]") as HTMLDetailsElement;

  it("stays closed for an id the reference lacks", () => {
    const { data, session } = withNorms(undefined);
    function Unknown() {
      const { setAgeGroupId } = useAppState();
      useEffect(() => setAgeGroupId("no-such-band"), [setAgeGroupId]);
      return <Remount />;
    }
    const { container } = renderScreen(<Unknown />, { path: "/result", data, session, locale: "ja" });
    remount();
    expect(disclosure(container).open).toBe(false);
    expect(ageSelect("ja").value).toBe("");
  });

  it("a user closing it keeps it closed across re-renders and keeps the choice", () => {
    const { data, session } = withNorms(undefined);
    const { container } = renderScreen(<Remount />, { path: "/result", data, session, locale: "ja" });
    const value = ageSelect("ja").options[1]?.value ?? "";
    fireEvent.change(ageSelect("ja"), { target: { value } });
    remount();
    expect(disclosure(container).open).toBe(true);
    const details = disclosure(container);
    details.open = false;
    fireEvent(details, new Event("toggle"));
    fireEvent.change(ageSelect("ja"), { target: { value } });
    expect(disclosure(container).open).toBe(false);
    expect(ageSelect("ja").value).toBe(value);
  });
});

describe("ResultScreen estimates", () => {
  it("en defaults to US adults", () => {
    const { container, data, result } = renderResult({ locale: "en" });
    const norms = data.scale.norms as Norms;
    const us = fixtureReference(data, "us");
    const block = normBlock(container);
    const overall = estimateNormed(corr(result), us.overall, norms);
    expect(scoreTexts(block, "iq")).toEqual(expectedScore("en", iqLabel("en", "us"), overall.iq));
    expect(block.querySelector('[data-norm="deviation"]')).toBeNull();
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByText(en["norm.share.scope"])).toBeNull();
    expect(block.textContent).toContain(en["norm.result.note"]);
    // Integers only, and the interval contains the value.
    for (const point of [overall.iq.value, overall.iq.lo, overall.iq.hi]) {
      expect(Number.isInteger(point.value)).toBe(true);
    }
    expect(overall.iq.lo.value).toBeLessThanOrEqual(overall.iq.value.value);
    expect(overall.iq.value.value).toBeLessThanOrEqual(overall.iq.hi.value);

    // The other reference is only named, with a pointer to the details.
    expect(container.querySelector("[data-norm-other]")?.textContent).toBe(
      format(en["norm.result.other"], { reference: refName("en", "jp") }),
    );
    expect(container.textContent).not.toContain(iqLabel("en", "jp"));
    expect(container.querySelectorAll('[data-norm="iq"]')).toHaveLength(1);
    const jp = fixtureReference(data, "jp");
    const jpValue = formatScoreBound(estimateNormed(corr(result), jp.overall, norms).iq.value, tr("en"));
    expect(scoreTexts(block, "iq")[1]).not.toBe(jpValue);
  });

  it("ja defaults to Japanese adults", () => {
    const { container, data, result } = renderResult({ locale: "ja" });
    const norms = data.scale.norms as Norms;
    const jp = fixtureReference(data, "jp");
    const block = normBlock(container);
    const overall = estimateNormed(corr(result), jp.overall, norms);
    expect(scoreTexts(block, "iq")).toEqual(expectedScore("ja", iqLabel("ja", "jp"), overall.iq));
    expect(scoreTexts(block, "deviation")).toEqual(
      expectedScore("ja", deviationLabel("ja", "jp"), overall.deviation),
    );
    // The select lists "not specified" and every band of the reference.
    expect([...ageSelect("ja").options].map((o) => o.textContent)).toEqual([
      jaMessages["norm.age.none"],
      ...jp.ageGroups.map((g) => format(jaMessages["norm.age.option"], { ageMin: g.ageMin, ageMax: g.ageMax })),
    ]);
    expect(ageSelect("ja").value).toBe("");
    expect(screen.getByText(jaMessages["norm.share.scope"])).toBeTruthy();

    expect(container.querySelector("[data-norm-other]")?.textContent).toBe(
      format(jaMessages["norm.result.other"], { reference: refName("ja", "us") }),
    );
    expect(container.textContent).not.toContain("米国の成人基準");
    expect(container.querySelectorAll('[data-norm="iq"]')).toHaveLength(1);
  });

  it("age hint names the upper age and does not mention storing or sending", () => {
    const cases: readonly [Locale, Norms][] = [
      ["ja", normsFixture()],
      ["en", normsFixtureWith(["jp"])],
    ];
    for (const [locale, norms] of cases) {
      const { container, data } = renderResult({ locale, norms });
      const jp = fixtureReference(data, "jp");
      const hintId = ageSelect(locale).getAttribute("aria-describedby") ?? "";
      const hint = hintId === "" ? null : document.getElementById(hintId);
      expect(hint, locale).not.toBeNull();
      expect(hint?.textContent, locale).toContain(String(jp.population.ageMax));
      expect(hint?.textContent, locale).not.toMatch(PLACEHOLDER);
      expect(container.textContent, locale).not.toMatch(/neither stored nor sent|保存も送信も/);
      cleanup();
    }
  });

  it("switching the language switches the reference and the value", () => {
    const { container, data, result } = renderResult({ locale: "en" });
    const norms = data.scale.norms as Norms;
    const usIq = estimateNormed(corr(result), fixtureReference(data, "us").overall, norms).iq;
    const jpIq = estimateNormed(corr(result), fixtureReference(data, "jp").overall, norms).iq;
    expect(scoreTexts(normBlock(container), "iq")).toEqual(expectedScore("en", iqLabel("en", "us"), usIq));

    fireEvent.click(screen.getByRole("button", { name: "to-ja" }));
    expect(scoreTexts(normBlock(container), "iq")).toEqual(expectedScore("ja", iqLabel("ja", "jp"), jpIq));
    expect(normBlock(container).querySelector('[data-norm="deviation"]')).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "to-en" }));
    expect(scoreTexts(normBlock(container), "iq")).toEqual(expectedScore("en", iqLabel("en", "us"), usIq));
  });

  it("age group", () => {
    const { container, data, result } = renderResult({ locale: "ja" });
    const norms = data.scale.norms as Norms;
    const jp = fixtureReference(data, "jp");
    const region = container.querySelector("[data-norm-age]");
    if (!region) throw new Error("no age region");
    expect(region.getAttribute("aria-live")).toBe("polite");
    expect(region.textContent).toBe("");

    const storedBefore = { ...localStorage };
    const sessionBefore = { ...sessionStorage };
    const href = window.location.href;
    const shareBefore = textarea().value;

    const band = jp.ageGroups[jp.ageGroups.length - 1] as NormReference["ageGroups"][number];
    fireEvent.change(ageSelect("ja"), { target: { value: band.id } });
    expect(ageSelect("ja").value).toBe(band.id);
    const ageEstimate = estimateNormed(corr(result), band, norms);
    expect(region.querySelector("h3")?.textContent).toBe(
      format(jaMessages["norm.result.ageRow"], {
        reference: refName("ja", "jp"),
        ageMin: band.ageMin,
        ageMax: band.ageMax,
      }),
    );
    expect(scoreTexts(region, "iq")).toEqual(expectedScore("ja", iqLabel("ja", "jp"), ageEstimate.iq));
    expect(scoreTexts(region, "deviation")).toEqual(
      expectedScore("ja", deviationLabel("ja", "jp"), ageEstimate.deviation),
    );

    // The choice is not stored, put in the URL or added to the share text.
    expect({ ...localStorage }).toEqual(storedBefore);
    expect({ ...sessionStorage }).toEqual(sessionBefore);
    expect(window.location.href).toBe(href);
    expect(textarea().value).toBe(shareBefore);

    fireEvent.change(ageSelect("ja"), { target: { value: "" } });
    expect(region.textContent).toBe("");
  });

  it("an age group chosen in ja is ignored in en", () => {
    const { container, data, result } = renderResult({ locale: "ja" });
    const norms = data.scale.norms as Norms;
    const band = fixtureReference(data, "jp").ageGroups[1] as NormReference["ageGroups"][number];
    fireEvent.change(ageSelect("ja"), { target: { value: band.id } });
    expect(container.querySelector("[data-norm-age] h3")).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "to-en" }));
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(container.querySelector("[data-norm-age]")).toBeNull();
    expect(container.querySelectorAll('[data-norm="iq"]')).toHaveLength(1);
    const usIq = estimateNormed(corr(result), fixtureReference(data, "us").overall, norms).iq;
    expect(scoreTexts(normBlock(container), "iq")).toEqual(expectedScore("en", iqLabel("en", "us"), usIq));

    fireEvent.click(screen.getByRole("button", { name: "to-ja" }));
    expect(ageSelect("ja").value).toBe(band.id);
    expect(container.querySelector("[data-norm-age] h3")?.textContent).toBe(
      format(jaMessages["norm.result.ageRow"], {
        reference: refName("ja", "jp"),
        ageMin: band.ageMin,
        ageMax: band.ageMax,
      }),
    );
  });

  it("share default", () => {
    setup();
    expect((screen.getByRole("checkbox", { name: includeLabel("en", "us") }) as HTMLInputElement).checked).toBe(
      false,
    );
    expect(textarea().value).not.toMatch(/IQ|reference/);
    expect(decodedText()).not.toMatch(/IQ/);
  });

  it("share value names the reference", () => {
    for (const locale of LOCALES) {
      const { data, result } = renderResult({ locale });
      const norms = data.scale.norms as Norms;
      const id: ReferenceId = locale === "ja" ? "jp" : "us";
      const reference = fixtureReference(data, id);
      if (locale === "ja") {
        // An age group does not change the shared value.
        const band = reference.ageGroups[0] as NormReference["ageGroups"][number];
        fireEvent.change(ageSelect("ja"), { target: { value: band.id } });
      }
      const box = screen.getByRole("checkbox", { name: includeLabel(locale, id) }) as HTMLInputElement;
      fireEvent.click(box);
      expect(box.checked).toBe(true);

      const t = tr(locale);
      const overall = estimateNormed(corr(result), reference.overall, norms);
      const line = t("norm.share.line", {
        reference: refName(locale, id),
        iq: formatScoreBound(overall.iq.value, t),
        lo: formatScoreBound(overall.iq.lo, t),
        hi: formatScoreBound(overall.iq.hi, t),
      });
      expect(textarea().value).toBe(`${t("result.share.line", { version: t("form.standard.name"), count: result.itemCount })}\n${line}\n${SITE_URL} #NORYTHIA`);
      expect(decodedText()).toBe(textarea().value);

      fireEvent.click(box);
      expect(textarea().value).not.toContain(line);
      cleanup();
    }
  });

  it("share texts resolve for both references", () => {
    const cases: readonly [Locale, ReferenceId, Norms][] = [
      ["ja", "jp", normsFixture()],
      ["ja", "us", normsFixtureWith(["us"])],
      ["en", "us", normsFixture()],
      ["en", "jp", normsFixtureWith(["jp"])],
    ];
    for (const [locale, id, norms] of cases) {
      renderResult({ locale, norms });
      const box = screen.getByRole("checkbox", { name: includeLabel(locale, id) });
      expect(box.closest("label")?.textContent).toContain(refName(locale, id));
      expect(box.closest("label")?.textContent).not.toMatch(PLACEHOLDER);
      fireEvent.click(box);
      const lines = textarea().value.split("\n");
      const line = lines[1] ?? "";
      expect(line, `${locale} ${id}`).toContain(refName(locale, id));
      expect(line).not.toMatch(PLACEHOLDER);
      cleanup();
    }
  });

  it("an unedited share text follows a language change to the new default reference", () => {
    const { data, result } = renderResult({ locale: "en" });
    const norms = data.scale.norms as Norms;
    fireEvent.click(screen.getByRole("checkbox", { name: includeLabel("en", "us") }));

    fireEvent.click(screen.getByRole("button", { name: "to-ja" }));
    const box = screen.getByRole("checkbox", { name: includeLabel("ja", "jp") }) as HTMLInputElement;
    expect(box.checked).toBe(true);
    const t = tr("ja");
    const jpIq = estimateNormed(corr(result), fixtureReference(data, "jp").overall, norms).iq;
    const line = t("norm.share.line", {
      reference: refName("ja", "jp"),
      iq: formatScoreBound(jpIq.value, t),
      lo: formatScoreBound(jpIq.lo, t),
      hi: formatScoreBound(jpIq.hi, t),
    });
    expect(textarea().value).toBe(`${t("result.share.line", { version: t("form.standard.name"), count: result.itemCount })}\n${line}\n${SITE_URL} #NORYTHIA`);
    expect(textarea().value).toContain(refName("ja", "jp"));
    expect(textarea().value).not.toContain(refName("en", "us"));
    expect(textarea().value).not.toMatch(PLACEHOLDER);
    expect(decodedText()).toBe(textarea().value);
  });

  it("an edited share text is kept across a language change", () => {
    renderResult({ locale: "en" });
    fireEvent.click(screen.getByRole("checkbox", { name: includeLabel("en", "us") }));
    const edited = `${textarea().value} (edited)`;
    fireEvent.change(textarea(), { target: { value: edited } });

    fireEvent.click(screen.getByRole("button", { name: "to-ja" }));
    expect((screen.getByRole("checkbox", { name: includeLabel("ja", "jp") }) as HTMLInputElement).checked).toBe(
      true,
    );
    expect(textarea().value).toBe(edited);
    expect(decodedText()).toBe(edited);
  });

  it("null norms renders no estimate UI", () => {
    const { container } = renderResult({ norms: null });
    expect(container.querySelector("[data-norms]")).toBeNull();
    expect(container.querySelector("[data-norm-other]")).toBeNull();
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.getAllByRole("checkbox")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      en["result.scoreLabel"],
      en["result.share.heading"],
    ]);
  });

  it("single reference", () => {
    const jpOnly = renderResult({ locale: "en", norms: normsFixtureWith(["jp"]) });
    expect(scoreTexts(normBlock(jpOnly.container), "iq")[0]).toBe(iqLabel("en", "jp"));
    expect(jpOnly.container.querySelector('[data-norm="deviation"]')).toBeNull();
    expect(jpOnly.container.querySelector("[data-norm-other]")).toBeNull();
    expect(ageSelect("en")).toBeTruthy();
    cleanup();

    const usOnly = renderResult({ locale: "ja", norms: normsFixtureWith(["us"]) });
    expect(scoreTexts(normBlock(usOnly.container), "iq")[0]).toBe(iqLabel("ja", "us"));
    expect(usOnly.container.querySelector('[data-norm="deviation"]')).toBeNull();
    expect(usOnly.container.querySelector("[data-norm-other]")).toBeNull();
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByText(jaMessages["norm.share.scope"])).toBeNull();
  });
});

/** The sensitivity body for `reference` and `group`, as the details screen renders it. */
function sensitivityText(
  locale: Locale,
  reference: NormReference,
  group: NormGroup,
  result: SessionResult,
  norms: Norms,
  outside = false,
): string {
  const t = tr(locale);
  const shifted = sensitivity(corr(result), group, reference.allowance, norms);
  const b = (score: NormedScore) => [score.value, score.lo, score.hi].map((p) => formatScoreBound(p, t));
  const [ifLower, ifLowerLo, ifLowerHi] = b(shifted.meanLower.iq);
  const [ifHigher, ifHigherLo, ifHigherHi] = b(shifted.meanHigher.iq);
  const key: MessageKey = outside
    ? `norm.details.sensitivity.${reference.id}.body.outside`
    : `norm.details.sensitivity.${reference.id}.body`;
  return t(key, {
    reference: refName(locale, reference.id),
    allowance: reference.allowance.toFixed(2),
    selectionAllowance: norms.chain.allowances.selection.toFixed(2),
    transferAllowance: norms.chain.allowances.transfer.toFixed(2),
    ifLower: ifLower ?? "",
    ifLowerLo: ifLowerLo ?? "",
    ifLowerHi: ifLowerHi ?? "",
    ifHigher: ifHigher ?? "",
    ifHigherLo: ifHigherLo ?? "",
    ifHigherHi: ifHigherHi ?? "",
  });
}

function sectionBody(container: HTMLElement, section: string): string {
  const paragraphs = container.querySelectorAll(`[data-norm-details="${section}"] p`);
  return paragraphs[paragraphs.length - 1]?.textContent ?? "";
}

function scopeLine(container: HTMLElement): string {
  return container.querySelector("[data-norm-scope]")?.textContent ?? "";
}

function liveRegion(container: HTMLElement): Element {
  const region = container.querySelector("[data-norm-live]");
  if (!region) throw new Error("no live region");
  return region;
}

function radio(locale: Locale, reference: NormReference): HTMLInputElement {
  return screen.getByRole("radio", {
    name: tr(locale)("norm.switch.option", {
      reference: refName(locale, reference.id),
      ageMin: reference.population.ageMin,
      ageMax: reference.population.ageMax,
    }),
  }) as HTMLInputElement;
}

describe("ResultDetailsScreen", () => {
  it("has the reference-group section", () => {
    const data = shippedData();
    const session = finishedSession(data);
    renderScreen(<ResultDetailsScreen />, { path: "/result/details", data, session });
    expect(screen.getByRole("heading", { level: 2, name: en["details.reference.heading"] })).toBeTruthy();
    expect(screen.getByText(en["details.reference.body"])).toBeTruthy();
    expect(screen.getByText(en["details.theta.body"])).toBeTruthy();
  });

  it("reference switch is an accessible group", () => {
    const { container, data } = renderDetails({ locale: "en" });
    const norms = data.scale.norms as Norms;
    const group = screen.getByRole("group", { name: en["norm.switch.legend"] });
    const radios = within(group).getAllByRole("radio") as HTMLInputElement[];
    expect(radios).toHaveLength(norms.references.length);
    // Each radio is named by its reference and ages.
    expect(radios.map((r) => r.labels?.[0]?.textContent)).toEqual(
      norms.references.map((reference) =>
        format(en["norm.switch.option"], {
          reference: refName("en", reference.id),
          ageMin: reference.population.ageMin,
          ageMax: reference.population.ageMax,
        }),
      ),
    );
    for (const reference of norms.references) {
      expect(within(group).getByRole("radio", { name: radio("en", reference).labels?.[0]?.textContent ?? "" })).toBe(
        radio("en", reference),
      );
    }
    expect(radios.filter((r) => r.checked)).toHaveLength(1);
    expect(radio("en", fixtureReference(data, "us")).checked).toBe(true);
    expect(liveRegion(container).getAttribute("aria-live")).toBe("polite");
    expect(group.hasAttribute("aria-describedby")).toBe(false);
    expect(container.textContent).not.toMatch(/neither stored nor sent|保存も送信も/);
    cleanup();

    const ja = renderDetails({ locale: "ja" });
    expect(screen.getByRole("group", { name: jaMessages["norm.switch.legend"] }).hasAttribute("aria-describedby")).toBe(
      false,
    );
    expect(ja.container.textContent).not.toMatch(/neither stored nor sent|保存も送信も/);
  });

  it("explains the estimates for the default reference", () => {
    const { container, data, result } = renderDetails({ locale: "en" });
    const norms = data.scale.norms as Norms;
    const us = fixtureReference(data, "us");
    const sections = [...container.querySelectorAll("[data-norm-details]")].map((s) =>
      s.getAttribute("data-norm-details"),
    );
    expect(sections).toEqual(["what", "chain", "assumptions", "limits", "population", "sensitivity"]);
    for (const p of container.querySelectorAll("[data-norm-details] p")) {
      expect(p.textContent).not.toMatch(PLACEHOLDER);
    }
    expect(scoreTexts(liveRegion(container), "iq")).toEqual(
      expectedScore("en", iqLabel("en", "us"), estimateNormed(corr(result), us.overall, norms).iq),
    );
    const what = container.querySelector('[data-norm-details="what"]')?.textContent ?? "";
    expect(what).toContain(format(en["norm.details.what.body"], { reference: refName("en", "us") }));
    expect(what).toContain(format(en["norm.details.what.scale"], { iqMean: 100, iqSd: 15 }));
    expect(sectionBody(container, "assumptions")).toBe(
      format(en["norm.details.assumptions.us.body"], { allowance: "0.15" }),
    );
  });

  it("switching the reference changes value, interval and assumptions", () => {
    const { container, data, result } = renderDetails({ locale: "ja" });
    const norms = data.scale.norms as Norms;
    const jp = fixtureReference(data, "jp");
    const us = fixtureReference(data, "us");
    const live = () => liveRegion(container);
    expect(radio("ja", jp).checked).toBe(true);
    expect(scoreTexts(live(), "iq")).toEqual(
      expectedScore("ja", iqLabel("ja", "jp"), estimateNormed(corr(result), jp.overall, norms).iq),
    );
    expect(scoreTexts(live(), "deviation")[0]).toBe(deviationLabel("ja", "jp"));
    expect(container.textContent).toContain(
      format(jaMessages["norm.details.what.deviation"], { reference: refName("ja", "jp") }),
    );
    expect(sectionBody(container, "assumptions")).toBe(jaMessages["norm.details.assumptions.jp.body"]);

    fireEvent.click(radio("ja", us));
    expect(radio("ja", us).checked).toBe(true);
    expect(scoreTexts(live(), "iq")).toEqual(
      expectedScore("ja", iqLabel("ja", "us"), estimateNormed(corr(result), us.overall, norms).iq),
    );
    expect(live().querySelector('[data-norm="deviation"]')).toBeNull();
    expect(container.textContent).not.toContain("偏差値");
    expect(sectionBody(container, "assumptions")).toBe(
      format(jaMessages["norm.details.assumptions.us.body"], { allowance: "0.15" }),
    );
    expect(sectionBody(container, "chain")).toBe(format(jaMessages["norm.details.chain.us.body"], { usYear: 2022 }));
  });

  it("en with the Japanese reference shows no deviation row or wording", () => {
    const { container, data } = renderDetails({ locale: "en" });
    fireEvent.click(radio("en", fixtureReference(data, "jp")));
    expect(scoreTexts(liveRegion(container), "iq")[0]).toBe(iqLabel("en", "jp"));
    expect(container.querySelector('[data-norm="deviation"]')).toBeNull();
    expect(container.textContent).not.toMatch(/deviation score/i);
  });

  it("an explicit choice survives a language change; no choice follows the language", () => {
    const { data } = renderDetails({ locale: "en" });
    const jp = fixtureReference(data, "jp");
    const us = fixtureReference(data, "us");
    expect(radio("en", us).checked).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "to-ja" }));
    expect(radio("ja", jp).checked).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "to-en" }));
    expect(radio("en", us).checked).toBe(true);

    fireEvent.click(radio("en", jp));
    fireEvent.click(screen.getByRole("button", { name: "to-ja" }));
    expect(radio("ja", jp).checked).toBe(true);
    fireEvent.click(radio("ja", us));
    fireEvent.click(screen.getByRole("button", { name: "to-en" }));
    expect(radio("en", us).checked).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "to-ja" }));
    expect(radio("ja", us).checked).toBe(true);
  });

  it("the chosen reference is not stored", () => {
    const { data } = renderDetails({ locale: "en" });
    const storedBefore = { ...localStorage };
    const sessionBefore = { ...sessionStorage };
    const href = window.location.href;
    const historyState: unknown = window.history.state;
    fireEvent.click(radio("en", fixtureReference(data, "jp")));
    expect({ ...localStorage }).toEqual(storedBefore);
    expect({ ...sessionStorage }).toEqual(sessionBefore);
    expect(window.location.href).toBe(href);
    expect(window.history.state).toEqual(historyState);
  });

  it("shows the carried age group for the Japanese reference", () => {
    const { container, data, result } = renderDetails({ locale: "ja", age: "25-34" });
    const norms = data.scale.norms as Norms;
    const jp = fixtureReference(data, "jp");
    const band = jp.ageGroups.find((g) => g.id === "25-34") as NormReference["ageGroups"][number];
    const row = liveRegion(container).querySelector("[data-norm-age]");
    if (!row) throw new Error("no age row");
    expect(row.querySelector("h4")?.textContent).toBe(
      format(jaMessages["norm.result.ageRow"], { reference: refName("ja", "jp"), ageMin: 25, ageMax: 34 }),
    );
    expect(scoreTexts(row, "iq")).toEqual(
      expectedScore("ja", iqLabel("ja", "jp"), estimateNormed(corr(result), band, norms).iq),
    );
    expect(container.querySelector("[data-norm-age-note]")).toBeNull();

    fireEvent.click(radio("ja", fixtureReference(data, "us")));
    expect(liveRegion(container).querySelector("[data-norm-age]")).toBeNull();
    expect(liveRegion(container).querySelector("[data-norm-age-note]")?.textContent).toBe(
      jaMessages["norm.details.ageNote"],
    );
  });

  it("a carried age group the reference lacks shows the whole population only, with no age note", () => {
    const { container, data, result } = renderDetails({ locale: "ja", age: "66-99" });
    const norms = data.scale.norms as Norms;
    const jp = fixtureReference(data, "jp");
    expect(jp.ageGroups.length).toBeGreaterThan(0);
    expect(jp.ageGroups.some((g) => g.id === "66-99")).toBe(false);
    expect(container.querySelector("[data-norm-age]")).toBeNull();
    expect(container.querySelector("[data-norm-age-note]")).toBeNull();
    expect(scoreTexts(liveRegion(container), "iq")).toEqual(
      expectedScore("ja", iqLabel("ja", "jp"), estimateNormed(corr(result), jp.overall, norms).iq),
    );
    expect(scopeLine(container)).toBe(
      format(jaMessages["norm.details.sensitivity.scope.all"], {
        ageMin: jp.population.ageMin,
        ageMax: jp.population.ageMax,
      }),
    );
    expect(sectionBody(container, "sensitivity")).toBe(sensitivityText("ja", jp, jp.overall, result, norms));
  });

  it("sensitivity per reference", () => {
    const { container, data, result } = renderDetails({ locale: "en" });
    const norms = data.scale.norms as Norms;
    const us = fixtureReference(data, "us");
    const jp = fixtureReference(data, "jp");

    const usText = sectionBody(container, "sensitivity");
    expect(usText).toBe(sensitivityText("en", us, us.overall, result, norms));
    expect(usText).toContain("0.15");
    expect(usText).not.toContain("0.30");

    fireEvent.click(radio("en", jp));
    const jpText = sectionBody(container, "sensitivity");
    expect(jpText).toBe(sensitivityText("en", jp, jp.overall, result, norms));
    expect(jpText).toContain("0.30");
    expect(jpText.match(/0\.15/g)).toHaveLength(2);
    // Both shifted values appear with their bounds.
    const shifted = sensitivity(corr(result), jp.overall, jp.allowance, norms);
    const t = tr("en");
    for (const score of [shifted.meanLower.iq, shifted.meanHigher.iq]) {
      expect(jpText).toContain(`${formatScoreBound(score.value, t)} (`);
      expect(jpText).toContain(`${formatScoreBound(score.lo, t)} to ${formatScoreBound(score.hi, t)}`);
    }
  });

  it("sensitivity follows the carried age group", () => {
    const withAge = renderDetails({ locale: "ja", age: "25-34" });
    const norms = withAge.data.scale.norms as Norms;
    const jp = fixtureReference(withAge.data, "jp");
    const us = fixtureReference(withAge.data, "us");
    const band = jp.ageGroups.find((g) => g.id === "25-34") as NormReference["ageGroups"][number];
    expect(scopeLine(withAge.container)).toBe(
      format(jaMessages["norm.details.sensitivity.scope.age"], { ageMin: 25, ageMax: 34 }),
    );
    expect(sectionBody(withAge.container, "sensitivity")).toBe(sensitivityText("ja", jp, band, withAge.result, norms));
    expect(sectionBody(withAge.container, "sensitivity")).not.toBe(
      sensitivityText("ja", jp, jp.overall, withAge.result, norms),
    );

    // The US reference has no bands: all adults, from the overall group.
    fireEvent.click(radio("ja", us));
    expect(scopeLine(withAge.container)).toBe(
      format(jaMessages["norm.details.sensitivity.scope.all"], { ageMin: 18, ageMax: 64 }),
    );
    expect(sectionBody(withAge.container, "sensitivity")).toBe(
      sensitivityText("ja", us, us.overall, withAge.result, norms),
    );
    cleanup();

    const noAge = renderDetails({ locale: "ja" });
    expect(scopeLine(noAge.container)).toBe(
      format(jaMessages["norm.details.sensitivity.scope.all"], { ageMin: 16, ageMax: 65 }),
    );
    expect(sectionBody(noAge.container, "sensitivity")).toBe(
      sensitivityText("ja", jp, jp.overall, noAge.result, norms),
    );
  });

  it("states that the estimates are not guaranteed above the estimate sections", () => {
    const { container } = renderDetails();
    const notice = screen.getByText(en["disclaimer.estimate"]);
    const first = container.querySelector("[data-norm-value]");
    expect(first).not.toBeNull();
    expect(notice.compareDocumentPosition(first as Element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("null norms renders no switch, live region or sections", () => {
    const { container } = renderDetails({ norms: null, age: "25-34" });
    expect(container.querySelectorAll("[data-norm-details]")).toHaveLength(0);
    expect(container.querySelector("[data-norm-live]")).toBeNull();
    expect(screen.queryByRole("group", { name: en["norm.switch.legend"] })).toBeNull();
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.queryByText(en["disclaimer.estimate"])).toBeNull();
  });

  it("single reference hides the switch", () => {
    for (const id of ["jp", "us"] as const) {
      const { container, data } = renderDetails({ locale: "en", norms: normsFixtureWith([id]) });
      expect(screen.queryByRole("group", { name: en["norm.switch.legend"] })).toBeNull();
      expect(screen.queryByRole("radio")).toBeNull();
      expect(scoreTexts(liveRegion(container), "iq")[0]).toBe(iqLabel("en", id));
      const vars = { usYear: 2022 };
      expect(sectionBody(container, "chain")).toBe(
        id === "us" ? format(en["norm.details.chain.us.body"], vars) : en["norm.details.chain.jp.body"],
      );
      expect(data.scale.norms?.references).toHaveLength(1);
      cleanup();
    }
  });

  it("no unresolved placeholders", () => {
    const sets: readonly (readonly ReferenceId[])[] = [["jp", "us"], ["jp"], ["us"]];
    for (const locale of LOCALES) {
      const names: readonly string[] = Object.values(REFERENCE_NAMES[locale]);
      const hasName = (text: string) => names.some((name) => text.includes(name));
      for (const ids of sets) {
        const norms = normsFixtureWith(ids);
        const label = `${locale} ${ids.join("+")}`;

        const result = renderResult({ locale, norms });
        const box = screen.getAllByRole("checkbox")[1];
        if (box) fireEvent.click(box);
        if (screen.queryByRole("combobox")) fireEvent.change(ageSelect(locale), { target: { value: "25-34" } });
        expect(result.container.textContent, label).not.toMatch(PLACEHOLDER);
        expect(textarea().value, label).not.toMatch(PLACEHOLDER);
        for (const row of result.container.querySelectorAll('[data-norm="iq"] p:first-child')) {
          expect(hasName(row.textContent ?? ""), label).toBe(true);
        }
        cleanup();

        const details = renderDetails({ locale, norms, age: "25-34" });
        const references = (details.data.scale.norms as Norms).references;
        for (const reference of references) {
          if (references.length > 1) fireEvent.click(radio(locale, reference));
          const where = `${label} details ${reference.id}`;
          expect(details.container.textContent, where).not.toMatch(PLACEHOLDER);
          for (const row of details.container.querySelectorAll('[data-norm="iq"] p:first-child')) {
            expect(hasName(row.textContent ?? ""), where).toBe(true);
          }
          const body = sectionBody(details.container, "sensitivity");
          for (const sentence of body.split(/(?<=[。.])\s*/).filter((s) => /IQ/.test(s))) {
            expect(hasName(sentence), `${where}: ${sentence}`).toBe(true);
          }
        }
        cleanup();
      }
    }
  });
});

describe("corrected θ and the interval label", () => {
  const ABOUT_95 = /95\s*%/;

  type Kind = "standard" | "short" | "extended" | "timeout" | "both";

  /** The five kinds of finished result; the last three are outside the claim. */
  function kindsOf(data: LoadedData): [Kind, Session][] {
    const short = finishedSession(data, 4321, "short", MIXED);
    return [
      ["standard", finishedSession(data, 777, "standard", MIXED)],
      ["short", short],
      ["extended", extendedFinished(data, short)],
      ["timeout", timedOutSession(data, 99, "standard")],
      // A short form with a timed-out item, then continued: both reasons at once.
      ["both", extendedFinished(data, timedOutSession(data, 55, "short"))],
    ];
  }
  const isExtended = (kind: Kind) => kind === "extended" || kind === "both";
  const isTimedOut = (kind: Kind) => kind === "timeout" || kind === "both";

  function fixtureData(): LoadedData {
    const base = shippedData();
    return { ...base, scale: { ...base.scale, norms: normsFixture() } };
  }

  it("labels θ, the estimates, the age row and the share line by the kind of result", () => {
    for (const locale of LOCALES) {
      const t = tr(locale);
      const data = fixtureData();
      const norms = data.scale.norms as Norms;
      for (const [kind, session] of kindsOf(data)) {
        const label = `${locale} ${kind}`;
        const result = computeResult(session, data);
        const corrected = corr(result);
        const outside = isExtended(kind) || isTimedOut(kind);
        expect(result.outsideClaim, label).toEqual({
          extended: isExtended(kind),
          timedOut: isTimedOut(kind),
          rapid: false,
          unanswered: false,
          samePosition: false,
          retake: false,
        });
        const { container } = renderScreen(<ResultScreen />, { path: "/result", data, session, locale });

        // θ and its interval.
        expect(container.querySelector("[data-theta]")?.textContent, label).toBe(formatThetaBound(corrected.theta, t));
        expect(container.querySelector("[data-theta-interval]")?.textContent, label).toBe(
          t(outside ? "result.interval.outside" : "result.interval", {
            lo: formatThetaBound(corrected.lo, t),
            hi: formatThetaBound(corrected.hi, t),
          }),
        );
        expect(container.querySelector('[data-interval-note="extended"]')?.textContent ?? null, label).toBe(
          isExtended(kind) ? t("result.interval.note.extended") : null,
        );
        expect(container.querySelector('[data-interval-note="timeout"]')?.textContent ?? null, label).toBe(
          isTimedOut(kind) ? t("result.interval.note.timeout") : null,
        );

        // The estimates, with the age row when the reference has bands.
        const reference = fixtureReference(data, locale === "ja" ? "jp" : "us");
        const band = reference.ageGroups[0];
        if (band) fireEvent.change(ageSelect(locale), { target: { value: band.id } });
        const rows = [...container.querySelectorAll("[data-norm]")];
        expect(rows.length, label).toBe(band ? 4 : 1);
        const intervalKey: MessageKey = outside ? "norm.result.interval.outside" : "norm.result.interval";
        const overall = estimateNormed(corrected, reference.overall, norms);
        expect(scoreTexts(normBlock(container), "iq")[2], label).toBe(
          t(intervalKey, { lo: formatScoreBound(overall.iq.lo, t), hi: formatScoreBound(overall.iq.hi, t) }),
        );
        for (const row of rows) {
          const interval = row.querySelectorAll("p")[2]?.textContent ?? "";
          expect(interval.startsWith(t(intervalKey, { lo: "", hi: "" }).split(" ")[0] ?? ""), `${label}: ${interval}`).toBe(true);
        }

        // The share text, with θ and the estimate.
        fireEvent.click(screen.getByRole("checkbox", { name: t("result.share.includeTheta") }));
        fireEvent.click(screen.getByRole("checkbox", { name: includeLabel(locale, reference.id) }));
        const line = t(outside ? "norm.share.line.outside" : "norm.share.line", {
          reference: refName(locale, reference.id),
          iq: formatScoreBound(overall.iq.value, t),
          lo: formatScoreBound(overall.iq.lo, t),
          hi: formatScoreBound(overall.iq.hi, t),
        });
        const first = t("result.share.lineWithTheta", {
          version: t(`form.${session.mode}.name`),
          count: result.itemCount,
          theta: formatThetaBound(corrected.theta, t),
        });
        expect(textarea().value, label).toBe(`${first}\n${line}\n${SITE_URL} #NORYTHIA`);

        if (outside) {
          expect(container.textContent, label).not.toMatch(ABOUT_95);
          expect(textarea().value, label).not.toMatch(ABOUT_95);
        } else {
          expect(container.textContent, label).toMatch(ABOUT_95);
          expect(container.querySelector("[data-interval-note]"), label).toBeNull();
        }
        cleanup();
      }
    }
  });

  it("a θ at a table end shows the bound wording on the screen and in the share text", () => {
    for (const locale of LOCALES) {
      const t = tr(locale);
      const data = shippedData();
      const session = finishedSession(data, 2468, "short", () => true);
      const corrected = corr(computeResult(session, data));
      expect(corrected.theta.bound).toBe("atOrAbove");
      expect(corrected.hi.bound).toBe("atOrAbove");
      const shown = formatThetaBound(corrected.theta, t);
      expect(shown).toBe(t("norm.result.atOrAbove", { value: formatTheta(corrected.theta.value) }));
      const { container } = renderScreen(<ResultScreen />, { path: "/result", data, session, locale });
      expect(container.querySelector("[data-theta]")?.textContent).toBe(shown);
      expect(container.querySelector("[data-theta-interval]")?.textContent).toContain(
        formatThetaBound(corrected.hi, t),
      );
      fireEvent.click(screen.getByRole("checkbox", { name: t("result.share.includeTheta") }));
      expect(textarea().value).toContain(shown);
      cleanup();
    }
  });

  it("the details show the corrected θ with the EAP, and the interval text of each kind", () => {
    for (const locale of LOCALES) {
      const t = tr(locale);
      const data = fixtureData();
      const norms = data.scale.norms as Norms;
      for (const [kind, session] of kindsOf(data)) {
        const label = `${locale} ${kind}`;
        const result = computeResult(session, data);
        const corrected = corr(result);
        const outside = isExtended(kind) || isTimedOut(kind);
        const { container } = renderScreen(<ResultDetailsScreen />, { path: "/result/details", data, session, locale });
        expect(container.querySelector("[data-theta-values]")?.textContent, label).toBe(
          t(outside ? "details.theta.values.outside" : "details.theta.values", {
            theta: formatThetaBound(corrected.theta, t),
            lo: formatThetaBound(corrected.lo, t),
            hi: formatThetaBound(corrected.hi, t),
            eap: formatTheta(result.eap.theta),
          }),
        );
        expect(container.querySelector("[data-interval-short]") !== null, label).toBe(kind === "short");
        expect(container.querySelector("[data-interval-extended]")?.textContent ?? null, label).toBe(
          isExtended(kind) ? t("details.interval.extended") : null,
        );
        expect(container.querySelector("[data-interval-timeout]")?.textContent ?? null, label).toBe(
          isTimedOut(kind) ? t("details.interval.timeout") : null,
        );
        const reference = fixtureReference(data, locale === "ja" ? "jp" : "us");
        expect(sectionBody(container, "sensitivity"), label).toBe(
          sensitivityText(locale, reference, reference.overall, result, norms, outside),
        );
        if (outside) expect(container.textContent, label).not.toMatch(ABOUT_95);
        cleanup();
      }
    }
  });

  type Flag = "rapid" | "unanswered" | "samePosition" | "retake";
  const FLAGGED: readonly [Flag, (data: LoadedData) => Session][] = [
    ["rapid", (data) => rapidSession(data, 777, "standard")],
    ["unanswered", (data) => unansweredSession(data, 777, "standard")],
    ["samePosition", (data) => samePositionSession(data, 777, "standard")],
    ["retake", (data) => retakeSession(data, 777, "standard")],
  ];

  /** The note entries of a screen, in document order. */
  function noteKinds(container: HTMLElement): string[] {
    return [...container.querySelectorAll("[data-interval-note]")].map((p) => p.getAttribute("data-interval-note") ?? "");
  }

  /** The details paragraph of `flag`, filled from `result.patterns` and the config. */
  function detailsNote(t: (key: MessageKey, vars?: FormatVars) => string, flag: Flag, result: SessionResult): string {
    const { patterns } = result;
    switch (flag) {
      case "rapid":
        return t("details.interval.rapid", {
          count: patterns.rapid.count,
          threshold: patterns.rapid.threshold,
          seconds: shippedData().model.conditions.rapid.seconds,
        });
      case "unanswered":
        return t("details.interval.unanswered", {
          count: patterns.unanswered.count,
          threshold: patterns.unanswered.threshold,
        });
      case "samePosition":
        return t("details.interval.samePosition", {
          run: patterns.samePosition.run,
          threshold: patterns.samePosition.threshold,
        });
      case "retake":
        return t("details.interval.retake", { retakeDays: RETAKE_DAYS });
    }
  }

  it("each pattern or retake flag alone labels every surface as indicative and shows only its own note", () => {
    for (const locale of LOCALES) {
      const t = tr(locale);
      const data = fixtureData();
      const norms = data.scale.norms as Norms;
      for (const [flag, make] of FLAGGED) {
        const label = `${locale} ${flag}`;
        localStorage.clear();
        const session = make(data);
        const result = computeResult(session, data);
        const corrected = corr(result);
        expect(result.outsideClaim, label).toEqual({
          extended: false,
          timedOut: flag === "unanswered",
          rapid: flag === "rapid",
          unanswered: flag === "unanswered",
          samePosition: flag === "samePosition",
          retake: flag === "retake",
        });
        expect(isOutsideClaim(result), label).toBe(true);

        // /result: θ interval, its note, the estimate rows (with the age row) and the share line.
        const { container } = renderScreen(<ResultScreen />, { path: "/result", data, session, locale });
        expect(container.querySelector("[data-theta-interval]")?.textContent, label).toBe(
          t("result.interval.outside", { lo: formatThetaBound(corrected.lo, t), hi: formatThetaBound(corrected.hi, t) }),
        );
        expect(noteKinds(container), label).toEqual([flag]);
        expect(container.querySelector(`[data-interval-note="${flag}"]`)?.textContent, label).toBe(
          t(`result.interval.note.${flag}`),
        );
        const reference = fixtureReference(data, locale === "ja" ? "jp" : "us");
        const band = reference.ageGroups[0];
        if (band) fireEvent.change(ageSelect(locale), { target: { value: band.id } });
        const rows = [...container.querySelectorAll("[data-norm]")];
        expect(rows.length, label).toBe(band ? 4 : 1);
        const outsidePrefix = t("norm.result.interval.outside", { lo: "", hi: "" }).split(" ")[0] ?? "";
        for (const row of rows) {
          const interval = row.querySelectorAll("p")[2]?.textContent ?? "";
          expect(interval.startsWith(outsidePrefix), `${label}: ${interval}`).toBe(true);
        }
        const overall = estimateNormed(corrected, reference.overall, norms);
        fireEvent.click(screen.getByRole("checkbox", { name: includeLabel(locale, reference.id) }));
        const line = t("norm.share.line.outside", {
          reference: refName(locale, reference.id),
          iq: formatScoreBound(overall.iq.value, t),
          lo: formatScoreBound(overall.iq.lo, t),
          hi: formatScoreBound(overall.iq.hi, t),
        });
        expect(textarea().value.split("\n")[1], label).toBe(line);
        expect(container.textContent, label).not.toMatch(ABOUT_95);
        expect(textarea().value, label).not.toMatch(ABOUT_95);
        cleanup();

        // /result/details: θ values, the sensitivity body and the note with the counts.
        const details = renderScreen(<ResultDetailsScreen />, { path: "/result/details", data, session, locale });
        expect(details.container.querySelector("[data-theta-values]")?.textContent, label).toBe(
          t("details.theta.values.outside", {
            theta: formatThetaBound(corrected.theta, t),
            lo: formatThetaBound(corrected.lo, t),
            hi: formatThetaBound(corrected.hi, t),
            eap: formatTheta(result.eap.theta),
          }),
        );
        expect(sectionBody(details.container, "sensitivity"), label).toBe(
          sensitivityText(locale, reference, reference.overall, result, norms, true),
        );
        expect(noteKinds(details.container), label).toEqual([flag]);
        expect(details.container.querySelector(`[data-interval-note="${flag}"]`)?.textContent, label).toBe(
          detailsNote(t, flag, result),
        );
        expect(details.container.querySelector("[data-interval-extended]"), label).toBeNull();
        expect(details.container.querySelector("[data-interval-timeout]"), label).toBeNull();
        expect(details.container.textContent, label).not.toMatch(ABOUT_95);
        cleanup();
      }
    }
  });

  it("the details note shows the counts and thresholds of the result", () => {
    const data = fixtureData();
    const t = tr("en");
    const expected: Record<Flag, string> = {
      rapid: "16 answers were given in under 3 seconds (the note applies from 16 answers).",
      unanswered: "16 items timed out (the note applies from 16 items).",
      samePosition: "chosen up to 64 times in a row (the note applies from a run of 14).",
      retake: `a test finished within ${RETAKE_DAYS} days.`,
    };
    for (const [flag, make] of FLAGGED) {
      localStorage.clear();
      const session = make(data);
      const { container } = renderScreen(<ResultDetailsScreen />, { path: "/result/details", data, session });
      const text = container.querySelector(`[data-interval-note="${flag}"]`)?.textContent ?? "";
      expect(text, flag).toContain(expected[flag]);
      expect(text, flag).toBe(detailsNote(t, flag, computeResult(session, data)));
      cleanup();
    }
  });

  it("shows the notes of overlapping flags in order, with one details paragraph each", () => {
    const data = fixtureData();
    /** Every item at display position 0 in a second: rapid and same position together. */
    function rapidSamePosition(): Session {
      let s = startSession(data, 808, Date.now(), "standard");
      while (!isFinished(s)) s = answer(s, data, 0, 1000);
      saveSession(s, Date.now());
      return s;
    }
    const cases: [string, () => Session, string[]][] = [
      ["extended with retake", () => extendedFinished(data, retakeSession(data, 4321, "short")), ["extended", "retake"]],
      ["rapid with same position", rapidSamePosition, ["rapid", "samePosition"]],
      ["timeout with unanswered", () => unansweredSession(data, 99, "standard"), ["unanswered"]],
      ["extended", () => extendedFinished(data, finishedSession(data, 4321, "short", MIXED)), ["extended"]],
      ["timeout", () => timedOutSession(data, 99, "standard"), ["timeout"]],
    ];
    for (const locale of LOCALES) {
      const t = tr(locale);
      for (const [label, make, notes] of cases) {
        const where = `${locale} ${label}`;
        localStorage.clear();
        const session = make();
        const result = computeResult(session, data);
        expect(claimNotes(result.outsideClaim), where).toEqual(notes);

        const view = renderScreen(<ResultScreen />, { path: "/result", data, session, locale });
        expect(noteKinds(view.container), where).toEqual(notes);
        for (const note of notes) {
          expect(view.container.querySelector(`[data-interval-note="${note}"]`)?.textContent, `${where} ${note}`).toBe(
            t(`result.interval.note.${note as ClaimNote}`),
          );
        }
        cleanup();

        const details = renderScreen(<ResultDetailsScreen />, { path: "/result/details", data, session, locale });
        const c = details.container;
        const own = notes.filter((n) => n !== "extended" && n !== "timeout");
        expect(noteKinds(c), where).toEqual(own);
        expect(c.querySelectorAll("[data-interval-extended]").length, where).toBe(notes.includes("extended") ? 1 : 0);
        expect(c.querySelectorAll("[data-interval-timeout]").length, where).toBe(notes.includes("timeout") ? 1 : 0);
        // Paragraphs of the interval section follow claimNotes' order.
        const order = [...c.querySelectorAll("[data-interval-extended], [data-interval-timeout], [data-interval-note]")].map(
          (p) =>
            p.hasAttribute("data-interval-extended")
              ? "extended"
              : p.hasAttribute("data-interval-timeout")
                ? "timeout"
                : (p.getAttribute("data-interval-note") ?? ""),
        );
        expect(order, where).toEqual(notes);
        expect(c.querySelector("[data-conditions]")?.textContent, where).toContain(t("details.conditions.body"));
        cleanup();
      }
    }
  });

  it("a just-continued session renders neither θ nor an estimate, without throwing", () => {
    const data = fixtureData();
    const session = extendSession(finishedSession(data, 4321, "short", MIXED), data, Date.now());
    expect(session).toMatchObject({ mode: "standard", status: "in-progress" });
    expect(computeResult(session, data).corrected).toBeNull();
    for (const ui of [<ResultScreen key="r" />, <ResultDetailsScreen key="d" />]) {
      const { container } = renderScreen(ui, { path: "/result", data, session });
      expect(container.querySelector("[data-theta]")).toBeNull();
      expect(container.querySelector("[data-theta-values]")).toBeNull();
      expect(container.querySelector("[data-norm]")).toBeNull();
      cleanup();
    }
  });
});
