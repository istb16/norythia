import { describe, expect, it } from "vitest";
import correctionJson from "../../../public/data/symmetry-span/correction.v1.json";
import itemsJson from "../../../public/data/symmetry-span/items.v1.json";
import manifestJson from "../../../public/data/symmetry-span/manifest.json";
import modelJson from "../../../public/data/symmetry-span/model.v1.json";
import scaleJson from "../../../public/data/symmetry-span/scale.v1.json";
import statusJson from "../../../public/data/symmetry-span/status.v1.json";
import { checkSymmetrySpanFiles, experimental, formLength, missedConditions, nodeSpec, sspanInputsHash, sspanTablesHash, type SspanFiles } from "./schemas.ts";

const copy = (value: unknown) => structuredClone(value) as Record<string, unknown>;

/** A fresh copy of the committed files. */
function files(): Record<keyof SspanFiles, Record<string, unknown>> {
  return {
    manifest: copy(manifestJson),
    items: copy(itemsJson),
    model: copy(modelJson),
    scale: copy(scaleJson),
    correction: copy(correctionJson),
    status: copy(statusJson),
  };
}

type Mutable = Record<string, unknown> & { [key: string]: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Edit = (f: Record<keyof SspanFiles, Mutable>) => void;

/** The edited files are rejected with a message matching `message` (so another, earlier check cannot stand in). */
function rejects(edit: Edit, message: RegExp): void {
  const f = files() as Record<keyof SspanFiles, Mutable>;
  edit(f);
  expect(() => checkSymmetrySpanFiles(f)).toThrow(message);
}

/** The edited files load. */
function accepts(edit: Edit): void {
  const f = files() as Record<keyof SspanFiles, Mutable>;
  edit(f);
  expect(() => checkSymmetrySpanFiles(f)).not.toThrow();
}

/** Recomputes the tables hash after an edit of the curves, so only the edit itself is judged. */
function rehash(c: Mutable): void {
  c.method.tablesHash = sspanTablesHash(c as never);
}

/** Recomputes both correction hashes after an edit of the items, the model or the nodes. */
function rehashAll(f: Record<keyof SspanFiles, Mutable>): void {
  f.correction.method.inputsHash = sspanInputsHash(f.items as never, f.model as never, nodeSpec(f.correction.theta), f.correction.method.tail);
  rehash(f.correction);
}

/** Keeps the table's nodes `from`..`to` (inclusive indices) and the curves at them. */
function narrow(f: Record<keyof SspanFiles, Mutable>, from: number, to: number): void {
  const c = f.correction;
  c.theta = c.theta.slice(from, to + 1);
  for (const form of ["standard", "short"]) {
    for (const key of ["mean", "lower", "upper"]) c.forms[form][key] = c.forms[form][key].slice(from, to + 1);
  }
  rehashAll(f);
}

describe("symmetry span data files", () => {
  it("the committed files load; experimental follows the status", () => {
    const data = checkSymmetrySpanFiles(files());
    expect(experimental(data.status)).toBe(data.status.conditions.some((c) => !c.met));
    expect(missedConditions(data.status)).toEqual(data.status.conditions.filter((c) => !c.met).map((c) => c.id));
    // The form length is derived from the loaded files.
    expect(formLength(data.items, data.model)).toBe(data.items.setSizes.length * data.model.occurrencesPerSetSize);
    expect(data.correction.forms.standard.items).toBe(formLength(data.items, data.model));
  });

  it("rejects item files with a missing set size, a bad map or a wrong threshold count", () => {
    rejects((f) => f.items.setSizes.pop(), /^model: fixedOrder holds set sizes 2, 3, 4, 5, the items 2, 3, 4$/);
    rejects((f) => f.items.setSizes.reverse(), /^items: set sizes must be strictly increasing$/);
    rejects((f) => (f.items.setSizes = []), /^items: there must be at least one set size$/);
    rejects((f) => (f.items.setSizes[1].categoryOf = [0, 2, 2, 3]), /^items: categoryOf must start at 0/);
    rejects((f) => (f.items.setSizes[1].categoryOf = [1, 1, 2, 3]), /^items: categoryOf must start at 0/);
    rejects((f) => f.items.setSizes[2].b.push(0), /^items: categoryOf must start at 0/);
    rejects((f) => (f.items.setSizes[0].k = 0), /^items: Invalid value: Expected >=1 but received 0/);
    rejects((f) => (f.items.setSizes[0].a = 0), /^items: Invalid value: Expected >0 but received 0$/);
    rejects((f) => (f.items.setSizes[0].b = [Number.NaN]), /^items: Invalid type: Expected number but received NaN$/);
    rejects((f) => (f.items.extra = 1), /^items: Invalid key: Expected never but received "extra"$/);
  });

  it("rejects model files outside their bounds", () => {
    rejects((f) => (f.model.conditions.processing.minAccuracy = 0.96), /^model: Invalid value: Expected <=0\.95 but received 0\.96$/);
    rejects((f) => (f.model.conditions.processing.minAccuracy = 0.49), /^model: Invalid value: Expected >=0\.5 but received 0\.49$/);
    rejects((f) => (f.model.trialOrder = "random"), /^model: Invalid type: Expected \("fixed" \| "blocked" \| "shuffled"\) but received "random"$/);
    rejects((f) => delete f.model.fixedOrder, /^model: fixedOrder must be present exactly when trialOrder is fixed$/);
    rejects((f) => (f.model.trialOrder = "blocked"), /^model: fixedOrder must be present exactly when trialOrder is fixed; short\.fixedOrder must be present exactly when trialOrder is fixed$/);
    rejects((f) => (f.model.fixedOrder = [2, 2, 2, 2, 3, 3, 4, 4, 4, 5, 5, 5]), /^model: fixedOrder must hold each set size occurrencesPerSetSize times$/);
    rejects((f) => (f.model.fixedOrder = []), /^model: Invalid length: Expected >=1 but received 0(;|$)/);
    // The short form (#18): fewer occurrences, its own fixed order of the same set sizes.
    rejects((f) => (f.model.short.occurrencesPerSetSize = 3), /^model: the short form must have fewer occurrences per set size(;|$)/);
    rejects((f) => (f.model.short.fixedOrder = [2, 2, 3, 3, 4, 4, 5]), /^model: short\.fixedOrder must hold each set size short\.occurrencesPerSetSize times$/);
    rejects((f) => (f.model.short.fixedOrder = [2, 2, 3, 3, 4, 4, 6, 6]), /^model: short\.fixedOrder must hold the same set sizes as fixedOrder$/);
    rejects((f) => (f.model.occurrencesPerSetSize = 4), /^model: fixedOrder must hold each set size occurrencesPerSetSize times$/);
    rejects((f) => (f.model.occurrencesPerSetSize = 0), /^model: Invalid value: Expected >=1 but received 0/);
    rejects((f) => (f.model.processingLimit.sdMultiplier = 0), /^model: Invalid value: Expected >0 but received 0$/);
    rejects((f) => (f.model.processingLimit.practiceJudgments = 1), /^model: Invalid value: Expected >=2 but received 1$/);
    rejects((f) => (f.model.processingLimit.minMs = 10000), /^model: processingLimit\.minMs must be below maxMs$/);
    // Reversed bounds admit no left half either, so both checks report.
    rejects(
      (f) => (f.model.pattern.minBlackHalf = 23),
      /^model: pattern bounds must be ordered; pattern must admit a left half whose rows all mix black and white within the black bounds$/,
    );
    rejects((f) => (f.model.pattern.maxBlackHalf = 33), /^model: pattern\.maxBlackHalf must fit in half of the pattern$/);
    rejects((f) => (f.model.pattern.asymPairs = [0]), /^model: Invalid value: Expected >=1 but received 0$/);
    rejects((f) => (f.model.pattern.asymPairs = [3, 33]), /^model: pattern\.asymPairs must fit in half of the pattern$/);
    const noLeftHalf = /^model: pattern must admit a left half whose rows all mix black and white within the black bounds$/;
    rejects((f) => {
      f.model.pattern.size = 2;
      f.model.pattern.minBlackHalf = 0;
      f.model.pattern.maxBlackHalf = 2;
      f.model.pattern.asymPairs = [1];
    }, noLeftHalf);
    rejects((f) => {
      f.model.pattern.minBlackHalf = 0;
      f.model.pattern.maxBlackHalf = f.model.pattern.size - 1;
    }, noLeftHalf);
    rejects((f) => {
      f.model.pattern.minBlackHalf = f.model.pattern.size * (f.model.pattern.size / 2 - 1) + 1;
      f.model.pattern.maxBlackHalf = f.model.pattern.size * (f.model.pattern.size / 2);
    }, noLeftHalf);
    // On the edges a left half exists, so the model loads.
    accepts((f) => {
      f.model.pattern.minBlackHalf = 0;
      f.model.pattern.maxBlackHalf = f.model.pattern.size;
    });
    accepts((f) => {
      f.model.pattern.minBlackHalf = f.model.pattern.size * (f.model.pattern.size / 2 - 1);
      f.model.pattern.maxBlackHalf = f.model.pattern.size * (f.model.pattern.size / 2);
    });
    rejects((f) => (f.model.pattern.size = 7), /^model: pattern\.size must be even$/);
    rejects((f) => (f.model.grid.rows = 0), /^model: Invalid value: Expected >=1 but received 0(;|$)/);
    rejects((f) => (f.model.grid = { rows: 2, cols: 2 }), /^model: with distinct squares, every set size must fit in the grid$/);
    rejects((f) => (f.model.practice.combinedSetSize = 17), /^model: with distinct squares, every set size must fit in the grid$/);
  });

  it("reads the design from the files: other consistent values load, inconsistent ones across files do not", () => {
    // No literal grid, pattern size or set sizes: a larger grid and pattern load.
    accepts((f) => {
      f.model.grid = { rows: 5, cols: 5 };
      f.model.pattern.size = 10;
      f.model.pattern.maxBlackHalf = 50;
      f.model.pattern.asymPairs = [3, 40];
    });
    // Squares that may repeat need not fit in the grid.
    accepts((f) => {
      f.model.squaresDistinct = false;
      f.model.grid = { rows: 2, cols: 2 };
    });
    // A blocked or shuffled order has no fixed order.
    accepts((f) => {
      f.model.trialOrder = "shuffled";
      delete f.model.fixedOrder;
      delete f.model.short.fixedOrder;
    });
    // Without a fixed order, the items' set sizes must still fit in the grid when squares are distinct.
    for (const order of ["blocked", "shuffled"]) {
      rejects((f) => {
        f.model.trialOrder = order;
        delete f.model.fixedOrder;
        delete f.model.short.fixedOrder;
        f.model.grid = { rows: 2, cols: 2 };
      }, /^items: with distinct squares, set size 5 does not fit in the 4 cells of the grid$/);
    }
    // Four occurrences per set size: the model is consistent, but the table was built for 12 trials.
    rejects((f) => {
      f.model.occurrencesPerSetSize = 4;
      f.model.fixedOrder = [2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5];
    }, /^correction: the standard form has 12 trials, not 16$/);
    // The same, with a table of 16 trials: only the inputs hash (which holds the occurrences) stops it.
    rejects((f) => {
      f.model.occurrencesPerSetSize = 4;
      f.model.fixedOrder = [2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5];
      f.correction.forms.standard.items = 16;
      rehash(f.correction);
    }, /^correction: inputsHash does not match the items and model$/);
    // The fixed order and the items must hold the same set sizes.
    rejects((f) => {
      f.model.fixedOrder = f.model.fixedOrder.map((k: number) => (k === 5 ? 6 : k));
      f.model.short.fixedOrder = f.model.short.fixedOrder.map((k: number) => (k === 5 ? 6 : k));
    }, /^model: fixedOrder holds set sizes 2, 3, 4, 6, the items 2, 3, 4, 5$/);
    rejects((f) => {
      const s = f.items.setSizes[3];
      s.k = 6;
      s.categoryOf.push(s.categoryOf.at(-1));
    },/^model: fixedOrder holds set sizes 2, 3, 4, 5, the items 2, 3, 4, 6$/);
  });

  it("rejects scale files outside their bounds", () => {
    rejects((f) => (f.scale.norms.reference.overall.sd = 0), /^scale: Invalid value: Expected >0 but received 0$/);
    rejects((f) => (f.scale.norms.reference.overall.corr = 1.1), /^scale: Invalid value: Expected <=1 but received 1\.1$/);
    rejects((f) => (f.scale.norms.reference.overall.corr = -1.1), /^scale: Invalid value: Expected >=-1 but received -1\.1$/);
    rejects((f) => (f.scale.norms.display = { zMin: 1, zMax: 1 }), /^scale: display\.zMin must be below zMax$/);
    rejects((f) => (f.scale.norms.reference.allowance = 0.1), /^scale: Invalid type: Expected 0 but received 0\.1$/);
    rejects((f) => (f.scale.norms.reference.n = 0), /^scale: Invalid value: Expected >=1 but received 0$/);
    rejects((f) => (f.scale.norms.reference.ageMin = 40), /^scale: ageMin must be below ageMax$/);
    rejects((f) => (f.scale.norms.reference.id = "us"), /^scale: Invalid type: Expected "pl-young-adults" but received "us"$/);
  });

  it("rejects correction files with broken curves, lengths, form size or hashes", () => {
    rejects((f) => {
      const m = f.correction.forms.standard.mean;
      [m[10], m[11]] = [m[11], m[10]];
      rehash(f.correction);
    }, /^correction: .*non-decreasing/);
    rejects((f) => {
      f.correction.forms.standard.mean[0] = f.correction.forms.standard.lower[0] - 0.5;
      rehash(f.correction);
    }, /^correction: .*lower ≤ mean/);
    rejects((f) => {
      f.correction.theta.pop();
      rehash(f.correction);
    }, /^correction: every curve must have one value per theta node$/);
    rejects((f) => {
      f.correction.theta[1] = f.correction.theta[0];
      rehash(f.correction);
    }, /^correction: theta must be strictly increasing$/);
    rejects((f) => (f.correction.method.tail = 0), /^correction: Invalid value: Expected >0 but received 0$/);
    rejects((f) => (f.correction.method.tail = 0.5), /^correction: Invalid value: Expected <0\.5 but received 0\.5$/);
    rejects((f) => {
      f.correction.forms.standard.items = 11;
      rehash(f.correction);
    }, /^correction: the standard form has 11 trials, not 12$/);
    rejects((f) => {
      f.correction.forms.short.items = 7;
      rehash(f.correction);
    }, /^correction: the short form has 7 trials, not 8$/);
    rejects((f) => (f.correction.forms.short.upper[40] += 0.001), /^correction: tablesHash does not match the tables$/);
    rejects((f) => (f.correction.forms.standard.upper[40] += 0.001), /^correction: tablesHash does not match the tables$/);
    rejects((f) => (f.items.setSizes[3].a += 0.0001), /^correction: inputsHash does not match the items and model$/);
    rejects((f) => {
      f.correction.theta = f.correction.theta.map((t: number) => t / 4);
      f.correction.method.inputsHash = "0000000000000000";
    }, /^correction: inputsHash does not match the items and model$/);
  });

  it("the inputs hash covers the model's quadrature", () => {
    rejects((f) => (f.model.quadrature.points += 2), /^correction: inputsHash does not match the items and model$/);
    rejects((f) => (f.model.quadrature.min -= 1), /^correction: inputsHash does not match the items and model$/);
    rejects((f) => (f.model.quadrature.max += 1), /^correction: inputsHash does not match the items and model$/);
    // With the hash recomputed, the same edit loads (the hash is the only check that sees it).
    accepts((f) => {
      f.model.quadrature.points += 2;
      rehashAll(f);
    });
  });

  it("rejects a table whose nodes do not reach the display bounds; without norms there are no bounds to reach", () => {
    rejects((f) => (f.scale.norms.display = { zMin: -5, zMax: 3 }), /^correction: the nodes do not reach the display bounds of the norm group$/);
    const middle = (f: Record<keyof SspanFiles, Mutable>) => {
      const n = f.correction.theta.length;
      narrow(f, Math.floor(n / 3), Math.floor((2 * n) / 3));
    };
    rejects(middle, /^correction: the nodes do not reach the display bounds of the norm group$/);
    accepts((f) => {
      middle(f);
      f.scale.norms = null;
    });
  });

  it("rejects status files with a hand-edited met, an edited threshold or maxFailedShare, or a missing condition", () => {
    rejects((f) => (f.status.conditions[2].met = !f.status.conditions[2].met), /^status: every met must equal conditionMet$/);
    // An edited threshold with a met consistent with it is still rejected.
    rejects((f) => {
      const a3 = f.status.conditions[2];
      a3.threshold = a3.value;
      a3.met = true;
    }, /^status: every threshold and direction must equal acceptance\.ts(;|$)/);
    rejects((f) => (f.status.conditions[0].maxFailedShare = 0.5), /^status: maxFailedShare must equal acceptance\.ts$/);
    rejects((f) => (f.status.conditions[1].direction = "max"), /^status: every threshold and direction must equal acceptance\.ts(;|$)/);
    rejects((f) => f.status.conditions.pop(), /^status: conditions must be exactly A1, A2, A3, A4 in order$/);
    rejects((f) => f.status.conditions.reverse(), /^status: conditions must be exactly A1, A2, A3, A4 in order$/);
    rejects((f) => (f.status.conditions[0].refits = { total: 10, failed: 11 }), /^status: refits\.failed must be in 0\.\.total/);
    rejects((f) => (f.status.conditions[0].refits = { total: 0, failed: 0 }), /^status: Invalid value: Expected >=1 but received 0$/);
    rejects((f) => (f.status.conditions[0].refits = { total: 10, failed: -1 }), /^status: Invalid value: Expected >=0 but received -1$/);
    rejects((f) => (f.status.experimental = true), /^status: Invalid key: Expected never but received "experimental"$/);
  });

  it("rejects files whose dataVersion differs from the manifest's", () => {
    rejects((f) => (f.status.dataVersion = "other"), /^status: dataVersion other differs from the manifest's$/);
    rejects((f) => (f.manifest.files.status = "../status.json"), /^manifest: /);
  });
});
