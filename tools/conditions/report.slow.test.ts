import { describe, expect, it } from "vitest";
import { analyseConditions } from "./report.ts";

// The counts recorded in docs/reference/research-notes.md, 「実施条件の規則（#16）」,
// over the full committed ds-004 and ds-007 files. The rule was fixed (c1ba285)
// before these were counted; they are reported, not used to tune it.

describe("conditions report on the public data", () => {
  it("reproduces the recorded counts", () => {
    const r = analyseConditions();
    expect(r.calibration).toEqual({
      people: 1584,
      items: 16,
      thresholds: { rapid: 4, unanswered: 4 },
      share: { rapid: 70, unanswered: 8, either: 77 },
      fixed: { rapid: 70, unanswered: 8, either: 77 },
    });
    expect(r.validation.shortform).toEqual({
      people: 347,
      items: 12,
      thresholds: { rapid: 3, unanswered: 3 },
      share: { rapid: 9, unanswered: 2, either: 11 },
      fixed: { rapid: 3, unanswered: 1, either: 4 },
    });
    expect(r.validation.longform).toEqual({
      people: 360,
      items: 24,
      thresholds: { rapid: 6, unanswered: 6 },
      share: { rapid: 9, unanswered: 0, either: 9 },
      fixed: { rapid: 21, unanswered: 1, either: 22 },
    });
  });
});
