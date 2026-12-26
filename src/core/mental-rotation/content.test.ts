import { describe, expect, it } from "vitest";
import { blockContent, blockOrder, practiceContent, sittingContent, sittingFigures, trialScore, type BlockContent } from "./content.ts";
import { canonical, reflect } from "./figures.ts";
import type { Cube } from "./projection.ts";
import { MROT_SITTING_FIGURES } from "./schemas.ts";
import { mrotShippedFiles } from "./testing.ts";
import { BLOCK_IDS } from "./totals.ts";

const data = mrotShippedFiles();
const SEEDS = Array.from({ length: 300 }, (_, i) => 1 + i * 7919);

/**
 * The shape an alternative shows, as the canonical key of its cubes (mirrored
 * first when it is mirrored). A turn about the vertical axis moves the shape
 * but does not change it, so the angle does not enter.
 */
function shapeKey(cubes: readonly Cube[], mirrored: boolean): string {
  return canonical(mirrored ? reflect(cubes) : cubes).key;
}

describe("mental rotation content", () => {
  it("is the same for the same seed and differs between seeds", () => {
    expect(sittingContent(data, 42)).toEqual(sittingContent(data, 42));
    expect(sittingContent(data, 42)).not.toEqual(sittingContent(data, 43));
  });

  it("holds every block once, with its trial count, figure scheme and correct alternatives", () => {
    for (const seed of SEEDS) {
      const blocks = sittingContent(data, seed);
      expect(blocks.map((b) => b.id).sort()).toEqual([...BLOCK_IDS].sort());
      for (const b of blocks) {
        const spec = data.items.blocks.find((x) => x.id === b.id);
        expect(b.trials).toHaveLength(spec?.trials ?? -1);
        const uses = new Map<number, number>();
        for (const t of b.trials) uses.set(t.figure, (uses.get(t.figure) ?? 0) + 1);
        if (b.alternatives === 2) {
          expect(uses.size).toBe(MROT_SITTING_FIGURES);
          expect([...uses.values()].every((n) => n === 2)).toBe(true);
        } else {
          expect(uses.size).toBe(b.trials.length);
        }
        for (const t of b.trials) {
          expect(t.alternatives).toHaveLength(b.alternatives);
          expect(t.alternatives.filter((a) => !a.mirrored)).toHaveLength(b.alternatives / 2);
          const pictures = t.alternatives.map((a) => `${a.angle}:${a.mirrored}`);
          expect(new Set(pictures).size).toBe(pictures.length);
        }
      }
    }
  });

  it("makes every correct alternative a rotation of the target and every distractor its mirror image, never a rotation", () => {
    for (const f of data.figures.figures) {
      const cubes = f.cubes as unknown as Cube[];
      expect(shapeKey(cubes, false)).not.toBe(shapeKey(cubes, true));
    }
    for (const seed of SEEDS.slice(0, 20)) {
      for (const b of sittingContent(data, seed)) {
        for (const t of b.trials) {
          const cubes = data.figures.figures[t.figure]?.cubes as unknown as Cube[];
          const target = shapeKey(cubes, false);
          for (const a of t.alternatives) expect(shapeKey(cubes, a.mirrored) === target).toBe(!a.mirrored);
        }
      }
    }
  });

  it("shows the sitting's 12 figures in every block, both forms and the practice, and every figure of the file in some sitting", () => {
    const shown = new Set<number>();
    for (const seed of SEEDS) {
      const own = sittingFigures(data, seed);
      expect(new Set(own).size).toBe(MROT_SITTING_FIGURES);
      for (const f of own) shown.add(f);
      const used = [...sittingContent(data, seed), ...sittingContent(data, seed, "short"), ...practiceContent(data, seed, 4)].flatMap((b) => b.trials.map((t) => t.figure));
      expect(used.every((f) => own.includes(f))).toBe(true);
    }
    expect(shown.size).toBe(data.figures.figures.length);
  });

  it("refuses a figure file with fewer figures than a sitting needs", () => {
    expect(() => sittingFigures({ figures: { ...data.figures, figures: data.figures.figures.slice(0, 11) } }, 1)).toThrow(/only 11 figures/);
  });

  it("follows the recorded angle schemes", () => {
    for (const seed of SEEDS) {
      for (const b of sittingContent(data, seed)) {
        const scheme = data.model.angleScheme[b.id];
        const targets = new Set(scheme.targetAngleSets.flatMap((s) => s.key.split(",").map(Number)));
        const allowed = new Set(scheme.alternativeAngles.map((e) => e.key));
        const seen = new Map<number, Set<number>>();
        for (const t of b.trials) {
          expect(targets.has(t.target)).toBe(true);
          // A figure shown twice in a block is shown at two target angles.
          const s = seen.get(t.figure) ?? new Set<number>();
          expect(s.has(t.target)).toBe(false);
          s.add(t.target);
          seen.set(t.figure, s);
          for (const a of t.alternatives) {
            expect(allowed.has(`${a.mirrored ? "mirrored" : "rotated"}:${(a.angle - t.target + 360) % 360}`), `${b.id} ${JSON.stringify(a)}`).toBe(true);
          }
          if (b.type === "paired") {
            const pairKeys = new Set((scheme.pairs ?? []).map((p) => p.key));
            for (let i = 0; i < t.alternatives.length; i += 2) {
              const left = t.alternatives[i];
              const right = t.alternatives[i + 1];
              if (!left || !right) throw new Error("a pair is incomplete");
              // One correct and one mirrored, at α and 360 − α.
              expect(left.mirrored).not.toBe(right.mirrored);
              expect((left.angle + right.angle) % 360).toBe(0);
              expect(pairKeys.has(`${left.angle}/${right.angle}:${left.mirrored ? 0 : 1}${right.mirrored ? 0 : 1}`)).toBe(true);
            }
            if (b.alternatives === 8) {
              const lefts = t.alternatives.filter((_, i) => i % 2 === 0).map((a) => a.angle).sort((x, y) => x - y).join(",");
              expect((scheme.pairSets ?? []).map((s) => s.key)).toContain(lefts);
            }
          }
        }
      }
    }
  });

  it("draws the block order within a binomial bound of the recorded frequencies, never a pooled order", () => {
    const orders = data.model.orderScheme.orders;
    const total = orders.reduce((s, o) => s + o.count, 0);
    const n = 4000;
    const counts = new Map<string, number>();
    for (let seed = 1; seed <= n; seed++) {
      const key = blockOrder(data, seed).join();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    for (const key of counts.keys()) expect(orders.map((o) => o.order.join())).toContain(key);
    for (const o of orders) {
      const p = o.count / total;
      const sd = Math.sqrt(n * p * (1 - p));
      expect(Math.abs((counts.get(o.order.join()) ?? 0) - n * p), o.order.join()).toBeLessThan(4 * sd);
    }
  });

  it("gives the practice one trial per condition", () => {
    const practice = practiceContent(data, 7, data.model.practice.trials);
    expect(practice.map((p) => p.id).sort()).toEqual([...BLOCK_IDS].sort());
    for (const p of practice) expect(p.trials).toHaveLength(1);
  });

  it("is pinned for a few seeds", () => {
    const summary = (b: BlockContent) => [b.id, b.trials.slice(0, 2).map((t) => [t.figure, t.target, t.alternatives.map((a) => `${a.mirrored ? "m" : "r"}${a.angle}`).join(" ")])];
    expect(blockOrder(data, 1)).toMatchInlineSnapshot(`
      [
        "8-paired",
        "8-mixed",
        "2-mixed",
        "2-paired",
      ]
    `);
    expect(summary(blockContent(data, 1, 0))).toMatchInlineSnapshot(`
      [
        "8-paired",
        [
          [
            7,
            225,
            "m0 r0 m180 r180 m90 r270 m270 r90",
          ],
          [
            49,
            315,
            "r180 m180 m0 r0 r90 m270 m90 r270",
          ],
        ],
      ]
    `);
    expect(summary(blockContent(data, 99, 3))).toMatchInlineSnapshot(`
      [
        "2-mixed",
        [
          [
            53,
            180,
            "r90 m225",
          ],
          [
            31,
            0,
            "m135 r45",
          ],
        ],
      ]
    `);
  });
});

describe("content errors and the pinned block types", () => {
  const summary = (b: BlockContent) => [b.id, b.trials.slice(0, 2).map((t) => [t.figure, t.target, t.alternatives.map((a) => `${a.mirrored ? "m" : "r"}${a.angle}`).join(" ")])];

  it("pins a mixed 8-alternative block and a paired 2-alternative block", () => {
    expect(summary(blockContent(data, 1, 1))).toMatchInlineSnapshot(`
      [
        "8-mixed",
        [
          [
            49,
            180,
            "r135 m135 r45 m270 r90 r0 m45 m0",
          ],
          [
            31,
            270,
            "r45 r180 m225 r225 m0 m180 m90 r0",
          ],
        ],
      ]
    `);
    expect(summary(blockContent(data, 1, 3))).toMatchInlineSnapshot(`
      [
        "2-paired",
        [
          [
            49,
            135,
            "m180 r180",
          ],
          [
            22,
            45,
            "m270 r90",
          ],
        ],
      ]
    `);
  });

  it("refuses a position outside the form", () => {
    expect(() => blockContent(data, 1, 4)).toThrow(RangeError);
    expect(() => blockContent(data, 1, -1)).toThrow(RangeError);
  });

  it("refuses to draw from counts that total 0", () => {
    const zero = structuredClone(data);
    for (const o of zero.model.orderScheme.orders) o.count = 0;
    expect(() => blockOrder(zero, 1)).toThrow(/nothing to draw from/);
    expect(() => blockContent(zero, 1, 0)).toThrow(RangeError);
  });

  it("refuses to draw more distinct angle differences than the scheme holds", () => {
    const thin = structuredClone(data);
    for (const id of BLOCK_IDS) thin.model.angleScheme[id].alternativeAngles = thin.model.angleScheme[id].alternativeAngles.slice(0, 1);
    const position = [0, 1, 2, 3].find((i) => blockContent(data, 1, i).type === "mixed") as number;
    expect(() => blockContent(thin, 1, position)).toThrow(/entries to draw/);
  });

  it("refuses a paired block whose pairs cannot keep the pictures distinct", () => {
    const narrow = structuredClone(data);
    for (const id of BLOCK_IDS) {
      const scheme = narrow.model.angleScheme[id];
      if (scheme.pairs) scheme.pairs = scheme.pairs.slice(0, 1);
    }
    const position = [0, 1, 2, 3].find((i) => blockContent(data, 1, i).id === "8-paired") as number;
    expect(() => blockContent(narrow, 1, position)).toThrow(/keeps the pictures distinct/);
  });
});

describe("trialScore", () => {
  const trial = { alternatives: [false, true, false, true, false, true, false, true].map((mirrored, i) => ({ angle: i * 45, mirrored })) };

  it("counts the correct selections, 0..4 with 8 alternatives", () => {
    expect(trialScore(trial, "00000000")).toBe(0);
    expect(trialScore(trial, "10000000")).toBe(1);
    expect(trialScore(trial, "10100000")).toBe(2);
    expect(trialScore(trial, "10101000")).toBe(3);
    expect(trialScore(trial, "10101010")).toBe(4);
    expect(trialScore(trial, "01010101")).toBe(0);
    expect(trialScore(trial, "11100000")).toBe(2);
  });

  it("scores more selections than correct alternatives 0", () => {
    expect(trialScore(trial, "10101011")).toBe(0);
  });
});
