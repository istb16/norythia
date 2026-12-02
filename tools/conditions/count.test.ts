import { describe, expect, it } from "vitest";
import type { Model } from "../../src/core/data/schemas.ts";
import { missingCount, rapidCount, tally, type PublicParticipant, type PublicTrial } from "./count.ts";
import { calibrationParticipants, reportText, shippedConditions, validationParticipants } from "./report.ts";
import type { Subject } from "../norms/calibration.ts";
import type { Participant } from "../validation/dataset.ts";

const CONDITIONS: Model["conditions"] = {
  rapid: { seconds: 3, count: 4, of: 16 },
  unanswered: { count: 4, of: 16 },
  samePosition: { maxFalseFlag: 1e-6 },
};

const answered = (rt: string): PublicTrial => ({ rt, missing: false });
const blank: PublicTrial = { rt: "", missing: true };

/** `fast` answers under 3 s, `missing` unanswered, the rest at 5 s, `items` in all. */
function person(items: number, fast: number, missing: number, fixed: PublicParticipant["fixed"] = null): PublicParticipant {
  const trials = [
    ...Array.from({ length: fast }, () => answered("2.5")),
    ...Array.from({ length: missing }, () => blank),
    ...Array.from({ length: items - fast - missing }, () => answered("5.0")),
  ];
  return { trials, fixed };
}

describe("counting on the public data", () => {
  it("is fixed to the shipped constants", () => {
    expect(shippedConditions()).toEqual(CONDITIONS);
  });

  it("counts a recorded rt strictly under the limit, and missing trials", () => {
    const trials = [answered("2.999"), answered("3"), answered("3.0"), answered("0.1"), blank, { rt: "1.0", missing: true }];
    expect(rapidCount(trials, 3)).toBe(3);
    expect(missingCount(trials)).toBe(2);
  });

  it("applies the share rule beside the fixed count of 4", () => {
    // 24 items: share threshold 6; 12 items: 3; 16 items: 4 (the same as the fixed count).
    const long = [person(24, 5, 0), person(24, 6, 0), person(24, 4, 0), person(24, 0, 6), person(24, 6, 6)];
    const t = tally(long, 24, CONDITIONS);
    expect(t.thresholds).toEqual({ rapid: 6, unanswered: 6 });
    expect(t.people).toBe(5);
    expect(t.share).toEqual({ rapid: 2, unanswered: 2, either: 3 });
    expect(t.fixed).toEqual({ rapid: 4, unanswered: 2, either: 5 });

    const short = tally([person(12, 3, 0), person(12, 2, 2), person(12, 0, 3)], 12, CONDITIONS);
    expect(short.thresholds).toEqual({ rapid: 3, unanswered: 3 });
    expect(short.share).toEqual({ rapid: 1, unanswered: 1, either: 2 });
    expect(short.fixed).toEqual({ rapid: 0, unanswered: 0, either: 0 });

    const sixteen = tally([person(16, 4, 0), person(16, 3, 4), person(16, 3, 3)], 16, CONDITIONS);
    expect(sixteen.share).toEqual(sixteen.fixed);
    expect(sixteen.share).toEqual({ rapid: 1, unanswered: 1, either: 2 });
  });

  it("takes the authors' fixed-count flags as given", () => {
    const flagged = person(24, 0, 0, { rapid: true, unanswered: false });
    const t = tally([flagged], 24, CONDITIONS);
    expect(t.share).toEqual({ rapid: 0, unanswered: 0, either: 0 });
    expect(t.fixed).toEqual({ rapid: 1, unanswered: 0, either: 1 });
  });

  it("maps the dataset definitions of unanswered", () => {
    const subject = {
      subject: "s",
      age: 30,
      education: "High school",
      trials: [
        { itemId: 1, choice: "", accuracy: "0.0", rt: "", minimumResolution: "1" },
        { itemId: 2, choice: "3", accuracy: "", rt: "2.0", minimumResolution: "1" },
        { itemId: 3, choice: "3", accuracy: "1.0", rt: "2.0", minimumResolution: "1" },
      ],
    } satisfies Subject;
    expect(calibrationParticipants([subject])).toEqual([
      {
        trials: [
          { rt: "", missing: true },
          { rt: "2.0", missing: true },
          { rt: "2.0", missing: false },
        ],
        fixed: null,
      },
    ]);
    const participant = {
      subject: "p",
      sample: "shortform",
      reject: {
        incomplete: 0,
        infreq: 0,
        mars_load: 0,
        rpm_load: 0,
        mars_missing: 1,
        rpm_missing: 1,
        mars_rapid: 0,
        rpm_rapid: 0,
        reject: 1,
      },
      age: 30,
      education: "High school",
      mars: [
        { trial: 1, form: "1", itemId: 1, template: 1, distractor: "md", accuracy: "", rt: "", allLoaded: "1" },
        { trial: 2, form: "1", itemId: 2, template: 2, distractor: "pd", accuracy: "1", rt: "1.5", allLoaded: "1" },
      ],
      rpm: [],
    } satisfies Participant;
    expect(validationParticipants([participant])).toEqual([
      {
        trials: [
          { rt: "", missing: true },
          { rt: "1.5", missing: false },
        ],
        fixed: { rapid: false, unanswered: true },
      },
    ]);
  });

  it("prints one row per dataset", () => {
    const t = tally([person(16, 4, 0)], 16, CONDITIONS);
    const text = reportText({ calibration: t, validation: { shortform: t, longform: t } }, CONDITIONS);
    expect(text.split("\n").filter((l) => l.startsWith("| ds-"))).toHaveLength(3);
    expect(text).toContain("| ds-004（較正、16 問） | 1 | 16 | 4 / 4 | 1 | 0 | 1 | 1 | 0 | 1 |");
  });
});
