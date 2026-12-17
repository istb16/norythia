import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RESULT_TTL_MS, SESSION_TTL_MS } from "../../config.ts";
import {
  MAX_STORED_RUN_LENGTH,
  RUN_KEY,
  inRun,
  keptByRun,
  loadRun,
  newRun,
  nextInRun,
  parseRun,
  planIds,
  planOf,
  planTakes,
  RUN_PATHS,
  readRun,
  runExpired,
  saveRun,
  stepOf,
  withBegun,
  type Run,
} from "./run.ts";
import type { BaseSession } from "./types.ts";

const NOW = Date.UTC(2026, 11, 17, 12);

function session(seed: number, status: BaseSession["status"], dataVersion = "d1"): BaseSession {
  return { schemaVersion: 1, dataVersion, seed, consent: true, status, updatedAt: NOW, retake: false, completedDay: null };
}

let values: Map<string, string>;
beforeEach(() => {
  values = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => values.get(k) ?? null,
    setItem: (k: string, v: string) => void values.set(k, v),
    removeItem: (k: string) => void values.delete(k),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("run record", () => {
  it("round-trips through storage under norythia.run.v1", () => {
    const run = withBegun(newRun(NOW), "matrix", session(7, "in-progress"), NOW + 1);
    expect(saveRun(run)).toBe(true);
    expect(values.has(RUN_KEY)).toBe(true);
    expect(RUN_KEY).toBe("norythia.run.v1");
    expect(readRun()).toEqual(run);
  });

  it("rejects malformed, oversized and extra-field records", () => {
    const valid = JSON.stringify(newRun(NOW));
    expect(parseRun(valid)).not.toBeNull();
    expect(parseRun("{oops")).toBeNull();
    expect(parseRun(valid + " ".repeat(MAX_STORED_RUN_LENGTH))).toBeNull();
    expect(parseRun(JSON.stringify({ ...newRun(NOW), answers: [1] }))).toBeNull();
    expect(parseRun(JSON.stringify({ ...newRun(NOW), tests: { "Bad Id": { seed: 1, dataVersion: "d" } } }))).toBeNull();
    expect(parseRun(JSON.stringify({ ...newRun(NOW), tests: { m: { seed: -1, dataVersion: "d" } } }))).toBeNull();
  });

  it("ends 24 hours after it last moved, or 1 hour after its last test finished", () => {
    const open = newRun(NOW);
    expect(runExpired(open, NOW + SESSION_TTL_MS - 1)).toBe(false);
    expect(runExpired(open, NOW + SESSION_TTL_MS)).toBe(true);
    const done: Run = { ...open, finishedAt: NOW };
    expect(runExpired(done, NOW + RESULT_TTL_MS - 1)).toBe(false);
    expect(runExpired(done, NOW + RESULT_TTL_MS)).toBe(true);
    expect(runExpired({ ...open, updatedAt: NOW + 1 }, NOW)).toBe(true);
  });

  it("loadRun removes an ended or malformed record", () => {
    saveRun(newRun(NOW - SESSION_TTL_MS));
    expect(loadRun(NOW)).toBeNull();
    expect(values.has(RUN_KEY)).toBe(false);
    values.set(RUN_KEY, "{oops");
    expect(loadRun(NOW)).toBeNull();
    expect(values.has(RUN_KEY)).toBe(false);
  });
});

describe("membership", () => {
  const run = withBegun(newRun(NOW), "matrix", session(7, "in-progress"), NOW);

  it("names the session by seed and data version", () => {
    expect(inRun(run, "matrix", session(7, "finished"))).toBe(true);
    expect(inRun(run, "matrix", session(8, "finished"))).toBe(false);
    expect(inRun(run, "matrix", session(7, "finished", "d2"))).toBe(false);
    expect(inRun(run, "vocabulary", session(7, "finished"))).toBe(false);
    expect(inRun(run, "constructor", session(7, "finished"))).toBe(false);
  });

  it("keeps only the run's own session while the run has not ended", () => {
    expect(keptByRun(run, "matrix", session(7, "finished"), NOW + RESULT_TTL_MS * 5)).toBe(true);
    expect(keptByRun(run, "matrix", session(8, "finished"), NOW)).toBe(false);
    expect(keptByRun(run, "matrix", session(7, "finished"), NOW + SESSION_TTL_MS)).toBe(false);
    expect(keptByRun(null, "matrix", session(7, "finished"), NOW)).toBe(false);
    expect(keptByRun(run, "matrix", {}, NOW)).toBe(false);
  });

  it("beginning a test again replaces its seed and opens a finished run", () => {
    const finished: Run = { ...run, finishedAt: NOW };
    const again = withBegun(finished, "matrix", session(9, "in-progress"), NOW + 5);
    expect(again.finishedAt).toBeNull();
    expect(again.updatedAt).toBe(NOW + 5);
    expect(again.tests.matrix).toEqual({ seed: 9, dataVersion: "d1" });
  });

  it("steps and the next test follow the registry order", () => {
    const two = withBegun(run, "vocabulary", session(3, "in-progress"), NOW);
    const tests = [
      { id: "matrix", session: session(7, "finished") },
      { id: "symmetry-span", session: session(5, "finished") },
      { id: "vocabulary", session: session(3, "in-progress") },
    ];
    expect(tests.map((t) => stepOf(two, t.id, t.session))).toEqual(["finished", "todo", "in-progress"]);
    expect(stepOf(two, "matrix", null)).toBe("todo");
    expect(nextInRun(two, tests)).toBe("symmetry-span");
    const all = withBegun(two, "symmetry-span", session(5, "in-progress"), NOW);
    expect(nextInRun(all, tests.map((t) => ({ ...t, session: { ...t.session, status: "finished" as const } })))).toBeNull();
  });
});

describe("plans (#18)", () => {
  it("a combined run stores its plan; a run of every test stores none", () => {
    expect(newRun(1)).not.toHaveProperty("plan");
    const combined = newRun(1, "combined");
    expect(combined.plan).toBe("combined");
    expect(parseRun(JSON.stringify(combined))).toEqual(combined);
    expect(planOf(combined)).toBe("combined");
    expect(planOf(newRun(1))).toBe("all");
    expect(parseRun(JSON.stringify({ ...combined, plan: "other" }))).toBeNull();
    expect(RUN_PATHS).toEqual({ all: "/battery", combined: "/combined" });
  });

  it("the combined plan takes the composite's tasks only, in registry order (all five since 2026-12-17)", () => {
    const ids = ["matrix", "symmetry-span", "mental-rotation", "symbol-coding", "vocabulary"];
    expect(planIds("combined", ids)).toEqual(ids);
    expect(planIds("combined", ["vocabulary", "later-task", "matrix"])).toEqual(["vocabulary", "matrix"]);
    expect(planIds("all", ids)).toEqual(ids);
    expect(planTakes("combined", "vocabulary")).toBe(true);
    expect(planTakes("combined", "later-task")).toBe(false);
  });

  it("the next test of a combined run skips the tests it does not take", () => {
    const run = newRun(1, "combined");
    expect(nextInRun(run, [{ id: "later-task", session: null }, { id: "matrix", session: null }])).toBe("matrix");
    expect(nextInRun(run, [{ id: "later-task", session: null }])).toBeNull();
  });
});
