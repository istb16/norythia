import * as v from "valibot";
import { describe, expect, it } from "vitest";
import itemsJson from "../../../public/data/items.v1.json";
import modelJson from "../../../public/data/model.v1.json";
import { HASHTAG, SERVICE_NAME, SITE_URL } from "../../config.ts";
import { ItemsFileSchema, ModelSchema } from "../data/schemas.ts";
import { SESSION_MODES, formLength, type SessionMode } from "../session/engine.ts";
import { findCatalogViolations, findUnqualifiedTerms, REFERENCE_NAMES } from "../../i18n/claims.ts";
import { format } from "../../i18n/index.ts";
import { en } from "../../i18n/messages/en.ts";
import { ja } from "../../i18n/messages/ja.ts";
import { normsFixture } from "../norms/testing.ts";
import {
  MAX_WEIGHTED_LENGTH,
  buildIntentUrl,
  buildShareText,
  isOverLimit,
  weightedLength,
} from "./share.ts";

const CATALOGS = [
  ["ja", ja],
  ["en", en],
] as const;

const SHIPPED_DATA = {
  items: v.parse(ItemsFileSchema, itemsJson),
  model: v.parse(ModelSchema, modelJson),
};

/** The shipped item count of each version. */
const SHIPPED: Readonly<Record<SessionMode, number>> = {
  standard: formLength(SHIPPED_DATA, "standard"),
  short: formLength(SHIPPED_DATA, "short"),
};

/** Each version's name in the catalog with its shipped item count. */
function versions(catalog: typeof ja | typeof en): [string, number][] {
  return SESSION_MODES.map((mode) => [catalog[`form.${mode}.name`], SHIPPED[mode]]);
}

/**
 * The estimate line with the value and both bounds at the display limits (from
 * the fixture's scores and display bounds, formatted as the screen does), for
 * every reference name in both languages, and the longest post built with it.
 */
function linesAtLimits() {
  const norms = normsFixture();
  const { iq } = norms.scores;
  const top = iq.mean + iq.sd * norms.display.zMax;
  const bottom = iq.mean + iq.sd * norms.display.zMin;
  const lines: string[] = [];
  const texts: string[] = [];
  for (const [locale, catalog] of CATALOGS) {
    const bound = (value: number, key: "norm.result.atOrAbove" | "norm.result.atOrBelow") =>
      format(catalog[key], { value });
    for (const name of Object.values(REFERENCE_NAMES[locale])) {
      for (const iqValue of [bound(top, "norm.result.atOrAbove"), bound(bottom, "norm.result.atOrBelow")]) {
        const line = format(catalog["norm.share.line"], {
          reference: name,
          iq: iqValue,
          lo: bound(bottom, "norm.result.atOrBelow"),
          hi: bound(top, "norm.result.atOrAbove"),
        });
        lines.push(line);
        for (const [version, count] of versions(catalog)) {
          texts.push(
            buildShareText(format(catalog["result.share.lineWithTheta"], { version, count, theta: "-10.00" }), line),
          );
        }
      }
    }
  }
  return { lines, texts };
}

