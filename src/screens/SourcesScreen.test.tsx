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
  "order",
  "timing",
  "reference",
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
    usedFor: ["parameters"],
  },
];

function fixtureData(): LoadedData {
  const data = shippedData();
  return {
    ...data,
    items: { ...data.items, items: data.items.items.map((item) => ({ ...item, c: 0.2 })) },
    model: {
      ...data.model,
      form: { blockSize: 7 },
      timing: { itemSeconds: 45, warningSeconds: 37 },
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
    expect(container.querySelectorAll("[data-method]")).toHaveLength(METHOD_KEYS.length);
  });

  it("method from config", () => {
    const data = fixtureData();
    const { container } = renderScreen(<SourcesScreen sources={[]} />, { path: "/sources", data });

    const bankSize = String(data.items.items.length);
    expect(methodText(container, "items")).toContain(bankSize);
    expect(methodText(container, "order")).toContain(bankSize);
    expect(methodText(container, "order")).toContain(" 7 ");
    expect(methodText(container, "timing")).toContain("45");
    expect(methodText(container, "timing")).toContain("37");
    expect(methodText(container, "model")).toContain("0.2");

    // None of the shipped values (8 per block, 30 s, warning at 25 s, c = 0.25) leak through.
    const all = METHOD_KEYS.map((k) => methodText(container, k)).join("\n");
    expect(all).not.toMatch(/(?<![\d.])8(?![\d.])/);
    expect(all).not.toMatch(/(?<![\d.])30(?![\d.])/);
    expect(all).not.toMatch(/(?<![\d.])25(?![\d.])/);
    expect(all).not.toContain("0.25");
    expect(all).not.toMatch(/\{\w+\}/);

    expect(methodVars(data)).toEqual({
      itemSeconds: 45,
      warningSeconds: 37,
      gridMin: data.model.quadrature.min,
      gridMax: data.model.quadrature.max,
      gridPoints: data.model.quadrature.points,
      bankSize: data.items.items.length,
      blockSize: 7,
      guess: "0.2",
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
    expect(screen.getByText(en["disclaimer.noIq"])).toBeTruthy();
    expect(screen.getByText(en["sources.note"])).toBeTruthy();
    for (const key of METHOD_KEYS) {
      const section = container.querySelector(`[data-method="${key}"]`);
      expect(section, key).not.toBeNull();
      expect(methodText(container, key).length, key).toBeGreaterThan(0);
    }
    expect(container.querySelectorAll("[data-method]")).toHaveLength(METHOD_KEYS.length);
    // The removed band, selection and stopping sections are gone.
    for (const key of ["band", "selection", "stopping"]) {
      expect(container.querySelector(`[data-method="${key}"]`), key).toBeNull();
    }

    // The shipped values reach the text.
    expect(methodVars(shippedData())).toMatchObject({
      itemSeconds: 30,
      warningSeconds: 25,
      blockSize: 8,
      guess: "0.25",
    });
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
  });
});
