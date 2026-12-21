// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { LoadedData } from "../core/data/load.ts";
import type { Norms, ReferenceId } from "../core/data/schemas.ts";
import { normsFixture, normsFixtureWith } from "../core/norms/testing.ts";
import type { SourceEntry } from "../core/sources/sources.ts";
import { REFERENCE_NAMES } from "../i18n/claims.ts";
import { format } from "../i18n/index.ts";
import { en } from "../i18n/messages/en.ts";
import { ja } from "../i18n/messages/ja.ts";
import { RETAKE_DAYS } from "../config.ts";
import { methodVars, SourcesScreen } from "./SourcesScreen.tsx";
import { renderScreen, shippedData } from "./testing.tsx";

afterEach(cleanup);

const METHOD_KEYS = [
  "items",
  "model",
  "estimation",
  "interval",
  "order",
  "short",
  "timing",
  "conditions",
  "reference",
  "notScored",
  "status",
] as const;

/**
 * Sections about the estimated values shown in English with both references
 * (the deviation section is shown only in Japanese with the Japanese reference).
 */
const NORM_METHOD_KEYS = ["norms", "normsScale", "normsUs", "normsJp", "normsLimits"] as const;

/** Every section about the estimated values, in display order. */
const ALL_NORM_METHOD_KEYS = ["norms", "normsScale", "normsDeviation", "normsUs", "normsJp", "normsLimits"] as const;

const ALL_METHOD_KEYS = [...METHOD_KEYS, ...NORM_METHOD_KEYS];

const CATALOG = { ja, en } as const;
const PLACEHOLDER = /\{\w+\}/;

function withNorms(norms: Norms | null): LoadedData {
  const data = shippedData();
  return { ...data, scale: { ...data.scale, norms } };
}

function shownSections(container: HTMLElement): string[] {
  return [...container.querySelectorAll("[data-method]")]
    .map((s) => s.getAttribute("data-method") ?? "")
    .filter((key) => (ALL_NORM_METHOD_KEYS as readonly string[]).includes(key));
}

const FIXTURE: readonly SourceEntry[] = [
  {
    id: "alpha2001",
    authors: "Alpha, A.",
    year: 2001,
    title: "A fixture title",
    venue: "Fixture Journal, 1(2), 3–4",
    doi: "10.0000/fixture.1",
    usedFor: ["items", "estimation"],
  },
  {
    id: "beta1999",
    authors: "Beta, B., & Gamma, G.",
    year: 1999,
    title: "Another fixture",
    venue: "Fixture Press",
    url: "https://example.org/fixture",
    usedFor: ["parameters"],
  },
];

function fixtureData(): LoadedData {
  const data = shippedData();
  // 60 of the 64 structures (120 items), so the session length is not the shipped one either.
  const templates = [...new Set(data.items.items.map((item) => item.source.template))].sort((x, y) => x - y).slice(0, 60);
  const kept = data.items.items.filter((item) => templates.includes(item.source.template));
  return {
    ...data,
    items: { ...data.items, items: kept.map((item) => ({ ...item, c: 0.2 })) },
    model: {
      ...data.model,
      cat: { shortItems: 35, topK: 7 },
      timing: { itemSeconds: 45, warningSeconds: 37 },
      conditions: {
        rapid: { seconds: 2, count: 3, of: 12 },
        unanswered: { count: 2, of: 10 },
        samePosition: { maxFalseFlag: 1e-4 },
      },
    },
    // Only the explanation reads these; the tables themselves are not used here.
    correction: {
      ...data.correction,
      theta: data.correction.theta.map((t) => Math.round(t * 9) / 10),
      method: { ...data.correction.method, replications: 12345 },
    },
  };
}

function methodText(container: HTMLElement, key: string): string {
  return container.querySelector(`[data-method="${key}"] p`)?.textContent ?? "";
}

