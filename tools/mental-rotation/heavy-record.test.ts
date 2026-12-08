import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, posix } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { CALIBRATION_CODE_FILES, CALIBRATION_RECORD_URL, rejectShare, type CalibrationRecord } from "./calibration.ts";
import { HardStop } from "./dataset.ts";
import { ESTIMATES_URL, estimateInputsHash, readEstimates } from "./estimates.ts";
import { estimateCheck, fileSha256, fixedSeedRows, fixedSeedTasks, HEAVY_CODE_FILES, HEAVY_RECORD_URL, heavyCodeHash, runHeavy, type EstimateCheck, type FixedSeedCheck, type HeavyChecks, type HeavyRecord, type SmallPowerCheck } from "./heavy.ts";
import { preregCommit } from "./prereg-check.ts";
import { CALIBRATION, CHECK, SEEDS } from "./rule.ts";
import type { CalReply, Setup } from "./tasks.ts";

const record = JSON.parse(readFileSync(HEAVY_RECORD_URL, "utf8")) as HeavyRecord;
const calibration = JSON.parse(readFileSync(CALIBRATION_RECORD_URL, "utf8")) as CalibrationRecord;
const DESIGNS = ["A1", "A2"] as const;

const ROOT = new URL("../../", import.meta.url);
const fromRoot = (url: URL) => url.href.slice(ROOT.href.length);

describe("heavy-record.json (the hand-run checks of the mental rotation estimate, #13)", () => {
  it("was computed by the current code (rerun npm run sim:mental-rotation:heavy after a change)", () => {
    expect(record.codeHash).toBe(heavyCodeHash());
  });

  it("holds the pre-registration commit, the input hash and the seed", () => {
    expect(record.prereg.commit).toBe(preregCommit());
    expect(record.estimatesInputsHash).toBe(estimateInputsHash());
    expect(record.seed).toBe(SEEDS.SEED);
  });

  it("every check passed", () => {
    expect(record.checks.estimate.pass).toBe(true);
    expect(record.checks.fixedSeed.pass).toBe(true);
    expect(record.checks.smallPower.pass).toBe(true);
    expect(record.pass).toBe(true);
  });

  it("estimate --check: no hard stop, no difference, and the recomputed values are those of estimates.json", () => {
    const e = record.checks.estimate;
    expect(e).toMatchObject({ stopped: null, differences: 0, drift: [] });
    // The run checked the estimates.json committed now, not an earlier one.
    expect(e.committedSha256).toBe(fileSha256(ESTIMATES_URL));
    const committed = readEstimates();
    const v = e.values as NonNullable<EstimateCheck["values"]>;
    expect(Math.abs(v.fitValue - committed.fit.value)).toBeLessThanOrEqual(1e-4);
    for (const id of DESIGNS) expect(Math.abs(v[id] - committed.conditions[id].value)).toBeLessThanOrEqual(CHECK.P_TOL);
    expect(Math.abs(v.normMean - committed.norm.mean)).toBeLessThanOrEqual(CHECK.NORM_TOL);
    expect(Math.abs(v.normSd - committed.norm.sd)).toBeLessThanOrEqual(CHECK.NORM_TOL);
  });

  it("fixed seed: dataset 0 of each design with REFITS refits rejects its condition, with the p of calibration-record.json", () => {
    const f = record.checks.fixedSeed;
    expect(f.refits).toBe(CALIBRATION.REFITS);
    for (const design of DESIGNS) {
      const row = f[design];
      const other = design === "A1" ? "A2" : "A1";
      expect(row.salt).toBe(`${SEEDS.POWER}${design}:0`);
      expect(row.failure).toBeNull();
      expect(row.p as number).toBeLessThan(CALIBRATION.ALPHA);
      expect(row.refits.total).toBe(CALIBRATION.REFITS);
      // The same dataset, setup and refits as the first power dataset of the full calibration.
      expect(row.p).toBe(calibration.power[design].p[design][0]);
      expect(row.other).toBe(calibration.power[design].p[other][0]);
    }
  });

  it("small power: the frozen numbers of datasets and refits, shares recomputed from the p-values", () => {
    const s = record.checks.smallPower;
    expect(s.datasets).toBe(CALIBRATION.SMALL_POWER_DATASETS);
    expect(s.refits).toBe(CALIBRATION.SMALL_POWER_REFITS);
    for (const design of DESIGNS) {
      const row = s[design];
      expect(row.p.A1).toHaveLength(CALIBRATION.SMALL_POWER_DATASETS);
      expect(row.p.A2).toHaveLength(CALIBRATION.SMALL_POWER_DATASETS);
      const matching = rejectShare(row.p[design], row.zeroVariance);
      expect(row.matching).toEqual({ ...matching, bound: CALIBRATION.POWER_MIN_SHARE, pass: matching.share >= CALIBRATION.POWER_MIN_SHARE });
      expect(row.matching.datasets).toBe(CALIBRATION.SMALL_POWER_DATASETS - row.failedFits + row.zeroVariance);
      for (const p of [...row.p.A1, ...row.p.A2]) if (p !== null) expect(p).toBeGreaterThanOrEqual(1 / (CALIBRATION.SMALL_POWER_REFITS + 1) - 1e-4);
      // The datasets are those of the full calibration (same salts); only the refits differ, so the same first fits fail.
      const full = calibration.power[design].p[design].slice(0, CALIBRATION.SMALL_POWER_DATASETS);
      expect(row.p[design].map((p) => p === null)).toEqual(full.map((p) => p === null));
    }
  });
});

