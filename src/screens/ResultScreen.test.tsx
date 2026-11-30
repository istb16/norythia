// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SITE_URL } from "../config.ts";
import { estimateNormed, groupFor, sensitivity, type NormedScore } from "../core/norms/norms.ts";
import { computeResult } from "../core/session/engine.ts";
import { format, type MessageKey } from "../i18n/index.ts";
import { en } from "../i18n/messages/en.ts";
import { ja as jaMessages } from "../i18n/messages/ja.ts";
import { formatBound, formatScoreBound, formatTheta } from "./format.ts";
import { ResultDetailsScreen } from "./ResultDetailsScreen.tsx";
import { ResultScreen } from "./ResultScreen.tsx";
import { finishedSession, renderScreen, shippedData } from "./testing.tsx";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const OPEN = "Open the post on X";

function setup() {
  const data = shippedData();
  const session = finishedSession(data);
  const theta = formatTheta(computeResult(session, data).theta);
  renderScreen(<ResultScreen />, { path: "/result", data, session });
  return { theta };
}

function textarea(): HTMLTextAreaElement {
  return screen.getByRole("textbox", { name: "Text to post" }) as HTMLTextAreaElement;
}

function shareLink(): HTMLAnchorElement {
  return screen.getByRole("link", { name: new RegExp(OPEN) }) as HTMLAnchorElement;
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

  it("shows the score, interval and retention notice", () => {
    const { theta } = setup();
    expect(screen.getByText(theta)).toBeTruthy();
    expect(screen.getByText(en["result.retention"])).toBeTruthy();
    expect(screen.getByRole("link", { name: en["result.details"] }).getAttribute("href")).toBe("/result/details");
  });

  it("shows θ, the interval and the reference line, and no band", () => {
    const data = shippedData();
    const session = finishedSession(data);
    const result = computeResult(session, data);
    expect(result.itemCount).toBe(data.items.items.length);
    expect(Object.keys(result).filter((key) => key.startsWith("band"))).toEqual([]);
    const lo = formatBound(result.lo);
    const hi = formatBound(result.hi);

    const { container } = renderScreen(<ResultScreen />, { path: "/result", data, session });
    expect(screen.getByText(formatTheta(result.theta))).toBeTruthy();
    expect(screen.getByText(`Approx. 95% interval: ${lo} to ${hi}`)).toBeTruthy();
    expect(screen.getByText(`Items answered: ${data.items.items.length}`)).toBeTruthy();
    expect(screen.getByText(en["result.referenceNote"])).toBeTruthy();
    expect(container.textContent).not.toMatch(/band/i);
    // The score, the estimate and the share sections have headings.
    const norms = data.scale.norms;
    if (!norms) throw new Error("the shipped scale has norms");
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      en["result.scoreLabel"],
      format(en["norm.result.heading"], { ageMin: norms.population.ageMin, ageMax: norms.population.ageMax }),
      en["result.share.heading"],
    ]);
    cleanup();

    const ja = renderScreen(<ResultScreen />, { path: "/result", data, session, locale: "ja" });
    expect(screen.getByText(`約 95% 区間: ${lo} 〜 ${hi}`)).toBeTruthy();
    expect(screen.getByText(jaMessages["result.referenceNote"])).toBeTruthy();
    expect(ja.container.textContent).not.toContain("段階");
  });
});

/** The shipped data with its norms, and the expected whole-population estimate. */
function shippedNorms() {
  const data = shippedData();
  const norms = data.scale.norms;
  if (!norms) throw new Error("the shipped scale has norms");
  const session = finishedSession(data);
  const result = computeResult(session, data);
  return { data, norms, session, result, overall: estimateNormed(result, groupFor(norms, null), norms) };
}

/** "value / lo to hi" of one displayed score, as the screen renders it (English). */
function scoreTexts(block: Element, kind: "iq" | "deviation"): string[] {
  const row = block.querySelector(`[data-norm="${kind}"]`);
  return [...(row?.querySelectorAll("p") ?? [])].map((p) => p.textContent ?? "");
}

