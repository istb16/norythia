import { createHash } from "node:crypto";
import { availableParallelism } from "node:os";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { toJson } from "../items/generate.ts";
import { checkH1 } from "./dataset.ts";
import { categoryMaps, estimateInputsHash } from "./estimates.ts";
import { fitEm, makeProblem, passesH2, toResponses } from "./estimate.ts";
import { ZeroVarianceStop } from "./fit.ts";
import { assertPrereg, preregCommit } from "./prereg-check.ts";
import { CALIBRATION, DESIGN, SEEDS, SELECTION } from "./rule.ts";
import { powerMisfit, runTasks, type Reply, type Setup, type Task } from "./tasks.ts";

/**
 * `npm run sim:symmetry-span:calibration` (#13): the check of the A1/A2
 * bootstrap itself. Calibration: `CALIBRATION.DATASETS` datasets simulated
 * from the fitted model (salt "cal:" + r), each judged with
 * `CALIBRATION.REFITS` refits (salt "cal:" + r + ":" + b); the share of
 * p < ALPHA must be at most `CALIBRATION.MAX_REJECT_SHARE` for A1 and for A2.
 * Power: `CALIBRATION.POWER_DATASETS` datasets from each misfitting design
 * (salt "power:" + design + ":" + r, refits salted with ":" + b); the matching
 * condition must give p < ALPHA in at least `CALIBRATION.POWER_MIN_SHARE` of
 * them. A dataset whose own fit fails H2 or H4 has no p and is left out of
 * its share. The result never changes the A1/A2 verdicts.
 */

export const CALIBRATION_RECORD_URL = new URL("./calibration-record.json", import.meta.url);

/**
 * The code the calibration runs: the selection, the sparse-category rule, the
 * estimator, the fit statistics, the simulation, the task pool and this file,
 * with the model and the random numbers from `src/core`. `rule.ts` and
 * `acceptance.ts` are in `estimateInputsHash`. The record is run by hand, so
 * `codeHash` is how the tests see that it was computed by the current code.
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
    "../../src/core/symmetry-span/eap.ts",
    "../../src/core/irt/rng.ts",
  ].map((path) => new URL(path, import.meta.url)),
);

const sha = (text: string) => createHash("sha256").update(text, "utf8").digest("hex");

/** SHA-256 over the files of `CALIBRATION_CODE_FILES`, each with LF line ends, in that order. */
export function calibrationCodeHash(files: readonly URL[] = CALIBRATION_CODE_FILES): string {
  const root = new URL("../../", import.meta.url).href;
  return sha(JSON.stringify(["symmetry-span-calibration-code-v1", ...files.map((url) => [url.href.slice(root.length), sha(readFileSync(url, "utf8").replace(/\r\n/g, "\n"))])]));
}

export interface ShareRow {
  /** Datasets with a p (their own fit passed H2 and H4). */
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
    refits: { total: number; failed: number };
    A1: ShareRow & { bound: number; pass: boolean };
    A2: ShareRow & { bound: number; pass: boolean };
    p: { A1: (number | null)[]; A2: (number | null)[] };
  };
  power: Record<
    "A1" | "A2",
    {
      failedFits: number;
      refits: { total: number; failed: number };
      /** The matching condition, and the other one for reference. */
      matching: ShareRow & { bound: number; pass: boolean };
      other: ShareRow;
      p: { A1: (number | null)[]; A2: (number | null)[] };
    }
  >;
  workers: number;
  seconds: number;
}

const round4 = (x: number) => Math.round(x * 1e4) / 1e4;

/** The share of datasets with p < ALPHA among those with a p. */
export function rejectShare(ps: readonly (number | null)[]): ShareRow {
  const valid = ps.filter((p): p is number => p !== null);
  const rejects = valid.filter((p) => p < CALIBRATION.ALPHA).length;
  return { datasets: valid.length, rejects, share: valid.length > 0 ? rejects / valid.length : NaN };
}

export interface CalibrationOptions {
  workers?: number;
  datasets?: number;
  powerDatasets?: number;
  refits?: number;
  /** Failure injection (tests): EM cycles of the fit the datasets are simulated from. */
  maxIter?: number;
  /** Failure injection (tests): the setup to simulate from, in place of the fit of the online sample. */
  setup?: Setup;
  onProgress?: (done: number, total: number) => void;
}

type CalReply = Extract<Reply, { kind: "cal" }>;