describe("the code hash of the heavy checks", () => {
  it("covers this file, the calibration's code and the estimate's own parts", () => {
    const names = HEAVY_CODE_FILES.map(fromRoot);
    expect(names[0]).toBe("tools/mental-rotation/heavy.ts");
    for (const url of CALIBRATION_CODE_FILES) expect(names).toContain(fromRoot(url));
    for (const name of ["tools/mental-rotation/norms.ts", "tools/mental-rotation/figure-margin.ts", "tools/norms/latent.ts"]) expect(names).toContain(name);
  });

  it("every file the hashed code imports is hashed, or is an input, the lock, or output formatting", () => {
    // Inputs (in estimateInputsHash), the lock (checked before the run), the extract's check of itself, JSON output, types.
    const notCode = new Set([
      "tools/mental-rotation/rule.ts",
      "src/core/mental-rotation/acceptance.ts",
      "tools/mental-rotation/prereg-check.ts",
      "tools/mental-rotation/extract.ts",
      "tools/items/generate.ts",
      "src/core/irt/types.ts",
      "src/core/mental-rotation/totals.ts",
    ]);
    const hashed = new Set(HEAVY_CODE_FILES.map(fromRoot));
    const missing: string[] = [];
    for (const name of hashed) {
      const source = readFileSync(new URL(name, ROOT), "utf8");
      for (const m of source.matchAll(/from "(\.{1,2}\/[^"]+)"/g)) {
        const target = posix.normalize(posix.join(posix.dirname(name), m[1] as string));
        if (!hashed.has(target) && !notCode.has(target)) missing.push(`${name} → ${target}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("ignores CRLF line ends and changes with any file's text", () => {
    const dir = mkdtempSync(join(tmpdir(), "mrot-heavy-code-"));
    try {
      const a = pathToFileURL(join(dir, "a.ts"));
      writeFileSync(a, "export const x = 1;\nexport const y = 2;\n");
      const lf = heavyCodeHash([a]);
      writeFileSync(a, "export const x = 1;\r\nexport const y = 2;\r\n");
      expect(heavyCodeHash([a])).toBe(lf);
      writeFileSync(a, "export const x = 1;\nexport const y = 3;\n");
      expect(heavyCodeHash([a])).not.toBe(lf);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("runHeavy with replaced checks", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });
  const out = () => {
    const dir = mkdtempSync(join(tmpdir(), "mrot-heavy-"));
    dirs.push(dir);
    return pathToFileURL(join(dir, "heavy-record.json"));
  };
  const reply = (failure: CalReply["failure"], pA1: number | null, pA2: number | null): CalReply => ({ id: 0, kind: "cal", failure, srmsr: null, distance: null, pA1, pA2, refits: { total: 99, failed: 0 } });
  const powerRow = (share: number) => ({ failedFits: 0, zeroVariance: 0, matching: { datasets: 20, rejects: share * 20, share, bound: 0.5, pass: share >= 0.5 }, p: { A1: [], A2: [] } });
  const fake = (pass: { estimate: boolean; fixed: boolean; power: boolean }): HeavyChecks & { calls: string[] } => {
    const calls: string[] = [];
    const setup = { shape: { m: [1] }, params: [0, 0], n: 1, cat: [], logLik: [], refits: 99 } satisfies Setup;
    return {
      calls,
      setup: () => {
        calls.push("setup");
        return setup;
      },
      estimate: async (workers) => {
        calls.push(`estimate ${workers}`);
        return { pass: pass.estimate, stopped: null, committedSha256: "0".repeat(64), differences: pass.estimate ? 0 : 1, drift: pass.estimate ? [] : ["estimates.fit.value: committed 1, recomputed 2"], values: null, seconds: 1 } satisfies EstimateCheck;
      },
      fixedSeed: async (s, workers) => {
        calls.push(`fixed ${workers} ${s === setup}`);
        const rows = fixedSeedRows([reply(null, pass.fixed ? 0.01 : 0.2, 0.5), reply(null, 0.4, 0.01)]);
        return { pass: rows.A1.pass && rows.A2.pass, refits: 99, ...rows, seconds: 1 } satisfies FixedSeedCheck;
      },
      smallPower: async (s, workers) => {
        calls.push(`power ${workers} ${s === setup}`);
        const share = pass.power ? 0.9 : 0.3;
        return { pass: pass.power, datasets: 20, refits: 39, A1: powerRow(share), A2: powerRow(0.9), seconds: 1 } satisfies SmallPowerCheck;
      },
    };
  };

  it("runs the estimate on every worker, then the pair on two and the power check on the rest, and writes the record", async () => {
    const url = out();
    const checks = fake({ estimate: true, fixed: true, power: true });
    const lines: string[] = [];
    expect(await runHeavy({ workers: 8, out: url, checks, log: (l) => lines.push(l), error: () => {} })).toBe(0);
    expect(checks.calls).toEqual(["estimate 8", "setup", "fixed 2 true", "power 6 true"]);
    const written = JSON.parse(readFileSync(url, "utf8")) as HeavyRecord;
    expect(Object.keys(written)).toEqual(["prereg", "estimatesInputsHash", "codeHash", "seed", "checks", "pass", "workers", "seconds"]);
    expect(written).toMatchObject({ prereg: { commit: preregCommit() }, codeHash: heavyCodeHash(), pass: true, workers: 8 });
    expect(lines.at(-1)).toContain(`wrote ${fileURLToPath(url)}`);
  });

  it.each([
    [1, ["estimate 1", "setup", "fixed 1 true", "power 1 true"]],
    [2, ["estimate 2", "setup", "fixed 2 true", "power 2 true"]],
    [3, ["estimate 3", "setup", "fixed 2 true", "power 1 true"]],
  ])("with %i worker(s) no more threads run at once than asked for", async (workers, calls) => {
    const checks = fake({ estimate: true, fixed: true, power: true });
    expect(await runHeavy({ workers, out: out(), checks, log: () => {}, error: () => {} })).toBe(0);
    expect(checks.calls).toEqual(calls);
  });

  it("estimateCheck: a hard stop is recorded without values, and a recomputation that differs fails with its drift", async () => {
    const committed = readEstimates();
    const stopped = await estimateCheck(4, ESTIMATES_URL, async () => {
      throw new HardStop("H2", "EM did not converge");
    });
    expect(stopped).toMatchObject({ pass: false, differences: 0, drift: [], values: null, committedSha256: fileSha256(ESTIMATES_URL) });
    expect(stopped.stopped).toContain("H2");
    const same = await estimateCheck(4, ESTIMATES_URL, async () => committed);
    expect(same).toMatchObject({ pass: true, stopped: null, differences: 0 });
    const moved = structuredClone(committed);
    moved.norm.mean += 1;
    const drifted = await estimateCheck(4, ESTIMATES_URL, async () => moved);
    expect(drifted.pass).toBe(false);
    expect(drifted.differences).toBeGreaterThan(0);
    expect(drifted.drift.some((line) => line.includes("norm"))).toBe(true);
    await expect(estimateCheck(4, ESTIMATES_URL, async () => {
      throw new RangeError("not a hard stop");
    })).rejects.toThrow(RangeError);
  });

  it.each([
    ["estimate", { estimate: false, fixed: true, power: true }],
    ["fixed seed", { estimate: true, fixed: false, power: true }],
    ["small power", { estimate: true, fixed: true, power: false }],
  ])("a failing %s check is recorded and exits with 1", async (_, pass) => {
    const url = out();
    const errors: string[] = [];
    expect(await runHeavy({ workers: 1, out: url, checks: fake(pass), log: () => {}, error: (l) => errors.push(l) })).toBe(1);
    const written = JSON.parse(readFileSync(url, "utf8")) as HeavyRecord;
    expect(written.pass).toBe(false);
    expect(errors.at(-1)).toBe("a heavy check failed; see the record");
  });

  it("the fixed-seed tasks are dataset 0 of each power design; a failed own fit or p ≥ ALPHA does not pass", () => {
    expect(fixedSeedTasks().map((t) => (t.kind === "cal" ? t.salt : ""))).toEqual([`${SEEDS.POWER}A1:0`, `${SEEDS.POWER}A2:0`]);
    const rows = fixedSeedRows([reply("H2", null, null), reply(null, 0.01, CALIBRATION.ALPHA)]);
    expect(rows.A1).toMatchObject({ failure: "H2", p: null, pass: false });
    expect(rows.A2).toMatchObject({ p: CALIBRATION.ALPHA, other: 0.01, pass: false });
    expect(fixedSeedRows([reply(null, 0.012345, 0.9), reply(null, 0.9, 0.0449)]).A1).toMatchObject({ p: 0.0123, other: 0.9, pass: true });
  });
});