describe("share", () => {
  it("encoding", () => {
    const text = "図形の推理 #タグ & more\n2 行目";
    const url = new URL(buildIntentUrl(text));
    expect(url.host).toBe("x.com");
    expect(url.pathname).toBe("/intent/tweet");
    const encoded = buildIntentUrl(text).split("?text=")[1] ?? "";
    expect(encoded).not.toMatch(/[#&\n ]/);
    expect(decodeURIComponent(encoded)).toBe(text);
    expect(url.searchParams.get("text")).toBe(text);
  });

  it("defaults", () => {
    const line = format(ja["result.share.line"], { version: ja["form.standard.name"], count: SHIPPED.standard });
    const text = buildShareText(line);
    expect(text).toBe(`${line}\n${SITE_URL} ${HASHTAG}`);
    expect(text).toContain(SERVICE_NAME);
    expect(text).toContain(SITE_URL);
    expect(text).toContain("#NORYTHIA");
    expect(text).not.toMatch(/θ|\d\.\d/);
  });

  it("names the version and its item count, with and without θ", () => {
    expect(SHIPPED).toEqual({ standard: 64, short: 24 });
    for (const [locale, catalog] of CATALOGS) {
      for (const [version, count] of versions(catalog)) {
        for (const line of [
          format(catalog["result.share.line"], { version, count }),
          format(catalog["result.share.lineWithTheta"], { version, count, theta: "0.42" }),
        ]) {
          const label = `${locale}: ${line}`;
          expect(line, label).toContain(version);
          expect(line, label).toContain(String(count));
          expect(line, label).not.toMatch(/\{\w+\}/);
          expect(findUnqualifiedTerms(line, "value", "block"), label).toEqual([]);
        }
      }
    }
    expect(format(ja["result.share.line"], { version: ja["form.short.name"], count: 24 })).toBe(
      "NORYTHIA の短縮版（24 問）で図形の推理課題に取り組みました。",
    );
    expect(format(en["result.share.lineWithTheta"], { version: en["form.short.name"], count: 24, theta: "0.42" })).toBe(
      "I worked through the NORYTHIA figural reasoning tasks (Short, 24 items). Gf θ (provisional): 0.42",
    );
  });

  it("second line", () => {
    const text = buildShareText("first", "second");
    expect(text).toBe(`first\nsecond\n${SITE_URL} ${HASHTAG}`);
    expect(buildShareText("first", null)).toBe(buildShareText("first"));
  });

  it("estimate line", () => {
    const vars = { iq: 104, lo: 82, hi: 126 };
    for (const [locale, catalog] of CATALOGS) {
      for (const name of Object.values(REFERENCE_NAMES[locale])) {
        const line = format(catalog["norm.share.line"], { ...vars, reference: name });
        expect(line).not.toMatch(/\{\w+\}/);
        if (locale === "ja") {
          expect(line).toContain(`推定 IQ（参考値・${name}基準）: 104`);
          expect(line).toContain("約 95% 区間 82〜126");
          expect(line).toContain("保証はありません");
        } else {
          expect(line).toContain(`Estimated IQ (reference only, ${name}): 104`);
          expect(line).toContain("interval 82 to 126");
          expect(line).toContain("not guaranteed");
        }
        expect(findUnqualifiedTerms(line, "value", "block"), line).toEqual([]);
      }
    }
  });

  it("estimate line at the display limits", () => {
    const { lines } = linesAtLimits();
    for (const line of lines) {
      expect(line).not.toMatch(/\{\w+\}/);
      expect(findUnqualifiedTerms(line, "value", "block"), line).toEqual([]);
    }
  });

  it("a nameless label in the posted text is rejected", () => {
    const vars = { iq: 104, lo: 82, hi: 126 };
    const nameless = [
      format(ja["norm.share.line"].replace("推定 IQ（参考値・{reference}基準）", "推定 IQ（参考値）"), vars),
      format(en["norm.share.line"].replace("Estimated IQ (reference only, {reference})", "Estimated IQ (reference only)"), vars),
    ];
    for (const line of nameless) {
      expect(findUnqualifiedTerms(line, "value", "block"), line).not.toEqual([]);
      expect(
        findCatalogViolations([["norm.share.line", line]]).map((v) => v.reason),
        line,
      ).toContain("short-form");
    }
  });

  it("length with θ and the estimate at their longest", () => {
    const { texts } = linesAtLimits();
    for (const text of texts) {
      expect(isOverLimit(text), text).toBe(false);
    }
  });

  it("weighted length", () => {
    expect(weightedLength("abc")).toBe(3);
    expect(weightedLength("図形")).toBe(4);
    expect(weightedLength("https://norythia.web.app/some/very/long/path")).toBe(23);
    expect(weightedLength("見て https://example.com")).toBe(2 + 2 + 1 + 23);

    expect(isOverLimit("a".repeat(MAX_WEIGHTED_LENGTH))).toBe(false);
    expect(isOverLimit("a".repeat(MAX_WEIGHTED_LENGTH + 1))).toBe(true);
    expect(isOverLimit("図".repeat(141))).toBe(true);
    expect(isOverLimit("図".repeat(140))).toBe(false);
  });
});
