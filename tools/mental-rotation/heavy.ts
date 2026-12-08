import { createHash } from "node:crypto";
import { availableParallelism } from "node:os";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { toJson } from "../items/generate.ts";
import { buildCalibration, CALIBRATION_CODE_FILES, calibrationSetup, rejectShare, type ShareRow } from "./calibration.ts";
import { HardStop } from "./dataset.ts";
import { buildEstimates, compareEstimates, estimateInputsHash, finishEstimates, readEstimates, ESTIMATES_URL, type Estimates } from "./estimates.ts";
import { assertPrereg, preregCommit } from "./prereg-check.ts";
import { CALIBRATION, SEEDS } from "./rule.ts";
import { powerMisfit, runTasks, type CalReply, type Setup, type Task } from "./tasks.ts";

/**
 * `npm run sim:mental-rotation:heavy` (#13): the three checks of the mental
 * rotation estimate that are too long for CI, run by hand (the owner's
 * decision of 2026-12-08). Like `calibration-record.json`, the result is
 * written with a hash of the code that computed it, and `heavy-record.test.ts`
 * (npm test) checks the record against the current files.
 *   estimate:   the full `gen:mental-rotation:estimate -- --check`: every fit,
 *               restart and bootstrap recomputed and compared with the
 *               committed `estimates.json` under the pre-registered tolerances.
 *   fixedSeed:  one dataset of each misfitting design (salt `SEEDS.POWER` +
 *               design + ":0"), 838 persons, `CALIBRATION.REFITS` refits; the
 *               matching condition must give p < `CALIBRATION.ALPHA`.
 *   smallPower: `CALIBRATION.SMALL_POWER_DATASETS` datasets of each design
 *               with `CALIBRATION.SMALL_POWER_REFITS` refits; the matching
 *               condition must reject in at least `CALIBRATION.POWER_MIN_SHARE`.
 * The lock is checked before anything is computed. A failing check is
 * recorded and the command exits with 1.
 */

export const HEAVY_RECORD_URL = new URL("./heavy-record.json", import.meta.url);

/**
 * The code the heavy checks run: this file, the calibration's code
 * (`CALIBRATION_CODE_FILES`), and the parts of the estimate the calibration
 * does not run (the norm group, its marginal fit and the figure margin).
 * `rule.ts`, `acceptance.ts` and the data are in `estimateInputsHash`.
 */
export const HEAVY_CODE_FILES: readonly URL[] = Object.freeze([
  new URL("./heavy.ts", import.meta.url),
  ...CALIBRATION_CODE_FILES,
  ...["./norms.ts", "./figure-margin.ts", "../norms/latent.ts"].map((path) => new URL(path, import.meta.url)),
]);

const sha = (text: string) => createHash("sha256").update(text, "utf8").digest("hex");

/** SHA-256 over the files of `HEAVY_CODE_FILES`, each with LF line ends, in that order. */
export function heavyCodeHash(files: readonly URL[] = HEAVY_CODE_FILES): string {
  const root = new URL("../../", import.meta.url).href;
  return sha(JSON.stringify(["mental-rotation-heavy-code-v1", ...files.map((url) => [url.href.slice(root.length), sha(readFileSync(url, "utf8").replace(/\r\n/g, "\n"))])]));
}

const round4 = (x: number) => Math.round(x * 1e4) / 1e4;
const seconds = (started: number) => Math.round((performance.now() - started) / 100) / 10;

export interface EstimateCheck {
  pass: boolean;
  /** The hard stop that ended the recomputation, or null. */
  stopped: string | null;
  /** SHA-256 (LF line ends) of the committed `estimates.json` the run compared with. */
  committedSha256: string;
  /** Number of differences from the committed record, and the first 50. */
  differences: number;
  drift: string[];
  /** Recomputed values the test compares with `estimates.json`. */
  values: { fitValue: number; A1: number; A2: number; normMean: number; normSd: number } | null;
  seconds: number;
}

export interface FixedSeedRow {
  salt: string;
  failure: CalReply["failure"];
  /** p of the matching condition (rounded to 4 decimals), null when the dataset's own fit failed. */
  p: number | null;
  /** p of the other condition. */
  other: number | null;
  refits: { total: number; failed: number };
  pass: boolean;
}

export interface FixedSeedCheck {
  pass: boolean;
  refits: number;
  A1: FixedSeedRow;
  A2: FixedSeedRow;
  seconds: number;
}

export interface SmallPowerRow {
  failedFits: number;
  zeroVariance: number;
  matching: ShareRow & { bound: number; pass: boolean };
  p: { A1: (number | null)[]; A2: (number | null)[] };
}