describe("SourcesScreen", () => {
  it("list", () => {
    const { container } = renderScreen(<SourcesScreen sources={FIXTURE} />, { path: "/sources" });
    const entries = container.querySelectorAll("[data-source]");
    expect(entries).toHaveLength(2);

    const [a, b] = entries;
    expect(a?.textContent).toBe(
      "Alpha, A. (2001). A fixture title. Fixture Journal, 1(2), 3–4." +
        "DOI: 10.0000/fixture.1" +
        en["sources.usage.items"] +
        en["sources.usage.estimation"],
    );
    expect(a?.querySelector("a")?.getAttribute("href")).toBe("https://doi.org/10.0000/fixture.1");
    expect(a?.querySelectorAll("li")).toHaveLength(2);

    expect(b?.textContent).toBe(
      "Beta, B., & Gamma, G. (1999). Another fixture. Fixture Press." +
        en["sources.link"] +
        en["sources.usage.parameters"],
    );
    expect(b?.querySelector("a")?.getAttribute("href")).toBe("https://example.org/fixture");
    expect(b?.querySelectorAll("li")).toHaveLength(1);

    expect(screen.queryByText(en["sources.empty"])).toBeNull();
    // Method sections cite the listed ids for their step.
    expect(container.querySelector('[data-method="estimation"]')?.textContent).toContain("alpha2001");
    expect(container.querySelector('[data-method="interval"]')?.textContent).toContain("alpha2001");
    expect(container.querySelector('[data-method="reference"]')?.textContent).toContain("beta1999");
    expect(container.querySelector('[data-method="order"]')?.textContent).not.toContain("alpha2001");
    expect(container.querySelector('[data-method="order"]')?.textContent).not.toContain("beta1999");
  });

  it("empty list", () => {
    const { container } = renderScreen(<SourcesScreen sources={[]} />, { path: "/sources" });
    expect(screen.getByText(en["sources.empty"])).toBeTruthy();
    expect(container.querySelectorAll("[data-source]")).toHaveLength(0);
    expect(container.querySelectorAll("[data-method]")).toHaveLength(ALL_METHOD_KEYS.length);
  });

  it("method from config", () => {
    const data = fixtureData();
    const { container } = renderScreen(<SourcesScreen sources={[]} />, { path: "/sources", data });

    const bankSize = String(data.items.items.length);
    expect(bankSize).toBe("120");
    const number = (n: string) => new RegExp(`(?<![\\d.])${n}(?![\\d.])`);
    expect(methodText(container, "items")).toMatch(number(bankSize));
    // Session lengths are given as the standard and short counts, never the bank size.
    for (const key of ["order", "short"]) {
      expect(methodText(container, key), key).toMatch(number("60"));
      expect(methodText(container, key), key).not.toMatch(number(bankSize));
    }
    expect(methodText(container, "order")).toMatch(number("7"));
    expect(methodText(container, "timing")).toContain("45");
    expect(methodText(container, "timing")).toContain("37");
    expect(methodText(container, "model")).toContain("0.2");
    expect(methodText(container, "short")).toContain("first 35 items");
    expect(methodText(container, "estimation")).toContain("from θ = -3.6 to 3.6");
    expect(methodText(container, "estimation")).toContain("12345 times");
    // Conditions: shares of the fixture's form lengths (35 and 60), the run lengths for
    // p = 1e-4 (10 and 11) and the retake period from the config.
    const conditions = methodText(container, "conditions");
    expect(conditions).toContain("under 2 seconds on at least 3 in 12 of the items (9 items on the Standard form, 15 on");
    expect(conditions).toContain("at least 2 in 10 of the items (7 on the Standard form, 12 on");
    expect(conditions).toContain("at most 0.0001 when choosing by content (10 items on the Standard form, 11 on");
    expect(conditions).toContain(`within ${RETAKE_DAYS} days`);
    // The shipped seconds (3) equal the fixture's count, so they are checked through "under 2 seconds" above.
    for (const shipped of ["4", "16", "6", "13", "14"]) {
      expect(conditions, shipped).not.toMatch(number(shipped));
    }

    // None of the shipped values (30 s, warning at 25 s, c = 0.25, 64 of 128 items,
    // short version of 24, top 5) leak through.
    const all = METHOD_KEYS.map((k) => methodText(container, k)).join("\n");
    for (const shipped of ["30", "25", "64", "128", "24", "5"]) expect(all, shipped).not.toMatch(number(shipped));
    expect(all).not.toContain("0.25");
    expect(all).not.toMatch(/\{\w+\}/);

    expect(methodVars({ ...data, scale: { ...data.scale, norms: null } })).toEqual({
      itemSeconds: 45,
      warningSeconds: 37,
      gridMin: data.model.quadrature.min,
      gridMax: data.model.quadrature.max,
      gridPoints: data.model.quadrature.points,
      bankSize: 120,
      standardCount: 60,
      shortCount: 35,
      topK: 7,
      guess: "0.2",
      thetaMin: -3.6,
      thetaMax: 3.6,
      correctionReplications: 12345,
      rapidSeconds: 2,
      rapidCount: 3,
      rapidOf: 12,
      shortRapid: 9,
      standardRapid: 15,
      unansweredCount: 2,
      unansweredOf: 10,
      shortUnanswered: 7,
      standardUnanswered: 12,
      maxFalseFlag: 1e-4,
      shortRun: 10,
      standardRun: 11,
      retakeDays: RETAKE_DAYS,
    });
  });

  it("lists each distinct guessing value once, in ascending order", () => {
    const data = shippedData();
    // Interleaved, and 1e-7 sorts after 0.5 as a string but before it as a number,
    // so both the numeric sort and the dedup matter.
    const items = data.items.items.map((item, i) => ({ ...item, c: i % 2 === 0 ? 0.5 : 1e-7 }));
    const mixed: LoadedData = { ...data, items: { ...data.items, items } };
    expect(methodVars(mixed).guess).toBe("1e-7, 0.5");

    const { container } = renderScreen(<SourcesScreen sources={[]} />, { path: "/sources", data: mixed });
    expect(methodText(container, "model")).toContain("1e-7, 0.5");
  });

  it("statements", () => {
    const { container } = renderScreen(<SourcesScreen />, { path: "/sources" });
    expect(screen.getByText(en["disclaimer.estimate"])).toBeTruthy();
    expect(screen.getByText(en["sources.note"])).toBeTruthy();
    for (const key of ALL_METHOD_KEYS) {
      const section = container.querySelector(`[data-method="${key}"]`);
      expect(section, key).not.toBeNull();
      expect(methodText(container, key).length, key).toBeGreaterThan(0);
    }
    expect(container.querySelectorAll("[data-method]")).toHaveLength(ALL_METHOD_KEYS.length);
    // The removed band, selection and stopping sections are gone.
    for (const key of ["band", "selection", "stopping"]) {
      expect(container.querySelector(`[data-method="${key}"]`), key).toBeNull();
    }

    // The shipped values reach the text.
    expect(methodVars(shippedData())).toMatchObject({
      itemSeconds: 30,
      warningSeconds: 25,
      bankSize: 128,
      standardCount: 64,
      shortCount: 24,
      topK: 5,
      guess: "0.25",
      thetaMin: -4,
      thetaMax: 4,
      correctionReplications: 80000,
      rapidSeconds: 3,
      rapidCount: 4,
      rapidOf: 16,
      shortRapid: 6,
      standardRapid: 16,
      unansweredCount: 4,
      unansweredOf: 16,
      shortUnanswered: 6,
      standardUnanswered: 16,
      maxFalseFlag: 1e-6,
      shortRun: 13,
      standardRun: 14,
      retakeDays: 90,
    });
    expect(methodText(container, "conditions")).toContain("(13 items on the Standard form, 14 on the Detailed form)");
    expect(methodText(container, "model")).toContain("0.25");
    expect(methodText(container, "reference")).toBe(en["method.reference"]);

    // The MaRs-IB bank and its calibration are listed with their usage lines.
    const zorowitz = container.querySelector('[data-source="zorowitz2023"]');
    expect(zorowitz?.textContent).toContain(en["sources.usage.model"]);
    expect(zorowitz?.textContent).toContain(en["sources.usage.parameters"]);
    expect(container.querySelector('[data-source="chierchia2019"]')?.textContent).toContain(
      en["sources.usage.items"],
    );
    expect(container.querySelector('[data-source="kingsbury1989"]')).toBeNull();
    expect(container.querySelector('[data-method="reference"]')?.textContent).toContain("zorowitz2023");

    // The conditions step cites the calibration study.
    expect(zorowitz?.textContent).toContain(en["sources.usage.conditions"]);
    expect(container.querySelector('[data-method="conditions"]')?.textContent).toContain("zorowitz2023");

    // The norms step cites the calibration, the CPS table and the PIAAC report.
    expect(zorowitz?.textContent).toContain(en["sources.usage.norms"]);
    for (const id of ["zorowitz2023", "oecd2024", "census2022"]) {
      expect(container.querySelector('[data-method="norms"]')?.textContent, id).toContain(id);
    }
  });

  it("fills the estimate sections from the norms in the scale file", () => {
    const norms = normsFixture();
    const withFixture = withNorms(norms);
    const { container } = renderScreen(<SourcesScreen sources={[]} />, { path: "/sources", data: withFixture });

    for (const key of NORM_METHOD_KEYS) expect(methodText(container, key), key).not.toMatch(PLACEHOLDER);
    // Values from the fixture, not from the shipped file.
    const scale = methodText(container, "normsScale");
    expect(scale).toContain(`${norms.scores.iq.mean} + ${norms.scores.iq.sd}z`);
    expect(scale).toContain(`at or below ${norms.display.zMin} or at or above ${norms.display.zMax}`);
    const us = methodText(container, "normsUs");
    expect(us).toContain("US adults aged 18 to 64");
    expect(us).toContain(`(${norms.chain.calibration.n} people: ${norms.chain.calibration.recruited} recruited`);
    expect(us).toContain(`${norms.chain.calibration.excluded} were excluded`);
    expect(us).toContain("a mean of 0.01 and an SD of 0.98");
    expect(us).toContain("the 2022 US population statistics");
    expect(us).toContain("a US adult mean of -0.10 and an SD of 1.03");
    expect(us).toContain("(0.15 in θ units)");
    expect(us).not.toContain("0.30");
    const jp = methodText(container, "normsJp");
    expect(jp).toContain("Japanese adults aged 16 to 65");
    expect(jp).toContain("PIAAC (2023)");
    expect(jp).toContain("mean over the three domains 0.54, SD across domains 0.05");
    expect(jp).toContain("the ratio of the SDs (mean 0.77, SD across domains 0.03)");
    expect(jp).toContain("(0.15 in θ units) and the part for applying the result to Japan (0.15), added up to 0.30");
    expect(jp).toContain(`ages ${norms.chain.us.ageMin} to ${norms.chain.us.ageMax}`);
    // The general text holds no number of its own.
    expect(methodText(container, "norms")).toBe(en["method.norms"]);
    // The dataset credit and disclaimer from the scale file are shown as plain text.
    expect(container.querySelector('[data-method="norms"] [data-attribution]')?.textContent).toBe(norms.attribution);
    expect(methodVars(withFixture)).toMatchObject({
      popAgeMin: 16,
      popAgeMax: 65,
      usYear: 2022,
      bridgeYear: 2023,
      selectionAllowance: "0.15",
      transferAllowance: "0.15",
      jpAllowance: "0.30",
    });
  });

  it("per-reference sections", () => {
    const cases: readonly [readonly ReferenceId[] | null, readonly string[]][] = [
      [["jp", "us"], ["norms", "normsScale", "normsUs", "normsJp", "normsLimits"]],
      [["jp"], ["norms", "normsScale", "normsJp", "normsLimits"]],
      [["us"], ["norms", "normsScale", "normsUs", "normsLimits"]],
      [null, []],
    ];
    for (const locale of ["ja", "en"] as const) {
      for (const [ids, expected] of cases) {
        const label = `${locale} ${ids?.join("+") ?? "null"}`;
        const { container } = renderScreen(<SourcesScreen sources={[]} />, {
          path: "/sources",
          data: withNorms(ids ? normsFixtureWith(ids) : null),
          locale,
        });
        // The deviation section joins in Japanese whenever the Japanese reference is present.
        const shown = locale === "ja" && ids?.includes("jp") ? [...expected.slice(0, 2), "normsDeviation", ...expected.slice(2)] : expected;
        expect(shownSections(container), label).toEqual(shown);
        expect(container.textContent, label).not.toMatch(PLACEHOLDER);
        cleanup();
      }
    }
  });

  it("us-only page does not mention Japanese adults", () => {
    for (const locale of ["ja", "en"] as const) {
      const { container } = renderScreen(<SourcesScreen sources={[]} />, {
        path: "/sources",
        data: withNorms(normsFixtureWith(["us"])),
        locale,
      });
      const jpName = REFERENCE_NAMES[locale].jp;
      const method = container.querySelector('[aria-labelledby="sources-method"]');
      expect(method?.textContent, locale).not.toContain(jpName);
      expect(CATALOG[locale]["sources.method.intro"]).not.toContain(jpName);
      expect(CATALOG[locale]["sources.section.norms"]).not.toContain(jpName);
      cleanup();
    }
  });

  it("no deviation wording in en; the deviation section in ja with the Japanese reference", () => {
    const enView = renderScreen(<SourcesScreen sources={[]} />, { path: "/sources", data: withNorms(normsFixture()) });
    expect(enView.container.querySelector('[data-method="normsDeviation"]')).toBeNull();
    expect(enView.container.textContent).not.toMatch(/deviation score/i);
    cleanup();

    const norms = normsFixture();
    const jaView = renderScreen(<SourcesScreen sources={[]} />, {
      path: "/sources",
      data: withNorms(norms),
      locale: "ja",
    });
    const section = jaView.container.querySelector('[data-method="normsDeviation"]');
    const paragraphs = [...(section?.querySelectorAll("p") ?? [])].map((p) => p.textContent);
    expect(paragraphs).toEqual([
      ja["method.normsDeviation"],
      format(ja["method.normsDeviationScale"], {
        devMean: norms.scores.deviation.mean,
        devSd: norms.scores.deviation.sd,
      }),
    ]);
  });

  it("hides the estimate sections and their disclaimer without norms", () => {
    const { container } = renderScreen(<SourcesScreen />, { path: "/sources", data: withNorms(null) });
    for (const key of ALL_NORM_METHOD_KEYS) {
      expect(container.querySelector(`[data-method="${key}"]`), key).toBeNull();
    }
    expect(container.querySelectorAll("[data-method]")).toHaveLength(METHOD_KEYS.length);
    expect(screen.queryByText(en["disclaimer.estimate"])).toBeNull();
    expect(container.querySelector("[data-attribution]")).toBeNull();
  });

  it("shows the attribution from the scale file", () => {
    const { container, data } = renderScreen(<SourcesScreen sources={[]} />, { path: "/sources" });
    const attribution = data.scale.norms?.attribution ?? "";
    expect(attribution.length).toBeGreaterThan(0);
    expect(container.querySelector("[data-attribution]")?.textContent).toBe(attribution);
  });
});
