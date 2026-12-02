import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import * as v from "valibot";
import { ModelSchema, type Model } from "../../src/core/data/schemas.ts";
import { readCalibration, TRIALS_PER_SUBJECT, type Subject } from "../norms/calibration.ts";
import { readSample, type Participant } from "../validation/dataset.ts";
import { MARS_TRIALS, SAMPLES, type Sample } from "../validation/schema.ts";
import { tally, type PublicParticipant, type Tally } from "./count.ts";

// Usage: npm run report:conditions
// Applies the answering-pattern rules (#16) to the public data and prints the
// table of docs/reference/research-notes.md, 「実施条件の規則（#16）」. A report
// only: whatever it prints, the rule stays as fixed beforehand.

const MODEL_FILE = new URL("../../public/data/model.v1.json", import.meta.url);

export function shippedConditions(): Model["conditions"] {
  return v.parse(ModelSchema, JSON.parse(readFileSync(MODEL_FILE, "utf8"))).conditions;
}

/** ds-004: unanswered is an empty `choice` or `accuracy` (#26 step 1); the fixed count equals the share rule at 16. */
export function calibrationParticipants(subjects: readonly Subject[] = readCalibration()): PublicParticipant[] {
  return subjects.map((s) => ({
    trials: s.trials.map((t) => ({ rt: t.rt, missing: t.choice === "" || t.accuracy === "" })),
    fixed: null,
  }));
}

/** ds-007: unanswered is an empty `accuracy` (as `mars_missing`); the fixed count is the authors' columns. */
export function validationParticipants(participants: readonly Participant[]): PublicParticipant[] {
  return participants.map((p) => ({
    trials: p.mars.map((t) => ({ rt: t.rt, missing: t.accuracy === "" })),
    fixed: { rapid: p.reject.mars_rapid !== 0, unanswered: p.reject.mars_missing !== 0 },
  }));
}

export interface ConditionsReport {
  readonly calibration: Tally;
  readonly validation: Readonly<Record<Sample, Tally>>;
}

export function analyseConditions(conditions: Model["conditions"] = shippedConditions()): ConditionsReport {
  const validation = Object.fromEntries(
    SAMPLES.map((sample) => [sample, tally(validationParticipants(readSample(sample)), MARS_TRIALS[sample], conditions)]),
  ) as Record<Sample, Tally>;
  return { calibration: tally(calibrationParticipants(), TRIALS_PER_SUBJECT, conditions), validation };
}

const NAME = {
  calibration: "ds-004（較正、16 問）",
  shortform: "ds-007 標本 1（12 問）",
  longform: "ds-007 標本 2（24 問）",
} as const;

function row(cells: readonly (string | number)[]): string {
  return `| ${cells.join(" | ")} |`;
}

export function reportText(r: ConditionsReport, conditions: Model["conditions"] = shippedConditions()): string {
  const lines = [
    "# 実施条件の規則の公開データでの集計（#16）",
    "",
    `定数: rapid ${conditions.rapid.seconds} 秒、${conditions.rapid.count}/${conditions.rapid.of}、unanswered ${conditions.unanswered.count}/${conditions.unanswered.of}。対象は除外の前の全員。`,
    "",
    row(["データ", "人数", "問題数", "割合の規則のしきい値（速い / 欠け）", "割合: 速い", "割合: 欠け", "割合: どちらか", "数（4）: 速い", "数（4）: 欠け", "数（4）: どちらか"]),
    row(Array.from({ length: 10 }, () => "---")),
  ];
  const entries: [keyof typeof NAME, Tally][] = [
    ["calibration", r.calibration],
    ...SAMPLES.map((s): [keyof typeof NAME, Tally] => [s, r.validation[s]]),
  ];
  for (const [key, t] of entries) {
    lines.push(
      row([
        NAME[key],
        t.people,
        t.items,
        `${t.thresholds.rapid} / ${t.thresholds.unanswered}`,
        t.share.rapid,
        t.share.unanswered,
        t.share.either,
        t.fixed.rapid,
        t.fixed.unanswered,
        t.fixed.either,
      ]),
    );
  }
  return lines.join("\n");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  console.log(reportText(analyseConditions()));
}
