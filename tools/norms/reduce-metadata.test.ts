import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  EDUCATION_VALUES,
  KEPT_COLUMNS,
  SOURCE_COLUMNS,
  reduceMetadata,
  reduceMetadataText,
} from "./reduce-metadata.ts";

const SUBJECT_A = "abcdefghij0123456789abcd";
const SUBJECT_B = "zyxwvutsrq9876543210zyxw";

/** One upstream row; the dropped columns carry markers that must never reach the output. */
function row(subject: string, age: string, education: string): string {
  return [
    subject,
    "SCREEN-MARKER",
    "TIME-MARKER",
    "LOAD-MARKER",
    age,
    "GENDER-MARKER",
    "GENDER-FREE-MARKER",
    "ETHNICITY-MARKER",
    "RACE-MARKER",
    education,
    "FREE-TEXT-MARKER",
  ].join("\t");
}

const HEADER = SOURCE_COLUMNS.join("\t");

function build(rows: string[], eol = "\n"): string {
  return `${[HEADER, ...rows].join(eol)}${eol}`;
}

describe("reduceMetadataText", () => {
  it("fixture has the upstream column count", () => {
    expect(SOURCE_COLUMNS).toHaveLength(11);
    expect(row(SUBJECT_A, "30", "High school").split("\t")).toHaveLength(11);
  });

  it("keeps exactly subject, age and education, in order", () => {
    const out = reduceMetadataText(build([row(SUBJECT_A, "30", "High school"), row(SUBJECT_B, "", "Rather not say")]));
    expect(out).toBe(
      `${KEPT_COLUMNS.join("\t")}\n${SUBJECT_A}\t30\tHigh school\n${SUBJECT_B}\t\tRather not say\n`,
    );
    expect(out).not.toContain("MARKER");
    for (const line of out.trimEnd().split("\n")) expect(line.split("\t")).toHaveLength(3);
  });

  it("handles CRLF input and a missing final newline", () => {
    const crlf = build([row(SUBJECT_A, "30", "High school")], "\r\n");
    const expected = `${KEPT_COLUMNS.join("\t")}\n${SUBJECT_A}\t30\tHigh school\n`;
    expect(reduceMetadataText(crlf)).toBe(expected);
    expect(reduceMetadataText(crlf.trimEnd())).toBe(expected);
  });

  it("accepts every upstream education value", () => {
    const rows = EDUCATION_VALUES.map((e, i) => row(`${"a".repeat(23)}${i}`, "40", e));
    expect(() => reduceMetadataText(build(rows))).not.toThrow();
  });

  it("rejects a header that differs from the upstream one", () => {
    const body = `${row(SUBJECT_A, "30", "High school")}\n`;
    expect(() => reduceMetadataText(`${SOURCE_COLUMNS.slice(0, 10).join("\t")}\n${body}`)).toThrow(/header/);
    expect(() => reduceMetadataText(`${[...SOURCE_COLUMNS, "extra"].join("\t")}\n${body}`)).toThrow(/header/);
    const swapped = [...SOURCE_COLUMNS];
    swapped[4] = "education";
    swapped[9] = "age";
    expect(() => reduceMetadataText(`${swapped.join("\t")}\n${body}`)).toThrow(/header/);
    expect(() => reduceMetadataText("")).toThrow(/header/);
  });

  it("rejects a row with the wrong number of fields", () => {
    const short = row(SUBJECT_A, "30", "High school").split("\t").slice(0, 10).join("\t");
    expect(() => reduceMetadataText(build([short]))).toThrow(/row 2: expected 11 fields, got 10/);
    expect(() => reduceMetadataText(build([`${row(SUBJECT_A, "30", "High school")}\textra`]))).toThrow(
      /expected 11 fields, got 12/,
    );
  });

  it("rejects a subject that is not a 24-character study code", () => {
    for (const subject of ["short", "ABCDEFGHIJ0123456789ABCD", `${SUBJECT_A}x`, "abcdefghij012345678 abcd", ""]) {
      expect(() => reduceMetadataText(build([row(subject, "30", "High school")])), subject).toThrow(
        /unexpected subject/,
      );
    }
  });

  it("rejects a duplicate subject", () => {
    expect(() =>
      reduceMetadataText(build([row(SUBJECT_A, "30", "High school"), row(SUBJECT_A, "31", "Some college")])),
    ).toThrow(/row 3: duplicate subject/);
  });

  it("rejects an age that is not a whole number of years", () => {
    for (const age of ["abc", "-5", "30.5", "1234", "30 ", "thirty"]) {
      expect(() => reduceMetadataText(build([row(SUBJECT_A, age, "High school")])), age).toThrow(/unexpected age/);
    }
  });

  it("pins the accepted age range: empty or one to three digits", () => {
    for (const age of ["", "0", "18", "999"]) {
      expect(() => reduceMetadataText(build([row(SUBJECT_A, age, "High school")])), age).not.toThrow();
    }
  });

  it("rejects a blank line in the middle of the file", () => {
    const text = `${HEADER}\n${row(SUBJECT_A, "30", "High school")}\n\n${row(SUBJECT_B, "31", "High school")}\n`;
    expect(() => reduceMetadataText(text)).toThrow(/row 3: expected 11 fields, got 1/);
  });

  it("reduceMetadata reads the input file and writes the reduced output", () => {
    const dir = mkdtempSync(join(tmpdir(), "reduce-metadata-"));
    try {
      const input = join(dir, "metadata.tsv");
      const output = join(dir, "reduced.tsv");
      writeFileSync(input, build([row(SUBJECT_A, "30", "High school")]));
      const returned = reduceMetadata(input, output);
      const expected = `${KEPT_COLUMNS.join("\t")}\n${SUBJECT_A}\t30\tHigh school\n`;
      expect(returned).toBe(expected);
      expect(readFileSync(output, "utf8")).toBe(expected);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("rejects an unknown education value", () => {
    for (const education of ["PhD", "", "high school"]) {
      expect(() => reduceMetadataText(build([row(SUBJECT_A, "30", education)])), education).toThrow(
        /unknown education/,
      );
    }
  });
});
