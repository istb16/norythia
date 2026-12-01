import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readStats } from "../items/dataset.ts";
import { parseMetadata } from "../norms/calibration.ts";
import {
  DATASET_DIR,
  EXPECTED_COUNTS,
  PAPER_ANALYSED,
  ageEducationCells,
  analysedSample,
  committedPath,
  coverage,
  detectabilityTable,
  exclusionSummary,
  missingCounts,
  readCommittedRows,
  readSample,
  rederivedExclusions,
  sampleCounts,
  type Participant,
} from "./dataset.ts";
import {
  COMMITTED_FILE,
  KINDS,
  MARS_TRIALS,
  RPM_TRIALS,
  RULE_COLUMNS,
  SAMPLES,
  STIMULUS_VALUES,
  TIME_LIMIT_SECONDS,
  UPSTREAM_SHA256,
  committedColumns,
  upstreamKey,
  type Sample,
} from "./schema.ts";

const participants: Record<Sample, Participant[]> = {
  shortform: readSample("shortform"),
  longform: readSample("longform"),
};
const kept: Record<Sample, Participant[]> = {
  shortform: analysedSample("shortform", undefined, participants.shortform),
  longform: analysedSample("longform", undefined, participants.longform),
};
const notice = readFileSync(new URL("NOTICE.md", DATASET_DIR), "utf8").replace(/\r\n/g, "\n");