function expected(score: NormedScore): string[] {
  const t = (key: MessageKey, vars?: Record<string, string | number>) => format(en[key], vars);
  return [
    formatScoreBound(score.value, t),
    `Approx. 95% interval: ${formatScoreBound(score.lo, t)} to ${formatScoreBound(score.hi, t)}`,
  ];
}

function estimateBox(): HTMLInputElement {
  return screen.getByRole("checkbox", { name: en["norm.share.include"] }) as HTMLInputElement;
}

function ageSelect(): HTMLSelectElement {
  return screen.getByRole("combobox", { name: en["norm.age.label"] }) as HTMLSelectElement;
}

describe("ResultScreen estimates", () => {
  it("shows estimates from data", () => {
    const { data, norms, session, overall } = shippedNorms();
    const { container } = renderScreen(<ResultScreen />, { path: "/result", data, session });
    const block = container.querySelector("[data-norms]");
    expect(block).not.toBeNull();
    if (!block) return;
    expect(scoreTexts(block, "iq")).toEqual([en["norm.result.iq"], ...expected(overall.iq)]);
    expect(scoreTexts(block, "deviation")).toEqual([en["norm.result.deviation"], ...expected(overall.deviation)]);
    expect(block.textContent).toContain(en["norm.result.note"]);
    // Integers only, and the interval contains the value.
    for (const score of [overall.iq, overall.deviation]) {
      for (const point of [score.value, score.lo, score.hi]) expect(Number.isInteger(point.value)).toBe(true);
      expect(score.lo.value).toBeLessThanOrEqual(score.value.value);
      expect(score.value.value).toBeLessThanOrEqual(score.hi.value);
    }
    // The select lists "not specified" and every band from the data.
    expect([...ageSelect().options].map((o) => o.textContent)).toEqual([
      en["norm.age.none"],
      ...norms.ageGroups.map((g) => format(en["norm.age.option"], { ageMin: g.ageMin, ageMax: g.ageMax })),
    ]);
    expect(ageSelect().value).toBe("");
    expect(screen.getByText(format(en["norm.age.hint"], { ageMax: norms.population.ageMax }))).toBeTruthy();
    expect(screen.getByText(en["norm.share.scope"])).toBeTruthy();
  });

  it("hides the estimate block when the scale has no norms", () => {
    const { data, session } = shippedNorms();
    const bare = { ...data, scale: { ...data.scale, norms: null } };
    const { container } = renderScreen(<ResultScreen />, { path: "/result", data: bare, session });
    expect(container.querySelector("[data-norms]")).toBeNull();
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByRole("checkbox", { name: en["norm.share.include"] })).toBeNull();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      en["result.scoreLabel"],
      en["result.share.heading"],
    ]);
  });

  it("age group", () => {
    const { data, norms, session, result } = shippedNorms();
    const { container } = renderScreen(<ResultScreen />, { path: "/result", data, session });
    const region = container.querySelector("[data-norm-age]");
    expect(region?.getAttribute("aria-live")).toBe("polite");
    expect(region?.textContent).toBe("");

    const storedBefore = { ...localStorage };
    const sessionBefore = { ...sessionStorage };
    const href = window.location.href;
    const shareBefore = textarea().value;

    const band = norms.ageGroups[norms.ageGroups.length - 1];
    if (!band) throw new Error("the shipped scale has age groups");
    fireEvent.change(ageSelect(), { target: { value: band.id } });
    expect(ageSelect().value).toBe(band.id);
    const ageEstimate = estimateNormed(result, groupFor(norms, band.id), norms);
    expect(region?.querySelector("h3")?.textContent).toBe(
      format(en["norm.result.ageRow"], { ageMin: band.ageMin, ageMax: band.ageMax }),
    );
    if (!region) return;
    expect(scoreTexts(region, "iq")).toEqual([en["norm.result.iq"], ...expected(ageEstimate.iq)]);
    expect(scoreTexts(region, "deviation")).toEqual([
      en["norm.result.deviation"],
      ...expected(ageEstimate.deviation),
    ]);

    // The choice is not stored, put in the URL or added to the share text.
    expect({ ...localStorage }).toEqual(storedBefore);
    expect({ ...sessionStorage }).toEqual(sessionBefore);
    expect(window.location.href).toBe(href);
    expect(textarea().value).toBe(shareBefore);

    fireEvent.change(ageSelect(), { target: { value: "" } });
    expect(region.textContent).toBe("");
  });

  it("share default", () => {
    setup();
    expect(estimateBox().checked).toBe(false);
    expect(textarea().value).not.toMatch(/IQ|reference value/);
    expect(decodedText()).not.toMatch(/IQ/);
  });

  it("share value", () => {
    const { data, norms, session, overall } = shippedNorms();
    renderScreen(<ResultScreen />, { path: "/result", data, session });
    const band = norms.ageGroups[0];
    if (!band) throw new Error("the shipped scale has age groups");
    fireEvent.change(ageSelect(), { target: { value: band.id } });
    fireEvent.click(estimateBox());
    expect(estimateBox().checked).toBe(true);

    const t = (key: MessageKey, vars?: Record<string, string | number>) => format(en[key], vars);
    const line = format(en["norm.share.line"], {
      ageMin: norms.population.ageMin,
      ageMax: norms.population.ageMax,
      iq: formatScoreBound(overall.iq.value, t),
      lo: formatScoreBound(overall.iq.lo, t),
      hi: formatScoreBound(overall.iq.hi, t),
    });
    expect(textarea().value).toBe(`${en["result.share.line"]}\n${line}\n${SITE_URL} #NORYTHIA`);
    expect(decodedText()).toBe(textarea().value);

    fireEvent.click(estimateBox());
    expect(textarea().value).not.toContain(line);
  });
});

