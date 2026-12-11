/**
 * The clock rule of the symbol coding task (#13): this task's own copies of
 * the mental rotation task's `PageClock` and `blockElapsed`
 * (src/core/mental-rotation/engine.ts), so nothing is imported from another
 * test's core (that engine also pulls in its scoring and the span task's
 * estimator). `clock.test.ts` runs both on the same cases and requires equal
 * results; a change to one must be made to the other. `seeBlock` is this
 * task's, over its stored responses.
 */

/** What a page notes when it first sees the running block: the wall and monotonic times then, and the elapsed time it took then. */
export interface PageClock {
  readonly wall0: number;
  readonly mono0: number;
  readonly elapsed0: number;
}

/**
 * The page's first sight of the running block. Elapsed is the wall clock
 * since `startedAt`, capped at the limit, and never less than the last stored
 * response's `atMs`: a wall clock earlier than `startedAt` (a device clock
 * set back) gives an anomaly and that floor, so a reload cannot give the time
 * back.
 */
export function seeBlock(
  block: { readonly startedAt: number; readonly responses: readonly { readonly atMs: number }[] },
  limitMs: number,
  wall: number,
  mono: number,
): { clock: PageClock; anomaly: boolean } {
  const anomaly = wall < block.startedAt;
  const floor = block.responses[block.responses.length - 1]?.atMs ?? 0;
  const elapsed0 = anomaly ? floor : Math.max(floor, Math.min(limitMs, wall - block.startedAt));
  return { clock: { wall0: wall, mono0: mono, elapsed0 }, anomaly };
}

/**
 * The elapsed time of the running block: the larger of the wall clock since
 * `startedAt` (0 when it reads earlier) and the monotonic time since the page
 * first saw the block added to the elapsed time then. An anomaly is a wall
 * clock earlier than `startedAt`, or the two clocks disagreeing since the
 * first sight by more than `toleranceMs`.
 */
export function blockElapsed(
  block: { readonly startedAt: number },
  clock: PageClock,
  wall: number,
  mono: number,
  toleranceMs: number,
): { elapsedMs: number; anomaly: boolean } {
  const before = wall < block.startedAt;
  const wallElapsed = before ? 0 : wall - block.startedAt;
  const monoSince = mono - clock.mono0;
  const monoElapsed = clock.elapsed0 + monoSince;
  const drift = Math.abs(wall - clock.wall0 - monoSince);
  return { elapsedMs: Math.max(wallElapsed, monoElapsed), anomaly: before || drift > toleranceMs };
}
