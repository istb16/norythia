import { createHash } from "node:crypto";
import { availableParallelism } from "node:os";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { toJson } from "../items/generate.ts";
import { checkH1 } from "./dataset.ts";
import { categoryMaps, estimateInputsHash, selectedRows } from "./estimates.ts";
import { fitEm, makeProblem, passesH2, toResponses } from "./estimate.ts";
import { assertPrereg, preregCommit } from "./prereg-check.ts";
import { CALIBRATION, SEEDS } from "./rule.ts";
import { powerMisfit, runTasks, type CalReply, type Setup, type Task } from "./tasks.ts";

/**
 * `npm run sim:mental-rotation:calibration` (#13): the check of the A1/A2
 * bootstrap itself. Calibration: `CALIBRATION.DATASETS` datasets simulated
 * from the fitted model (salt `SEEDS.CALIBRATION` + r), each judged with
 * `CALIBRATION.REFITS` refits (salt + ":" + b); the share of p < ALPHA must be
 * at most `CALIBRATION.MAX_REJECT_SHARE` for A1 and for A2. A calibration
 * dataset whose own fit fails H2 or H4, or with a block without variance, has
 * no p and is left out of its share (counted in `failedFits`). Power:
 * `CALIBRATION.POWER_DATASETS` datasets from each misfitting design (salt
 * `SEEDS.POWER` + design + ":" + r); the matching condition must give
 * p < ALPHA in at least `CALIBRATION.POWER_MIN_SHARE` of them. A power
 * dataset with a block without variance counts as not rejected
 * (`ZERO_VARIANCE.POWER`); one whose own fit fails H2 or H4 is left out. The
 * result never changes the A1/A2 verdicts.
 */

export const CALIBRATION_RECORD_URL = new URL("./calibration-record.json", import.meta.url);

/**
 * The code the calibration runs: the sparse-category rule, the estimator, the
 * fit statistics, the simulation, the task pool and this file, with the model
 * and the random numbers from `src/core`. `rule.ts`, `acceptance.ts` and the
 * data are in `estimateInputsHash`. The record is run by hand, so `codeHash`
 * is how the tests see that it was computed by the current code.
 */
export const CALIBRATION_CODE_FILES: readonly URL[] = Object.freeze(
  [
    "./calibration.ts",
    "./dataset.ts",
    "./collapse.ts",
    "./estimates.ts",
    "./estimate.ts",
    "./fit.ts",
    "./gof.ts",
    "./tasks.ts",
    "./worker.ts",
    "../../src/core/symmetry-span/gpcm.ts",
    "../../src/core/irt/rng.ts",
  ].map((path) => new URL(path, import.meta.url)),
);

const sha = (text: string) => createHash("sha256").update(text, "utf8").digest("hex");

/** SHA-256 over the files of `CALIBRATION_CODE_FILES`, each with LF line ends, in that order. */
export function calibrationCodeHash(files: readonly URL[] = CALIBRATION_CODE_FILES): string {
  const root = new URL("../../", import.meta.url).href;
  return sha(JSON.stringify(["mental-rotation-calibration-code-v1", ...files.map((url) => [url.href.slice(root.length), sha(readFileSync(url, "utf8").replace(/\r\n/g, "\n"))])]));
}

export interface ShareRow {
  /** Datasets in the share's denominator. */
  datasets: number;
  rejects: number;
  share: number;
}

export interface CalibrationRecord {
  prereg: { commit: string };
  estimatesInputsHash: string;
  /** `calibrationCodeHash()` of the code that computed the record. */
  codeHash: string;
  constants: typeof CALIBRATION;
  seed: number;
  calibration: {
    failedFits: number;
    zeroVariance: number;
    refits: { total: number; failed: number };
    A1: ShareRow & { bound: number; pass: boolean };
    A2: ShareRow & { bound: number; pass: boolean };
    p: { A1: (number | null)[]; A2: (number | null)[] };
  };
  power: Record<
    "A1" | "A2",
    {
      failedFits: number;
      /** Datasets with a block without variance: counted as not rejected. */
      zeroVariance: number;
      refits: { total: number; failed: number };
      matching: ShareRow & { bound: number; pass: boolean };
      other: ShareRow;
      p: { A1: (number | null)[]; A2: (number | null)[] };
    }
  >;
  workers: number;
  seconds: number;
}

