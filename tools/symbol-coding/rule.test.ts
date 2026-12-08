import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canonical, eligibleForms, exclusionMasks, maskOf, type Segment } from "../../src/core/symbol-coding/glyphs.ts";
import { markdownSection } from "../markdown-section.ts";
import {
  A2,
  ACCEPTANCE,
  ACCEPTANCE_DECIMALS,
  AGE_BANDS,
  CONSTANT_BOUNDS,
  DATASET,
  ENDS,
  G4,
  GENERATOR,
  GLYPH_EXCLUSIONS,
  H4,
  MAX_MATCHABLE_SHARE,
  MAX_RESIDUAL_SINGLES,
  METHOD_VERSION,
  MIN_CELL,
  MODEL,
  PROCEDURE,
  RANGES,
  ROBUST_SD,
  SCALE,
  SEEDS,
  SOURCE,
  VERSIONS,
} from "./rule.ts";

const SECTION = "## 符号置換課題の基準の推定（#13）";

/** A subsection of the #13 symbol coding section of the research notes. */
function notesSubsection(title: string): string {
  const notes = readFileSync(new URL("../../docs/reference/research-notes.md", import.meta.url), "utf8").replace(/\r\n/g, "\n");
  return markdownSection(markdownSection(notes, SECTION, true), `### ${title}`, true);
}

type Written = number | string | boolean | null | (number | string)[];

/**
 * `- \`NAME\` = value` lines: a number, `true`/`false`, `null`, text in double
 * quotes (kept as text even when it looks like a number), a comma-separated
 * list, or bare text.
 */
function writtenConstants(text: string): Record<string, Written> {
  const numeric = (s: string) => /^-?[0-9.]+(?:e-?[0-9]+)?$/.test(s);
  const out: Record<string, Written> = {};
  for (const m of text.matchAll(/^- `([A-Za-z0-9_.]+)` = (.+)$/gm)) {
    const raw = (m[2] ?? "").trim();
    let value: Written;
    if (raw === "true" || raw === "false") value = raw === "true";
    else if (raw === "null") value = null;
    else if (/^"[^"]*"$/.test(raw)) value = raw.slice(1, -1);
    else if (raw.includes(", ")) value = raw.split(", ").map((p) => (numeric(p) ? Number(p) : p));
    else value = numeric(raw) ? Number(raw) : raw;
    out[m[1] ?? ""] = value;
  }
  return out;
}

/** Leaves of a constants object, keyed `PREFIX.PATH`. */
function flatten(prefix: string, value: unknown): Record<string, Written> {
  if (Array.isArray(value)) return { [prefix]: [...(value as (number | string)[])] };
  if (typeof value === "object" && value !== null) {
    return Object.assign({}, ...Object.entries(value).map(([k, v]) => flatten(`${prefix}.${k}`, v)));
  }
  return { [prefix]: value as Written };
}

/** The constants as the notes write them: the groups flattened, the age bands, education groups and exclusions in their written forms. */
function expectedConstants(): Record<string, Written> {
  const groups = { SOURCE, VERSIONS, DATASET, RANGES, ENDS, ROBUST_SD, MODEL, SCALE, A2, H4, PROCEDURE, SEEDS, GENERATOR };
  const { EDUCATION_GROUPS, ...g4 } = G4;
  return {
    METHOD_VERSION,
    ...Object.assign({}, ...Object.entries(groups).map(([name, group]) => flatten(name, group))),
    AGE_BANDS: AGE_BANDS.map((b) => `${b.MIN}-${b.MAX}`),
    "AGE_BANDS.NORMS_LABEL": AGE_BANDS.map((b) => b.NORMS_LABEL),
    ...Object.fromEntries(Object.values(EDUCATION_GROUPS).map((codes, i) => [`G4.EDUCATION_GROUPS.${i + 1}`, [...codes]])),
    ...flatten("G4", g4),
    MIN_CELL,
    MAX_MATCHABLE_SHARE,
    MAX_RESIDUAL_SINGLES,
    ...Object.fromEntries(GLYPH_EXCLUSIONS.map((e, i) => [`GLYPH_EXCLUSIONS.${i + 1}`, e.segments.map((s) => s.join(",")).join(" ")])),
    ...flatten("ACCEPTANCE", ACCEPTANCE),
    ACCEPTANCE_DECIMALS,
    ...flatten("CONSTANT_BOUNDS", CONSTANT_BOUNDS),
  };
}

