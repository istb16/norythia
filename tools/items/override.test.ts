import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EXPECTED_N, TARGET_CLONES, UNITS } from "../reestimate/rule.ts";
import { cloneMean, readStats, templates } from "./dataset.ts";
import { OVERRIDE_URL, bankParams, readOverride, validateOverride, type OverrideClone, type OverrideFile } from "./override.ts";

const stats = readStats();
const committed = (): OverrideFile => JSON.parse(readFileSync(OVERRIDE_URL, "utf8")) as OverrideFile;

/** The committed file with one change applied to a copy. */
function edited(change: (file: OverrideFile) => void): OverrideFile {
  const file = committed();
  change(file);
  return file;
}

const clone = (file: OverrideFile, id: number): OverrideClone => {
  const c = file.clones.find((x) => x.itemId === id);
  if (!c) throw new Error(`clone ${id} missing`);
  return c;
};

describe("validateOverride", () => {
  it("accepts the committed file", () => {
    const file = readOverride(stats);
    expect(file.clones.map((c) => c.itemId)).toEqual([...TARGET_CLONES]);
    expect(file.units).toEqual([...UNITS]);
    for (const c of file.clones) expect(c.n).toEqual(EXPECTED_N[c.itemId]);
  });

  it.each<[string, (file: OverrideFile) => void, RegExp]>([
    ["an id outside the targets", (f) => void (clone(f, 154).itemId = 155), /clones .* are not/],
    ["an unlisted unit", (f) => void (f.units = [...UNITS, "11-pd"]), /units/],
    ["a missing unit", (f) => void (f.units = UNITS.slice(1)), /units/],
    ["a missing clone", (f) => void (f.clones = f.clones.filter((c) => c.itemId !== 197)), /clones .* are not/],
    ["a ≤ 0", (f) => void (clone(f, 197).a = 0), /not inside|not positive/],
    ["a negative a", (f) => void (clone(f, 197).a = -1.2), /not inside|not positive/],
    ["a non-finite a", (f) => void (clone(f, 197).a = Number.NaN), /not a finite number/],
    ["a non-finite b", (f) => void (clone(f, 197).b = Number.POSITIVE_INFINITY), /not a finite number/],
    ["more than 4 decimals", (f) => void (clone(f, 197).b = 0.12345), /decimals/],
    ["a above the range", (f) => void (clone(f, 197).a = 5.5), /not inside/],
    ["b at the range end", (f) => void (clone(f, 197).b = 6), /not inside/],
    ["b below the range", (f) => void (clone(f, 197).b = -6.5), /not inside/],
    ["a wrong template", (f) => void (clone(f, 197).template = 47), /ds-001 has 46-pd/],
    ["a wrong distractor", (f) => void (clone(f, 197).distractor = "md"), /ds-001 has 46-pd/],
    ["a from that differs from ds-001", (f) => void (clone(f, 197).from = { ...clone(f, 197).from, a: clone(f, 197).from.a + 0.0001 }), /from/],
    ["a clone with no ds-007 response", (f) => void (clone(f, 197).n = { ds004: 58, longform: 0, shortform: 0 }), /no ds-007 response/],
    ["counts that differ from EXPECTED_N", (f) => void (clone(f, 197).n = { ds004: 57, longform: 147, shortform: 0 }), /n .* is not/],
    ["another method version", (f) => void (f.method.version = "reestimate-2"), /method.version/],
    ["another prior SD", (f) => void (f.method.aPriorLogSd = 0.5), /method.aPriorLogSd/],
    ["another b range", (f) => void (f.method.bRange = [-5, 5]), /method.bRange/],
    ["another a range", (f) => void (f.method.aRange = [0.1, 5]), /method.aRange/],
    ["another guessing parameter", (f) => void (f.method.c = 0.2), /method.c/],
    ["no datasets", (f) => void (f.method.datasets = []), /method.datasets/],
    ["a grid that differs from model.v1.json", (f) => void (f.method.grid.points = 80), /method.grid/],
    ["a non-finite se.lnA", (f) => void (clone(f, 197).se.lnA = Number.NaN), /se.lnA.*not a finite number/],
    ["a non-finite se.b", (f) => void (clone(f, 197).se.b = Number.POSITIVE_INFINITY), /se.b.*not a finite number/],
    ["se.lnA with more than 4 decimals", (f) => void (clone(f, 197).se.lnA = 0.12345), /se.lnA.*decimals/],
    ["se.b with more than 4 decimals", (f) => void (clone(f, 197).se.b = 0.12345), /se.b.*decimals/],
    ["a negative n", (f) => void (clone(f, 197).n = { ds004: -1, longform: 147, shortform: 0 }), /n .* is not/],
    ["an extra key in n", (f) => void Object.assign(clone(f, 197).n, { extra: 1 }), /n .* is not/],
  ])("rejects %s", (_, change, message) => {
    expect(() => validateOverride(edited(change), stats)).toThrow(message);
  });

  // The ids of the file must equal TARGET_CLONES, so the unit checks that follow
  // the template check are reached through `stats` that label clone 341 otherwise.
  const relabelled = (template: number, distractor: "md" | "pd") => stats.map((r) => (r.itemId === 341 ? { ...r, template, distractor } : r));
  const labelled = (template: number, distractor: "md" | "pd") =>
    edited((f) => void Object.assign(clone(f, 341), { template, distractor }));

  it("rejects a clone whose unit is not listed", () => {
    expect(() => validateOverride(labelled(11, "pd"), relabelled(11, "pd"))).toThrow(/clone 341 belongs to 11-pd, not a listed unit/);
  });

  it("rejects a listed unit that has no clone", () => {
    // 341 is now a clone of 46-pd, so 73-pd has none.
    expect(() => validateOverride(labelled(46, "pd"), relabelled(46, "pd"))).toThrow(/unit 73-pd has no clone/);
  });
});