export interface SmallPowerCheck {
  pass: boolean;
  datasets: number;
  refits: number;
  A1: SmallPowerRow;
  A2: SmallPowerRow;
  seconds: number;
}

export interface HeavyRecord {
  prereg: { commit: string };
  estimatesInputsHash: string;
  /** `heavyCodeHash()` of the code that computed the record. */
  codeHash: string;
  seed: number;
  checks: { estimate: EstimateCheck; fixedSeed: FixedSeedCheck; smallPower: SmallPowerCheck };
  pass: boolean;
  workers: number;
  seconds: number;
}

type Design = "A1" | "A2";
const DESIGNS = CALIBRATION.POWER_DESIGNS as readonly Design[];

/** SHA-256 of a committed record file with LF line ends. */
export function fileSha256(url: URL): string {
  return sha(readFileSync(url, "utf8").replace(/\r\n/g, "\n"));
}

/** The full recomputation `estimate --check` runs. */
const recompute = async (workers: number): Promise<Estimates> => finishEstimates(await buildEstimates({ workers }));

/** The recomputed estimate against the committed record (`estimate --check`). */
export async function estimateCheck(workers: number, committed: URL = ESTIMATES_URL, compute: (workers: number) => Promise<Estimates> = recompute): Promise<EstimateCheck> {
  const started = performance.now();
  const committedSha256 = fileSha256(committed);
  let estimates: Estimates;
  try {
    estimates = await compute(workers);
  } catch (e) {
    if (!(e instanceof HardStop)) throw e;
    return { pass: false, stopped: e.message, committedSha256, differences: 0, drift: [], values: null, seconds: seconds(started) };
  }
  const drift = compareEstimates(readEstimates(committed), estimates);
  return {
    pass: drift.length === 0,
    stopped: null,
    committedSha256,
    differences: drift.length,
    drift: drift.slice(0, 50),
    values: {
      fitValue: estimates.fit.value,
      A1: estimates.conditions.A1.value,
      A2: estimates.conditions.A2.value,
      normMean: estimates.norm.mean,
      normSd: estimates.norm.sd,
    },
    seconds: seconds(started),
  };
}

/** The fixed-seed tasks: dataset 0 of each power design. */
export function fixedSeedTasks(): Task[] {
  return DESIGNS.map((design, id) => ({ id, kind: "cal", salt: `${SEEDS.POWER}${design}:0`, misfit: powerMisfit(design) }));
}

/** The fixed-seed rows from the replies of `fixedSeedTasks()`, in that order. */
export function fixedSeedRows(replies: readonly CalReply[]): Record<Design, FixedSeedRow> {
  const tasks = fixedSeedTasks();
  return Object.fromEntries(
    DESIGNS.map((design, i) => {
      const r = replies[i] as CalReply;
      const other: Design = design === "A1" ? "A2" : "A1";
      const p = r[`p${design}`];
      const q = r[`p${other}`];
      const salt = (tasks[i] as Extract<Task, { kind: "cal" }>).salt;
      return [design, { salt, failure: r.failure, p: p === null ? null : round4(p), other: q === null ? null : round4(q), refits: r.refits, pass: r.failure === null && p !== null && p < CALIBRATION.ALPHA }];
    }),
  ) as Record<Design, FixedSeedRow>;
}

export async function fixedSeedCheck(setup: Setup, workers: number, refits: number = CALIBRATION.REFITS): Promise<FixedSeedCheck> {
  const started = performance.now();
  const replies = (await runTasks({ ...setup, refits }, fixedSeedTasks(), workers)) as CalReply[];
  const rows = fixedSeedRows(replies);
  return { pass: rows.A1.pass && rows.A2.pass, refits, ...rows, seconds: seconds(started) };
}

export async function smallPowerCheck(
  setup: Setup,
  workers: number,
  sizes: { datasets: number; refits: number } = { datasets: CALIBRATION.SMALL_POWER_DATASETS, refits: CALIBRATION.SMALL_POWER_REFITS },
): Promise<SmallPowerCheck> {
  const started = performance.now();
  const record = await buildCalibration({ setup: { ...setup, refits: sizes.refits }, workers, datasets: 0, powerDatasets: sizes.datasets, refits: sizes.refits });
  const rows = Object.fromEntries(
    DESIGNS.map((design) => {
      const p = record.power[design];
      // The share as the calibration computes it: a dataset without variance is a non-rejection.
      const matching = rejectShare(p.p[design], p.zeroVariance);
      return [design, { failedFits: p.failedFits, zeroVariance: p.zeroVariance, matching: { ...matching, bound: CALIBRATION.POWER_MIN_SHARE, pass: matching.share >= CALIBRATION.POWER_MIN_SHARE }, p: p.p }];
    }),
  ) as Record<Design, SmallPowerRow>;
  return { pass: rows.A1.matching.pass && rows.A2.matching.pass, datasets: sizes.datasets, refits: sizes.refits, ...rows, seconds: seconds(started) };
}

