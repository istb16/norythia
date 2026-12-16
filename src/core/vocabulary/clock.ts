/**
 * The clock of one shown word of the vocabulary task (#13). A word's
 * `startedAt` and `deadlineAt` are stored once, when it is shown, and never
 * change. A page reads the time on it as the larger of the wall clock since
 * `startedAt` and its own monotonic clock since it first saw the word added
 * to the time it read then, so setting the device clock back gives no time
 * back while the page stays open. A wall clock earlier than `startedAt` is a
 * clock anomaly. This is this task's own rule: nothing is imported from
 * another test's core.
 */

/** What a page notes when it first sees a shown word: the wall and monotonic times then, and the time it read then. */
export interface PageClock {
  readonly wall0: number;
  readonly mono0: number;
  readonly elapsed0: number;
}

/** The page's first sight of a shown word. The time read is the wall clock since `startedAt`, capped at `limitMs`; 0 with an anomaly when the wall clock reads earlier. */
export function seeWord(shown: { readonly startedAt: number }, limitMs: number, wall: number, mono: number): { clock: PageClock; anomaly: boolean } {
  const anomaly = wall < shown.startedAt;
  const elapsed0 = anomaly ? 0 : Math.min(limitMs, wall - shown.startedAt);
  return { clock: { wall0: wall, mono0: mono, elapsed0 }, anomaly };
}

/** The time on a shown word now: the larger of the wall clock since `startedAt` (0 when it reads earlier) and the monotonic time since the first sight added to the time read then. */
export function wordElapsed(shown: { readonly startedAt: number }, clock: PageClock, wall: number, mono: number): { elapsedMs: number; anomaly: boolean } {
  const before = wall < shown.startedAt;
  const wallElapsed = before ? 0 : wall - shown.startedAt;
  const monoElapsed = clock.elapsed0 + Math.max(0, mono - clock.mono0);
  return { elapsedMs: Math.max(wallElapsed, monoElapsed), anomaly: before };
}
