import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkH1, DATA_DIR, HardStop, matchableShare, parseScores, readCommitted, sha256, type Reader } from "./dataset.ts";
import { DATASET, DESIGN, GATES, MAX_MATCHABLE_SHARE, MIN_CELL, SOURCE } from "./rule.ts";

// H1 on the committed ds-010 files, as CI runs it without the source files.
// Nothing here fits or estimates.

function stopOf(run: () => unknown): string {
  try {
    run();
  } catch (e) {
    if (e instanceof HardStop) return `${e.id} ${e.message}`;
    throw e;
  }
  throw new Error("no hard stop");
}

/** A reader that changes one committed file. */
function editing(name: string, change: (text: string) => string): Reader {
  return (n) => (n === name ? Buffer.from(change(readCommitted(n).toString("utf8")), "utf8") : readCommitted(n));
}

function editJson(name: string, change: (x: Record<string, unknown>) => void): Reader {
  return editing(name, (t) => {
    const x = JSON.parse(t) as Record<string, unknown>;
    change(x);
    return `${JSON.stringify(x, null, 2)}\n`;
  });
}

describe("H1 on ds-010", () => {
  it("the committed files pass H1", () => {
    const { rows, sampleTotals, linkageGate } = checkH1();
    expect(rows).toHaveLength(DATASET.NON_OUTLIERS);
    expect(sampleTotals.selected.n).toBe(DATASET.SELECTED);
    expect(linkageGate.maxMatchableShare).toBe(MAX_MATCHABLE_SHARE);
  });

  it("the selected count read from the scores equals the 838 of rule.ts, not a value of the totals file", () => {
    const rows = parseScores(readCommitted(DATASET.SCORES).toString("utf8"));
    expect(DATASET.SELECTED).toBe(838);
    expect(DATASET.NON_OUTLIERS).toBe(861);
    expect(rows.filter((r) => r.selected)).toHaveLength(DATASET.SELECTED);
    expect(rows).toHaveLength(DATASET.NON_OUTLIERS);
  });

  const LINE_ENDS = "the checkout converted line ends; .gitattributes must keep docs/reference/datasets/ds-*/ as -text";

  it(".gitattributes keeps the ds-* files byte for byte, which the byte counts and hashes below rely on", () => {
    const attributes = readFileSync(new URL("../../.gitattributes", import.meta.url), "utf8");
    expect(attributes).toMatch(/^docs\/reference\/datasets\/ds-\*\/\*\* -text\r?$/m);
  });

  it("the generated files are UTF-8 with LF line ends; the codebook is the source's bytes", () => {
    for (const name of [DATASET.SCORES, DATASET.FIGURE_CELLS, DATASET.DESIGN_SUMMARY, DATASET.SAMPLE_TOTALS, DATASET.GATE_RECORD, DATASET.LINKAGE_GATE]) {
      expect(readCommitted(name).includes(13), `${name} has a carriage return: ${LINE_ENDS}`).toBe(false);
    }
    const codebook = readCommitted(DATASET.CODEBOOK);
    expect(codebook.length, `${DATASET.CODEBOOK} has another size: ${LINE_ENDS}`).toBe(SOURCE.FILES.codebook.BYTES);
    expect(sha256(codebook), `${DATASET.CODEBOOK} has another hash: ${LINE_ENDS}`).toBe(SOURCE.FILES.codebook.SHA256);
  });

  it("the gate record names the committed outputs and passes every gate", () => {
    const { gateRecord } = checkH1();
    expect(gateRecord.gates.map((g) => [g.id, g.passed])).toEqual(
      ["G1", "G2", "G3", "G4", "G5", "G6", "G7", "G8"].map((id) => [id, true]),
    );
    for (const [name, hash] of Object.entries(gateRecord.outputs)) expect(sha256(readCommitted(name)), `${name}: ${LINE_ENDS}`).toBe(hash);
  });

  it("the linkage gate agrees with the gate record, and is at most the share among the committed rows alone", () => {
    const { rows, gateRecord, linkageGate } = checkH1();
    const g6 = gateRecord.gates.find((g) => g.id === "G6")?.value;
    const g7 = gateRecord.gates.find((g) => g.id === "G7")?.value;
    expect(linkageGate).toEqual({
      matchableShare: g6?.share,
      maxMatchableShare: g6?.maxMatchableShare,
      minCellSize: g7?.minCellSize,
      smallestCell: g7?.smallestCell,
    });
    // The value counts every person of the source, outliers included, so the committed rows give an upper bound.
    expect(g6?.rows).toBe(rows.length);
    expect(g6?.persons).toBe(DATASET.IDS);
    expect(linkageGate.matchableShare).toBe(Number(((g6?.unique as number) / rows.length).toFixed(4)));
    expect(linkageGate.matchableShare).toBeLessThanOrEqual(matchableShare(rows));
    expect(linkageGate.minCellSize).toBe(MIN_CELL);
  });

  it("the total units per condition fit the selection counts", () => {
    const { figureCells, designSummary } = checkH1();
    for (const c of DESIGN.CONDITIONS) {
      const required = c.startsWith("8") ? 4 : 1;
      const units = figureCells.cells.filter((x) => x.condition === c).reduce((s, x) => s + x.units, 0);
      const full = designSummary.conditions[c].nonFinalSelections.cells.find((x) => x.key === String(required))?.count ?? 0;
      expect(units / required).toBeGreaterThanOrEqual(full);
      expect(units / required).toBeLessThanOrEqual(full + DATASET.SELECTED);
    }
  });

  it("G8 holds on the committed scores: no block has more than half of the selected persons at an end", () => {
    const { designSummary } = checkH1();
    for (const b of Object.values(designSummary.scoreBounds)) {
      expect(b.atMin / b.n).toBeLessThanOrEqual(GATES.MAX_BOUND_SHARE);
      expect(b.atMax / b.n).toBeLessThanOrEqual(GATES.MAX_BOUND_SHARE);
    }
  });

  it("no written file holds an id, a reaction time, an age per person, a sex or an education value", () => {
    const all = [DATASET.SCORES, DATASET.FIGURE_CELLS, DATASET.DESIGN_SUMMARY, DATASET.SAMPLE_TOTALS, DATASET.LINKAGE_GATE]
      .map((n) => readCommitted(n).toString("utf8"))
      .join("\n");
    expect(all).not.toMatch(/\bid[0-9]+\b/);
    expect(all).not.toMatch(/reactionTime|"male"|"female"|Abitur|Bachelor|Promotion/);
    expect(readCommitted(DATASET.SCORES).toString("utf8").split("\n")[0]).toBe(DATASET.COLUMNS.join(","));
  });

  it("the NOTICE records the pins of the source files", () => {
    const notice = readFileSync(new URL("NOTICE.md", DATA_DIR), "utf8");
    for (const f of Object.values(SOURCE.FILES)) {
      expect(notice).toContain(f.NAME);
      expect(notice).toContain(f.MD5);
      expect(notice).toContain(f.SHA256);
      expect(notice).toContain(f.BITSTREAM);
    }
  });
});

