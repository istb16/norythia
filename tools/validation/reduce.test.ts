import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readStats } from "../items/dataset.ts";
import {
  admitText,
  compareRavenRules,
  itemTuples,
  parseCsv,
  reduceAll,
  reduceMetadataText,
  reduceRpmText,
  writeReduction,
} from "./reduce.ts";
import {
  MARS_TRIALS,
  METADATA_SOURCE_COLUMNS,
  REJECT_COLUMNS,
  RPM_SOURCE_COLUMNS,
  RPM_TRIALS,
  SAMPLES,
  UPSTREAM_FILE,
  marsColumns,
  upstreamKey,
  type Kind,
  type Sample,
} from "./schema.ts";

const SUBJECT_A = "abcdefghij0123456789abcd";
const SUBJECT_B = "zyxwvutsrq9876543210zyxw";
const HEX = "0123456789abcdef01234567";

const stats = readStats();
const tuples = itemTuples(stats);
const firstItem = stats[0];
if (!firstItem) throw new Error("ds-001 is empty");

function csv(rows: string[][]): string {
  return `${rows.map((r) => r.join(",")).join("\n")}\n`;
}

function marsRow(sample: Sample, subject: string, trial: number, over: Record<string, string> = {}): string[] {
  const s = stats[trial - 1] ?? (firstItem as NonNullable<typeof firstItem>);
  const base: Record<string, string> = {
    subject,
    trial: String(trial),
    item_set: "3",
    short_form: "1",
    long_form: "1",
    item_id: String(s.itemId),
    item: String(s.template),
    distractor: s.distractor,
    shape_set: String(s.shapeSet),
    choice: "1.0",
    accuracy: "0.0",
    rt: "12.5",
    all_loaded: "1",
    minimum_resolution: "1",
    browser_interactions: "0.0",
    ...over,
  };
  return marsColumns(sample).map((c) => base[c] ?? "");
}

function marsText(sample: Sample, subjects = [SUBJECT_A, SUBJECT_B]): string {
  const rows = subjects.flatMap((s) =>
    Array.from({ length: MARS_TRIALS[sample] }, (_, i) => marsRow(sample, s, i + 1)),
  );
  return csv([[...marsColumns(sample)], ...rows]);
}

function rejectRow(subject: string, over: Record<string, string> = {}): string[] {
  return REJECT_COLUMNS.map((c) => (c === "subject" ? subject : (over[c] ?? "0")));
}

function rejectText(rows = [rejectRow(SUBJECT_A), rejectRow(SUBJECT_B)]): string {
  return csv([[...REJECT_COLUMNS], ...rows]);
}

/** Upstream metadata row; the dropped columns carry markers that must never reach the output. */
function metadataRow(subject: string, age = "30", education = "High school"): string[] {
  return [subject, age, "GENDER-MARKER", '"GENDER-FREE-MARKER, with ""quotes""\nand a newline"', "ETHNICITY-MARKER", '"RACE-MARKER, two"', education];
}

function metadataText(rows = [metadataRow(SUBJECT_A), metadataRow(SUBJECT_B, "", "Rather not say")]): string {
  return csv([[...METADATA_SOURCE_COLUMNS], ...rows]);
}

const STIMULI = ["a11", "a24", "a28", "a36", "a43", "a48", "a49", "a53", "a55"];

function rpmRow(subject: string, trial: number, over: Record<string, string> = {}): string[] {
  const base: Record<string, string> = {
    subject,
    trial: String(trial),
    test_form: "0",
    stimulus: STIMULI[trial - 1] ?? "a11",
    correct: "CORRECT-MARKER",
    choice: "CHOICE-MARKER",
    accuracy: "1.0",
    rt: "RT-MARKER",
    all_loaded: "LOADED-MARKER",
    minimum_resolution: "RESOLUTION-MARKER",
    ...over,
  };
  return RPM_SOURCE_COLUMNS.map((c) => base[c] ?? "");
}

function rpmText(subjects = [SUBJECT_A, SUBJECT_B], over: Record<string, string> = {}): string {
  const rows = subjects.flatMap((s) => Array.from({ length: RPM_TRIALS }, (_, i) => rpmRow(s, i + 1, over)));
  return csv([[...RPM_SOURCE_COLUMNS], ...rows]);
}

