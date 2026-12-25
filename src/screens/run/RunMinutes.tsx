import type { AnyTestDefinition } from "../../battery/context.ts";

/** A test with the data its time is read from. */
export type MinutesRow = { readonly test: AnyTestDefinition; readonly state: { readonly data: unknown } };

/** The usual time of the tests that give theirs (#18), practice included: every shorter form, and every longer one. */
export function runMinutes(rows: readonly MinutesRow[]): readonly [number, number] {
  return rows.reduce<[number, number]>(
    ([min, max], { test, state }) => {
      const minutes = test.runMinutes?.(state.data);
      return minutes ? [min + minutes[0], max + minutes[1]] : [min, max];
    },
    [0, 0],
  );
}

/** A total as it is shown after "about": to the nearest 5 minutes from 10 on. */
export function aboutMinutes(minutes: number): number {
  return minutes < 10 ? minutes : Math.round(minutes / 5) * 5;
}
