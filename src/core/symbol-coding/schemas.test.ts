import { describe, expect, it } from "vitest";
import { conditionMet } from "./acceptance.ts";
import { canonicalForms, difference, orientations, segmentsOf, transform } from "./glyphs.ts";
import { checkSymbolCodingFiles, experimental, missedConditions, type ScFiles } from "./schemas.ts";
import { halfWidthOf, reliabilityOf, semRawOf } from "./table.ts";

// The data files' schemas on a hand-built set. The shipped files under
// public/data/symbol-coding/ are checked by tools/symbol-coding/shipped-data.test.ts.

/** Nine glyphs at least four segments apart: the canonical forms taken in ascending order. */
function nineGlyphs(): number[] {
  const out: number[] = [];
  for (const m of canonicalForms()) if (out.length < 9 && out.every((t) => difference(t, m) >= 4)) out.push(m);
  return out;
}

/** The nine glyphs as a set of the data file. */
function glyphSet() {
  return nineGlyphs().map((m, i) => ({ id: `g${i + 1}`, segments: segmentsOf(m).map((s) => [...s]) }));
}

const table = (floor: number, ceiling: number, zLow: number, zHigh: number) => {
  const n = ceiling - floor - 1;
  return { floor, ceiling, zLow, zHigh, z: Array.from({ length: n }, (_, i) => Math.round((zLow + ((zHigh - zLow) * (i + 1)) / (n + 1)) * 1e4) / 1e4) };
};

type Mutable = { [key: string]: any }; // eslint-disable-line @typescript-eslint/no-explicit-any

function files(): Mutable & ScFiles {
  const dv = "test-1";
  const sdRef = 7.5;
  const semRaw = semRawOf(sdRef);
  const rel = (robustSd: number) => ({ robustSd, value: reliabilityOf(semRaw, robustSd) });
  const bands = [
    [18, 29, 100, 9.3],
    [30, 39, 100, 8.6],
    [40, 49, 100, 7.6],
    [50, 59, 100, 6.6],
    [60, 69, 100, 6.1],
    [70, 90, 100, 6.3],
  ].map(([ageMin, ageMax, n, s], i) => {
    const reliability = rel(s as number);
    return { id: i + 1, ageMin, ageMax, n, offered: reliability.value > 0, table: table(10, 60, -2.9, 2.9), reliability };
  });
  const value = (id: "A1" | "A2" | "A3", v: number, threshold: number, direction: "min" | "max") => ({ id, value: v, threshold, direction, met: conditionMet({ id, value: v }) });
  return {
    manifest: { schemaVersion: 1, dataVersion: dv, provisional: true, files: { glyphs: "glyphs.v1.json", model: "model.v1.json", scale: "scale.v1.json", status: "status.v1.json" } },
    glyphs: { schemaVersion: 1, dataVersion: dv, generator: { version: "v", salt: "glyphs" }, glyphs: glyphSet(), extraSets: [{ salt: "glyphs:1", glyphs: glyphSet() }] },
    model: { schemaVersion: 1, dataVersion: dv, blockSeconds: 90, practiceTrials: 9, maxResponses: 900, estimatedMinutes: 5, minStepMs: 300, clockToleranceMs: 2000, conditions: { accuracy: { min: 0.8 } } },
    scale: {
      schemaVersion: 1,
      dataVersion: dv,
      method: "symbol-coding-rank-1",
      type: "rank-z",
      normed: false,
      norms: {
        status: "estimated",
        scores: { iq: { mean: 100, sd: 15 } },
        display: { zMin: -3, zMax: 3 },
        table: table(10, 89, -2.99, 2.98),
        error: { published: 0.738, sdRef, sdRefSource: "v1-within-band-robust-sd", semRaw, halfWidth: halfWidthOf(semRaw) },
        reliability: rel(9.7),
        reference: { id: "en-online-sample", n: 600, women: 300, men: 250, genderMissing: 50, ageMin: 18, ageMax: 90, ageMedian: 49, countries: { US: 400, CA: 100, AU: 90, NZ: 10 }, dataset: "ds-011", allowance: 0 },
        ageBands: bands,
      },
    },
    status: { schemaVersion: 1, dataVersion: dv, conditions: [value("A1", 0.85, 0.7, "min"), value("A2", 0.2, 0.1, "max"), value("A3", 0.6, 0.7, "min")] },
  };
}