describe("bankParams", () => {
  it("equals cloneMean for all 128 items with no override", () => {
    for (const { template } of templates()) {
      for (const type of ["md", "pd"] as const) {
        expect(bankParams(template, type, stats)).toEqual(cloneMean(template, type, stats));
        expect(bankParams(template, type, stats, [])).toEqual(cloneMean(template, type, stats));
      }
    }
  });

  it("ignores overrides of other units", () => {
    const o = clone(committed(), 197);
    expect(bankParams(11, "pd", stats, [o])).toEqual(cloneMean(11, "pd", stats));
  });

  it("averages one substituted clone with the two ds-001 clones, then rounds once", () => {
    const o: OverrideClone = { ...clone(committed(), 197), a: 1.0, b: -0.5 };
    expect(bankParams(46, "pd", stats, [o])).toEqual({ a: 1.214, b: 0.153, cloneIds: [196, 197, 198] });
  });

  it("averages two substituted clones with the third ds-001 clone", () => {
    const file = committed();
    const overrides = [
      { ...clone(file, 154), a: 1.2, b: 0.5 },
      { ...clone(file, 156), a: 1.5, b: 0.8 },
    ];
    expect(bankParams(36, "pd", stats, overrides)).toEqual({ a: 1.36, b: 0.589, cloneIds: [154, 155, 156] });
  });

  it("throws when a clone of the unit has another gamma", () => {
    const odd = stats.map((r) => (r.itemId === 197 ? { ...r, gamma: 0.3 } : r));
    expect(() => bankParams(46, "pd", odd, [clone(committed(), 197)])).toThrow(/gamma is not/);
  });

  it("does not use the from values", () => {
    const file = committed();
    const o = clone(file, 197);
    expect(bankParams(46, "pd", stats, [{ ...o, from: { a: 9, b: 9 } }])).toEqual(bankParams(46, "pd", stats, [o]));
  });
});
