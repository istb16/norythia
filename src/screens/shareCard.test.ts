import { describe, expect, it } from "vitest";
import { computeMrotResult } from "../core/mental-rotation/engine.ts";
import { experimental as mrotExperimental } from "../core/mental-rotation/schemas.ts";
import { playMrot, WRONG as MROT_WRONG } from "../core/mental-rotation/testing.ts";
import { defaultReference, estimateNormed } from "../core/norms/norms.ts";
import { computeResult, isOutsideClaim } from "../core/session/engine.ts";
import { buildShareCard, cardTexts, iqRange, type ShareCard } from "../core/share/card.ts";
import { scodeNotes } from "../core/symbol-coding/conditions.ts";
import { computeScodeResult } from "../core/symbol-coding/engine.ts";
import { experimental as scodeExperimental } from "../core/symbol-coding/schemas.ts";
import { playScode } from "../core/symbol-coding/testing.ts";
import { computeSspanResult } from "../core/symmetry-span/engine.ts";
import { experimental as sspanExperimental } from "../core/symmetry-span/schemas.ts";
import { playSspan } from "../core/symmetry-span/testing.ts";
import { findCatalogViolations } from "../i18n/claims.ts";
import { format, type Locale, type Translate } from "../i18n/index.ts";
import { en } from "../i18n/messages/en.ts";
import { ja } from "../i18n/messages/ja.ts";
import { formatThetaBound, referenceName } from "./format.ts";
import { cardFor as mrotCard, shareFor as mrotShare } from "./mental-rotation/result.ts";
import { estimateCard, thetaCard } from "./shareCard.ts";
import { cardFor as scodeCard, shareFor as scodeShare } from "./symbol-coding/result.ts";
import { cardFor as sspanCard, shareFor as sspanShare } from "./symmetry-span/result.ts";
import { finishedSession, mrotShippedData, scodeShippedData, shippedData, sspanShippedData } from "./testing.tsx";

const CATALOGS = { ja, en } as const;
const LOCALES = ["ja", "en"] as const satisfies readonly Locale[];
const tr = (locale: Locale): Translate => (key, vars) => format(CATALOGS[locale][key], vars);
const BOXES = [
  [false, false],
  [true, false],
  [false, true],
  [true, true],
] as const;

/** The card's texts read as one block of the task's namespace pass the wording checks and resolve every placeholder. */
function expectClean(card: ShareCard, key: string, label: string): void {
  const texts = cardTexts(card);
  for (const text of texts) expect(text, label).not.toMatch(/\{\w+\}/);
  expect(findCatalogViolations([[key, texts.join("\n")]]), label).toEqual([]);
}

describe("share image cards (#47)", () => {
  it("figural reasoning: follows the boxes, names the reference, and passes the wording checks", () => {
    const data = shippedData();
    const norms = data.scale.norms;
    if (!norms) throw new Error("the shipped scale has norms");
    const result = computeResult(finishedSession(data), data);
    const corrected = result.corrected;
    if (!corrected) throw new Error("no corrected estimate");
    const outside = isOutsideClaim(result);
    for (const locale of LOCALES) {
      const t = tr(locale);
      const reference = defaultReference(norms, locale);
      const overall = estimateNormed(corrected, reference.overall, norms);
      for (const [withTheta, withEstimate] of BOXES) {
        const label = `${locale} θ:${withTheta} estimate:${withEstimate}`;
        const card = buildShareCard({
          title: t("result.share.image.title", { version: t("form.standard.name"), count: result.itemCount }),
          estimate: withEstimate
            ? estimateCard(t, t("norm.result.iq", { reference: referenceName(t, reference) }), overall.iq, outside, iqRange(norms))
            : null,
          theta: withTheta
            ? thetaCard(t, t("result.scoreLabel"), { value: formatThetaBound(corrected.theta, t), lo: formatThetaBound(corrected.lo, t), hi: formatThetaBound(corrected.hi, t) }, outside)
            : null,
          notes: [],
        });
        expectClean(card, "result.share.image.card", label);
        expect(card.axis !== null, label).toBe(withEstimate);
        expect(card.secondary !== null, label).toBe(withTheta && withEstimate);
        if (withEstimate) expect(card.primary?.label, label).toContain(referenceName(t, reference));
      }
    }
  });

  it("symmetry span and mental rotation: the image carries the text's qualifying lines with the value", () => {
    const sspanData = sspanShippedData();
    const mrotData = mrotShippedData();
    const NOW = Date.UTC(2026, 5, 1);
    const sspanSession = { ...playSspan(sspanData, 7, NOW), completedDay: 0 };
    const sspanResult = computeSspanResult(sspanSession, sspanData);
    const mrotResult = computeMrotResult(playMrot(mrotData, 7, NOW, { play: MROT_WRONG }), mrotData);
    const cases = [
      ["sspan", sspanResult.corrected, sspanSession.trials.length, sspanExperimental(sspanData.status), sspanCard, sspanShare, sspanData],
      ["mrot", mrotResult.corrected, mrotResult.reached.total, mrotExperimental(mrotData.status), mrotCard, mrotShare, mrotData],
    ] as const;
    for (const [key, corrected, count, isExperimental, card, share, data] of cases) {
      if (!corrected) throw new Error(`${key}: no corrected estimate`);
      for (const locale of LOCALES) {
        const t = tr(locale);
        for (const [includeTheta, includeEstimate] of BOXES) {
          const options = { count, includeTheta, includeEstimate, outside: false, experimental: isExperimental };
          const label = `${key} ${locale} θ:${includeTheta} estimate:${includeEstimate}`;
          // @ts-expect-error -- each case pairs its own data with its own builders.
          const c: ShareCard = card(t, data, corrected, options);
          // @ts-expect-error -- as above.
          const text: string = share(t, data, corrected, options).text;
          expectClean(c, `${key}.share.image.card`, label);
          for (const note of c.notes) expect(text, label).toContain(note);
          expect(c.axis !== null, label).toBe(includeEstimate);
          expect(c.notes.length > 0, label).toBe(includeEstimate || isExperimental);
          if (includeTheta) expect(cardTexts(c), label).toContain(t(`${key}.result.scoreLabel`));
        }
      }
    }
  });

  it("symbol coding: the image carries the text's qualifying lines with the value", () => {
    const data = scodeShippedData();
    const result = computeScodeResult(playScode(data, 7, Date.UTC(2026, 5, 1), { responses: 40 }), data);
    const pooled = result.pooled;
    if (!pooled) throw new Error("no pooled reading");
    const isExperimental = scodeExperimental(data.status);
    for (const locale of LOCALES) {
      const t = tr(locale);
      for (const [includeZ, includeEstimate] of BOXES) {
        const options = { includeZ, includeEstimate, notes: scodeNotes(result), experimental: isExperimental };
        const label = `scode ${locale} z:${includeZ} estimate:${includeEstimate}`;
        const card = scodeCard(t, data, pooled, options);
        const text = scodeShare(t, data, pooled, options).text;
        expectClean(card, "scode.share.image.card", label);
        for (const note of card.notes) expect(text, label).toContain(note);
        expect(card.axis !== null, label).toBe(includeEstimate);
        if (includeZ) expect(cardTexts(card), label).toContain(t("scode.result.scoreLabel"));
      }
    }
  });
});