/** The steps of the record, replaceable for the tests. */
export interface HeavyChecks {
  setup: () => Setup;
  estimate: (workers: number) => Promise<EstimateCheck>;
  fixedSeed: (setup: Setup, workers: number) => Promise<FixedSeedCheck>;
  smallPower: (setup: Setup, workers: number) => Promise<SmallPowerCheck>;
}

const DEFAULT_CHECKS: HeavyChecks = {
  setup: () => calibrationSetup(CALIBRATION.REFITS),
  estimate: (workers) => estimateCheck(workers),
  fixedSeed: (setup, workers) => fixedSeedCheck(setup, workers),
  smallPower: (setup, workers) => smallPowerCheck(setup, workers),
};

/**
 * Runs the three checks: the estimate first on every worker, then the
 * fixed-seed pair (two workers) next to the small power check (the rest).
 * With no more workers than the pair needs, the two run one after the other
 * on all of them, so no more than `workers` threads run at once.
 */
export async function buildHeavy(workers: number = availableParallelism(), checks: HeavyChecks = DEFAULT_CHECKS, onProgress: (stage: string) => void = () => {}): Promise<HeavyRecord> {
  const started = performance.now();
  onProgress("estimate --check");
  const estimate = await checks.estimate(workers);
  onProgress("fixed-seed pair and small power check");
  const setup = checks.setup();
  let fixedSeed: FixedSeedCheck;
  let smallPower: SmallPowerCheck;
  if (workers > DESIGNS.length) {
    [fixedSeed, smallPower] = await Promise.all([checks.fixedSeed(setup, DESIGNS.length), checks.smallPower(setup, workers - DESIGNS.length)]);
  } else {
    fixedSeed = await checks.fixedSeed(setup, workers);
    smallPower = await checks.smallPower(setup, workers);
  }
  return {
    prereg: { commit: preregCommit() },
    estimatesInputsHash: estimateInputsHash(),
    codeHash: heavyCodeHash(),
    seed: SEEDS.SEED,
    checks: { estimate, fixedSeed, smallPower },
    pass: estimate.pass && fixedSeed.pass && smallPower.pass,
    workers,
    seconds: seconds(started),
  };
}

export interface HeavyOptions {
  workers?: number;
  out?: URL;
  checks?: HeavyChecks;
  log?: (line: string) => void;
  error?: (line: string) => void;
}

/** The CLI's steps; returns the exit code (1 when a check fails; the record is written either way). */
export async function runHeavy(options: HeavyOptions = {}): Promise<number> {
  const log = options.log ?? console.log;
  const error = options.error ?? console.error;
  assertPrereg();
  const record = await buildHeavy(options.workers ?? availableParallelism(), options.checks ?? DEFAULT_CHECKS, (stage) => log(`… ${stage}`));
  const out = options.out ?? HEAVY_RECORD_URL;
  writeFileSync(out, toJson(record));
  const { estimate, fixedSeed, smallPower } = record.checks;
  const verdict = (pass: boolean) => (pass ? "pass" : "fail");
  log(`estimate --check: ${estimate.stopped ? `hard stop ${estimate.stopped}` : `${estimate.differences} differences`} (${estimate.seconds} s) → ${verdict(estimate.pass)}`);
  for (const design of DESIGNS) {
    const r = fixedSeed[design];
    log(`fixed seed ${design}: ${r.failure ?? `p ${r.p}`} with ${fixedSeed.refits} refits → ${verdict(r.pass)}`);
  }
  for (const design of DESIGNS) {
    const m = smallPower[design].matching;
    log(`small power ${design}: ${m.rejects}/${m.datasets} = ${m.share.toFixed(3)} (min ${m.bound}) → ${verdict(m.pass)}`);
  }
  log(`${record.seconds} s with ${record.workers} worker(s); wrote ${fileURLToPath(out)}`);
  if (!record.pass) {
    for (const line of estimate.drift) error(line);
    error("a heavy check failed; see the record");
    return 1;
  }
  return 0;
}