describe("the research notes", () => {
  it("write every constant of rule.ts and acceptance.ts, one line each, with the same value", () => {
    const text = notesSubsection("事前に決めた条件");
    const lines = [...text.matchAll(/^- `([A-Za-z0-9_.]+)` = /gm)].map((m) => m[1]);
    expect(new Set(lines).size).toBe(lines.length);
    expect(writtenConstants(text)).toEqual(expectedConstants());
  });

  it("name the education groups, the exclusions' look-alikes, the gates, stops and conditions", () => {
    const conditions = notesSubsection("事前に決めた条件");
    for (const id of ["G1", "G2", "G3", "G4", "G5", "G6", "G7", "G8", "G9", "H1", "H2", "H3", "H4", "H5", "A1", "A2", "A3"]) {
      expect(conditions).toContain(`| ${id} |`);
    }
    const shape = notesSubsection("ファイルの形から決めたこと");
    for (const [name, codes] of Object.entries(G4.EDUCATION_GROUPS)) expect(shape).toContain(`${codes.join("、")} を「${name}」`);
    const method = notesSubsection("方法");
    GLYPH_EXCLUSIONS.forEach((e, i) => expect(method).toContain(`| ${i + 1} | ${e.resembles} |`));
    for (const name of ["`MODEL.SD_REF`", "`MODEL.PUBLISHED_SCORE`", "`ROBUST_SD`", "rngFor(SEEDS.SEED, salt)", "`CONSTANT_BOUNDS`", "⌊89,999 / `minStepMs`⌋ + 1"]) {
      expect(method).toContain(name);
    }
  });

  it("record the owner's SD_ref decision with the quoted sentences, and A1 known from the visible cells", () => {
    const shape = notesSubsection("ファイルの形から決めたこと");
    expect(shape).toContain("**SD_ref の定義を変えたこと**（所有者の決定、2026-12-08）");
    expect(shape).toContain("SD_ref = √(Σ_b n_b·S_b,v1² / Σ_b n_b)");
    expect(shape).toContain("A1 は見えていたセルの位置だけから満たされる");
    const source = notesSubsection("元の手順の確認");
    expect(source).toContain("「Test-retest reliabilities for scaled scores for each subtest were all statistically significant」");
    expect(source).toContain("「ranked within each age bin … scaled score」");
  });
});

describe("the source pins", () => {
  it("pin bytes, MD5 and SHA-256 of the four files", () => {
    for (const f of Object.values(SOURCE.FILES)) {
      expect(f.BYTES).toBeGreaterThan(0);
      expect(f.MD5).toMatch(/^[0-9a-f]{32}$/);
      expect(f.SHA256).toMatch(/^[0-9a-f]{64}$/);
    }
    expect(DATASET.NORMS).toEqual([SOURCE.FILES.norms50.NAME, SOURCE.FILES.norms39.NAME]);
  });

  it("name the two digit symbol versions with their batteries", () => {
    expect(VERSIONS.v2).toMatchObject({ BATTERY: 50, SUBTEST: 45, ROWS: 311175 });
    expect(VERSIONS.v1).toMatchObject({ BATTERY: 39, SUBTEST: 38, ROWS: 228022 });
    expect(VERSIONS.v2.SUBTESTS).toContain(45);
    expect(VERSIONS.v1.SUBTESTS).toContain(38);
  });
});

