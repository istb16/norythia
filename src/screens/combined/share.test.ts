import { describe, expect, it } from "vitest";
import { compositeOf, type Composite, type WeightedComponent } from "../../core/composite/compute.ts";
import { cardTexts } from "../../core/share/card.ts";
import { MAX_WEIGHTED_LENGTH, weightedLength } from "../../core/share/share.ts";
import { findCatalogViolations } from "../../i18n/claims.ts";
import { format, type Locale, type Translate } from "../../i18n/index.ts";
import { en } from "../../i18n/messages/en.ts";
import { ja } from "../../i18n/messages/ja.ts";
import { shippedData } from "../testing.tsx";
import { compositeShare, type ShareScores } from "./share.ts";

const CATALOGS = { ja, en } as const;
const tr = (locale: Locale): Translate => (key, vars) => format(CATALOGS[locale][key], vars);
const MODEL = { rho: 0.4, rhoRange: [0.3, 0.5] as const, tau: 0.33 };
const scale = (() => {
  const norms = shippedData().scale.norms;
  if (!norms) throw new Error("the shipped scale has norms");
  return norms;
})();
const component = (z: number): WeightedComponent => ({ z, lo: z - 0.6, hi: z + 0.6, open: null, weight: 1 });
/** The deviation-style value goes with the Japanese display, as on the result card. */
const scoresOf = (locale: Locale, { iq, deviation }: Composite): ShareScores => ({ iq, deviation: locale === "ja" ? deviation : null });
const CASES = {
  middle: compositeOf([component(0.2), component(-0.1), component(0.4), component(0.1)], MODEL, scale),
  open: compositeOf([{ z: 3, lo: 2.2, hi: Infinity, open: "atOrAbove", weight: 1 }, component(1), component(1.5)], MODEL, scale),
} as const;

describe("the standard mode's share text and image (#18)", () => {
  for (const locale of ["ja", "en"] as const) {
    it(`${locale}: without a Detailed form, the values alone: no interval, no caution, nothing in parentheses (2026-12-25)`, () => {
      const t = tr(locale);
      for (const composite of Object.values(CASES)) {
        for (const outside of [false, true]) {
          const { text, card } = compositeShare(t, scoresOf(locale, composite), scale, { outside, detailed: false }, "https://example.test");
          const [first, iq, ...rest] = text.split("\n");
          expect(first).toBe(t("std.share.line"));
          expect(iq).toBe(`${t("std.result.iq")} ${card.primary?.value ?? "-"}`);
          expect(rest).toEqual([
            ...(locale === "ja" ? [`${ja["std.result.deviation"]} ${card.secondary?.value ?? "-"}`] : []),
            "https://example.test #NORYTHIA",
          ]);
          expect(text).not.toMatch(/[()（）]/);
          expect(findCatalogViolations([["std.share.iqPlain", text]])).toEqual([]);
          // The image keeps the interval and the caution.
          expect(card.notes).toEqual([t("std.share.caution")]);
          expect(cardTexts(card).join("\n")).toMatch(outside ? /目安の区間|Rough interval/ : /95%/);
        }
      }
    });

    for (const [name, composite] of Object.entries(CASES)) {
      for (const outside of [false, true]) {
        const label = `${locale} ${name} detailed outside:${outside}`;
        it(`${label}: the composite in the short words, the caution, within the limit, and clean`, () => {
          const t = tr(locale);
          const { text, card } = compositeShare(t, scoresOf(locale, composite), scale, { outside, detailed: true }, "https://example.test");
          const lines = text.split("\n");
          expect(lines[0]).toBe(t("std.share.line"));
          // The value line: the short name, the value as the image shows it, and the interval kind.
          expect(lines[1]?.startsWith(t("std.result.iq"))).toBe(true);
          expect(lines[1]).toContain(card.primary?.value ?? "-");
          expect(lines[1]?.toLowerCase()).toContain((outside ? t("std.result.rangeOutside") : t("std.result.range")).split(":")[0]?.toLowerCase() ?? "-");
          expect(text).toContain(t("std.share.caution"));
          expect(text.endsWith("https://example.test #NORYTHIA")).toBe(true);
          // The deviation-style value only in the Japanese display, in the text and on the image.
          expect(lines).toHaveLength(locale === "ja" ? 5 : 4);
          if (locale === "ja") expect(lines[2]?.startsWith(ja["std.result.deviation"])).toBe(true);
          expect(card.secondary !== null).toBe(locale === "ja");
          expect(card.primary?.label).toBe(t("std.result.iq"));
          expect(card.axis).not.toBeNull();
          expect(card.notes).toEqual([t("std.share.caution")]);
          expect(weightedLength(text)).toBeLessThanOrEqual(MAX_WEIGHTED_LENGTH);
          for (const s of [text, ...cardTexts(card)]) expect(s, label).not.toMatch(/\{\w+\}/);
          expect(findCatalogViolations([["std.share.text", text]]), label).toEqual([]);
          expect(findCatalogViolations([["std.share.image.card", cardTexts(card).join("\n")]]), label).toEqual([]);
          // No task value and no reference name: those stay on the result screens.
          expect(text).not.toContain(t("std.result.each"));
        });
      }
    }
  }

  it("an open end reads as such in the text", () => {
    const t = tr("en");
    const { text } = compositeShare(t, scoresOf("en", CASES.open), scale, { outside: false, detailed: false });
    expect(text).toContain(en["norm.result.atOrAbove"].replace("{value}", "").trim());
  });
});
