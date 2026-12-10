import { describe, expect, it } from "vitest";
import { blockElapsed as mrotBlockElapsed, seeBlock as mrotSeeBlock } from "../mental-rotation/engine.ts";
import { blockElapsed, seeBlock, type PageClock } from "./clock.ts";

// This task's copies of the mental rotation clock rule (#13) must give the same
// results as the originals; the test file may import both.

const LIMIT = 90_000;
const TOL = 2000;
const START = Date.UTC(2026, 11, 10, 12);

/** The same stored responses in each task's shape. */
function blocks(atMs: readonly number[]) {
  return {
    scode: { startedAt: START, responses: atMs.map((a) => ({ digit: 1, atMs: a, via: "k" as const })) },
    mrot: { startedAt: START, trials: atMs.map((a) => ({ selected: "10", atMs: a })) },
  };
}

const SIGHTS: readonly [string, readonly number[], number, number][] = [
  ["a fresh start", [], START, 0],
  ["a reload mid-block", [1000, 2500], START + 30_000, 7],
  ["a reload after the deadline", [1000], START + LIMIT + 10_000, 7],
  ["a wall clock before the start", [40_000], START - 3_600_000, 100],
  ["a wall clock just before the start", [], START - 1, 100],
  ["a wall clock behind the last response", [60_000], START + 10_000, 5],
];

const READS: readonly [string, number, number][] = [
  ["no time passed", 0, 0],
  ["both clocks advance together", 10_000, 10_000],
  ["the wall clock jumps forward", 3_600_000, 1000],
  ["the wall clock jumps back", -3_600_000, 1000],
  ["drift at the tolerance", 10_000 + TOL, 10_000],
  ["drift just above the tolerance", 10_000 + TOL + 1, 10_000],
  ["the monotonic clock runs ahead", 1000, 50_000],
];

describe("the copied clock rule", () => {
  it.each(SIGHTS)("seeBlock equals the mental rotation function: %s", (_name, atMs, wall, mono) => {
    const b = blocks(atMs);
    expect(seeBlock(b.scode, LIMIT, wall, mono)).toEqual(mrotSeeBlock(b.mrot, LIMIT, wall, mono));
  });

  it("blockElapsed equals the mental rotation function on every sight and read", () => {
    let checked = 0;
    for (const [, atMs, wall, mono] of SIGHTS) {
      const b = blocks(atMs);
      const clock: PageClock = seeBlock(b.scode, LIMIT, wall, mono).clock;
      for (const [, dWall, dMono] of READS) {
        for (const tol of [500, TOL, 5000]) {
          const ours = blockElapsed(b.scode, clock, wall + dWall, mono + dMono, tol);
          const theirs = mrotBlockElapsed(b.mrot, clock, wall + dWall, mono + dMono, tol);
          expect(ours).toEqual(theirs);
          checked++;
        }
      }
    }
    expect(checked).toBe(SIGHTS.length * READS.length * 3);
  });

  it("a reload with the wall clock set back keeps the time already used", () => {
    const b = blocks([60_000]).scode;
    const seen = seeBlock(b, LIMIT, START - 3_600_000, 100);
    expect(seen.anomaly).toBe(true);
    expect(seen.clock.elapsed0).toBe(60_000);
    // About 30 s are left, not the whole part.
    expect(blockElapsed(b, seen.clock, START - 3_600_000 + 30_000, 30_100, TOL).elapsedMs).toBe(LIMIT);
  });

  it("drift between the two clocks is an anomaly only above the tolerance, and a forward jump ends the part", () => {
    const b = blocks([]).scode;
    const seen = seeBlock(b, LIMIT, START, 0);
    expect(blockElapsed(b, seen.clock, START + 10_000 + TOL, 10_000, TOL).anomaly).toBe(false);
    expect(blockElapsed(b, seen.clock, START + 10_000 + TOL + 1, 10_000, TOL).anomaly).toBe(true);
    expect(blockElapsed(b, seen.clock, START + 3_600_000, 1000, TOL).elapsedMs).toBeGreaterThanOrEqual(LIMIT);
  });
});
