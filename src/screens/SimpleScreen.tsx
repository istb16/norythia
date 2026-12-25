import { useVisibleTests } from "../battery/context.ts";
import { formLength } from "../core/session/engine.ts";
import { useT } from "../i18n/index.ts";
import { useAppState, useTestStates } from "./AppState.tsx";
import { SimpleCard } from "./combined/SimpleCard.tsx";
import { runMinutes } from "./run/RunMinutes.tsx";
import { rowsOf, RunScreen } from "./RunScreen.tsx";

/** The simple mode (owner's decision 2026-12-25): the figural task's short form alone, then its estimate. */
export function SimpleScreen() {
  const t = useT();
  const { data } = useAppState();
  const [minutes] = runMinutes(rowsOf(useVisibleTests(), useTestStates(), "simple"));
  return (
    <RunScreen
      plan="simple"
      lead={t("std.simple.lead", { count: formLength(data, "short"), minutes })}
      doneText={t("std.simple.done")}
      done={<SimpleCard />}
    />
  );
}
