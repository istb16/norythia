// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { LoadedData } from "../core/data/load.ts";
import type { Norms, ReferenceId } from "../core/data/schemas.ts";
import { normsFixture, normsFixtureWith } from "../core/norms/testing.ts";
import { findCatalogViolations, findShortFormsWithoutNaming, REFERENCE_NAMES } from "../i18n/claims.ts";
import { format, type Locale } from "../i18n/index.ts";
import { en } from "../i18n/messages/en.ts";
import { ja } from "../i18n/messages/ja.ts";
import { TopScreen } from "./TopScreen.tsx";
import { renderScreen, shippedData } from "./testing.tsx";

beforeEach(() => localStorage.clear());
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
