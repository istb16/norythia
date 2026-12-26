import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as v from "valibot";
import { vocabShippedFiles } from "../../src/core/vocabulary/testing.ts";
import { VOCAB_EXAMPLE } from "../../src/screens/top/examples.ts";

/**
 * `candidates.json`: vocabulary questions NORYTHIA wrote on 2026-12-26 to
 * enlarge the task later. They have no item parameters (nobody has answered
 * them), so nothing scores or shows them: they stay under tools/, and the app
 * and the generator do not read them. `intended` is the difficulty the writer
 * had in mind, not a measurement.
 */

const Word = v.pipe(v.string(), v.regex(/^[A-Z][a-z]+$/));
const CandidatesSchema = v.strictObject({
  schemaVersion: v.literal(1),
  status: v.literal("unscored"),
  created: v.string(),
  items: v.array(v.strictObject({ target: Word, options: v.pipe(v.array(Word), v.length(4)), answer: Word, intended: v.picklist(["easy", "middle", "hard"]) })),
});

const { items } = v.parse(CandidatesSchema, JSON.parse(readFileSync(new URL("./candidates.json", import.meta.url), "utf8")));

describe("the vocabulary candidates", () => {
  it("are 60 questions, more of them easy and middling than hard", () => {
    const count = (band: string) => items.filter((i) => i.intended === band).length;
    expect([count("easy"), count("middle"), count("hard")]).toEqual([24, 24, 12]);
  });

  it("hold the answer among four options, and use no word twice", () => {
    for (const i of items) expect(i.options, i.target).toContain(i.answer);
    const words = items.flatMap((i) => [i.target, ...i.options]);
    expect(words.filter((w, k) => words.indexOf(w) !== k)).toEqual([]);
  });

  it("share no word with the 30 words, the practice or the example of the guide", () => {
    const { items: shipped } = vocabShippedFiles();
    const used = new Set([...shipped.items, ...shipped.practice, VOCAB_EXAMPLE].flatMap((q) => [q.target, ...q.options]).map((w) => w.toLowerCase()));
    expect(items.flatMap((i) => [i.target, ...i.options]).filter((w) => used.has(w.toLowerCase()))).toEqual([]);
  });

  it("put the answer at each position equally often, never three times in a row", () => {
    const at = items.map((i) => i.options.indexOf(i.answer));
    for (let p = 0; p < 4; p++) expect(at.filter((x) => x === p)).toHaveLength(items.length / 4);
    expect(at.some((x, k) => x === at[k + 1] && x === at[k + 2])).toBe(false);
  });

  it("are not among the data files the site serves", () => {
    const dir = new URL("../../public/data/vocabulary/", import.meta.url);
    expect(existsSync(new URL("candidates.json", dir))).toBe(false);
    for (const name of readdirSync(dir)) expect(readFileSync(new URL(name, dir), "utf8"), name).not.toContain(items[0]?.target);
  });
});
