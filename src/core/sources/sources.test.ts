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
      usedFor: ["items", "model", "parameters", "norms", "conditions"],
    });
    expect(sourcesForStep("parameters").map((s) => s.id)).toEqual(["zorowitz2023"]);
    // Administration conditions: the calibration study whose exclusion rule is applied, and the
    // two guidelines whose clauses the conditions document maps (checked against the originals).
    expect(SOURCE_STEPS).toContain("conditions");
    expect(sourcesForStep("conditions").map((s) => s.id)).toEqual(["zorowitz2023", "itc2006", "itcatp2022"]);
    expect(SOURCES.find((s) => s.id === "itc2006")?.doi).toBe("10.1207/s15327574ijt0602_4");
    // No DOI: checked against the colophon of the PDF on the ITC site (research-notes.md).
    expect(SOURCES.find((s) => s.id === "itcatp2022")).toEqual({
      id: "itcatp2022",
      authors: "International Test Commission & Association of Test Publishers",
      year: 2022,
      title: "Guidelines for Technology-Based Assessment",
      venue: "Association of Test Publishers and International Test Commission",
      url: "https://www.intestcom.org/upload/media-library/guidelines-for-technology-based-assessment-v20221108-16684036687NAG8.pdf",
      usedFor: ["conditions"],
    });
  });

  it("lists by URL only the materials without a DOI that were checked on the publisher's site", () => {
    expect(SOURCES.filter((s) => s.doi === undefined).map((s) => s.id)).toEqual(["census2022", "itcatp2022", "chen2024data"]);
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

  it("lists the symmetry span article with the recorded details and no other span source", () => {
    expect(SOURCES.find((s) => s.id === "wereszczynski2025")).toEqual({
      id: "wereszczynski2025",
      authors: "Wereszczyński, M., Chwiłka, P., Smołka, E., Ilczuk, E., Öner, S., & Barzykowski, K.",
      year: 2025,
      title: "Data from SymSPAN and OSPAN working memory capacity tasks in online and laboratory settings",
      venue: "Data in Brief, 62, 111923",
      doi: "10.1016/j.dib.2025.111923",
      usedFor: ["symmetrySpanTask", "symmetrySpanParameters"],
    });
    // The dataset, checked against its DataCite record (creators in the record's order).
    expect(SOURCES.find((s) => s.id === "wereszczynski2025data")).toEqual({
      id: "wereszczynski2025data",
      authors: "Wereszczyński, M., Smołka, E., Ilczuk, E., Chwiłka, P., Öner, S., & Barzykowski, K.",
      year: 2025,
      title:
        "Working memory (capacity) behavioral tasks in online and laboratory settings: data from SymSPAN and OSPAN tasks",
      venue: "Jagiellonian University in Kraków (dataset, version 1.1)",
      doi: "10.57903/UJ/JXOPW3",
      usedFor: ["symmetrySpanParameters"],
    });
    expect(sourcesForStep("symmetrySpanTask").map((s) => s.id)).toEqual(["wereszczynski2025"]);
    expect(sourcesForStep("symmetrySpanParameters").map((s) => s.id)).toEqual(["wereszczynski2025", "wereszczynski2025data"]);
    // Materials the plan considered but whose terms or records were not checked stay out.
    const pattern = /Draheim|Harrison|Navarro/;
    for (const entry of SOURCES) expect(entry.authors).not.toMatch(pattern);
  });

  it("lists the mental rotation article and dataset with the recorded details, and not the figure library", () => {
    // Checked against Crossref and DataCite (docs/reference/research-notes.md, 文献の確認記録, 2026-12-08).
    expect(SOURCES.find((s) => s.id === "jost2024")).toEqual({
      id: "jost2024",
      authors: "Jost, L., & Jansen, P.",
      year: 2024,
      title:
        "The influence of the design of mental rotation trials on performance and possible differences between sexes: A theoretical review and experimental investigation",
      venue: "Quarterly Journal of Experimental Psychology, 77(6), 1250–1271",
      doi: "10.1177/17470218231200127",
      usedFor: ["mentalRotationTask", "mentalRotationParameters"],
    });
    expect(SOURCES.find((s) => s.id === "jost2022data")).toEqual({
      id: "jost2022data",
      authors: "Jost, L.",
      year: 2022,
      title: "Dataset for: The Influence of the Design of Mental Rotation Trials on Performance Differences Between Sexes",
      venue: "Leibniz Institute for Psychology (ZPID), PsychArchives (dataset)",
      doi: "10.23668/psycharchives.8110",
      usedFor: ["mentalRotationParameters"],
    });
    expect(sourcesForStep("mentalRotationTask").map((s) => s.id)).toEqual(["jost2024"]);
    expect(sourcesForStep("mentalRotationParameters").map((s) => s.id)).toEqual(["jost2024", "jost2022data"]);
    // The figure library and the models it draws on are not used and not listed.
    for (const entry of SOURCES) expect(`${entry.authors} ${entry.title}`).not.toMatch(/Peters|Battista|MRlibrary|stimulus library/i);
  });

  it("lists the symbol coding articles and dataset with the recorded details", () => {
    // Authors, year, venue and DOI as recorded from Crossref and DataCite (docs/reference/research-notes.md, 文献の確認記録, 2026-12-08).
    expect(SOURCES.find((s) => s.id === "jaffe2022")).toEqual({
      id: "jaffe2022",
      authors: "Jaffe, P. I., Kaluszka, A., Ng, N. F., & Schafer, R. J.",
      year: 2022,
      title: "A massive dataset of the NeuroCognitive Performance Test, a web-based cognitive assessment",
      venue: "Scientific Data, 9(1), 758",
      doi: "10.1038/s41597-022-01872-8",
      usedFor: ["symbolCodingTask", "symbolCodingNorm"],
    });
    expect(SOURCES.find((s) => s.id === "jaffe2022data")).toEqual({
      id: "jaffe2022data",
      authors: "Jaffe, P. I., Kaluszka, A., Ng, N. F., & Schafer, R. J.",
      year: 2022,
      title: "A massive dataset of the NeuroCognitive Performance Test (NCPT)",
      venue: "Zenodo (dataset, version 1.1.0)",
      doi: "10.5281/zenodo.7249732",
      usedFor: ["symbolCodingNorm"],
    });
    // Crossref records no article number for this article, so the venue stops at the volume.
    expect(SOURCES.find((s) => s.id === "morrison2015")).toEqual({
      id: "morrison2015",
      authors: "Morrison, G. E., Simone, C. M., Ng, N. F., & Hardy, J. L.",
      year: 2015,
      title: "Reliability and validity of the NeuroCognitive Performance Test, a web-based neuropsychological assessment",
      venue: "Frontiers in Psychology, 6",
      doi: "10.3389/fpsyg.2015.01652",
      usedFor: ["symbolCodingTask"],
    });
    expect(sourcesForStep("symbolCodingTask").map((s) => s.id)).toEqual(["jaffe2022", "morrison2015"]);
    expect(sourcesForStep("symbolCodingNorm").map((s) => s.id)).toEqual(["jaffe2022", "jaffe2022data"]);
  });

  it("lists the vocabulary article and the OSF project with the recorded details", () => {
    // The article as recorded from Crossref (docs/reference/research-notes.md, 文献の確認記録, 2026-12-15).
    expect(SOURCES.find((s) => s.id === "chen2024")).toEqual({
      id: "chen2024",
      authors: "Chen, P.-H., Hulme, R. C., Blott, L. M., & Rodd, J. M.",
      year: 2024,
      title: "The Web-based Open-access Reliable Decision on Synonyms (WORDS) English Vocabulary Test",
      venue: "Journal of Cognition, 7(1), 64",
      doi: "10.5334/joc.391",
      usedFor: ["vocabularyTask", "vocabularyParameters"],
    });
    // No DOI resolves for the OSF project: checked against its page and record on OSF (research-notes.md).
    expect(SOURCES.find((s) => s.id === "chen2024data")).toEqual({
      id: "chen2024data",
      authors: "Chen, P.-H., Hulme, R. C., Blott, L. M., & Rodd, J. M.",
      year: 2024,
      title: "The Web-based Open-access Reliable Decision on Synonyms (WORDS) English Vocabulary Test",
      venue: "OSF (project)",
      url: "https://osf.io/mgsdq/",
      usedFor: ["vocabularyParameters"],
    });
    expect(sourcesForStep("vocabularyTask").map((s) => s.id)).toEqual(["chen2024"]);
    expect(sourcesForStep("vocabularyParameters").map((s) => s.id)).toEqual(["chen2024", "chen2024data"]);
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
