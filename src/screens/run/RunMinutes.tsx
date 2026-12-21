import type { AnyTestDefinition } from "../../battery/context.ts";

/** A test with the data its time is read from. */
export type MinutesRow = { readonly test: AnyTestDefinition; readonly state: { readonly data: unknown } };

/** The total answering time of the tests that give theirs (#18), shortest and longest. */
export function runMinutes(rows: readonly MinutesRow[]): readonly [number, number] {
  return rows.reduce<[number, number]>(
    ([min, max], { test, state }) => {
      const minutes = test.runMinutes?.(state.data);
      return minutes ? [min + minutes[0], max + minutes[1]] : [min, max];
    },
    [0, 0],
  );
}