const round4 = (x: number) => Math.round(x * 1e4) / 1e4;

/** The share of p < ALPHA among the p-values given, with `notRejected` more datasets in the denominator. */
export function rejectShare(ps: readonly (number | null)[], notRejected = 0): ShareRow {
  const valid = ps.filter((p): p is number => p !== null);
  const rejects = valid.filter((p) => p < CALIBRATION.ALPHA).length;
  const datasets = valid.length + notRejected;
  return { datasets, rejects, share: datasets > 0 ? rejects / datasets : NaN };
}

export interface CalibrationOptions {
  workers?: number;
  datasets?: number;
  powerDatasets?: number;
  refits?: number;
  /** Failure injection (tests): EM cycles of the fit the datasets are simulated from. */
  maxIter?: number;
  /** The setup to simulate from, in place of the fit of the selected sample (tests). */
  setup?: Setup;
  onProgress?: (done: number, total: number) => void;
}

/** The setup the calibration simulates from: the fit of the selected sample, which must pass H2. */
export function calibrationSetup(refits: number, maxIter?: number): Setup {
  const rows = selectedRows(checkH1());
  const { maps, shape } = categoryMaps(rows);
  const data = toResponses(rows, maps);
  const fit = fitEm(makeProblem(shape, data), maxIter === undefined ? {} : { maxIter });
  if (!passesH2(fit)) throw new Error("the fit of the selected sample fails H2; run gen:mental-rotation:estimate first");
  return { shape, params: Array.from(fit.params), n: data.n, cat: [], logLik: [], refits };
}

/** The tasks in order: `datasets` calibration datasets, then `powerDatasets` per power design. */
export function calibrationTasks(datasets: number, powerDatasets: number): Task[] {
  const tasks: Task[] = [];
  for (let r = 0; r < datasets; r++) tasks.push({ id: tasks.length, kind: "cal", salt: `${SEEDS.CALIBRATION}${r}`, misfit: { kind: "none" } });
  for (const design of CALIBRATION.POWER_DESIGNS) {
    for (let r = 0; r < powerDatasets; r++) tasks.push({ id: tasks.length, kind: "cal", salt: `${SEEDS.POWER}${design}:${r}`, misfit: powerMisfit(design) });
  }
  return tasks;
}

export async function buildCalibration(options: CalibrationOptions = {}): Promise<CalibrationRecord> {
  const workers = options.workers ?? availableParallelism();
  const refits = options.refits ?? CALIBRATION.REFITS;
  const setup = options.setup ?? calibrationSetup(refits, options.maxIter);
  const datasets = options.datasets ?? CALIBRATION.DATASETS;
  const powerDatasets = options.powerDatasets ?? CALIBRATION.POWER_DATASETS;
  const tasks = calibrationTasks(datasets, powerDatasets);
  const started = performance.now();
  const replies = (await runTasks({ ...setup, refits }, tasks, workers, (done) => options.onProgress?.(done, tasks.length))) as CalReply[];
  const seconds = (performance.now() - started) / 1000;
  return {
    prereg: { commit: preregCommit() },
    estimatesInputsHash: estimateInputsHash(),
    codeHash: calibrationCodeHash(),
    constants: CALIBRATION,
    seed: SEEDS.SEED,
    ...summarizeCalibration(replies, { datasets, powerDatasets, refits }),
    workers,
    seconds: Math.round(seconds * 10) / 10,
  };
}

/**
 * The calibration and power parts of the record from the replies in task
 * order (`calibrationTasks`). A dataset whose own fit failed (H2, H4 or zero
 * variance) counts in `failedFits` and has no p; its refits count in neither
 * total. In a power group, a zero-variance dataset is a non-rejection of both
 * conditions.
 */