/** Lines of a `###` subsection of NOTICE.md. */
function subsection(title: string): string[] {
  const lines = notice.split("\n");
  const start = lines.findIndex((l) => l === `### ${title}`);
  if (start < 0) throw new Error(`NOTICE.md: ${title} not found`);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((l) => /^##+ /.test(l));
  return rest.slice(0, end < 0 ? undefined : end);
}

const cells = (line: string) =>
  line
    .split("|")
    .slice(1, -1)
    .map((c) => c.trim());

describe("committed files", () => {
  it("every file has the committed header and every cell satisfies its column's rule", () => {
    for (const sample of SAMPLES) {
      for (const kind of KINDS) {
        const rows = readCommittedRows(sample, kind);
        expect(rows[0], `${sample}/${kind}`).toEqual([...committedColumns(sample, kind)]);
      }
    }
  });

  it("no committed column name is on the independent denylist (except choice in mars.csv)", () => {
    const denied = /gender|race|ethnic|screen|agent|(^|_)ip(_|$)|time|free|choice|correct/i;
    for (const sample of SAMPLES) {
      for (const kind of KINDS) {
        const header = readFileSync(committedPath(sample, kind), "utf8").split("\n")[0] ?? "";
        const columns = header.split(kind === "metadata" ? "\t" : ",");
        const hits = columns.filter((c) => denied.test(c) && !(kind === "mars" && c === "choice"));
        expect(hits, `${sample}/${kind}`).toEqual([]);
      }
    }
  });

  it("mars.csv and reject.csv are the upstream bytes", () => {
    for (const sample of SAMPLES) {
      for (const kind of ["mars", "reject"] as const) {
        const hash = createHash("sha256").update(readFileSync(committedPath(sample, kind))).digest("hex");
        expect(hash, `${sample}/${kind}`).toBe(UPSTREAM_SHA256[upstreamKey(sample, kind)]);
      }
    }
  });

  it("no subject has the Prolific shape, in any file", () => {
    for (const sample of SAMPLES) {
      for (const kind of KINDS) {
        const subjects = readCommittedRows(sample, kind)
          .slice(1)
          .map((r) => r[0] ?? "");
        expect(subjects.filter((s) => /^[0-9a-f]{24}$/.test(s)), `${sample}/${kind}`).toEqual([]);
      }
    }
  });

  it("no ds-004 code appears in ds-007, and the two samples share no code", () => {
    const ds004 = new Set(
      parseMetadata(
        readFileSync(new URL("../../docs/reference/datasets/ds-004/metadata-reduced.tsv", import.meta.url), "utf8"),
      ).map((m) => m.subject),
    );
    expect(ds004.size).toBe(1584);
    for (const sample of SAMPLES) {
      for (const kind of KINDS) {
        const subjects = readCommittedRows(sample, kind)
          .slice(1)
          .map((r) => r[0] ?? "");
        expect(subjects.filter((s) => ds004.has(s)).length, `${sample}/${kind}`).toBe(0);
      }
    }
    const long = new Set(participants.longform.map((p) => p.subject));
    expect(participants.shortform.filter((p) => long.has(p.subject)).length).toBe(0);
  });

  it("row counts, trials per subject and Raven stimuli", () => {
    const rows = (sample: Sample, kind: (typeof KINDS)[number]) => readCommittedRows(sample, kind).length - 1;
    expect(SAMPLES.map((s) => [rows(s, "mars"), rows(s, "reject"), rows(s, "metadata"), rows(s, "rpm")])).toEqual([
      [4092, 347, 345, 2988],
      [8448, 360, 360, 3150],
    ]);
    expect(SAMPLES.map((s) => participants[s].filter((p) => p.mars.length > 0).length)).toEqual([341, 352]);
    expect(SAMPLES.map((s) => participants[s].filter((p) => p.rpm.length > 0).length)).toEqual([332, 350]);
    for (const sample of SAMPLES) {
      for (const p of participants[sample]) {
        expect([0, MARS_TRIALS[sample]]).toContain(p.mars.length);
        expect([0, RPM_TRIALS]).toContain(p.rpm.length);
        expect(p.mars.map((t) => t.trial).sort((a, b) => a - b)).toEqual(
          Array.from({ length: p.mars.length }, (_, i) => i + 1),
        );
        if (p.rpm.length > 0) expect(new Set(p.rpm.map((t) => t.stimulus)).size).toBe(RPM_TRIALS);
      }
      const stimuli = new Set(participants[sample].flatMap((p) => p.rpm.map((t) => t.stimulus)));
      expect([...stimuli].sort()).toEqual([...STIMULUS_VALUES]);
    }
  });

  it("every item tuple matches ds-001", () => {
    const byId = new Map(readStats().map((s) => [s.itemId, s]));
    for (const sample of SAMPLES) {
      for (const t of participants[sample].flatMap((p) => p.mars)) {
        const s = byId.get(t.itemId);
        expect(s && s.template === t.template && s.distractor === t.distractor).toBe(true);
      }
    }
  });

  it("exactly one rt exceeds the 30 s time limit (30.576 s, short-form sample)", () => {
    const over = SAMPLES.map((s) =>
      participants[s].flatMap((p) => p.mars).filter((t) => t.rt !== "" && Number(t.rt) > TIME_LIMIT_SECONDS).map((t) => t.rt),
    );
    expect(over).toEqual([["30.576"], []]);
  });
});

describe("missing responses", () => {
  it("pins the empty accuracy and not-loaded counts of the analysed participants", () => {
    expect(SAMPLES.map((s) => missingCounts(kept[s]))).toEqual([
      { marsEmptyAccuracy: 46, ravenEmptyAccuracy: 45, marsNotLoaded: 0 },
      { marsEmptyAccuracy: 66, ravenEmptyAccuracy: 54, marsNotLoaded: 0 },
    ]);
  });
});

describe("exclusions", () => {
  it("reject is the sum of the rule columns, so it is non-zero exactly when a rule is set", () => {
    for (const sample of SAMPLES) {
      for (const p of participants[sample]) {
        const sum = RULE_COLUMNS.reduce((a, c) => a + p.reject[c], 0);
        expect(p.reject.reject).toBe(sum);
      }
    }
  });

  it("upstream computed rpm_missing and rpm_rapid from the MaRs-IB data: they equal the mars columns", () => {
    for (const sample of SAMPLES) {
      for (const p of participants[sample]) {
        expect(p.reject.rpm_missing).toBe(p.reject.mars_missing);
        expect(p.reject.rpm_rapid).toBe(p.reject.mars_rapid);
      }
    }
  });

  it("pins the per-rule counts, overlaps and union", () => {
    expect(exclusionSummary(participants.shortform)).toEqual({
      perRule: {
        incomplete: 17,
        infreq: 21,
        mars_load: 11,
        rpm_load: 2,
        mars_missing: 1,
        rpm_missing: 1,
        mars_rapid: 3,
        rpm_rapid: 3,
      },
      patterns: {
        "(none)": 300,
        incomplete: 13,
        "incomplete+infreq": 3,
        "incomplete+mars_load": 1,
        infreq: 16,
        "infreq+mars_load+rpm_load": 1,
        "infreq+mars_rapid+rpm_rapid": 1,
        mars_load: 8,
        "mars_load+rpm_load": 1,
        "mars_missing+rpm_missing": 1,
        "mars_rapid+rpm_rapid": 2,
      },
      union: 47,
    });
    expect(exclusionSummary(participants.longform)).toEqual({
      perRule: {
        incomplete: 10,
        infreq: 28,
        mars_load: 7,
        rpm_load: 0,
        mars_missing: 1,
        rpm_missing: 1,
        mars_rapid: 21,
        rpm_rapid: 21,
      },
      patterns: {
        "(none)": 300,
        incomplete: 9,
        "incomplete+infreq": 1,
        infreq: 22,
        "infreq+mars_load": 2,
        "infreq+mars_rapid+rpm_rapid": 3,
        mars_load: 4,
        "mars_load+mars_rapid+rpm_rapid": 1,
        "mars_missing+rpm_missing": 1,
        "mars_rapid+rpm_rapid": 17,
      },
      union: 60,
    });
  });

  it("the paper's technical-difficulty count (24) is not the load union (18)", () => {
    const union = SAMPLES.reduce(
      (a, s) => a + participants[s].filter((p) => p.reject.mars_load + p.reject.rpm_load > 0).length,
      0,
    );
    expect(union).toBe(18);
  });

  it("pins recruited, rejected and kept per sample; 600 analysed in total", () => {
    expect(sampleCounts(participants.shortform)).toEqual({ recruited: 347, rejected: 47, kept: 300 });
    expect(sampleCounts(participants.longform)).toEqual({ recruited: 360, rejected: 60, kept: 300 });
    expect(kept.shortform.length + kept.longform.length).toBe(PAPER_ANALYSED);
    expect(EXPECTED_COUNTS.shortform.kept + EXPECTED_COUNTS.longform.kept).toBe(PAPER_ANALYSED);
  });

  it("a wrong expected count makes analysedSample throw", () => {
    expect(() =>
      analysedSample("shortform", { recruited: 347, rejected: 46, kept: 300 }, participants.shortform),
    ).toThrow(/rejected is 47, expected 46/);
    expect(() =>
      analysedSample("longform", { recruited: 360, rejected: 60, kept: 301 }, participants.longform),
    ).toThrow(/kept is 300, expected 301/);
  });

  it("the three MaRs-IB rules re-derived from mars.csv equal reject.csv participant by participant", () => {
    for (const sample of SAMPLES) {
      for (const r of rederivedExclusions(sample, participants[sample])) {
        expect(r.fileOnly, `${sample} ${r.rule}`).toBe(0);
        expect(r.rederivedOnly, `${sample} ${r.rule}`).toBe(0);
        expect(r.both).toBe(r.file);
      }
    }
  });
});

describe("coverage", () => {
  const cov = coverage([...kept.shortform, ...kept.longform]);

  it("pins the Family A units and their analysed n", () => {
    expect(cov.familyA.map((u) => [Number(u.id), u.n])).toEqual([
      [52, 99], [53, 250], [54, 251], [76, 153], [78, 147], [94, 245], [95, 99], [96, 256],
      [112, 153], [124, 98], [125, 252], [126, 250], [130, 250], [131, 98], [132, 252], [148, 251],
      [149, 246], [150, 103], [154, 147], [156, 153], [178, 147], [180, 153], [185, 147], [190, 245],
      [191, 99], [192, 256], [197, 147], [227, 147], [238, 153], [244, 252], [245, 103], [246, 245],
      [253, 99], [254, 250], [255, 251], [263, 147], [286, 147], [288, 153], [292, 251], [293, 99],
      [294, 250], [304, 103], [305, 251], [306, 246], [334, 252], [335, 250], [336, 98], [341, 153],
      [346, 147], [348, 153], [353, 153], [354, 147], [358, 251], [359, 246], [360, 103], [370, 153],
      [372, 147], [378, 153], [382, 147], [383, 153],
    ]);
    expect(cov.familyA.every((u) => u.tested)).toBe(true);
  });

  it("pins the Family B units and their analysed n", () => {
    expect(cov.familyB.map((u) => [u.id, u.n])).toEqual([
      ["17-pd", 600], ["21-pd", 300], ["24-pd", 600], ["27-pd", 153], ["29-pd", 600], ["30-pd", 600],
      ["35-pd", 600], ["36-pd", 300], ["42-pd", 300], ["44-pd", 147], ["45-pd", 600], ["46-pd", 147],
      ["52-pd", 147], ["54-pd", 153], ["55-pd", 600], ["58-md", 600], ["59-pd", 147], ["63-pd", 300],
      ["64-pd", 600], ["66-pd", 600], ["72-pd", 600], ["73-pd", 153], ["74-pd", 300], ["75-pd", 300],
      ["76-pd", 600], ["78-pd", 300], ["79-pd", 153], ["80-pd", 300],
    ]);
    expect(cov.familyB.every((u) => u.tested)).toBe(true);
  });

  it("counts every analysed trial once in each family", () => {
    const trials = 300 * MARS_TRIALS.shortform + 300 * MARS_TRIALS.longform;
    expect(cov.familyA.reduce((a, u) => a + u.n, 0)).toBe(trials);
    expect(cov.familyB.reduce((a, u) => a + u.n, 0)).toBe(trials);
  });

  it("the research notes' detectability table equals detectable() at the actual m and n", () => {
    const notes = readFileSync(new URL("../../docs/reference/research-notes.md", import.meta.url), "utf8");
    const section = notes.replace(/\r\n/g, "\n").split(/^## /m).find((s) => s.startsWith("検証調査のデータでの確認（#49）"));
    const written = (section ?? "")
      .split("\n")
      .filter((l) => /^\| [AB] \|/.test(l))
      .map(cells);
    const expected = detectabilityTable(cov).map((r) => [
      r.family,
      String(r.m),
      r.q.toFixed(2),
      String(r.k),
      r.z.toFixed(3),
      r.atMin.toFixed(3),
      r.atMedian.toFixed(3),
      r.atMax.toFixed(3),
    ]);
    expect(written).toEqual(expected);
    expect(detectabilityTable(cov).map((r) => [r.family, r.nMin, r.nMedian, r.nMax])[0]).toEqual(["A", 98, 153, 256]);
    expect(detectabilityTable(cov).at(-1)?.nMedian).toBe(300);
  });
});

describe("NOTICE.md", () => {
  it("列の一覧 lists exactly the committed columns per file", () => {
    const listed = subsection("列の一覧")
      .filter((l) => l.startsWith("| `"))
      .flatMap((l) => {
        const [files = "", column = ""] = cells(l);
        const name = /`([^`]+)`/.exec(column)?.[1] ?? "";
        return [...files.matchAll(/`([^`]+)`/g)].map((m) => `${m[1]}:${name}`);
      })
      .sort();
    const expected = SAMPLES.flatMap((s) =>
      KINDS.flatMap((k) => committedColumns(s, k).map((c) => `${s}/${COMMITTED_FILE[k]}:${c}`)),
    ).sort();
    expect(listed).toEqual(expected);
  });

  it("確認の結果 states the zero overlaps and the age × education cells the test recomputes", () => {
    const text = subsection("確認の結果").join("\n");
    expect(text).toContain("Prolific の参加者 ID の形（16 進数の 24 文字）のコードは 0 件");
    expect(text).toContain("ds-004 と共通のコードは 0 件");
    expect(text).toContain("標本 1 と標本 2 で共通のコードは 0 件");
    const rows = subsection("確認の結果")
      .filter((l) => l.startsWith("| 標本"))
      .map(cells);
    const withMetadata = (s: Sample) => participants[s].filter((p) => p.education !== null);
    const expected = [
      ageEducationCells(withMetadata("shortform")),
      ageEducationCells(withMetadata("longform")),
      ageEducationCells(kept.shortform),
      ageEducationCells(kept.longform),
    ].map((c) => [c.persons, c.cells, c.ones, c.underFive].map(String));
    expect(rows.map((r) => r.slice(1))).toEqual(expected);
    expect(expected).toEqual([
      ["345", "157", "77", "141"],
      ["360", "176", "92", "163"],
      ["300", "142", "70", "129"],
      ["300", "163", "92", "154"],
    ]);
  });

  it("states the hashes pinned in schema.ts", () => {
    for (const [key, hash] of Object.entries(UPSTREAM_SHA256)) {
      expect(notice).toContain(`| \`${key}\` | \`${hash}\` |`);
    }
  });
});
