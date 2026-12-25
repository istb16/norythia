import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RESULT_TTL_MS, SESSION_TTL_MS } from "../../config.ts";
import {
  MAX_STORED_RUN_LENGTH,
  RUN_KEY,
  RUN_PATHS,
  asCombined,
  inRun,
  keptByRun,
  loadRun,
  newRun,
  nextInRun,
  parseRun,
  consentCovers,
  RUN_NEXT_PATH,
  RUN_PATH,
  runIds,
  runTakes,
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

  it("ends 24 hours after it last moved, or after the result period once its last test finished", () => {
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
    expect(keptByRun(run, "matrix", session(7, "finished"), NOW + SESSION_TTL_MS - 1)).toBe(true);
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

describe("the standard mode's run (#18)", () => {
  it("stores the plan; a record without it (the retired run of every test, 2026-12-21) no longer parses", () => {
    const run = newRun(1);
    expect(run.plan).toBe("combined");
    expect(parseRun(JSON.stringify(run))).toEqual(run);
    expect(parseRun(JSON.stringify({ ...run, plan: undefined }))).toBeNull();
    expect(parseRun(JSON.stringify({ ...run, plan: "other" }))).toBeNull();
    expect(RUN_PATH).toBe("/combined");
    expect(RUN_NEXT_PATH).toBe("/combined/next");
  });

  it("loadRun removes a retired record of every test", () => {
    localStorage.setItem(RUN_KEY, JSON.stringify({ ...newRun(NOW), plan: undefined }));
    expect(loadRun(NOW)).toBeNull();
    expect(localStorage.getItem(RUN_KEY)).toBeNull();
  });

  it("takes the composite's tasks only, in registry order (all five since 2026-12-17)", () => {
    const ids = ["matrix", "symmetry-span", "mental-rotation", "symbol-coding", "vocabulary"];
    expect(runIds(ids, "combined")).toEqual(ids);
    expect(runIds(["vocabulary", "later-task", "matrix"], "combined")).toEqual(["vocabulary", "matrix"]);
    expect(runTakes("vocabulary", "combined")).toBe(true);
    expect(runTakes("later-task", "combined")).toBe(false);
  });

  it("the next test skips the tests it does not take", () => {
    const run = newRun(1);
    expect(nextInRun(run, [{ id: "later-task", session: null }, { id: "matrix", session: null }])).toBe("matrix");
    expect(nextInRun(run, [{ id: "later-task", session: null }])).toBeNull();
  });

  it("the two checks given for the run cover its tasks' start pages only, while it is open (owner's decision 2026-12-21)", () => {
    const consented = newRun(NOW, true);
    expect(consented.consentedAt).toBe(NOW);
    expect(parseRun(JSON.stringify(consented))).toEqual(consented);
    expect(consentCovers(consented, "matrix", NOW)).toBe(true);
    expect(consentCovers(consented, "later-task", NOW)).toBe(false);
    expect(consentCovers(newRun(NOW), "matrix", NOW)).toBe(false);
    expect(consentCovers(null, "matrix", NOW)).toBe(false);
    // Only while the run is open: not once its last task is finished, nor after it has expired, though the record is still read.
    expect(consentCovers({ ...consented, finishedAt: NOW + 1 }, "matrix", NOW + 2)).toBe(false);
    expect(consentCovers(consented, "matrix", NOW + SESSION_TTL_MS - 1)).toBe(true);
    expect(consentCovers(consented, "matrix", NOW + SESSION_TTL_MS)).toBe(false);
    expect(parseRun(JSON.stringify({ ...consented, consentedAt: -1 }))).toBeNull();
  });
});

describe("the simple mode's run (owner's decision 2026-12-25)", () => {
  const ids = ["matrix", "symmetry-span", "mental-rotation", "symbol-coding", "vocabulary"];

  it("takes the figural task alone, has its own page and round-trips", () => {
    const run = newRun(NOW, true, "simple");
    expect(parseRun(JSON.stringify(run))).toEqual(run);
    expect(RUN_PATHS).toEqual({ simple: "/simple", combined: "/combined" });
    expect(runIds(ids, "simple")).toEqual(["matrix"]);
    expect(consentCovers(run, "matrix", NOW)).toBe(true);
    expect(consentCovers(run, "symmetry-span", NOW)).toBe(false);
    const begun = withBegun(run, "matrix", session(7, "in-progress"), NOW);
    const tests = ids.map((id) => ({ id, session: id === "matrix" ? session(7, "finished") : null }));
    expect(nextInRun(begun, tests)).toBeNull();
  });

  it("carried on as the normal mode's, keeps the finished task and the checks and opens again", () => {
    const done: Run = { ...withBegun(newRun(NOW, true, "simple"), "matrix", session(7, "in-progress"), NOW), finishedAt: NOW + 1 };
    const on = asCombined(done, NOW + 2);
    expect(on).toEqual({ ...done, plan: "combined", updatedAt: NOW + 2, finishedAt: null });
    const tests = ids.map((id) => ({ id, session: id === "matrix" ? session(7, "finished") : null }));
    expect(nextInRun(on, tests)).toBe("symmetry-span");
    expect(consentCovers(on, "symmetry-span", NOW + 3)).toBe(true);
  });
});
