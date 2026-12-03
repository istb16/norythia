import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { CAT_RULE_VERSION } from "../../src/core/irt/cat.ts";
import { correctionTablesHash } from "../../src/core/irt/correction.ts";
import { formLength, maxFormMinutes, SESSION_MODES, type SessionMode } from "../../src/core/session/engine.ts";
import { pathDigest, readInputs, readRecord } from "./generate.ts";
import {
  PRECISION_RECORD_COMMAND,
  currentProvenance,
  fixedAt,
  formatValue,
  minimumCoverage,
  parsePrecisionRecord,
  provenanceMismatches,
  readPrecisionRecord,
  toPrecisionRecord,
  writePrecisionRecord,
  type PrecisionProvenance,
} from "./precision-record.ts";
import {
  MARGINAL_REPLICATIONS,
  PRECISION_BASELINE,
  RELIABILITY_BATCHES,
  VALIDATION_REPLICATIONS,
  VALIDATION_SEED,
  VALIDATION_THETA,
  readCorrection,
  type FixedRow,
  type MarginalRow,
} from "./validate.ts";
import { markdownSection } from "../markdown-section.ts";

const inputs = readInputs();
const correction = readCorrection();
const record = readPrecisionRecord();
const current = currentProvenance(inputs, correction);

const readRoot = (name: string) => readFileSync(new URL(`../../${name}`, import.meta.url), "utf8");
const f = (x: number, d: number) => formatValue(x, d);
const u = (x: number, d: number) => formatValue(x, d, "unicode");
const m = record.marginal;

