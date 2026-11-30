// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { LoadedData } from "../core/data/load.ts";
import type { SourceEntry } from "../core/sources/sources.ts";
import { en } from "../i18n/messages/en.ts";
import { methodVars, SourcesScreen } from "./SourcesScreen.tsx";
import { renderScreen, shippedData } from "./testing.tsx";

afterEach(cleanup);

const METHOD_KEYS = [
  "items",
  "model",
  "estimation",
  "interval",
  "selection",
  "stopping",
  "timing",
  "band",
  "notScored",
  "status",
] as const;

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
    usedFor: ["selection"],
  },
];

function fixtureData(): LoadedData {
  const data = shippedData();
  return {
    ...data,
    model: {
      ...data.model,
      selection: { ...data.model.selection, topK: 2 },
      stopping: { minItems: 3, maxItems: 7, seTarget: 0.33 },
      timing: { itemSeconds: 45 },
    },
    scale: {
      ...data.scale,
      bands: [
        { band: 1, min: null, max: -1.2 },
        { band: 2, min: -1.2, max: -0.4 },
        { band: 3, min: -0.4, max: 0.4 },
        { band: 4, min: 0.4, max: 1.2 },
        { band: 5, min: 1.2, max: null },
      ],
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
        en["sources.usage.selection"],
    );
    expect(b?.querySelector("a")?.getAttribute("href")).toBe("https://example.org/fixture");
    expect(b?.querySelectorAll("li")).toHaveLength(1);

    expect(screen.queryByText(en["sources.empty"])).toBeNull();
    // Method sections cite the listed ids for their step.
    expect(container.querySelector('[data-method="estimation"]')?.textContent).toContain("alpha2001");
    expect(container.querySelector('[data-method="interval"]')?.textContent).toContain("alpha2001");
    expect(container.querySelector('[data-method="selection"]')?.textContent).toContain("beta1999");
    expect(container.querySelector('[data-method="stopping"]')?.textContent).not.toContain("alpha2001");
  });

  it("empty list", () => {
    const { container } = renderScreen(<SourcesScreen sources={[]} />, { path: "/sources" });
    expect(screen.getByText(en["sources.empty"])).toBeTruthy();
    expect(container.querySelectorAll("[data-source]")).toHaveLength(0);
    expect(container.querySelectorAll("[data-method]")).toHaveLength(10);
  });

  it("method from config", () => {
    const data = fixtureData();
    const { container } = renderScreen(<SourcesScreen sources={[]} />, { path: "/sources", data });

    expect(methodText(container, "stopping")).toContain("3");
    expect(methodText(container, "stopping")).toContain("7");
    expect(methodText(container, "stopping")).toContain("0.33");
    expect(methodText(container, "timing")).toContain("45");
    expect(methodText(container, "selection")).toContain(" 2 ");
    for (const cut of ["-1.2", "-0.4", "0.4", "1.2"]) {
      expect(methodText(container, "band")).toContain(cut);
    }
    expect(methodText(container, "items")).toContain(String(data.items.items.length));

    const all = METHOD_KEYS.map((k) => methodText(container, k)).join("\n");
    expect(all).not.toMatch(/(?<![\d.])10(?![\d.])/);
    expect(all).not.toMatch(/(?<![\d.])16(?![\d.])/);
    expect(all).not.toContain("0.40");
    expect(all).not.toMatch(/(?<![\d.])120(?![\d.])/);
    expect(all).not.toMatch(/\{\w+\}/);

    expect(methodVars(data)).toMatchObject({ minItems: 3, maxItems: 7, seTarget: "0.33", itemSeconds: 45, topK: 2 });
  });

  it("statements", () => {
    const { container } = renderScreen(<SourcesScreen />, { path: "/sources" });
    expect(screen.getByText(en["disclaimer.noIq"])).toBeTruthy();
    expect(screen.getByText(en["sources.note"])).toBeTruthy();
    for (const key of METHOD_KEYS) {
      const section = container.querySelector(`[data-method="${key}"]`);
      expect(section, key).not.toBeNull();
      expect(methodText(container, key).length, key).toBeGreaterThan(0);
    }
    expect(container.querySelectorAll("[data-method]")).toHaveLength(10);
  });
});
