// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as v from "valibot";
import scaleJson from "../../public/data/scale.v1.json";
import type { LoadedData } from "../core/data/load.ts";
import { ScaleSchema, type NormReference, type Norms } from "../core/data/schemas.ts";
import { REFERENCE_NAMES } from "../i18n/claims.ts";
import { format, LOCALES, type Locale } from "../i18n/index.ts";
import { en } from "../i18n/messages/en.ts";
import { ja } from "../i18n/messages/ja.ts";
import { ResultDetailsScreen } from "./ResultDetailsScreen.tsx";
import { ResultScreen } from "./ResultScreen.tsx";
import { SourcesScreen } from "./SourcesScreen.tsx";
import { finishedSession, renderScreen, shippedData } from "./testing.tsx";

/**
 * The only screen test that uses the committed `scale.v1.json`; every other
 * screen test takes the fixture scale from `shippedData()`.
 */

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const CATALOG = { ja, en } as const;
const PLACEHOLDER = /\{\w+\}/;

/** The shipped items, practice, model and manifest with the committed scale, validated as the loader would. */
function committedData(): LoadedData {
  return { ...shippedData(), scale: v.parse(ScaleSchema, scaleJson) };
}

function committedNorms(data: LoadedData): Norms {
  if (data.scale.norms === null) throw new Error("the committed scale has no norms");
  return data.scale.norms;
}

function radio(locale: Locale, reference: NormReference): HTMLInputElement {
  const name = format(CATALOG[locale]["norm.switch.option"], {
    reference: REFERENCE_NAMES[locale][reference.id],
    ageMin: reference.population.ageMin,
    ageMax: reference.population.ageMax,
  });
  return screen.getByRole("radio", { name }) as HTMLInputElement;
}

describe("committed scale on the screens", () => {
  it("every locale has a default reference", () => {
    const norms = committedNorms(committedData());
    expect(Object.keys(norms.defaultReference).sort()).toEqual([...LOCALES].sort());
  });

  it("the shipped data renders", () => {
    for (const locale of LOCALES) {
      const data = committedData();
      const norms = committedNorms(data);
      const names = norms.references.map((r) => REFERENCE_NAMES[locale][r.id]);
      const defaultName = REFERENCE_NAMES[locale][norms.defaultReference[locale]];

      const session = finishedSession(data);
      const result = renderScreen(<ResultScreen />, { path: "/result", data, session, locale });
      const resultText = result.container.textContent ?? "";
      expect(resultText, `${locale} result`).not.toMatch(PLACEHOLDER);
      expect(resultText, `${locale} result`).toContain(defaultName);
      cleanup();

      const details = renderScreen(<ResultDetailsScreen />, { path: "/result/details", data, session, locale });
      for (const reference of norms.references) {
        fireEvent.click(radio(locale, reference));
        const where = `${locale} details ${reference.id}`;
        const text = details.container.textContent ?? "";
        expect(text, where).not.toMatch(PLACEHOLDER);
        expect(text, where).toContain(REFERENCE_NAMES[locale][reference.id]);
      }
      cleanup();

      const sources = renderScreen(<SourcesScreen />, { path: "/sources", data, locale });
      const sourcesText = sources.container.textContent ?? "";
      expect(sourcesText, `${locale} sources`).not.toMatch(PLACEHOLDER);
      for (const name of names) expect(sourcesText, `${locale} sources`).toContain(name);
      cleanup();
      localStorage.clear();
    }
  });
});