const rejects = (edit: (f: Mutable) => void, message: RegExp) => {
  const f = files();
  edit(f);
  expect(() => checkSymbolCodingFiles(f)).toThrow(message);
};
// Tests reach into the hand-built objects.
const norms = (f: Mutable) => f.scale.norms;

describe("the symbol coding data files", () => {
  it("load when consistent, with the misses derived from the status", () => {
    const data = checkSymbolCodingFiles(files());
    expect(missedConditions(data.status)).toEqual(["A2", "A3"]);
    expect(experimental(data.status)).toBe(true);
  });

  it("load with the norms null", () => {
    const f = files();
    (f.scale as { norms: unknown }).norms = null;
    expect(checkSymbolCodingFiles(f).scale.norms).toBeNull();
  });

  it("reject a falling table, a value beyond its end bounds, end bounds beyond the display and a wrong length, naming the cause", () => {
    rejects((f) => { const t = norms(f).table; t.z[3] = t.z[2] - 0.01; }, /pooled: z decreases at 14/);
    rejects((f) => { const t = norms(f).ageBands[2].table; t.z[0] = t.zLow - 0.01; }, /band 3: z at 11 \(-2\.9\d*\) lies outside \[-2\.9, 2\.9\]/);
    rejects((f) => { norms(f).table.zHigh = 3.01; }, /pooled: the end bounds lie beyond the display bounds/);
    rejects((f) => { norms(f).table.z.pop(); }, /pooled: the table holds 77 values, not ceiling − floor − 1 = 78/);
  });

  it("reject an error or a reliability that does not follow from SD_ref and the robust SD", () => {
    rejects((f) => { norms(f).error.semRaw += 1e-9; }, /semRaw must equal/);
    rejects((f) => { norms(f).error.halfWidth += 0.5; }, /halfWidth must equal/);
    rejects((f) => { norms(f).reliability.value -= 0.01; }, /every reliability/);
    rejects((f) => { norms(f).ageBands[4].reliability.robustSd = 6.2; }, /every reliability/);
    rejects((f) => { norms(f).error.published = 0.8; }, /Invalid type: Expected 0\.738 but received 0\.8/);
    rejects((f) => { norms(f).error.sdRefSource = "morrison"; }, /Invalid type: Expected "v1-within-band-robust-sd" but received "morrison"/);
  });

  it("reject offered other than reliability > 0", () => {
    rejects((f) => { norms(f).ageBands[0].offered = false; }, /offered must be false exactly when/);
    // A band with ρ_b ≤ 0 must be written as not offered.
    const f = files();
    const n = norms(f);
    const semRaw = n.error.semRaw as number;
    n.ageBands[5].reliability = { robustSd: semRaw, value: reliabilityOf(semRaw, semRaw) };
    expect(() => checkSymbolCodingFiles(f)).toThrow(/offered must be false/);
    n.ageBands[5].offered = false;
    expect(checkSymbolCodingFiles(f).scale.norms?.ageBands[5]?.offered).toBe(false);
  });

  it("reject age bands out of order, overlapping, not covering the ages, or not summing to n", () => {
    rejects((f) => { norms(f).ageBands[1].ageMin = 29; }, /must not overlap/);
    rejects((f) => { norms(f).ageBands[1].ageMin = 31; }, /must not overlap/);
    rejects((f) => { norms(f).ageBands[5].ageMax = 89; }, /cover ageMin to ageMax/);
    rejects((f) => { norms(f).ageBands[0].n = 101; }, /sum to the reference n/);
    // Only the id changes, so the ages still cover the range without overlap.
    rejects((f) => { norms(f).ageBands[0].id = 2; }, /the age bands must be 1 to 6 in order/);
    rejects((f) => { norms(f).ageBands.pop(); }, /Invalid length: Expected 6 but received 5/);
    rejects((f) => { const b = norms(f).ageBands[2]; b.ageMax = b.ageMin - 1; }, /a band's ageMin must not be above its ageMax/);
  });

  it("reject a reference whose counts or ages do not agree, and a display whose bounds are not ordered", () => {
    rejects((f) => { norms(f).reference.women += 1; }, /women \+ men \+ genderMissing must be n/);
    rejects((f) => { norms(f).reference.countries.US += 1; }, /the country counts must sum to n/);
    rejects((f) => { norms(f).reference.ageMedian = 91; }, /the reference ages must be ordered/);
    rejects((f) => { norms(f).display.zMin = 3; }, /display\.zMin must be below zMax/);
  });

  it("reject a manifest that is not provisional", () => {
    rejects((f) => { (f.manifest as { provisional: boolean }).provisional = false; }, /^manifest: Invalid type: Expected true but received false$/);
  });

  it("reject a status whose threshold or met is not acceptance.ts's", () => {
    rejects((f) => { (f.status as { conditions: { threshold: number }[] }).conditions[0]!.threshold = 0.6; }, /equal acceptance.ts/);
    rejects((f) => { (f.status as { conditions: { met: boolean }[] }).conditions[1]!.met = true; }, /every met must equal conditionMet/);
    rejects((f) => { (f.status as { conditions: unknown[] }).conditions.pop(); }, /exactly A1, A2, A3/);
    rejects((f) => { const c = (f.status as { conditions: unknown[] }).conditions; [c[0], c[1]] = [c[1], c[0]]; }, /^status: conditions must be exactly A1, A2, A3 in order$/);
    rejects((f) => { const c = (f.status as { conditions: unknown[] }).conditions; c[1] = { ...(c[0] as object) }; }, /^status: conditions must be exactly A1, A2, A3 in order$/);
  });

  it("reject a model with maxResponses other than 900, or an extra field", () => {
    rejects((f) => { (f.model as { maxResponses: number }).maxResponses = 901; }, /maxResponses/);
    rejects((f) => { (f.model as Record<string, unknown>).extra = 100; }, /Invalid key/);
    rejects((f) => { (f.model.conditions.accuracy as Record<string, unknown>).max = 1; }, /Invalid key/);
  });

  it("reject a model whose timing or flag constant lies outside its frozen bound, and accept both ends", () => {
    const cases: [string, (f: Mutable, x: number) => void, number[], number[]][] = [
      ["minStepMs", (f, x) => { f.model.minStepMs = x; }, [100, 400], [99, 401, 300.5]],
      ["clockToleranceMs", (f, x) => { f.model.clockToleranceMs = x; }, [500, 5000], [499, 5001, 2000.5]],
      ["conditions.accuracy.min", (f, x) => { f.model.conditions.accuracy.min = x; }, [0.5, 0.95], [0.49, 0.951]],
    ];
    for (const [name, set, inside, outside] of cases) {
      for (const x of inside) {
        const f = files();
        set(f, x);
        expect(() => checkSymbolCodingFiles(f), `${name} ${x}`).not.toThrow();
      }
      for (const x of outside) rejects((f) => set(f, x), new RegExp(`${name.replace(/\./g, "\\.")} must lie inside its frozen bound`));
    }
    rejects((f) => { delete f.model.minStepMs; }, /minStepMs/);
    rejects((f) => { delete f.model.conditions; }, /conditions/);
  });

  it("reject glyphs that are not nine distinct members of the family", () => {
    const g = (f: Mutable) => (f.glyphs as { glyphs: { id: string; segments: number[][] }[] }).glyphs;
    rejects((f) => { g(f).pop(); }, /Invalid length: Expected 9 but received 8/);
    rejects((f) => {
      // The second glyph replaced by a rotation of the first.
      const first = nineGlyphs()[0] as number;
      g(f)[1]!.segments = segmentsOf(transform(first, 1)).map((s) => [...s]);
    }, /differ in at least 4/);
    rejects((f) => { g(f)[0]!.segments[3] = [0, 0, 2, 2]; }, /four connected lattice segments/);
    // A well-formed id in the wrong place, so only the order rule can fire.
    rejects((f) => { g(f)[0]!.id = "g2"; }, /^glyphs: glyph ids must be g1 to g9 in order$/);
    expect(orientations(nineGlyphs()[0] as number)).toHaveLength(8);
  });

  it("reject an extra glyph set that breaks a rule of a set, or repeats a salt", () => {
    const extra = (f: Mutable) => (f.glyphs as { extraSets: { salt: string; glyphs: { id: string; segments: number[][] }[] }[] }).extraSets;
    rejects((f) => { extra(f)[0]!.glyphs.pop(); }, /Invalid length: Expected 9 but received 8/);
    rejects((f) => { extra(f)[0]!.glyphs[1]!.segments = extra(f)[0]!.glyphs[0]!.segments; }, /differ in at least 4/);
    rejects((f) => { extra(f)[0]!.salt = "glyphs"; }, /every glyph set must have its own salt/);
  });

  it("reject a file whose dataVersion is not the manifest's", () => {
    rejects((f) => { (f.status as { dataVersion: string }).dataVersion = "other"; }, /status: dataVersion other differs/);
  });
});
