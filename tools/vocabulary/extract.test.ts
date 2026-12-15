import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { extract, kr20, parseCsv, type Pins } from "./extract.ts";
import { ITEMS } from "./rule.ts";

describe("parseCsv", () => {
  it("reads quoted fields, escaped quotes and CRLF rows", () => {
    expect(parseCsv('a,"b,c","d""e"\r\n1,,3\n')).toEqual([
      ["a", "b,c", 'd"e'],
      ["1", "", "3"],
    ]);
    expect(() => parseCsv('"open')).toThrow(/unterminated/);
  });
});

describe("kr20", () => {
  it("matches a hand computation", () => {
    // p = (0.75, 0.5, 0.25); Σpq = 0.625; totals 3, 2, 1, 0 → variance 1.25.
    const m = [
      [1, 1, 1],
      [1, 1, 0],
      [1, 0, 0],
      [0, 0, 0],
    ];
    expect(kr20(m)).toBeCloseTo(1.5 * (1 - 0.625 / 1.25), 12);
  });
});

/** A tiny pair of trial files in the source layout; the gates fail on the counts, the pins are the fixture's own. */
function fixture(): { inputs: { exp1: Uint8Array; exp2: Uint8Array }; pins: Pins } {
  const head = '"","Participant.Private.ID","Zone.Type","Correct","Timed.Out","display","text1","option1","option2","option3","option4"';
  const row = (id: string, zone: string, correct: string, target: string, extra: string) =>
    `"1","${id}","${zone}","${correct}","0","recognition","${target}","A","B","C","D"${extra}`;
  const exp1 = [head + ',"Ambiguity"', ...ITEMS.TARGETS.map((t) => row("p1", "response_button_text", "1", t, ',"Unambiguous"'))].join("\n");
  const exp2 = [
    head + ',"answer"',
    ...[...ITEMS.TARGETS, ...ITEMS.ATTENTION].map((t) => row("q1", "response_button_text", "0", t, ',"A"')),
  ].join("\n");
  const enc = new TextEncoder();
  const inputs = { exp1: enc.encode(exp1), exp2: enc.encode(exp2) };
  const pin = (name: string, b: Uint8Array) => ({ NAME: name, BYTES: b.byteLength, SHA256: createHash("sha256").update(b).digest("hex") });
  return { inputs, pins: { exp1: pin("e1.csv", inputs.exp1), exp2: pin("e2.csv", inputs.exp2) } };
}

describe("extract", () => {
  it("refuses a file whose size or hash differs from the pin", () => {
    const { inputs, pins } = fixture();
    expect(() => extract(inputs, { ...pins, exp2: { ...pins.exp2, SHA256: "0".repeat(64) } })).toThrow(/e2.csv/);
  });

  it("writes only the gate record when a gate fails", () => {
    const { inputs, pins } = fixture();
    const result = extract(inputs, pins);
    expect(result.passed).toBe(false);
    expect(Object.keys(result.files)).toEqual(["gate-record.json"]);
    const g1 = result.gates.find((g) => g.id === "G1");
    expect(g1?.passed).toBe(false);
    expect(g1?.value).toEqual({ persons: { "1": 1, "2": 1 }, unresolved: 0 });
    // Interdiction has the same options in both fixture files, so G3 fails on it.
    expect(result.gates.find((g) => g.id === "G3")?.value).toEqual(["Interdiction: options equal between the samples"]);
  });
});