describe("H1 rejects", () => {
  it("a score of 25", () => {
    const read = editing(DATASET.SCORES, (t) => t.replace(/\n([0-9]+),/, "\n25,"));
    expect(stopOf(() => checkH1(read))).toMatch(/^H1 .*score 25 is not in 0\.\.24/);
  });

  it("an unsorted row", () => {
    const read = editing(DATASET.SCORES, (t) => {
      const lines = t.split("\n");
      [lines[1], lines[2]] = [lines[2] as string, lines[1] as string];
      return lines.join("\n");
    });
    const lines = readCommitted(DATASET.SCORES).toString("utf8").split("\n");
    expect(lines[1]).not.toBe(lines[2]);
    expect(stopOf(() => checkH1(read))).toMatch(/not sorted/);
  });

  it("a figure cell with successes above units", () => {
    const read = editJson(DATASET.FIGURE_CELLS, (x) => {
      const cell = (x.cells as { units: number; successes: number }[])[0] as { units: number; successes: number };
      cell.successes = cell.units + 1;
    });
    expect(stopOf(() => checkH1(read))).toMatch(/successes .* above units/);
  });

  it("a gate marked failed", () => {
    const read = editJson(DATASET.GATE_RECORD, (x) => {
      ((x.gates as { passed: boolean }[])[3] as { passed: boolean }).passed = false;
    });
    expect(stopOf(() => checkH1(read))).toMatch(/gate G4 did not pass/);
  });

  it("a row count, a selected count or a sample total that differs from rule.ts", () => {
    const dropLast = editing(DATASET.SCORES, (t) => t.replace(/[^\n]*\n$/, ""));
    expect(stopOf(() => checkH1(dropLast))).toMatch(/score rows, not 861/);
    const women = editJson(DATASET.SAMPLE_TOTALS, (x) => {
      (x.selected as { women: number }).women = 420;
    });
    expect(stopOf(() => checkH1(women))).toMatch(/sex split/);
  });

  it("a selected count of 837, with the rows still sorted", () => {
    // Turning a 1 into a 0 only lowers the last column, so the file stays sorted when the row before
    // it differs in the scores (or there is none); the sort check then cannot be what stops.
    const flip = editing(DATASET.SCORES, (t) => {
      const lines = t.split("\n");
      const at = lines.findIndex(
        (line, i) => i >= 1 && line.endsWith(",1") && (i === 1 || (lines[i - 1] as string).slice(0, -2) !== line.slice(0, -2)),
      );
      expect(at).toBeGreaterThan(0);
      lines[at] = `${(lines[at] as string).slice(0, -1)}0`;
      return lines.join("\n");
    });
    expect(stopOf(() => checkH1(flip))).toMatch(/^H1 H1: 837 selected rows, not 838$/);
  });

  /** A reader that changes several committed JSON files at once. */
  const editsOf = (changes: Record<string, (x: Record<string, unknown>) => void>): Reader => {
    const readers = Object.entries(changes).map(([name, change]) => [name, editJson(name, change)] as const);
    return (n) => (readers.find(([name]) => name === n)?.[1] ?? readCommitted)(n);
  };

  type Bounds = Record<string, { n: number; atMin: number; atMax: number; shareAtMin: number; shareAtMax: number }>;
  type Group = { cells: { key: string; count: number; persons: number }[]; other: { count: number } | null };
  type Conditions = Record<string, Record<string, Group>>;

  it("a cell that holds fewer persons than the minimum", () => {
    const read = editJson(DATASET.DESIGN_SUMMARY, (x) => {
      const cells = ((x.conditions as Conditions)["2-mixed"] as Record<string, Group>).alternativeAngles?.cells;
      (cells?.[0] as { persons: number }).persons = 5;
    });
    expect(stopOf(() => checkH1(read))).toMatch(/a cell holds 5 persons, fewer than 10/);
  });

  it("units that are not whole trials, or do not fit the non-final trials", () => {
    const units = editJson(DATASET.FIGURE_CELLS, (x) => {
      const cell = (x.cells as { condition: string; units: number }[]).find((c) => c.condition === "8-mixed" && c.units > 0);
      (cell as { units: number }).units += 1;
    });
    expect(stopOf(() => checkH1(units))).toMatch(/8-mixed: units [0-9]+ are not whole trials/);
    const nonFinal = (change: (cell: { count: number }) => void) =>
      editJson(DATASET.DESIGN_SUMMARY, (x) => {
        const group = ((x.conditions as Conditions)["8-mixed"] as Record<string, Group>).nonFinalSelections as Group;
        change(group.cells.find((c) => c.key === "4") as { count: number });
      });
    // More non-final full trials than completed trials, and far fewer than completed.
    expect(stopOf(() => checkH1(nonFinal((c) => (c.count += 100_000))))).toMatch(/8-mixed: [0-9]+ completed trials do not fit/);
    expect(stopOf(() => checkH1(nonFinal((c) => (c.count = 0))))).toMatch(/8-mixed: [0-9]+ completed trials do not fit/);
  });

  it("order or per-condition person counts that do not total the selected persons", () => {
    const orders = editJson(DATASET.DESIGN_SUMMARY, (x) => {
      ((x.orders as Group).cells[0] as { persons: number }).persons += 1;
    });
    expect(stopOf(() => checkH1(orders))).toMatch(/the order cells hold 839 persons, not 838/);
    const angles = editJson(DATASET.DESIGN_SUMMARY, (x) => {
      const group = ((x.conditions as Conditions)["8-mixed"] as Record<string, Group>).targetAngleSets as Group;
      (group.cells[0] as { persons: number }).persons += 1;
    });
    expect(stopOf(() => checkH1(angles))).toMatch(/8-mixed: the targetAngleSets cells hold 839 persons, not 838/);
  });

  it("score bounds whose counts or shares differ from the score rows", () => {
    const bounds = (change: (b: Bounds) => void) =>
      editJson(DATASET.DESIGN_SUMMARY, (x) => {
        change(x.scoreBounds as Bounds);
      });
    expect(stopOf(() => checkH1(bounds((b) => ((b["2-mixed"] as { atMax: number }).atMax += 1))))).toMatch(
      /2-mixed: score bounds differ/,
    );
    expect(stopOf(() => checkH1(bounds((b) => ((b["8-paired"] as { n: number }).n -= 1))))).toMatch(/8-paired: score bounds differ/);
    expect(stopOf(() => checkH1(bounds((b) => ((b["2-paired"] as { shareAtMax: number }).shareAtMax = 0.5))))).toMatch(
      /2-paired: score bound shares differ/,
    );
  });

  it("sample totals that do not agree with rule.ts or with each other", () => {
    const totals = (change: (x: Record<string, unknown>) => void) => editJson(DATASET.SAMPLE_TOTALS, change);
    const selected = (x: Record<string, unknown>) => x.selected as Record<string, number>;
    expect(stopOf(() => checkH1(totals((x) => (x.ids = 1249))))).toMatch(/sample totals 1249\//);
    expect(stopOf(() => checkH1(totals((x) => (x.experienceYes = (x.experienceYes as number) + 1))))).toMatch(
      /experience counts do not sum/,
    );
    expect(stopOf(() => checkH1(totals((x) => (x.excludedForExperience = (x.excludedForExperience as number) + 1))))).toMatch(
      /excluded count is not/,
    );
    expect(stopOf(() => checkH1(totals((x) => (selected(x).men = 418))))).toMatch(/sex split/);
    expect(stopOf(() => checkH1(totals((x) => (selected(x).ageMean = 43))))).toMatch(/age mean or SD/);
    expect(stopOf(() => checkH1(totals((x) => (selected(x).ageSd = 12))))).toMatch(/age mean or SD/);
    expect(stopOf(() => checkH1(totals((x) => (selected(x).ageMin = GATES.AGE_MIN - 1))))).toMatch(/age range/);
    expect(stopOf(() => checkH1(totals((x) => (selected(x).ageMax = selected(x).ageMin as number - 1))))).toMatch(/age range/);
  });

  it("a gate record whose G6 counts, input pins or output list differ", () => {
    const record = (change: (x: Record<string, unknown>) => void) => editJson(DATASET.GATE_RECORD, change);
    const g6 = (x: Record<string, unknown>) => ((x.gates as { id: string; value: Record<string, unknown> }[]).find((g) => g.id === "G6") as { value: Record<string, unknown> }).value;
    expect(stopOf(() => checkH1(record((x) => (g6(x).rows = 860))))).toMatch(/G6 counts 860 rows/);
    expect(stopOf(() => checkH1(record((x) => (g6(x).persons = 861))))).toMatch(/G6 counts 861 rows of 861 persons, not 861 of 1250/);
    expect(stopOf(() => checkH1(record((x) => (g6(x).unique = 862))))).toMatch(/G6's unique count/);
    expect(stopOf(() => checkH1(record((x) => (g6(x).unique = 825))))).toMatch(/matchable share 0\.9593 is not G6's 825 of 861/);
    for (const key of ["codebook", "processed", "men", "women"]) {
      for (const field of ["md5", "sha256", "bytes", "name"]) {
        const changed = record((x) => {
          const pin = (x.inputs as Record<string, Record<string, unknown>>)[key] as Record<string, unknown>;
          pin[field] = field === "bytes" ? 1 : "x";
        });
        expect(stopOf(() => checkH1(changed)), `${key}.${field}`).toMatch(new RegExp(`input ${key} is not the pinned file`));
      }
    }
    const outputs = (change: (o: Record<string, string>) => void) => record((x) => change(x.outputs as Record<string, string>));
    expect(stopOf(() => checkH1(outputs((o) => (o["extra.txt"] = "0"))))).toMatch(/lists other outputs/);
    expect(stopOf(() => checkH1(outputs((o) => delete o[DATASET.SCORES])))).toMatch(/lists other outputs/);
  });

  it("a matchable share above the share among the committed rows, which only counts fewer persons", () => {
    const { rows } = checkH1();
    const upper = matchableShare(rows);
    const unique = Math.round(upper * rows.length) + 1;
    const share = Number((unique / rows.length).toFixed(4));
    const read = editsOf({
      [DATASET.GATE_RECORD]: (x) => {
        const g = (x.gates as { id: string; value: Record<string, unknown> }[]).find((y) => y.id === "G6") as { value: Record<string, unknown> };
        g.value.unique = unique;
        g.value.share = share;
      },
      [DATASET.LINKAGE_GATE]: (x) => {
        x.matchableShare = share;
      },
    });
    expect(stopOf(() => checkH1(read))).toMatch(/is above 0\.9593, its upper bound/);
  });

  it("a linkage gate that differs from the gate record or the scores", () => {
    const read = editJson(DATASET.LINKAGE_GATE, (x) => {
      x.smallestCell = 99;
    });
    expect(stopOf(() => checkH1(read))).toMatch(/smallest cell 99/);
    const share = editJson(DATASET.LINKAGE_GATE, (x) => {
      x.matchableShare = 0.5;
    });
    expect(stopOf(() => checkH1(share))).toMatch(/matchable share 0\.5/);
  });

  it("an output that is not the file the gate record names", () => {
    const read = editing(DATASET.CODEBOOK, (t) => `${t} `);
    expect(stopOf(() => checkH1(read))).toMatch(/Codebook\.txt is not the file the gate record names/);
  });

  it("a gate record from other extract code", () => {
    const read = editJson(DATASET.GATE_RECORD, (x) => {
      x.codeHash = "0".repeat(64);
    });
    expect(stopOf(() => checkH1(read))).toMatch(/codeHash/);
  });

  it("malformed score lines", () => {
    const header = DATASET.COLUMNS.join(",");
    expect(parseScores(`${header}\n1,2,3,4,1\n`)).toEqual([{ scores: [1, 2, 3, 4], selected: true }]);
    expect(stopOf(() => parseScores(`${header}\n1,2,3,4,2\n`))).toMatch(/selected 2/);
    expect(stopOf(() => parseScores(`${header}\n1,2,3,4\n`))).toMatch(/4 fields/);
    expect(stopOf(() => parseScores(`${header}\n1,2,3,-4,1\n`))).toMatch(/not a whole number/);
    expect(stopOf(() => parseScores(`${header}\r\n1,2,3,4,1\r\n`))).toMatch(/carriage return/);
    expect(stopOf(() => parseScores(`${header}\n1,2,3,4,1`))).toMatch(/line break/);
  });
});

describe("matchableShare", () => {
  it("counts the rows whose values occur once", () => {
    const row = (scores: number[], selected = true) => ({ scores, selected });
    expect(matchableShare([row([1, 2, 3, 4]), row([1, 2, 3, 4]), row([5, 5, 5, 5])])).toBe(0.3333);
    expect(matchableShare([row([1, 2, 3, 4]), row([1, 2, 3, 4], false)])).toBe(1);
    expect(matchableShare([])).toBe(0);
  });
});
