import { describe, expect, it } from "vitest";
import { accuracyFlag, interruptedFlag, isOutsideClaim, mrotNotes } from "./conditions.ts";

describe("accuracyFlag", () => {
  it("does not fire at a share equal to min, and fires just below it", () => {
    expect(accuracyFlag(1, 2, 0.5).fires).toBe(false);
    expect(accuracyFlag(49, 100, 0.5).fires).toBe(true);
    expect(accuracyFlag(51, 100, 0.5).fires).toBe(false);
  });

  it("fires when no selection was made, and keeps its inputs", () => {
    expect(accuracyFlag(0, 0, 0.5)).toEqual({ correct: 0, total: 0, min: 0.5, fires: true });
  });
});

describe("interruptedFlag", () => {
  it("does not fire with no counts", () => {
    expect(interruptedFlag(0, 0, 0).fires).toBe(false);
  });

  it("fires from each count alone", () => {
    expect(interruptedFlag(1, 0, 0).fires).toBe(true);
    expect(interruptedFlag(0, 1, 0).fires).toBe(true);
    expect(interruptedFlag(0, 0, 1).fires).toBe(true);
  });
});

describe("mrotNotes", () => {
  const ok = { accuracy: accuracyFlag(1, 1, 0.5), interrupted: interruptedFlag(0, 0, 0), retake: false };
  const bad = { accuracy: accuracyFlag(0, 1, 0.5), interrupted: interruptedFlag(1, 0, 0), retake: true };

  it("lists the notes in order: accuracy, interrupted, retake", () => {
    expect(mrotNotes(bad)).toEqual(["accuracy", "interrupted", "retake"]);
    expect(mrotNotes(ok)).toEqual([]);
    expect(mrotNotes({ ...ok, retake: true, interrupted: bad.interrupted })).toEqual(["interrupted", "retake"]);
    expect(mrotNotes({ ...bad, interrupted: ok.interrupted })).toEqual(["accuracy", "retake"]);
  });

  it("is outside the claim when any note shows", () => {
    expect(isOutsideClaim(ok)).toBe(false);
    expect(isOutsideClaim({ ...ok, retake: true })).toBe(true);
    expect(isOutsideClaim({ ...ok, interrupted: bad.interrupted })).toBe(true);
  });
});
