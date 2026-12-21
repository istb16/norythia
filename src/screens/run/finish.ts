import { inRun, RUN_NEXT_PATH, runTakes } from "../../core/battery/run.ts";
import type { BaseSession } from "../../core/battery/types.ts";
import { navigate } from "../../router/router.tsx";
import { useRun } from "../AppState.tsx";

/**
 * Goes on from a finished sitting of test `id`. A sitting the standard mode's
 * run began leads straight to the run's next task (owner's decision
 * 2026-12-21); any other goes to the test's result. The test's address is
 * replaced, so Back does not return to a finished sitting.
 */
export function useFinish(id: string, resultPath: string): (session: Pick<BaseSession, "seed" | "dataVersion">) => void {
  const { run } = useRun();
  return (session) => {
    const to = run !== null && runTakes(id) && inRun(run, id, session) ? RUN_NEXT_PATH : resultPath;
    navigate(to, { replace: true });
  };
}
