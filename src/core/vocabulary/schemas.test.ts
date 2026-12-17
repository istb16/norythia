import { describe, expect, it } from "vitest";
import correctionJson from "../../../public/data/vocabulary/correction.v1.json";
import itemsJson from "../../../public/data/vocabulary/items.v1.json";
import manifestJson from "../../../public/data/vocabulary/manifest.json";
import modelJson from "../../../public/data/vocabulary/model.v1.json";
import scaleJson from "../../../public/data/vocabulary/scale.v1.json";
import statusJson from "../../../public/data/vocabulary/status.v1.json";
import { conditionMet } from "./acceptance.ts";
import { answerIndex, checkVocabularyFiles, experimental, missedConditions, vocabInputsHash, vocabTablesHash, type VocabFiles } from "./schemas.ts";

const copy = (value: unknown) => structuredClone(value) as Record<string, unknown>;

/** A fresh copy of the committed files. */
function files(): Record<keyof VocabFiles, Record<string, unknown>> {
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
type Edit = (f: Record<keyof VocabFiles, Mutable>) => void;

function rejects(edit: Edit, message: RegExp): void {
  const f = files() as Record<keyof VocabFiles, Mutable>;
  edit(f);
  expect(() => checkVocabularyFiles(f)).toThrow(message);
}

function accepts(edit: Edit): void {
  const f = files() as Record<keyof VocabFiles, Mutable>;
  edit(f);
  expect(() => checkVocabularyFiles(f)).not.toThrow();
}

/** Recomputes both correction hashes after an edit, so only the edit itself is judged. */
function rehashAll(f: Record<keyof VocabFiles, Mutable>): void {
  f.correction.method.inputsHash = vocabInputsHash(f.items.parameterSource.method, f.items.guessing, f.items.items);
  f.correction.method.tablesHash = vocabTablesHash(f.correction as never);
}

/** Sets a condition's value and keeps `met` consistent, as the generator would. */
function setCondition(f: Record<keyof VocabFiles, Mutable>, id: "A1" | "A2" | "A3" | "A4", value: number): void {
  const c = (f.status.conditions as Mutable[]).find((x) => x.id === id) as Mutable;
  c.value = value;
  c.met = id === "A1" || id === "A2" ? conditionMet({ id, value, refits: c.refits }) : conditionMet({ id, value });
}

describe("vocabulary data files", () => {
  it("the committed files load; the shipped status is experimental with A1, A2 and A3 missed", () => {
    const data = checkVocabularyFiles(files());
    expect(data.items.items).toHaveLength(30);
    expect(data.items.practice.map((p) => p.target)).toEqual(["Big", "Woman"]);
    expect(data.correction.forms.standard.scoreEap).toHaveLength(31);
    expect(data.correction.forms.short.scoreEap).toHaveLength(16);
    expect(data.model.short.indexes).toEqual([0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28]);
    expect(experimental(data.status)).toBe(true);
    expect(missedConditions(data.status)).toEqual(["A1", "A2", "A3"]);
    for (const word of data.items.items) expect(word.options[answerIndex(word)]).toBe(word.answer);
  });

  it("a synthetic miss of each condition makes the files experimental; all met makes them not", () => {
    const pass = { A1: 0.5, A2: 0.5, A3: 0.9, A4: 0.01 } as const;
    const miss = { A1: 0.01, A2: 0.0499, A3: 0.6999, A4: 0.1001 } as const;
    for (const id of ["A1", "A2", "A3", "A4"] as const) {
      const f = files() as Record<keyof VocabFiles, Mutable>;
      for (const c of f.status.conditions as Mutable[]) if (c.refits) c.refits.failed = 0;
      for (const k of ["A1", "A2", "A3", "A4"] as const) setCondition(f, k, k === id ? miss[k] : pass[k]);
      const data = checkVocabularyFiles(f);
      expect(missedConditions(data.status)).toEqual([id]);
      expect(experimental(data.status)).toBe(true);
    }
    const f = files() as Record<keyof VocabFiles, Mutable>;
    for (const c of f.status.conditions as Mutable[]) if (c.refits) c.refits.failed = 0;
    for (const k of ["A1", "A2", "A3", "A4"] as const) setCondition(f, k, pass[k]);
    expect(experimental(checkVocabularyFiles(f).status)).toBe(false);
  });

  it("rejects a stored met that differs from conditionMet, and thresholds or directions that differ from acceptance.ts", () => {
    rejects((f) => {
      f.status.conditions[2].met = true;
    }, /every met must equal conditionMet/);
    rejects((f) => {
      f.status.conditions[0].threshold = 0.01;
    }, /threshold and direction/);
    rejects((f) => {
      f.status.conditions[3].direction = "min";
    }, /threshold and direction/);
    rejects((f) => {
      f.status.conditions[1].maxFailedShare = 0.5;
    }, /maxFailedShare/);
    rejects((f) => {
      f.status.conditions = f.status.conditions.slice(0, 3);
    }, /exactly A1, A2, A3, A4/);
  });

  it("rejects a data version that differs from the manifest's", () => {
    for (const key of ["items", "model", "scale", "correction", "status"] as const) {
      rejects((f) => {
        f[key].dataVersion = "other";
      }, new RegExp(`${key}: dataVersion`));
    }
  });

  it("rejects items that are malformed, and parameters that do not match inputsHash", () => {
    rejects((f) => {
      f.items.items = f.items.items.slice(1);
    }, /items/);
    rejects((f) => {
      f.items.items[0].answer = "Nowhere";
    }, /options must be distinct/);
    rejects((f) => {
      f.items.items[0].options[1] = f.items.items[0].options[0];
    }, /options must be distinct/);
    rejects((f) => {
      f.items.practice[0].target = f.items.items[0].target;
    }, /every word must appear once/);
    rejects((f) => {
      f.items.guessing = 0.2;
    }, /items/);
    rejects((f) => {
      f.items.parameterSource.method = "other";
    }, /items/);
    rejects((f) => {
      f.items.items[3].b += 0.1;
    }, /inputsHash/);
    accepts((f) => {
      f.items.items[3].b += 0.1;
      rehashAll(f);
    });
  });

  it("rejects tables that were edited, fall, or do not reach the display bounds", () => {
    rejects((f) => {
      f.correction.forms.standard.mean[10] += 0.0001;
    }, /tablesHash/);
    rejects((f) => {
      f.correction.forms.standard.scoreEap[5] = f.correction.forms.standard.scoreEap[4];
      rehashAll(f);
    }, /scoreEap must be strictly increasing/);
    rejects((f) => {
      f.correction.forms.standard.upper[0] = f.correction.forms.standard.mean[0] - 1;
      rehashAll(f);
    }, /lower ≤ mean ≤ upper|non-decreasing/);
    rejects((f) => {
      f.scale.norms.display.zMax = 10;
    }, /display bounds/);
    // The short form (#18): a table for its 15 words, and the model names them.
    rejects((f) => {
      f.correction.forms.short.mean[10] += 0.0001;
    }, /tablesHash/);
    rejects((f) => {
      f.correction.forms.short.scoreEap.push(9);
      rehashAll(f);
    }, /correction/);
    rejects((f) => {
      delete f.correction.forms.short;
    }, /correction/);
    rejects((f) => {
      f.model.short.indexes = [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29];
    }, /short.indexes must be the short form's words/);
  });

  it("rejects a model whose countdown or response-time threshold lies outside the deadline", () => {
    rejects((f) => {
      f.model.countdownShownMs = f.model.deadlineMs + 1;
    }, /countdownShownMs/);
    rejects((f) => {
      f.model.conditions.minMeanRtMs = f.model.deadlineMs;
    }, /minMeanRtMs/);
    rejects((f) => {
      f.model.practice.timed = true;
    }, /model/);
  });

  it("accepts a scale without norms and rejects a reference other than the UK online sample", () => {
    accepts((f) => {
      f.scale.norms = null;
    });
    rejects((f) => {
      f.scale.norms.reference.id = "us";
    }, /scale/);
    rejects((f) => {
      f.scale.norms.reference.women = f.scale.norms.reference.n;
    }, /women \+ men/);
  });
});
