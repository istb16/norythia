import { describe, expect, it } from "vitest";
import { correctEstimate, type CorrectedEstimate } from "../../core/irt/correction.ts";
import { MAX_WEIGHTED_LENGTH, weightedLength } from "../../core/share/share.ts";
import { eapFromTotals, makeTotalsEap } from "../../core/symmetry-span/eap.ts";
import { buildTaskShare } from "../../core/share/taskShare.ts";
import { sspanShippedFiles } from "../../core/symmetry-span/testing.ts";
import { format, type Locale, type Translate } from "../../i18n/index.ts";
import { en } from "../../i18n/messages/en.ts";
import { ja } from "../../i18n/messages/ja.ts";
import type { SspanStatus } from "../../core/symmetry-span/schemas.ts";
import { iqOf, thetaShare } from "../task/thetaResult.ts";
import { conditionText } from "./result.ts";

const data = sspanShippedFiles();
const count = data.items.setSizes.length * data.model.occurrencesPerSetSize;
const CATALOGS = { ja, en } as const;
const translator = (locale: Locale): Translate => (key, vars) => format(CATALOGS[locale][key], vars);

/** Every corrected estimate a sitting can reach: one per vector of per-set-size totals. */
function reachable(): CorrectedEstimate[] {
  const items = data.items.setSizes;
  const engine = makeTotalsEap(items, data.model.quadrature);
  const counts = items.map(() => data.model.occurrencesPerSetSize);
  const tops = items.map((i) => data.model.occurrencesPerSetSize * i.b.length);
  const out: CorrectedEstimate[] = [];
  const totals = items.map(() => 0);
  const walk = (j: number) => {
    if (j === items.length) {
      const eap = eapFromTotals(engine, totals, counts);
      out.push(correctEstimate(eap, data.correction.forms.standard, data.correction.theta));
      return;
    }
    for (let x = 0; x <= (tops[j] as number); x++) {
      totals[j] = x;
      walk(j + 1);
    }
  };
  walk(0);
  return out;
}

describe("symmetry span share", () => {
  const estimates = reachable();
  const sample = estimates[Math.floor(estimates.length / 2)] as CorrectedEstimate;

  it.each(["ja", "en"] as const)("every reachable result fits the limit with the value and every qualification (%s)", (locale) => {
    const t = translator(locale);
    let longest = 0;
    for (const corrected of estimates) {
      for (const includeTheta of [false, true]) {
        for (const outside of [false, true]) {
          const share = thetaShare(t, "sspan", data, corrected, { count, includeTheta, includeEstimate: true, outside, experimental: true });
          longest = Math.max(longest, weightedLength(share.text));
          expect(weightedLength(share.text)).toBeLessThanOrEqual(MAX_WEIGHTED_LENGTH);
          expect(share.text).toContain(t("sspan.share.limits", { ageMin: data.scale.norms?.reference.ageMin ?? 0, ageMax: data.scale.norms?.reference.ageMax ?? 0 }));
          expect(share.text).toContain(t("sspan.share.notComparable"));
          expect(share.text).toContain(t("sspan.share.experimental"));
        }
      }
    }
    expect(estimates.length).toBeGreaterThan(1000);
    expect(longest).toBeGreaterThan(0);
  });

  it.each(["ja", "en"] as const)("the experimental line appears only when experimental (%s)", (locale) => {
    const t = translator(locale);
    for (const includeEstimate of [false, true]) {
      const on = thetaShare(t, "sspan", data, sample, { count, includeTheta: false, includeEstimate, outside: false, experimental: true });
      const off = thetaShare(t, "sspan", data, sample, { count, includeTheta: false, includeEstimate, outside: false, experimental: false });
      expect(on.text).toContain(t("sspan.share.experimental"));
      expect(off.text).not.toContain(t("sspan.share.experimental"));
    }
  });

  it.each(["ja", "en"] as const)("without the value there is no named value, limits or comparison note (%s)", (locale) => {
    const t = translator(locale);
    const share = thetaShare(t, "sspan", data, sample, { count, includeTheta: true, includeEstimate: false, outside: false, experimental: false });
    expect(share.line).toBe("full");
    expect(share.theta).toBe(true);
    expect(share.text).not.toMatch(/IQ/);
    expect(share.text).not.toContain(t("sspan.share.notComparable"));
  });

  it.each(["ja", "en"] as const)("the indicative interval wording follows the flags (%s)", (locale) => {
    const t = translator(locale);
    const sample = estimates.find((e) => {
      const iq = iqOf(data, e);
      return iq !== null && iq.lo.bound === null && iq.hi.bound === null;
    }) as CorrectedEstimate;
    const plain = thetaShare(t, "sspan", data, sample, { count, includeTheta: false, includeEstimate: true, outside: false, experimental: false });
    const outside = thetaShare(t, "sspan", data, sample, { count, includeTheta: false, includeEstimate: true, outside: true, experimental: false });
    expect(plain.text).not.toBe(outside.text);
  });
});

