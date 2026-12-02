// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { computeResult, type OutsideClaim, type SessionMode } from "../core/session/engine.ts";
import {
  MIXED,
  finishedSession,
  rapidSession,
  retakeSession,
  samePositionSession,
  shippedData,
  timedOutSession,
  unansweredSession,
} from "./testing.tsx";

const data = shippedData();
const MODES: readonly SessionMode[] = ["short", "standard"];
const CLEAN: OutsideClaim = {
  extended: false,
  timedOut: false,
  rapid: false,
  unanswered: false,
  samePosition: false,
  retake: false,
};

beforeEach(() => {
  localStorage.clear();
});

describe("session fixtures", () => {
  it("finishedSession gives a result inside the claim, by default and with MIXED", () => {
    for (const mode of MODES) {
      for (const [label, correct] of [
        ["default", undefined],
        ["MIXED", MIXED],
      ] as const) {
        const result = computeResult(finishedSession(data, 12345, mode, correct), data);
        expect(result.outsideClaim, `${mode} ${label}`).toEqual(CLEAN);
      }
    }
  });

  it("timedOutSession sets only the timeout flag", () => {
    for (const mode of MODES) {
      expect(computeResult(timedOutSession(data, 12345, mode), data).outsideClaim, mode).toEqual({
        ...CLEAN,
        timedOut: true,
      });
    }
  });

  it("each single-flag helper sets only its own flag", () => {
    const cases = [
      [rapidSession, { rapid: true }],
      [unansweredSession, { timedOut: true, unanswered: true }],
      [samePositionSession, { samePosition: true }],
      [retakeSession, { retake: true }],
    ] as const;
    for (const mode of MODES) {
      for (const [make, flags] of cases) {
        expect(computeResult(make(data, 12345, mode), data).outsideClaim, `${mode} ${make.name}`).toEqual({
          ...CLEAN,
          ...flags,
        });
      }
    }
  });
});
