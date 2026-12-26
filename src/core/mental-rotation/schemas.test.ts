import { describe, expect, it } from "vitest";
import correctionJson from "../../../public/data/mental-rotation/correction.v1.json";
import figuresJson from "../../../public/data/mental-rotation/figures.v1.json";
import itemsJson from "../../../public/data/mental-rotation/items.v1.json";
import manifestJson from "../../../public/data/mental-rotation/manifest.json";
import modelJson from "../../../public/data/mental-rotation/model.v1.json";
import scaleJson from "../../../public/data/mental-rotation/scale.v1.json";
import statusJson from "../../../public/data/mental-rotation/status.v1.json";
import { conditionMet } from "./acceptance.ts";
import { checkMentalRotationFiles, experimental, formLength, missedConditions, mrotInputsHash, mrotTablesHash, nodeSpec, validBlockMap, type MrotFiles } from "./schemas.ts";

const copy = (value: unknown) => structuredClone(value) as Record<string, unknown>;

/** A fresh copy of the committed files. */
function files(): Record<keyof MrotFiles, Record<string, unknown>> {
  return {
    manifest: copy(manifestJson),
    items: copy(itemsJson),
    figures: copy(figuresJson),
    model: copy(modelJson),
    scale: copy(scaleJson),
    correction: copy(correctionJson),
    status: copy(statusJson),
  };
}