describe("the groups", () => {
  it("cover ages 18 to 90 with six contiguous bands", () => {
    expect(AGE_BANDS.map((b) => b.ID)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(AGE_BANDS[0]?.MIN).toBe(RANGES.AGE_MIN);
    expect(AGE_BANDS.at(-1)?.MAX).toBe(RANGES.AGE_MAX);
    for (let i = 1; i < AGE_BANDS.length; i++) expect(AGE_BANDS[i]?.MIN).toBe((AGE_BANDS[i - 1]?.MAX as number) + 1);
    expect(AGE_BANDS.map((b) => b.NORMS_LABEL)).toEqual(["18-29", "30-39", "40-49", "50-59", "60-69", "70-99"]);
  });

  it("put each education code 1..8 in exactly one of the authors' three groups, and 99 in none", () => {
    const codes = Object.values(G4.EDUCATION_GROUPS).flat();
    expect([...codes].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(G4.EDUCATION_GROUPS["College/Some college/Associate's"]).toEqual([3, 4, 8]);
    expect(G4.EDUCATION_GROUPS["Professional deg./Ph.D./Master's"]).toEqual([5, 6, 7]);
    expect(G4.SD_DENOMINATOR).toBe("N");
    expect(G4.BINS).toBe(AGE_BANDS.length * 3 * 2);
  });
});

describe("the fixed numbers", () => {
  it("are the plan's", () => {
    expect(MIN_CELL).toBe(10);
    expect(ENDS).toEqual({ Z: 3, MIN_END_BOUND: 2.5, DECIMALS: 4 });
    expect(ROBUST_SD).toEqual({ LOW: 0.1587, HIGH: 0.8413 });
    expect(MODEL).toMatchObject({ PUBLISHED: 0.738, PUBLISHED_N: 35779, Z_CRIT: 1.96, ROUNDING: 0.5 });
    expect(PROCEDURE).toMatchObject({ BLOCK_SECONDS: 90, PRACTICE_TRIALS: 9, MAX_RESPONSES: 900 });
    expect(SEEDS).toMatchObject({ SEED: 132028, GLYPHS: "glyphs", MAX_REJECTED_DRAWS: 10 });
    expect(GENERATOR).toEqual({ COUNT: 9, MIN_DIFFERENCE: 4 });
  });

  it("hold the owner's two limits of 2026-12-08 and the SD_ref of the owner's decision", () => {
    expect(MAX_MATCHABLE_SHARE).toBe(0);
    expect(MAX_RESIDUAL_SINGLES).toBe(2);
    expect(MODEL).toMatchObject({ PUBLISHED_SCORE: "age-scaled", SD_REF: "v1-within-band-robust-sd" });
    expect(MODEL).not.toHaveProperty("SD_REF_FALLBACK");
  });
});

describe("the glyph exclusion list", () => {
  it("lists canonical forms of the family, each once, with what it resembles", () => {
    const masks = exclusionMasks(GLYPH_EXCLUSIONS);
    expect(masks.size).toBe(GLYPH_EXCLUSIONS.length);
    for (const e of GLYPH_EXCLUSIONS) expect(e.resembles.trim()).not.toBe("");
  });

  it("covers at least X, +, L, T and 7, drawn here in an orientation other than the canonical one", () => {
    const drawn: Record<string, Segment[]> = {
      X: [[0, 0, 1, 1], [1, 1, 2, 2], [2, 0, 1, 1], [1, 1, 0, 2]],
      "+": [[1, 0, 1, 1], [1, 1, 1, 2], [0, 1, 1, 1], [1, 1, 2, 1]],
      L: [[0, 0, 0, 1], [0, 1, 0, 2], [0, 2, 1, 2], [1, 2, 2, 2]],
      T: [[0, 0, 1, 0], [1, 0, 2, 0], [1, 0, 1, 1], [1, 1, 1, 2]],
      "7": [[0, 0, 1, 0], [1, 0, 2, 0], [2, 0, 1, 1], [1, 1, 0, 2]],
    };
    const masks = exclusionMasks(GLYPH_EXCLUSIONS);
    for (const [name, segs] of Object.entries(drawn)) expect(masks.has(canonical(maskOf(segs))), name).toBe(true);
  });

  it("leaves enough eligible forms to draw from", () => {
    expect(eligibleForms(GLYPH_EXCLUSIONS).length).toBeGreaterThanOrEqual(GENERATOR.COUNT);
  });
});
