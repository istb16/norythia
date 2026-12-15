import { readFileSync, writeFileSync } from "node:fs";
import { codeHash } from "./extract.ts";
import { loadDataset } from "./dataset.ts";
import { fitEm, makeProblem, passesH2 } from "./estimate.ts";
import { toJson, toResponses } from "./estimates.ts";
import { assertPrereg, preregCommit } from "./prereg-check.ts";
import { CALIBRATION, SEEDS } from "./rule.ts";
import { powerMisfit, runTasks, type CalReply, type Setup, type Task } from "./tasks.ts";

/**
 * `npm run sim:vocabulary:calibration` (#13): the check of the fit bootstrap
 * itself. From the model fitted to ds-012 (refitted here at full precision),
 * `CALIBRATION.DATASETS` datasets judged with `CALIBRATION.REFITS` refits
 * each; the share with p < `CALIBRATION.ALPHA` must be at most
 * `CALIBRATION.MAX_REJECT_SHARE` for A1 and A2. For each power design,
 * `CALIBRATION.POWER_DATASETS` datasets; the matching condition must reject
 * at least `CALIBRATION.POWER_MIN_SHARE` of them. A dataset whose own fit
 * failed has no p and counts as not rejected. Run by hand; writes
 * `calibration-record.json` with the hash of the code it ran.
 */

export const RECORD_URL = new URL("./calibration-record.json", import.meta.url);
export const CODE_URL = new URL("./calibration.ts", import.meta.url);

function summarise(replies: readonly CalReply[]) {
  const share = (key: "pA1" | "pA2") => replies.filter((r) => r[key] !== null && (r[key] as number) < CALIBRATION.ALPHA).length / replies.length;
  return {
    datasets: replies.length,
    failedDatasets: replies.filter((r) => r.failure !== null).length,
    rejectA1: Number(share("pA1").toFixed(4)),
    rejectA2: Number(share("pA2").toFixed(4)),
    failedRefitShare: Number((replies.reduce((s, r) => s + r.refits.failed, 0) / replies.reduce((s, r) => s + (r.failure === null ? r.refits.total : 0), 0)).toFixed(4)),
  };
}

export async function runCalibration(options: { workers?: number; onProgress?: (done: number, total: number) => void } = {}): Promise<number> {
  assertPrereg();
  const data = toResponses(loadDataset());
  const fit = fitEm(makeProblem(data));
  if (!passesH2(fit)) throw new Error("the fit of ds-012 fails H2");
  const setup: Setup = { n: data.n, J: data.J, x: Array.from(data.x), group: Array.from(data.group), params: Array.from(fit.params), logLik: [], refits: CALIBRATION.REFITS };
  const tasks: Task[] = [];
  for (let r = 0; r < CALIBRATION.DATASETS; r++) tasks.push({ id: tasks.length, kind: "cal", salt: `${SEEDS.CALIBRATION}${r}`, misfit: { kind: "none" } });
  for (const design of CALIBRATION.POWER_DESIGNS) {
    for (let r = 0; r < CALIBRATION.POWER_DATASETS; r++) tasks.push({ id: tasks.length, kind: "cal", salt: `${SEEDS.POWER}${design}:${r}`, misfit: powerMisfit(design) });
  }
  const replies = (await runTasks(setup, tasks, options.workers, (done) => options.onProgress?.(done, tasks.length))) as CalReply[];
  const calibration = summarise(replies.slice(0, CALIBRATION.DATASETS));
  const power = Object.fromEntries(
    CALIBRATION.POWER_DESIGNS.map((design, k) => {
      const part = replies.slice(CALIBRATION.DATASETS + k * CALIBRATION.POWER_DATASETS, CALIBRATION.DATASETS + (k + 1) * CALIBRATION.POWER_DATASETS);
      const s = summarise(part);
      const reject = design === "A1" ? s.rejectA1 : s.rejectA2;
      return [design, { ...s, passed: reject >= CALIBRATION.POWER_MIN_SHARE }];
    }),
  );
  const record = {
    prereg: { commit: preregCommit() },
    codeHash: codeHash(CODE_URL),
    calibration: { ...calibration, maxRejectShare: CALIBRATION.MAX_REJECT_SHARE, passedA1: calibration.rejectA1 <= CALIBRATION.MAX_REJECT_SHARE, passedA2: calibration.rejectA2 <= CALIBRATION.MAX_REJECT_SHARE },
    power,
  };
  writeFileSync(RECORD_URL, toJson(record));
  console.log(toJson(record));
  return 0;
}

export function readCalibrationRecord(): { codeHash: string } {
  return JSON.parse(readFileSync(RECORD_URL, "utf8")) as { codeHash: string };
}