/** The setup the calibration simulates from: the fit of the selected online sample, which must pass H2. */
export function calibrationSetup(refits: number, maxIter?: number): Setup {
  const checked = checkH1();
  const online = checked.selected.filter((p) => p.session === SELECTION.CALIBRATION_SESSION);
  const { maps, shape } = categoryMaps(online);
  const data = toResponses(online, maps);
  const fit = fitEm(makeProblem(shape, data), maxIter === undefined ? {} : { maxIter });
  if (!passesH2(fit)) throw new Error("the fit of the calibration sample fails H2; run gen:symmetry-span:estimate first");
  return {
    shape,
    params: Array.from(fit.params),
    layout: { itemOf: data.itemOf, occurrenceOf: data.occurrenceOf },
    n: data.n,
    cat: [],
    logLik: [],
    refits,
  };
}

/** The tasks in order: `datasets` calibration datasets, then `powerDatasets` per power design. */
export function calibrationTasks(datasets: number, powerDatasets: number): Task[] {
  const tasks: Task[] = [];
  for (let r = 0; r < datasets; r++) tasks.push({ id: tasks.length, kind: "cal", salt: `${SEEDS.CALIBRATION}${r}`, misfit: { kind: "none" } });
  for (const design of CALIBRATION.POWER_DESIGNS) {
    for (let r = 0; r < powerDatasets; r++) {
      tasks.push({ id: tasks.length, kind: "cal", salt: `${SEEDS.POWER}${design}:${r}`, misfit: powerMisfit(design, DESIGN.SET_SIZES) });
    }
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
  const replies = (await runTasks(setup, tasks, workers, (done) => options.onProgress?.(done, tasks.length))) as CalReply[];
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
 * order (`calibrationTasks`). A dataset whose own fit failed counts in
 * `failedFits` and has no p; its refits count in neither total.
 */
export function summarizeCalibration(
  replies: readonly CalReply[],
  sizes: { datasets: number; powerDatasets: number; refits: number },
): Pick<CalibrationRecord, "calibration" | "power"> {
  const { datasets, powerDatasets, refits } = sizes;
  if (replies.length !== datasets + CALIBRATION.POWER_DESIGNS.length * powerDatasets) throw new Error(`${replies.length} replies for ${datasets} + ${CALIBRATION.POWER_DESIGNS.length} × ${powerDatasets} datasets`);
  const summarize = (group: CalReply[]) => ({
    failedFits: group.filter((g) => g.failure !== null).length,
    refits: { total: group.filter((g) => g.failure === null).length * refits, failed: group.reduce((s, g) => s + (g.failure === null ? g.refits.failed : 0), 0) },
    p: { A1: group.map((g) => (g.pA1 === null ? null : round4(g.pA1))), A2: group.map((g) => (g.pA2 === null ? null : round4(g.pA2))) },
  });
  const cal = replies.slice(0, datasets);
  const calSummary = summarize(cal);
  const bound = CALIBRATION.MAX_REJECT_SHARE;
  const calRow = (ps: (number | null)[]) => {
    const row = rejectShare(ps);
    return { ...row, bound, pass: row.share <= bound };
  };
  const power = Object.fromEntries(
    CALIBRATION.POWER_DESIGNS.map((design, d) => {
      const group = replies.slice(datasets + d * powerDatasets, datasets + (d + 1) * powerDatasets);
      const s = summarize(group);
      const other = design === "A1" ? "A2" : "A1";
      const matching = rejectShare(group.map((g) => (design === "A1" ? g.pA1 : g.pA2)));
      return [
        design,
        {
          failedFits: s.failedFits,
          refits: s.refits,
          matching: { ...matching, bound: CALIBRATION.POWER_MIN_SHARE, pass: matching.share >= CALIBRATION.POWER_MIN_SHARE },
          other: rejectShare(group.map((g) => (other === "A1" ? g.pA1 : g.pA2))),
          p: s.p,
        },
      ];
    }),
  ) as CalibrationRecord["power"];
  return {
    calibration: { failedFits: calSummary.failedFits, refits: calSummary.refits, A1: calRow(calSummary.p.A1), A2: calRow(calSummary.p.A2), p: calSummary.p },
    power,
  };
}

/** The CLI's steps; returns the exit code. A `ZeroVarianceStop` writes nothing and names the trial and the dataset. */
export async function runCalibration(options: CalibrationOptions & { out?: URL; log?: (line: string) => void; error?: (line: string) => void } = {}): Promise<number> {
  const log = options.log ?? console.log;
  const error = options.error ?? console.error;
  assertPrereg();
  let record: CalibrationRecord;
  try {
    record = await buildCalibration(options);
  } catch (e) {
    if (!(e instanceof ZeroVarianceStop)) throw e;
    error(`stopped: ${e.message}`);
    error("nothing was written");
    return 1;
  }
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
