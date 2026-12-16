import { describe, expect, it } from "vitest";
import { seeWord, wordElapsed } from "./clock.ts";

const START = 1_000_000;
const LIMIT = 10_000;

describe("the clock of a shown word", () => {
  it("reads the wall clock since the start at first sight, capped at the limit", () => {
    expect(seeWord({ startedAt: START }, LIMIT, START + 3000, 50)).toEqual({ clock: { wall0: START + 3000, mono0: 50, elapsed0: 3000 }, anomaly: false });
    expect(seeWord({ startedAt: START }, LIMIT, START + 60_000, 50).clock.elapsed0).toBe(LIMIT);
  });

  it("marks a wall clock earlier than the start as an anomaly and reads 0", () => {
    expect(seeWord({ startedAt: START }, LIMIT, START - 5000, 50)).toEqual({ clock: { wall0: START - 5000, mono0: 50, elapsed0: 0 }, anomaly: true });
  });

  it("takes the larger of the wall and monotonic times, so a clock set back gives no time back", () => {
    const { clock } = seeWord({ startedAt: START }, LIMIT, START + 2000, 100);
    expect(wordElapsed({ startedAt: START }, clock, START + 3000, 1100)).toEqual({ elapsedMs: 3000, anomaly: false });
    // The wall clock jumps back an hour after one more second: the monotonic clock still counts.
    expect(wordElapsed({ startedAt: START }, clock, START - 3_600_000, 2100)).toEqual({ elapsedMs: 4000, anomaly: true });
    // The wall clock jumps forward: it counts.
    expect(wordElapsed({ startedAt: START }, clock, START + 9000, 2100).elapsedMs).toBe(9000);
  });
});