describe("share fallback", () => {
  const parts = (value: string | null, filler: number) => ({
    line: `L${"x".repeat(filler)}`,
    lineWithTheta: `LT${"x".repeat(filler)}`,
    lineShort: "S",
    lineShortWithTheta: "ST",
    value,
    qualifications: ["Q1", "Q2"],
    separator: " ",
  });
  const url = "https://example.org";

  it("keeps the full line when it fits", () => {
    expect(buildTaskShare(parts("V", 0), true, url)).toMatchObject({ line: "full", theta: true });
    expect(buildTaskShare(parts("V", 0), false, url)).toMatchObject({ line: "full", theta: false });
  });

  it("shortens line 1 first, keeping θ", () => {
    const share = buildTaskShare(parts("V", 270), true, url);
    expect(share).toMatchObject({ line: "short", theta: true });
    expect(share.text.split("\n")).toEqual(["ST", "V", "Q1 Q2", `${url} #NORYTHIA`]);
  });

  it("then leaves θ out, then line 1, never the value or the qualifications", () => {
    // With a 23-weight URL and the hashtag, "ST" + 237 value characters is exactly at the limit.
    expect(buildTaskShare(parts("v".repeat(237), 270), true, url)).toMatchObject({ line: "short", theta: true });
    expect(buildTaskShare(parts("v".repeat(238), 270), true, url)).toMatchObject({ line: "short", theta: false });
    const longer = "v".repeat(239);
    const share = buildTaskShare(parts(longer, 270), true, url);
    expect(share).toMatchObject({ line: null, theta: false });
    expect(share.text.split("\n")).toEqual([longer, "Q1 Q2", `${url} #NORYTHIA`]);
  });
});

describe("conditionText", () => {
  const t = translator("en");
  type Condition = SspanStatus["conditions"][number];
  const a1 = (refits?: { total: number; failed: number }, value = 0.012345): Condition =>
    ({ id: "A1", value, threshold: 0.05, direction: "min", ...(refits ? { refits, maxFailedShare: 0.01 } : {}), met: false }) as Condition;

  it("gives the value and the threshold when the condition has no refit count", () => {
    expect(conditionText(t, { id: "A3", value: 0.5, threshold: 0.7, direction: "min", met: false })).toBe(
      "Marginal reliability of the shown θ: 0.5000 (needed: at least 0.70)",
    );
  });

  it("adds nothing when the failed-refit share is at the cap", () => {
    expect(conditionText(t, a1({ total: 1000, failed: 10 }))).toBe("Pairwise fit: p-value 0.0123 (needed: at least 0.05)");
  });

  it("adds the share and its cap when the failed-refit share is above the cap", () => {
    expect(conditionText(t, a1({ total: 1000, failed: 11 }))).toBe(
      "Pairwise fit: p-value 0.0123 (needed: at least 0.05) share of failed refits 0.0110 (needed: at most 0.01)",
    );
  });
});