type Mutable = Record<string, unknown> & { [key: string]: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Edit = (f: Record<keyof MrotFiles, Mutable>) => void;

function rejects(edit: Edit, message: RegExp): void {
  const f = files() as Record<keyof MrotFiles, Mutable>;
  edit(f);
  expect(() => checkMentalRotationFiles(f)).toThrow(message);
}

function accepts(edit: Edit): void {
  const f = files() as Record<keyof MrotFiles, Mutable>;
  edit(f);
  expect(() => checkMentalRotationFiles(f)).not.toThrow();
}

/** Recomputes both correction hashes after an edit, so only the edit itself is judged. */
function rehashAll(f: Record<keyof MrotFiles, Mutable>): void {
  const c = f.correction;
  c.method.inputsHash = mrotInputsHash(f.items as never, f.model as never, nodeSpec(c.theta), c.method.tail, c.method.figureMargin);
  c.method.tablesHash = mrotTablesHash(c as never);
}

/** Sets a condition's value and keeps `met` consistent, as the generator would. */
function setCondition(f: Record<keyof MrotFiles, Mutable>, id: "A1" | "A2" | "A3" | "A4", value: number): void {
  const c = (f.status.conditions as Mutable[]).find((x) => x.id === id) as Mutable;
  c.value = value;
  c.met = id === "A1" || id === "A2" ? conditionMet({ id, value, refits: c.refits }) : conditionMet({ id, value });
}

describe("mental rotation data files", () => {
  it("the committed files load; experimental follows the status", () => {
    const data = checkMentalRotationFiles(files());
    expect(experimental(data.status)).toBe(data.status.conditions.some((c) => !c.met));
    expect(missedConditions(data.status)).toEqual(data.status.conditions.filter((c) => !c.met).map((c) => c.id));
    expect(formLength(data.items)).toBe(24 + 24 + 6 + 6);
    expect(data.correction.forms.standard.items).toBe(formLength(data.items));
    expect(data.figures.figures).toHaveLength(57);
  });

  it("a synthetic miss of each condition makes the files experimental; all met makes them not", () => {
    const pass = { A1: 0.5, A2: 0.5, A3: 0.9, A4: 0.01 } as const;
    const miss = { A1: 0.01, A2: 0.0499, A3: 0.6999, A4: 0.1001 } as const;
    for (const id of ["A1", "A2", "A3", "A4"] as const) {
      const f = files() as Record<keyof MrotFiles, Mutable>;
      for (const c of f.status.conditions as Mutable[]) if (c.refits) c.refits.failed = 0;
      for (const k of ["A1", "A2", "A3", "A4"] as const) setCondition(f, k, k === id ? miss[k] : pass[k]);
      const data = checkMentalRotationFiles(f);
      expect(missedConditions(data.status)).toEqual([id]);
      expect(experimental(data.status)).toBe(true);
    }
    accepts((f) => {
      for (const c of f.status.conditions as Mutable[]) if (c.refits) c.refits.failed = 0;
      for (const k of ["A1", "A2", "A3", "A4"] as const) setCondition(f, k, pass[k]);
    });
  });

  it("rejects status files with a hand-edited met, an edited threshold or a missing condition", () => {
    rejects((f) => {
      const c = (f.status.conditions as Mutable[])[2] as Mutable;
      c.met = !c.met;
    }, /every met must equal conditionMet/);
    rejects((f) => {
      ((f.status.conditions as Mutable[])[3] as Mutable).threshold = 0.2;
    }, /every threshold and direction must equal acceptance\.ts/);
    rejects((f) => {
      ((f.status.conditions as Mutable[])[0] as Mutable).maxFailedShare = 0.05;
    }, /maxFailedShare must equal acceptance\.ts/);
    rejects((f) => {
      f.status.conditions = (f.status.conditions as Mutable[]).slice(0, 3);
    }, /conditions must be exactly A1, A2, A3, A4 in order/);
  });

  it("rejects item files with a missing block, a bad map, a wrong block shape or another licence", () => {
    rejects((f) => {
      f.items.blocks = f.items.blocks.slice(1);
    }, /blocks must be exactly the four block ids/);
    rejects((f) => {
      f.items.blocks = [f.items.blocks[1], f.items.blocks[0], ...f.items.blocks.slice(2)];
    }, /blocks must be exactly the four block ids/);
    rejects((f) => {
      f.items.blocks[0].categoryOf[3] = 5;
    }, /categoryOf must map 0\.\.24/);
    rejects((f) => {
      f.items.blocks[0].b = f.items.blocks[0].b.slice(1);
    }, /categoryOf must map 0\.\.24/);
    // 24 × 4: only the block maximum fails (8 alternatives with 24 trials of 4 credits is consistent with the pairing rule's other side).
    rejects((f) => {
      f.items.blocks[2].trials = 24;
    }, /^items: trials × creditPerTrial must be the block maximum$/);
    // 24 × 1 = 24 keeps the maximum; only the pairing of alternatives with trials fails.
    rejects((f) => {
      f.items.blocks[2].trials = 24;
      f.items.blocks[2].creditPerTrial = 1;
    }, /^items: 2 alternatives go with 24 trials of 1 credit, 8 with 6 trials of 4$/);
    rejects((f) => {
      f.items.parameterSource.license = "CC BY-SA 4.0";
    }, /^items: Invalid type: Expected "CC BY 4\.0" but received "CC BY-SA 4\.0"$/);
    expect(validBlockMap([0, ...new Array<number>(23).fill(0), 1], 1)).toBe(true);
    expect(validBlockMap([0, ...new Array<number>(23).fill(0), 2], 2)).toBe(false);
  });

  it("rejects figure files with a repeated cube, a disconnected figure or a wrong count", () => {
    rejects((f) => {
      f.figures.figures[0].cubes[1] = [...f.figures.figures[0].cubes[0]];
    }, /must not hold a cube twice/);
    rejects((f) => {
      f.figures.figures[0].cubes[9] = [50, 50, 50];
    }, /face-connected/);
    rejects((f) => {
      f.figures.figures = f.figures.figures.slice(0, 11);
    }, /^figures: Invalid length: Expected >=12 but received 11$/);
    rejects((f) => {
      f.figures.figures[1].id = f.figures.figures[0].id;
    }, /^figures: figure ids must be distinct$/);
    for (const id of ["f1", "f001", "F01", "g01", "fab"]) {
      rejects((f) => {
        f.figures.figures[0].id = id;
      }, new RegExp(`^figures: Invalid format: Expected /\\^f\\[0-9\\]\\{2\\}\\$/ but received "${id}"$`));
    }
  });

  it("rejects figure files with a figure equal to another, to another's mirror, or to its own mirror", () => {
    // Another figure turned by 90° about z and moved: the same shape under a rotation.
    rejects((f) => {
      f.figures.figures[1].cubes = f.figures.figures[0].cubes.map(([x, y, z]: number[]) => [-(y as number) + 5, x, z]);
    }, /^figures: no figure may equal another figure or another figure's mirror image under a rotation$/);
    // Another figure's mirror image.
    rejects((f) => {
      f.figures.figures[3].cubes = f.figures.figures[0].cubes.map(([x, y, z]: number[]) => [-(x as number), y, z]);
    }, /^figures: no figure may equal another figure or another figure's mirror image under a rotation$/);
    // A symmetric (achiral) figure: an L of 10 cubes in one plane. Its mirror is itself, so the key set also shrinks.
    const achiralL = [[0, 0, 0], [1, 0, 0], [2, 0, 0], [3, 0, 0], [4, 0, 0], [5, 0, 0], [6, 0, 0], [7, 0, 0], [8, 0, 0], [8, 1, 0]];
    const f = files() as Record<keyof MrotFiles, Mutable>;
    f.figures.figures[0].cubes = achiralL;
    expect(() => checkMentalRotationFiles(f)).toThrow(
      /^figures: every figure must differ from its mirror image under every rotation; no figure may equal another figure or another figure's mirror image under a rotation$/,
    );
  });

  it("rejects model files outside their bounds", () => {
    rejects((f) => {
      f.model.orderScheme.orders[0].order = ["2-mixed", "2-mixed", "8-mixed", "8-paired"];
    }, /every order must be a permutation/);
    rejects((f) => {
      f.model.orderScheme.orders[1].order = [...f.model.orderScheme.orders[0].order];
    }, /orders must be distinct/);
    rejects((f) => {
      f.model.orderScheme.orders[0].count = f.model.minCell - 1;
    }, /every order count must be at least minCell/);
    rejects((f) => {
      f.model.angleScheme["2-mixed"].targetAngleSets[0].count = f.model.minCell - 1;
    }, /every angle count must be at least minCell/);
    rejects((f) => {
      f.model.conditions.attemptedAccuracy.min = 1;
    }, /^model: Invalid value: Expected <1 but received 1$/);
    rejects((f) => {
      f.model.extra = 1;
    }, /^model: Invalid key: Expected never but received "extra"$/);
  });

  it("rejects scale files outside their bounds, and accepts a scale without norms", () => {
    rejects((f) => {
      f.scale.norms.reference.women += 1;
    }, /^scale: women \+ men must be n$/);
    rejects((f) => {
      f.scale.norms.reference.overall.sd = 0;
    }, /^scale: Invalid value: Expected >0 but received 0$/);
    rejects((f) => {
      f.scale.norms.reference.id = "jp-adult";
    }, /^scale: Invalid type: Expected "de-online-sample" but received "jp-adult"$/);
    // Without norms there are no display bounds to reach, so even a table cut short at both ends loads.
    accepts((f) => {
      f.scale.norms = null;
      const c = f.correction;
      c.theta = c.theta.slice(20, -20);
      for (const form of ["standard", "short"]) for (const key of ["mean", "lower", "upper"]) c.forms[form][key] = c.forms[form][key].slice(20, -20);
      rehashAll(f);
    });
  });

  it("rejects status files whose failed refits exceed the total", () => {
    rejects((f) => {
      const c = (f.status.conditions as Mutable[])[0] as Mutable;
      c.refits.failed = c.refits.total + 1;
    }, /^status: refits\.failed must be in 0\.\.total$/);
    // The boundary itself is accepted (with met recomputed).
    accepts((f) => {
      for (const c of (f.status.conditions as Mutable[]).slice(0, 2)) {
        c.refits.failed = c.refits.total;
        c.met = conditionMet({ id: c.id, value: c.value, refits: c.refits });
      }
    });
  });

  it("rejects manifests with a missing, an extra or a malformed file name", () => {
    rejects((f) => {
      delete f.manifest.files.figures;
    }, /^manifest: Invalid key: Expected "figures" but received undefined$/);
    rejects((f) => {
      f.manifest.files.extra = "extra.v1.json";
    }, /^manifest: Invalid key: Expected never but received "extra"$/);
    rejects((f) => {
      f.manifest.files.items = "../items.v1.json";
    }, /^manifest: Invalid format: /);
  });

  it("rejects correction files with broken curves, form size or hashes", () => {
    // Each curve falls at node 40 while lower ≤ mean ≤ upper still holds there, so only the monotonic check can fire.
    // The shared CorrectionCurve schema rejects it inside parse; there is no check of its own after parsing.
    const fall = {
      upper: (s: Mutable) => (s.mean[40] + s.upper[39]) / 2,
      mean: (s: Mutable) => (s.lower[40] + s.mean[39]) / 2,
      lower: (s: Mutable) => s.lower[39] - 0.01,
    } as const;
    for (const key of ["mean", "lower", "upper"] as const) {
      rejects((f) => {
        const s = f.correction.forms.standard;
        const value = fall[key](s);
        expect(value).toBeLessThan(s[key][39]);
        s[key][40] = value;
        expect(s.lower[40] <= s.mean[40] && s.mean[40] <= s.upper[40]).toBe(true);
        rehashAll(f);
      }, /^correction: a curve must be non-decreasing$/);
    }
    rejects((f) => {
      f.correction.forms.standard.items = 59;
      rehashAll(f);
    }, /the standard form has 59 trials, not 60/);
    // The short form (#18): its table has the short form's trials, and the model names its blocks.
    rejects((f) => {
      f.correction.forms.short.items += 1;
      rehashAll(f);
    }, /the short form has \d+ trials, not \d+/);
    rejects((f) => {
      delete f.correction.forms.short;
    }, /^correction: /);
    rejects((f) => {
      f.model.short.blocks = ["2-mixed", "8-paired"];
    }, /short.blocks must be the short form's blocks/);
    rejects((f) => {
      f.correction.method.tablesHash = "0".repeat(16);
    }, /tablesHash does not match/);
    rejects((f) => {
      f.items.blocks[0].a = f.items.blocks[0].a + 0.0001;
    }, /inputsHash does not match/);
    rejects((f) => {
      f.correction.method.figureMargin.sdTheta += 0.01;
    }, /inputsHash does not match/);
  });

  it("the inputs hash covers the quadrature and the figure margin", () => {
    const f = files() as Record<keyof MrotFiles, Mutable>;
    const c = f.correction;
    const base = mrotInputsHash(f.items as never, f.model as never, nodeSpec(c.theta), c.method.tail, c.method.figureMargin);
    expect(base).toBe(c.method.inputsHash);
    expect(mrotInputsHash(f.items as never, { quadrature: { ...f.model.quadrature, points: 61 } }, nodeSpec(c.theta), c.method.tail, c.method.figureMargin)).not.toBe(base);
    expect(mrotInputsHash(f.items as never, f.model as never, nodeSpec(c.theta), c.method.tail, { ...c.method.figureMargin, points: 21 })).not.toBe(base);
  });

  it("rejects a table whose nodes do not reach the display bounds", () => {
    rejects((f) => {
      const c = f.correction;
      // From θ −2: above μ̂ + zMin·σ̂ of the norm group.
      c.theta = c.theta.slice(20);
      for (const form of ["standard", "short"]) for (const key of ["mean", "lower", "upper"]) c.forms[form][key] = c.forms[form][key].slice(20);
      rehashAll(f);
    }, /the nodes do not reach the display bounds/);
  });

  it("rejects files whose dataVersion differs from the manifest's", () => {
    for (const key of ["items", "figures", "model", "scale", "correction", "status"] as const) {
      rejects((f) => {
        f[key].dataVersion = "2000.01.01-1";
      }, new RegExp(`${key}: dataVersion 2000\\.01\\.01-1 differs from the manifest's`));
    }
  });
});
