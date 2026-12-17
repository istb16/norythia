import type { AnyTestDefinition } from "../../battery/context.ts";
import { useT } from "../../i18n/index.ts";
import shared from "../screen.module.css";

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

/** The run's total time line, on the top page and the run screen. */
export function RunMinutes({ rows }: { readonly rows: readonly MinutesRow[] }) {
  const t = useT();
  const [min, max] = runMinutes(rows);
  return (
    <p className={shared.muted} data-run-minutes>
      {t("run.minutes", { min, max })}
    </p>
  );
}
