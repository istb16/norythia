// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  finishedSession,
  rapidSession,
  retakeSession,
  samePositionSession,
  shippedData,
  SITTING_CASES,
  timedOutSession,
  unansweredSession,
} from "../../screens/testing.tsx";
import { TESTS } from "../../battery/registry.ts";
import type { BaseSession } from "../battery/types.ts";
import { MATRIX_CORE } from "../session/definition.ts";
import { buildDocument, DOCUMENT_FIELDS, extrasDue, invalidFields, isExcluded, type TakenTest } from "./document.ts";
import { newContribution, type Contribution } from "./record.ts";

const NOW = Date.UTC(2026, 11, 31, 23, 59);
const data = shippedData();

function taken(id: string): TakenTest {
  const options = SITTING_CASES.find((c) => c.id === id)?.finished(NOW);
  const core = TESTS.find((test) => test.core.id === id)?.core;
  const session = options?.others?.find((slot) => slot.core.id === id)?.initialSession;
  if (!core || !session) throw new Error(id);
  return { core, session };
}

const LATER = ["symmetry-span", "mental-rotation", "symbol-coding", "vocabulary"];
const contribution: Contribution = {
  ...newContribution(1),
  about: { age: "70+", sex: "other", education: "school" },
  extra: {
    candidateVersion: "2026.12.26-1",
    itemIds: ["t101-md", "t102-pd", "t103-md", "t104-md", "t105-md", "t106-md", "t107-md", "t108-md"],
    answers: [
      { optionIndex: 3, rtMs: 1234.6 },
      { optionIndex: null, rtMs: 30_000 },
    ],
    elapsedMs: 5,
  },
};

function document(others: readonly TakenTest[] = LATER.map(taken), own: Contribution = contribution) {
  const session = timedOutSession(data, 7, "short");
  return buildDocument({ contribution: own, matrix: { core: MATRIX_CORE, session }, others, language: "ja", device: "phone", now: NOW });
}

describe("the contributed document (#11)", () => {
  it("holds the items, answers and times of every task in the store's shape", () => {
    const sent = document();
    expect(invalidFields(sent)).toEqual([]);
    expect(Object.keys(sent).sort()).toEqual(Object.keys(DOCUMENT_FIELDS).sort());
    expect(sent).toMatchObject({ month: "2026-12", language: "ja", device: "phone", age: "70+", sex: "other", education: "school" });
    expect(sent.matrix.split("|")[3]?.split(";")).toHaveLength(24);
    expect(sent.matrix).toMatch(/^short\|[^|]+\|7\|t\d+-(md|pd):x:30000;t/);
    expect(sent.extra).toBe("2026.12.26-1|t101-md:3:1235;t102-pd:x:30000");
    for (const field of ["symmetry_span", "mental_rotation", "symbol_coding", "vocabulary"] as const) {
      expect(sent[field].length, field).toBeGreaterThan(20);
    }
  });

  it("carries no time of day: no number in it is near the time it was taken", () => {
    for (const number of JSON.stringify(document()).match(/\d{9,}/g) ?? []) {
      expect(Math.abs(Number(number) - NOW)).toBeGreaterThan(366 * 86_400_000);
    }
  });

  it("is still accepted with the figural task alone, no extra answers and no words about the person", () => {
    const sent = document([], { ...contribution, about: null, extra: null });
    expect(invalidFields(sent)).toEqual([]);
    expect(sent).toMatchObject({ age: "na", sex: "na", education: "na", extra: "", vocabulary: "" });
  });

  it("leaves out another task that was a retake", () => {
    const [first] = LATER.map(taken) as [TakenTest];
    const retake: TakenTest = { ...first, session: { ...first.session, retake: true } as BaseSession };
    expect(document([retake]).symmetry_span).toBe("");
  });
});

describe("who is left out, by rules fixed beforehand", () => {
  it("many fast answers, many unanswered, one position again and again, and a retake; not a single timeout", () => {
    for (const session of [rapidSession, unansweredSession, samePositionSession, retakeSession]) {
      expect(isExcluded(session(data, 7, "short"), data), session.name).toBe(true);
    }
    expect(isExcluded(finishedSession(data, 7, "short"), data)).toBe(false);
    expect(isExcluded(timedOutSession(data, 7, "short"), data)).toBe(false);
  });

  it("the extra items follow only a finished figural task whose answers will be sent, once", () => {
    const session = finishedSession(data, 7, "short");
    const open = { ...contribution, extraDone: false };
    expect(extrasDue(open, session, data)).toBe(true);
    expect(extrasDue(null, session, data)).toBe(false);
    expect(extrasDue({ ...open, extraDone: true }, session, data)).toBe(false);
    expect(extrasDue({ ...open, state: "sent" }, session, data)).toBe(false);
    expect(extrasDue(open, rapidSession(data, 7, "short"), data)).toBe(false);
  });
});
