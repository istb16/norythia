import { describe, expect, it } from "vitest";
import { SOURCE_STEPS, SOURCES, sourcesForStep } from "./sources.ts";

const ALLOWED_KEYS = new Set(["id", "authors", "year", "title", "venue", "doi", "url", "usedFor"]);

describe("sources", () => {
  it("entry shape", () => {
    const ids = new Set<string>();
    for (const entry of SOURCES) {
      expect(ids.has(entry.id)).toBe(false);
      ids.add(entry.id);
      expect(entry.id.trim()).not.toBe("");
      expect(entry.authors.trim()).not.toBe("");
      expect(entry.title.trim()).not.toBe("");
      expect(entry.venue.trim()).not.toBe("");
      expect(String(entry.year)).toMatch(/^\d{4}$/);
      const hasDoi = typeof entry.doi === "string" && entry.doi.trim() !== "";
      const hasUrl = typeof entry.url === "string" && entry.url.startsWith("https://");
      expect(hasDoi || hasUrl).toBe(true);
      expect(entry.usedFor.length).toBeGreaterThan(0);
      for (const step of entry.usedFor) {
        expect(SOURCE_STEPS).toContain(step);
      }
      for (const key of Object.keys(entry)) {
        expect(ALLOWED_KEYS.has(key)).toBe(true);
      }
    }
  });

  it("lists the MaRs-IB bank and its calibration with the dataset notice's details", () => {
    const byId = new Map(SOURCES.map((s) => [s.id, s]));
    expect(byId.get("chierchia2019")).toEqual({
      id: "chierchia2019",
      authors: "Chierchia, G., Fuhrmann, D., Knoll, L. J., Pi-Sunyer, B. P., Sakhardande, A. L., & Blakemore, S.-J.",
      year: 2019,
      title:
        "The matrix reasoning item bank (MaRs-IB): novel, open-access abstract reasoning items for adolescents and adults",
      venue: "Royal Society Open Science, 6(10), 190232",
      doi: "10.1098/rsos.190232",
      usedFor: ["items"],
    });
    expect(byId.get("zorowitz2023")).toEqual({
      id: "zorowitz2023",
      authors: "Zorowitz, S., Chierchia, G., Blakemore, S.-J., & Daw, N. D.",
      year: 2023,
      title: "An item response theory analysis of the Matrix Reasoning Item Bank (MaRs-IB)",
      venue: "Behavior Research Methods, 56(3), 1104–1122",
      doi: "10.3758/s13428-023-02067-8",
      usedFor: ["items", "model", "parameters", "norms"],
    });
    expect(sourcesForStep("parameters").map((s) => s.id)).toEqual(["zorowitz2023"]);
  });

  it("has the norms step with the calibration, CPS and PIAAC sources", () => {
    expect(SOURCE_STEPS).toContain("norms");
    expect(sourcesForStep("norms").map((s) => s.id)).toEqual(["zorowitz2023", "oecd2024", "census2022"]);
    const oecd = SOURCES.find((s) => s.id === "oecd2024");
    expect(oecd?.doi).toBe("10.1787/b263dc5d-en");
    expect(oecd?.year).toBe(2024);
    const census = SOURCES.find((s) => s.id === "census2022");
    expect(census?.url).toBe(
      "https://www2.census.gov/programs-surveys/demo/tables/educational-attainment/2022/cps-detailed-tables/table-1-1.xlsx",
    );
  });

  it("has no item-selection step or source", () => {
    expect(SOURCE_STEPS).not.toContain("selection");
    expect(SOURCES.map((s) => s.id)).not.toContain("kingsbury1989");
    for (const entry of SOURCES) {
      expect(entry.usedFor as readonly string[]).not.toContain("selection");
    }
  });

  it("disallowed absent", () => {
    const pattern = /ICAR|International Cognitive Ability Resource/i;
    for (const entry of SOURCES) {
      for (const value of Object.values(entry)) {
        const text = Array.isArray(value) ? value.join(" ") : String(value);
        expect(text).not.toMatch(pattern);
      }
    }
  });
});