describe("precision record", () => {
  it("has the committed shape and command", () => {
    expect(record.command).toBe(PRECISION_RECORD_COMMAND);
    expect(() => parsePrecisionRecord({ ...record, extra: 1 })).toThrow(/keys/);
    expect(() => parsePrecisionRecord({ ...record, seed: 1.5 })).toThrow(/seed/);
    expect(() => parsePrecisionRecord({ ...record, marginal: { ...record.marginal, short: { ...m.short, rmse: "x" } } })).toThrow(/marginal.short/);
    expect(() => parsePrecisionRecord({ ...record, fixed: [{ ...record.fixed[0], form: "long" }] })).toThrow(/fixed row/);
  });

  it("belongs to the committed bank, model, rule, paths and tables", () => {
    expect(provenanceMismatches(record, current)).toEqual([]);
    expect(record.dataVersion).toBe(inputs.items.dataVersion);
    expect(record.inputsHash).toBe(correction.method.inputsHash);
    expect(record.ruleVersion).toBe(CAT_RULE_VERSION);
    expect(record.pathDigest).toBe(pathDigest(inputs));
    expect(record.pathDigest).toBe((readRecord() as { pathDigest: string }).pathDigest);
    expect(record.seed).toBe(VALIDATION_SEED);
    expect(record.theta).toEqual([...VALIDATION_THETA]);
    expect(record.fixedReplications).toBe(VALIDATION_REPLICATIONS);
    expect(record.marginalReplications).toBe(MARGINAL_REPLICATIONS);
    expect(record.batches).toBe(RELIABILITY_BATCHES);
  });

  it("reports any change to the provenance", () => {
    const changed: [keyof PrecisionProvenance, unknown][] = [
      ["dataVersion", "1999.01.01-1"],
      ["inputsHash", "0000000000000000"],
      ["tablesHash", "0000000000000000"],
      ["ruleVersion", "cat-0"],
      ["pathDigest", "0000000000000000"],
      ["seed", VALIDATION_SEED + 1],
      ["theta", VALIDATION_THETA.slice(1)],
      ["fixedReplications", VALIDATION_REPLICATIONS - 1],
      ["marginalReplications", MARGINAL_REPLICATIONS + 1],
      ["batches", RELIABILITY_BATCHES - 1],
    ];
    for (const [key, value] of changed) {
      const misses = provenanceMismatches({ ...current, [key]: value } as PrecisionProvenance, current);
      expect(misses).toHaveLength(1);
      expect(misses[0]).toMatch(new RegExp(`^${key}: .*${PRECISION_RECORD_COMMAND.replace(/[-]/g, "\\-")}$`));
    }
  });

  it("has one fixed row per form and θ, in order, with shares between 0 and 1", () => {
    expect(record.fixed.map((r) => [r.form, r.theta])).toEqual(SESSION_MODES.flatMap((form) => VALIDATION_THETA.map((t) => [form, t])));
    for (const r of record.fixed) {
      for (const x of [r.coverage, r.openLower, r.openUpper]) expect(x >= 0 && x <= 1).toBe(true);
    }
    for (const form of SESSION_MODES) {
      expect(m[form].coverage >= 0 && m[form].coverage <= 1).toBe(true);
    }
  });

  it("takes tablesHash from the tables, not from the stored field", () => {
    const stale = { ...correction, method: { ...correction.method, tablesHash: "stale" } } as typeof correction;
    expect(currentProvenance(inputs, stale).tablesHash).toBe(correctionTablesHash(correction));
  });

  describe("writer", () => {
    const rel = (errorVariance: number, squaredCorrelation: number) => ({ errorVariance, squaredCorrelation, slope: 1 });
    const marginalRow = (form: SessionMode, k: number) =>
      ({
        form,
        corrected: rel(0.1 + k, 0.2 + k),
        eap: rel(0.3 + k, 0.4 + k),
        correctedErrorVarianceSe: 0.5 + k,
        rmse: 0.6 + k,
        eapRmse: 0.7 + k,
        coverage: 0.8 + k / 10,
      }) as unknown as MarginalRow;
    const fixedRow = (form: SessionMode, theta: number, meanWidth: number) =>
      ({ form, theta, bias: 0.01, coverage: 0.97, meanWidth, openLower: 0.02, openUpper: 0.03 }) as unknown as FixedRow;
    const marginal = [marginalRow("standard", 0), marginalRow("short", 0.01)];
    const fixed = [fixedRow("standard", 0, 1.5), fixedRow("short", 2, Infinity)];

    it("maps the fields, writes an infinite width as null and round-trips through the parser", () => {
      const out = toPrecisionRecord(current, fixed, marginal);
      expect(out.marginal.standard).toEqual({
        reliability: 0.1,
        squaredCorrelation: 0.2,
        reliabilitySe: 0.5,
        eapReliability: 0.3,
        eapSquaredCorrelation: 0.4,
        rmse: 0.6,
        eapRmse: 0.7,
        coverage: 0.8,
      });
      expect(out.marginal.short.reliability).toBe(0.11);
      expect(out.fixed.map((r) => r.meanWidth)).toEqual([1.5, null]);
      const back = parsePrecisionRecord(JSON.parse(JSON.stringify(out)) as unknown);
      expect(back).toEqual(out);
      expect(back.fixed[1]?.meanWidth).toBeNull();
    });

    it("throws when a form has no marginal row", () => {
      expect(() => toPrecisionRecord(current, fixed, [marginalRow("standard", 0)])).toThrow(/no marginal row for short/);
    });

    it("writes only when every bound and criterion held", () => {
      const dir = mkdtempSync(join(tmpdir(), "precision-record-"));
      try {
        const url = pathToFileURL(join(dir, "record.json"));
        expect(writePrecisionRecord(url, current, fixed, marginal, 1)).toBe(false);
        expect(existsSync(url)).toBe(false);
        expect(writePrecisionRecord(url, current, fixed, marginal, 0)).toBe(true);
        const written = readPrecisionRecord(url);
        expect(written).toEqual(toPrecisionRecord(current, fixed, marginal));
        // A later failing run leaves the file as it was.
        const before = readFileSync(url, "utf8");
        expect(writePrecisionRecord(url, current, [], marginal, 1)).toBe(false);
        expect(readFileSync(url, "utf8")).toBe(before);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });
  });

  it("formats with toFixed of the raw value", () => {
    expect(formatValue(0.80946, 3)).toBe("0.809");
    expect(formatValue(-0.0981, 3, "unicode")).toBe("−0.098");
    expect(formatValue(-0.0981, 3)).toBe("-0.098");
  });
});

describe("docs quote the record", () => {
  const readiness = readRoot("docs/design/iq-readiness.md");
  const design = readRoot("docs/design/implementation-design.md");
  const notes = readRoot("docs/reference/research-notes.md");

  it("iq-readiness.md: θ*, EAP and squared correlation, and the #38 baseline", () => {
    expect(readiness).toContain(`通常版が ${f(m.standard.reliability, 3)}、短縮版が ${f(m.short.reliability, 3)} です`);
    expect(readiness).toContain(
      `補正前の EAP では、同じ形で通常版 ${f(m.standard.eapReliability, 3)}、短縮版 ${f(m.short.eapReliability, 3)} です。` +
        `補正した θ の二乗相関は ${f(m.standard.squaredCorrelation, 3)} と ${f(m.short.squaredCorrelation, 3)} です。`,
    );
    expect(readiness).toContain(
      `固定の形式だった #38 の値は、通常版 ${f(PRECISION_BASELINE.standard.reliability, 3)}、短縮版 ${f(PRECISION_BASELINE.short.reliability, 3)} でした`,
    );
  });

  it("implementation-design.md: the fixed-θ table, the coverage sentence and the marginal figures", () => {
    const row = (form: SessionMode, label: string) => {
      const at = (t: number) => fixedAt(record, form, t);
      const width = (t: number) => {
        const w = at(t).meanWidth;
        if (w === null) throw new Error(`no finite interval at ${t}`);
        return f(w, 2);
      };
      return [
        label,
        String(formLength(inputs, form)),
        `${maxFormMinutes(inputs, form)} 分`,
        [-2, -1, 0, 1, 2].map((t) => u(at(t).bias, 3)).join(" / "),
        [-2, 0, 2].map((t) => f(at(t).coverage, 3)).join(" / "),
        [-2, 0, 2].map(width).join(" / "),
        f(at(-2).openLower, 3),
      ];
    };
    const line = (cells: string[]) => `| ${cells.join(" | ")} |`;
    const lines = design.split("\n");
    expect(lines).toContain(line(row("short", "短縮版")));
    expect(lines).toContain(line(row("standard", "通常版")));

    for (const form of SESSION_MODES) expect(minimumCoverage(record, form).coverage).toBeGreaterThanOrEqual(0.95);
    const first = record.theta[0] ?? NaN;
    const last = record.theta[record.theta.length - 1] ?? NaN;
    expect(design).toContain(`被覆率は、両版とも検証したすべての θ（${u(first, 0)}〜${f(last, 0)} の ${record.theta.length} 点）で 0.95 以上です。`);

    expect(design).toContain(
      `補正した θ\\* が通常版 ${f(m.standard.reliability, 3)}・短縮版 ${f(m.short.reliability, 3)}、` +
        `EAP が ${f(m.standard.eapReliability, 3)}・${f(m.short.eapReliability, 3)} です。` +
        `二乗相関 corr(推定値, θ)² は θ\\* で ${f(m.standard.squaredCorrelation, 3)}・${f(m.short.squaredCorrelation, 3)} です。` +
        `θ\\* の RMSE は ${f(m.standard.rmse, 3)}・${f(m.short.rmse, 3)} です。`,
    );
    const b = PRECISION_BASELINE;
    expect(design).toContain(
      `#38 の固定の形式の θ\\* の信頼性 ${f(b.standard.reliability, 3)}・${f(b.short.reliability, 3)} と RMSE ${f(b.standard.rmse, 3)}・${f(b.short.rmse, 3)} を比べる元にする`,
    );
  });

  it("research notes: the rows and sentences of 「今の値」 in the #51 section", () => {
    const section = sectionOf(notes, "## ずれの大きい 5 単位の再推定（#51）");
    const lines = section.split("\n");
    for (const [form, label] of [
      ["standard", "通常版"],
      ["short", "短縮版"],
    ] as const) {
      const v = m[form];
      const cells = [v.reliability, v.reliabilitySe, v.eapReliability, v.squaredCorrelation, v.eapSquaredCorrelation, v.rmse, v.eapRmse, v.coverage];
      expect(lines).toContain(`| ${label} | ${cells.map((x) => f(x, 4)).join(" | ")} |`);
    }
    expect(section).toContain(`θ\\* の信頼性は通常版 ${f(m.standard.reliability, 3)}、短縮版 ${f(m.short.reliability, 3)} です。`);
    expect(section).toContain(`記録の丸める前の値（短縮版は ${f(m.short.reliability, 5)}）から丸めたもの`);
    const low = SESSION_MODES.map((form) => minimumCoverage(record, form));
    const [ls, lh] = low as [(typeof low)[0], (typeof low)[0]];
    expect(section).toContain(
      `被覆率の最小は、通常版 ${f(ls.coverage, 3)}（θ = ${u(ls.theta, 2)}）、短縮版 ${f(lh.coverage, 3)}（θ = ${u(lh.theta, 2)}）です。`,
    );
  });
});

/** The section including its heading line, so `text.replace(sectionOf(...), "")` removes all of it. */
const sectionOf = (text: string, heading: string) => markdownSection(text, heading, true);

describe("old figures of the #44 run", () => {
  /** The #44 run's printed figures (before #51), as the docs quoted them. */
  const OLD: { label: string; printed: string; now: string }[] = [
    { label: "standard θ* reliability", printed: "0.894", now: f(m.standard.reliability, 3) },
    { label: "short θ* reliability", printed: "0.811", now: f(m.short.reliability, 3) },
    { label: "standard EAP reliability", printed: "0.913", now: f(m.standard.eapReliability, 3) },
    { label: "short EAP reliability", printed: "0.852", now: f(m.short.eapReliability, 3) },
    { label: "standard squared correlation", printed: "0.907", now: f(m.standard.squaredCorrelation, 3) },
    { label: "short squared correlation", printed: "0.847", now: f(m.short.squaredCorrelation, 3) },
    { label: "standard RMSE", printed: "0.327", now: f(m.standard.rmse, 3) },
    { label: "short RMSE", printed: "0.434", now: f(m.short.rmse, 3) },
  ];
  const stale = OLD.filter((o) => o.printed !== o.now);
  const pattern = (printed: string) => new RegExp(`(?<![\\d.])${printed.replace(".", "\\.")}(?!\\d)`);

  it("leaves at least the short θ* figure stale, so the checks below have something to find", () => {
    expect(stale.map((o) => o.label)).toContain("short θ* reliability");
  });

  it("do not appear in the current docs", () => {
    for (const name of [
      "docs/design/iq-readiness.md",
      "docs/design/implementation-design.md",
      "docs/reference/technical-report.md",
      "AGENTS.md",
      "README.md",
      "README.ja.md",
    ]) {
      let text = readRoot(name);
      if (name === "docs/reference/technical-report.md") {
        // Rows of the main figures from other sources are pinned to those sources by
        // tools/technical-report.test.ts; one of them (an α of ds-007) prints as an old figure.
        const figures = sectionOf(text, "## 主な数値");
        const kept = figures
          .split("\n")
          .filter((l) => !l.startsWith("| ") || l.includes("`tools/correction/precision-record.json`"))
          .join("\n");
        text = text.replace(figures, kept);
      }
      for (const o of stale) expect(pattern(o.printed).test(text), `${o.label} ${o.printed} in ${name}`).toBe(false);
    }
  });

  it("appear in CHANGELOG.md only in the one #44 item", () => {
    const items = readRoot("CHANGELOG.md")
      .split("\n")
      .filter((l) => l.startsWith("- "));
    const hits = items.filter((l) => stale.some((o) => pattern(o.printed).test(l)));
    expect(hits).toHaveLength(1);
    expect(hits[0]).toContain("（#44）");
  });

  it("the old short θ* figure appears in the research notes only inside the #44 section", () => {
    const notes = readRoot("docs/reference/research-notes.md");
    const section = sectionOf(notes, "## 適応型の出題（#44）");
    const outside = notes.replace(section, "");
    const old = OLD.find((o) => o.label === "short θ* reliability");
    if (!old) throw new Error("no short θ* figure");
    expect(pattern(old.printed).test(section)).toBe(true);
    expect(pattern(old.printed).test(outside)).toBe(false);
  });
});