describe("ResultDetailsScreen", () => {
  it("has the reference-group section", () => {
    const data = shippedData();
    const session = finishedSession(data);
    renderScreen(<ResultDetailsScreen />, { path: "/result/details", data, session });
    expect(screen.getByRole("heading", { level: 2, name: en["details.reference.heading"] })).toBeTruthy();
    expect(screen.getByText(en["details.reference.body"])).toBeTruthy();
    expect(screen.getByText(en["details.theta.body"])).toBeTruthy();
  });

  it("explains the estimates, with the sensitivity computed from the data", () => {
    const { data, norms, session, result } = shippedNorms();
    const { container } = renderScreen(<ResultDetailsScreen />, { path: "/result/details", data, session });
    const sections = [...container.querySelectorAll("[data-norm-details]")].map((s) =>
      s.getAttribute("data-norm-details"),
    );
    expect(sections).toEqual(["what", "chain", "assumptions", "limits", "population", "sensitivity"]);
    for (const section of container.querySelectorAll("[data-norm-details] p")) {
      expect(section.textContent).not.toMatch(/\{\w+\}/);
    }

    const shifted = sensitivity(result, norms);
    const t = (key: MessageKey, vars?: Record<string, string | number>) => format(en[key], vars);
    const text = container.querySelector('[data-norm-details="sensitivity"] p')?.textContent ?? "";
    expect(text).toBe(
      format(en["norm.details.sensitivity.body"], {
        allowance: norms.chain.selectionAllowance.toFixed(2),
        ifLower: formatScoreBound(shifted.usMeanLower.iq.value, t),
        ifHigher: formatScoreBound(shifted.usMeanHigher.iq.value, t),
      }),
    );
    // A lower US mean puts the respondent higher relative to Japanese adults.
    expect(shifted.usMeanLower.iq.value.value).toBeGreaterThanOrEqual(shifted.usMeanHigher.iq.value.value);
  });

  it("states that the estimates are not guaranteed above the estimate sections", () => {
    const { data, session } = shippedNorms();
    const { container } = renderScreen(<ResultDetailsScreen />, { path: "/result/details", data, session });
    const notice = screen.getByText(en["disclaimer.estimate"]);
    const first = container.querySelector("[data-norm-details]");
    expect(first).not.toBeNull();
    expect(notice.compareDocumentPosition(first as Element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("has no estimate sections when the scale has no norms", () => {
    const { data, session } = shippedNorms();
    const bare = { ...data, scale: { ...data.scale, norms: null } };
    const { container } = renderScreen(<ResultDetailsScreen />, { path: "/result/details", data: bare, session });
    expect(container.querySelectorAll("[data-norm-details]")).toHaveLength(0);
    expect(screen.queryByText(en["disclaimer.estimate"])).toBeNull();
  });
});