describe("parseCsv", () => {
  it("reads quoted commas, doubled quotes and embedded newlines", () => {
    const text = 'a,b,c\n1,"x, y","say ""hi"""\n2,"line1\nline2",\n';
    expect(parseCsv(text)).toEqual([
      ["a", "b", "c"],
      ["1", "x, y", 'say "hi"'],
      ["2", "line1\nline2", ""],
    ]);
  });

  it("accepts CRLF and a missing final newline", () => {
    expect(parseCsv("a,b\r\n1,2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("parses the free-text column of metadata.csv", () => {
    const rows = parseCsv(metadataText());
    expect(rows[1]?.[3]).toBe('GENDER-FREE-MARKER, with "quotes"\nand a newline');
    expect(rows[1]).toHaveLength(METADATA_SOURCE_COLUMNS.length);
  });

  it("rejects malformed quoting", () => {
    expect(() => parseCsv('a\n"open\n')).toThrow(/unterminated/);
    expect(() => parseCsv('a\nx"y\n')).toThrow(/stray quote/);
    expect(() => parseCsv('a\n"x"y\n')).toThrow(/after a closing quote/);
  });
});

describe("admitText", () => {
  it("returns its input byte-for-byte", () => {
    for (const sample of SAMPLES) {
      const text = marsText(sample);
      expect(admitText(sample, "mars", text, tuples)).toBe(text);
      expect(admitText(sample, "reject", rejectText(), tuples)).toBe(rejectText());
    }
  });

  it("rejects a header with a missing, extra or reordered column", () => {
    const body = csv([marsRow("shortform", SUBJECT_A, 1)]);
    const header = [...marsColumns("shortform")];
    expect(() => admitText("shortform", "mars", `${header.slice(0, -1).join(",")}\n${body}`, tuples)).toThrow(/header/);
    expect(() => admitText("shortform", "mars", `${[...header, "x"].join(",")}\n${body}`, tuples)).toThrow(/header/);
    const swapped = [...header];
    swapped[9] = "rt";
    swapped[10] = "accuracy";
    expect(() => admitText("shortform", "mars", `${swapped.join(",")}\n${body}`, tuples)).toThrow(/header/);
    expect(() => admitText("longform", "mars", marsText("shortform"), tuples)).toThrow(/header/);
  });

  it("rejects a wrong field count", () => {
    const row = marsRow("shortform", SUBJECT_A, 1);
    const text = csv([[...marsColumns("shortform")], row.slice(0, -1)]);
    expect(() => admitText("shortform", "mars", text, tuples)).toThrow(/expected 14 fields, got 13/);
  });

  it("rejects values outside the pinned rules", () => {
    const cases: [Record<string, string>, RegExp][] = [
      [{ accuracy: "1" }, /accuracy/],
      [{ accuracy: "0.5" }, /accuracy/],
      [{ choice: "4.0" }, /choice/],
      [{ rt: "31.001" }, /rt/],
      [{ rt: "-1" }, /rt/],
      [{ rt: "1e3" }, /rt/],
      [{ trial: "13" }, /trial/],
      [{ item_set: "2" }, /item_set/],
      [{ short_form: "4" }, /short_form/],
      [{ all_loaded: "2" }, /all_loaded/],
      [{ browser_interactions: "8.0" }, /browser_interactions/],
      [{ browser_interactions: "1700000000.0" }, /browser_interactions/],
    ];
    for (const [over, pattern] of cases) {
      const text = csv([[...marsColumns("shortform")], marsRow("shortform", SUBJECT_A, 1, over)]);
      expect(() => admitText("shortform", "mars", text, tuples), JSON.stringify(over)).toThrow(pattern);
    }
  });

  it("accepts rt up to 31 s", () => {
    const text = csv([[...marsColumns("shortform")], marsRow("shortform", SUBJECT_A, 1, { rt: "30.576" })]);
    expect(() => admitText("shortform", "mars", text, tuples)).not.toThrow();
  });

  it("rejects an item tuple that is not a ds-001 row", () => {
    const other = firstItem.shapeSet === 1 ? "2" : "1";
    const text = csv([[...marsColumns("shortform")], marsRow("shortform", SUBJECT_A, 1, { shape_set: other })]);
    expect(() => admitText("shortform", "mars", text, tuples)).toThrow(/not in ds-001/);
  });

  it("rejects duplicates", () => {
    const text = csv([[...marsColumns("shortform")], marsRow("shortform", SUBJECT_A, 1), marsRow("shortform", SUBJECT_A, 1)]);
    expect(() => admitText("shortform", "mars", text, tuples)).toThrow(/duplicate trial/);
    expect(() => admitText("shortform", "reject", rejectText([rejectRow(SUBJECT_A), rejectRow(SUBJECT_A)]), tuples)).toThrow(
      /duplicate subject/,
    );
  });

  it("rejects reject.csv values outside the pinned sets", () => {
    expect(() => admitText("shortform", "reject", rejectText([rejectRow(SUBJECT_A, { reject: "4" })]), tuples)).toThrow(
      /reject/,
    );
    expect(() => admitText("longform", "reject", rejectText([rejectRow(SUBJECT_A, { rpm_load: "1" })]), tuples)).toThrow(
      /rpm_load/,
    );
  });
});

describe("subject codes", () => {
  it("a 24-hex code throws in each of the four file kinds", () => {
    expect(() => admitText("shortform", "mars", marsText("shortform", [HEX]), tuples)).toThrow(/Prolific/);
    expect(() => admitText("shortform", "reject", rejectText([rejectRow(HEX)]), tuples)).toThrow(/Prolific/);
    expect(() => reduceMetadataText("shortform", metadataText([metadataRow(HEX)]))).toThrow(/Prolific/);
    expect(() => reduceRpmText("shortform", rpmText([HEX]))).toThrow(/Prolific/);
  });

  it("a code outside the study-code pattern throws", () => {
    for (const subject of ["short", "ABCDEFGHIJ0123456789ABCD", `${SUBJECT_A}x`, ""]) {
      expect(() => admitText("shortform", "reject", rejectText([rejectRow(subject)]), tuples), subject).toThrow(/subject/);
    }
  });
});

describe("reduceMetadataText", () => {
  it("keeps subject, age and education only", () => {
    const out = reduceMetadataText("longform", metadataText());
    expect(out).toBe(`subject\tage\teducation\n${SUBJECT_A}\t30\tHigh school\n${SUBJECT_B}\t\tRather not say\n`);
    expect(out).not.toContain("MARKER");
  });

  it("rejects a bad age or education", () => {
    for (const age of ["30.5", "1234", "abc"]) {
      expect(() => reduceMetadataText("shortform", metadataText([metadataRow(SUBJECT_A, age)])), age).toThrow(/age/);
    }
    expect(() => reduceMetadataText("shortform", metadataText([metadataRow(SUBJECT_A, "30", "PhD")]))).toThrow(
      /education/,
    );
  });

  it("rejects a header that differs", () => {
    const text = csv([METADATA_SOURCE_COLUMNS.filter((c) => c !== "race"), [SUBJECT_A, "30", "g", "", "e", "High school"]]);
    expect(() => reduceMetadataText("shortform", text)).toThrow(/header/);
  });
});

describe("reduceRpmText", () => {
  it("keeps subject, trial, test_form, stimulus and accuracy only", () => {
    const out = reduceRpmText("shortform", rpmText([SUBJECT_A]));
    const lines = out.trimEnd().split("\n");
    expect(lines[0]).toBe("subject,trial,test_form,stimulus,accuracy");
    expect(lines[1]).toBe(`${SUBJECT_A},1,0,a11,1.0`);
    expect(lines).toHaveLength(1 + RPM_TRIALS);
    expect(out).not.toContain("MARKER");
  });

  it("throws when the header has no accuracy column", () => {
    const header = RPM_SOURCE_COLUMNS.filter((c) => c !== "accuracy");
    const text = csv([header, rpmRow(SUBJECT_A, 1).filter((_, i) => RPM_SOURCE_COLUMNS[i] !== "accuracy")]);
    expect(() => reduceRpmText("shortform", text)).toThrow(/header/);
  });

  it("rejects an unknown stimulus, accuracy or test form", () => {
    const cases: Record<string, string>[] = [{ stimulus: "a12" }, { stimulus: "a11 b" }, { accuracy: "1" }, { test_form: "1" }];
    for (const over of cases) {
      const text = csv([[...RPM_SOURCE_COLUMNS], rpmRow(SUBJECT_A, 1, over)]);
      expect(() => reduceRpmText("shortform", text), JSON.stringify(over)).toThrow(/outside its rule/);
    }
  });
});

describe("compareRavenRules", () => {
  it("re-derives load, missing and rapid from the full rpm.csv", () => {
    const rows = [
      ...Array.from({ length: RPM_TRIALS }, (_, i) =>
        rpmRow(SUBJECT_A, i + 1, { rt: i < 4 ? "2.9" : "10", all_loaded: "1", accuracy: i < 4 ? "" : "1.0" }),
      ),
      ...Array.from({ length: RPM_TRIALS }, (_, i) =>
        rpmRow(SUBJECT_B, i + 1, { rt: i < 3 ? "1" : "10", all_loaded: i === 0 ? "0" : "1" }),
      ),
    ];
    const text = csv([[...RPM_SOURCE_COLUMNS], ...rows]);
    const reject = rejectText([rejectRow(SUBJECT_A, { rpm_rapid: "1", reject: "1" }), rejectRow(SUBJECT_B, { rpm_missing: "1", reject: "1" })]);
    const out = Object.fromEntries(compareRavenRules(text, reject).map((r) => [r.rule, r]));
    expect(out.rpm_load).toMatchObject({ file: 0, rederived: 1, rederivedOnly: 1, rederivedOnlyKept: 0 });
    expect(out.rpm_missing).toMatchObject({ file: 1, rederived: 1, both: 0, fileOnly: 1, rederivedOnly: 1 });
    expect(out.rpm_rapid).toMatchObject({ file: 1, rederived: 1, both: 1, fileOnly: 0, rederivedOnly: 0 });
  });
});

describe("reduceAll and writeReduction", () => {
  let dir = "";
  let input = "";
  let output = "";
  let hashes: Record<string, string> = {};

  function put(sample: Sample, kind: Kind, text: string): void {
    writeFileSync(join(input, sample, UPSTREAM_FILE[kind]), text);
    hashes[upstreamKey(sample, kind)] = createHash("sha256").update(text).digest("hex");
  }

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "validation-reduce-"));
    input = join(dir, "in");
    output = join(dir, "out");
    hashes = {};
    for (const sample of SAMPLES) {
      mkdirSync(join(input, sample), { recursive: true });
      put(sample, "mars", marsText(sample));
      put(sample, "reject", rejectText());
      put(sample, "metadata", metadataText());
      put(sample, "rpm", rpmText());
    }
  });

  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it("writes the eight files when every input passes", () => {
    const result = writeReduction(input, output, hashes);
    expect([...result.outputs.keys()].sort()).toEqual(
      SAMPLES.flatMap((s) => [`${s}/mars.csv`, `${s}/metadata-reduced.tsv`, `${s}/reject.csv`, `${s}/rpm-reduced.csv`]).sort(),
    );
    for (const sample of SAMPLES) expect(readdirSync(join(output, sample)).sort()).toHaveLength(4);
    for (const data of result.outputs.values()) expect(data.toString("utf8")).not.toContain("MARKER");
  });

  it("an input whose SHA-256 differs throws", () => {
    expect(() => reduceAll(input, { ...hashes, "longform/rpm.csv": "0".repeat(64) })).toThrow(/SHA-256/);
  });

  it("nothing is written when any one file fails", () => {
    const failures: [Sample, Kind, string][] = [
      ["longform", "metadata", metadataText([metadataRow(SUBJECT_A, "30", "PhD")])],
      ["longform", "rpm", rpmText([SUBJECT_A, SUBJECT_B], { accuracy: "2.0" })],
      ["shortform", "reject", rejectText([rejectRow(HEX)])],
      ["longform", "mars", marsText("longform", [SUBJECT_A, "notinrejectcsv0000000000"])],
    ];
    for (const [sample, kind, text] of failures) {
      const saved = { ...hashes };
      put(sample, kind, text);
      expect(() => writeReduction(input, output, hashes), `${sample}/${kind}`).toThrow();
      expect(existsSync(output), `${sample}/${kind}`).toBe(false);
      hashes = saved;
      put(sample, kind, kind === "metadata" ? metadataText() : kind === "rpm" ? rpmText() : kind === "reject" ? rejectText() : marsText(sample));
    }
  });

  it("rejects a subject with too few trials", () => {
    const short = marsText("shortform").trimEnd().split("\n").slice(0, -1).join("\n") + "\n";
    put("shortform", "mars", short);
    expect(() => reduceAll(input, hashes)).toThrow(/11 rows, expected 12/);
  });
});
