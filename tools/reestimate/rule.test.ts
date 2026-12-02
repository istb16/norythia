import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readStats } from "../items/dataset.ts";
import { readCalibration, screen } from "../norms/calibration.ts";
import { analyse, familyBKey, loadPersons } from "../validation/analysis.ts";
import { analysedSample } from "../validation/dataset.ts";
import { BASELINE, EXPECTED_N, EXPECTED_PERSONS, GROUPS, METHOD_VERSION, RULE, TARGET_CLONES, UNITS } from "./rule.ts";

/** A subsection of the #51 section of the research notes. */
function notesSubsection(title: string): string {
  const notes = readFileSync(new URL("../../docs/reference/research-notes.md", import.meta.url), "utf8").replace(
    /\r\n/g,
    "\n",
  );
  const section = notes.split(/^## /m).find((s) => s.startsWith("ずれの大きい 5 単位の再推定（#51）"));
  if (!section) throw new Error("research notes: #51 section not found");
  const sub = section.split(/^### /m).find((s) => s.startsWith(title));
  if (!sub) throw new Error(`research notes: ${title} not found`);
  return sub;
}

function deeplyFrozen(x: unknown): boolean {
  if (typeof x !== "object" || x === null) return true;
  return Object.isFrozen(x) && Object.values(x).every(deeplyFrozen);
}

const unitOf = (template: number, distractor: string) => `${template}-${distractor}`;

describe("pre-registered constants", () => {
  // A guard against accidental edits only: the rule is frozen by the commit
  // that added it before any new parameter value existed.
  it("have the pre-registered literal values and are frozen", () => {
    expect(METHOD_VERSION).toBe("reestimate-1");
    expect(UNITS).toEqual(["36-pd", "42-pd", "46-pd", "54-pd", "73-pd"]);
    expect(TARGET_CLONES).toEqual([154, 156, 178, 180, 197, 238, 341]);
    expect(GROUPS).toEqual(["ds004", "longform", "shortform"]);
    expect(EXPECTED_PERSONS).toEqual({ ds004: 1501, longform: 300, shortform: 300 });
    expect(EXPECTED_N).toEqual({
      154: { ds004: 52, longform: 147, shortform: 0 },
      156: { ds004: 61, longform: 153, shortform: 0 },
      178: { ds004: 69, longform: 147, shortform: 0 },
      180: { ds004: 71, longform: 153, shortform: 0 },
      197: { ds004: 58, longform: 147, shortform: 0 },
      238: { ds004: 65, longform: 153, shortform: 0 },
      341: { ds004: 56, longform: 153, shortform: 0 },
    });
    expect(RULE).toEqual({
      GUESSING: 0.25,
      A_PRIOR_LOG_SD: 0.25,
      A_MIN: 0.2,
      A_MAX: 5,
      B_MIN: -6,
      B_MAX: 6,
      LAMBDA_TOL: 1e-7,
      B_TOL: 1e-9,
      HESSIAN_STEP: 1e-3,
      BOUND_MARGIN: 1e-3,
      GLOBAL_GRID_LAMBDA: 41,
      GLOBAL_GRID_B: 241,
      GLOBAL_TOL: 1e-9,
      CROSS_CHECK_TOL: 1e-5,
      OVERRIDE_DECIMALS: 4,
    });
    expect(BASELINE).toEqual({
      SEED: 512026,
      TABLE_REPLICATIONS: 40000,
      MARGINAL_REPLICATIONS: 100000,
      BLOCK_SIZE: 8,
      SHORT_ITEMS: 24,
      DECIMALS: 3,
      ANCHOR_TOL: 0.01,
    });
    for (const x of [UNITS, TARGET_CLONES, GROUPS, EXPECTED_PERSONS, EXPECTED_N, RULE, BASELINE]) {
      expect(deeplyFrozen(x)).toBe(true);
    }
  });

  it("equal the constants written in the research notes", () => {
    const text = notesSubsection("事前に決めた条件");
    const written = Object.fromEntries(
      [...text.matchAll(/^- `((?:RULE|BASELINE)\.[A-Z_]+)` = (-?[0-9.]+(?:e-?[0-9]+)?)$/gm)].map((m) => [
        m[1],
        Number(m[2]),
      ]),
    );
    expect(written).toEqual({
      ...Object.fromEntries(Object.entries(RULE).map(([k, v]) => [`RULE.${k}`, v])),
      ...Object.fromEntries(Object.entries(BASELINE).map(([k, v]) => [`BASELINE.${k}`, v])),
    });
    expect(notesSubsection("方法")).toContain(`方法の版は \`${METHOD_VERSION}\``);
  });

  it("EXPECTED_N equals the count table in the research notes", () => {
    const rows = [
      ...notesSubsection("方法").matchAll(/^\| (\d+) \| (\d+-(?:md|pd)) \| (\d+) \| (\d+) \| (\d+) \|$/gm),
    ];
    expect(rows.map((m) => Number(m[1]))).toEqual([...TARGET_CLONES]);
    expect(Object.fromEntries(rows.map((m) => [m[1], { ds004: Number(m[3]), longform: Number(m[4]), shortform: Number(m[5]) }]))).toEqual(
      EXPECTED_N,
    );
    const stats = new Map(readStats().map((r) => [r.itemId, r]));
    for (const m of rows) {
      const r = stats.get(Number(m[1]));
      expect(r && unitOf(r.template, r.distractor)).toBe(m[2]);
    }
  });
});

describe("the targets follow from #49 and the data", () => {
  it("UNITS are the Family B units flagged by the #49 analysis", () => {
    const flagged = analyse({ bootstrapReps: 2 })
      .familyB.units.filter((u) => u.flagged)
      .map((u) => u.id);
    expect(flagged).toEqual([...UNITS]);
  }, 120_000);

  it("TARGET_CLONES are the clones of UNITS that appear in ds-007", () => {
    const persons = loadPersons();
    const shown = new Set<number>();
    for (const p of [...persons.shortform, ...persons.longform]) {
      for (const t of p.trials) if (UNITS.includes(familyBKey(t))) shown.add(t.itemId);
    }
    expect([...shown].sort((x, y) => x - y)).toEqual([...TARGET_CLONES]);
    const stats = readStats();
    for (const unit of UNITS) {
      const clones = stats.filter((r) => unitOf(r.template, r.distractor) === unit);
      expect(clones).toHaveLength(3);
      expect(TARGET_CLONES.some((id) => clones.some((r) => r.itemId === id))).toBe(true);
    }
  });

  it("EXPECTED_N equals a count from the raw files; shortform is 0 and every target has ds-007 responses", () => {
    const kept = screen(readCalibration()).kept;
    const longform = analysedSample("longform");
    const shortform = analysedSample("shortform");
    expect({ ds004: kept.length, longform: longform.length, shortform: shortform.length }).toEqual(EXPECTED_PERSONS);
    const count = (trials: readonly { itemId: number }[][], id: number) =>
      trials.reduce((n, ts) => n + ts.filter((t) => t.itemId === id).length, 0);
    const counted = Object.fromEntries(
      TARGET_CLONES.map((id) => [
        id,
        {
          ds004: count(
            kept.map((s) => s.trials),
            id,
          ),
          longform: count(
            longform.map((p) => p.mars),
            id,
          ),
          shortform: count(
            shortform.map((p) => p.mars),
            id,
          ),
        },
      ]),
    );
    expect(counted).toEqual(EXPECTED_N);
    for (const id of TARGET_CLONES) {
      const n = EXPECTED_N[id]!;
      expect(n.shortform).toBe(0);
      expect(n.ds004).toBeGreaterThan(0);
      expect(n.longform).toBeGreaterThan(0);
    }
    expect(TARGET_CLONES.map((id) => EXPECTED_N[id]!.longform)).toEqual([147, 153, 147, 153, 147, 153, 153]);
  });
});