export function summarizeCalibration(replies: readonly CalReply[], sizes: { datasets: number; powerDatasets: number; refits: number }): Pick<CalibrationRecord, "calibration" | "power"> {
  const { datasets, powerDatasets, refits } = sizes;
  if (replies.length !== datasets + CALIBRATION.POWER_DESIGNS.length * powerDatasets) throw new Error(`${replies.length} replies for ${datasets} + ${CALIBRATION.POWER_DESIGNS.length} × ${powerDatasets} datasets`);
  const summarize = (group: CalReply[]) => ({
    failedFits: group.filter((g) => g.failure !== null).length,
    zeroVariance: group.filter((g) => g.failure === "zero-variance").length,
    refits: { total: group.filter((g) => g.failure === null).length * refits, failed: group.reduce((s, g) => s + (g.failure === null ? g.refits.failed : 0), 0) },
    p: { A1: group.map((g) => (g.pA1 === null ? null : round4(g.pA1))), A2: group.map((g) => (g.pA2 === null ? null : round4(g.pA2))) },
  });
  const cal = summarize(replies.slice(0, datasets));
  const bound = CALIBRATION.MAX_REJECT_SHARE;
  const calRow = (ps: (number | null)[]) => {
    const row = rejectShare(ps);
    return { ...row, bound, pass: row.share <= bound };
  };
  const power = Object.fromEntries(
    CALIBRATION.POWER_DESIGNS.map((design, d) => {
      const s = summarize(replies.slice(datasets + d * powerDatasets, datasets + (d + 1) * powerDatasets));
      const other = design === "A1" ? "A2" : "A1";
      const matching = rejectShare(s.p[design as "A1" | "A2"], s.zeroVariance);
      return [
        design,
        {
          failedFits: s.failedFits,
          zeroVariance: s.zeroVariance,
          refits: s.refits,
          matching: { ...matching, bound: CALIBRATION.POWER_MIN_SHARE, pass: matching.share >= CALIBRATION.POWER_MIN_SHARE },
          other: rejectShare(s.p[other], s.zeroVariance),
          p: s.p,
        },
      ];
    }),
  ) as CalibrationRecord["power"];
  return {
    calibration: { failedFits: cal.failedFits, zeroVariance: cal.zeroVariance, refits: cal.refits, A1: calRow(cal.p.A1), A2: calRow(cal.p.A2), p: cal.p },
    power,
  };
}

/** The CLI's steps; returns the exit code. */
export async function runCalibration(options: CalibrationOptions & { out?: URL; log?: (line: string) => void } = {}): Promise<number> {
  const log = options.log ?? console.log;
  assertPrereg();
  const record = await buildCalibration(options);
  const out = options.out ?? CALIBRATION_RECORD_URL;
  writeFileSync(out, toJson(record));
  const c = record.calibration;
  log(`calibration: ${c.A1.datasets} datasets (${c.failedFits} first fits failed), refits failed ${c.refits.failed}/${c.refits.total}`);
  for (const id of ["A1", "A2"] as const) log(`  ${id}: p < ${CALIBRATION.ALPHA} in ${c[id].rejects}/${c[id].datasets} = ${c[id].share.toFixed(3)} (bound ${c[id].bound}) → ${c[id].pass ? "pass" : "fail"}`);
  for (const id of ["A1", "A2"] as const) {
    const p = record.power[id];
    log(`power ${id}: matching ${p.matching.rejects}/${p.matching.datasets} = ${p.matching.share.toFixed(3)} (min ${p.matching.bound}) → ${p.matching.pass ? "pass" : "fail"}; other ${p.other.share.toFixed(3)}; first fits failed ${p.failedFits}`);
  }
  log(`${record.seconds} s with ${record.workers} worker(s); wrote ${fileURLToPath(out)}`);
  return 0;
}
