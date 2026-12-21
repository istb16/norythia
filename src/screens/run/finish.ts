import { inRun, readRun, RUN_NEXT_PATH, runExpired, runTakes } from "../../core/battery/run.ts";
import type { BaseSession } from "../../core/battery/types.ts";
import { navigate } from "../../router/router.tsx";

/**
 * Goes on from a finished sitting of test `id`. A sitting the standard mode's
 * run began leads straight to the run's next task (owner's decision
 * 2026-12-21); any other goes to the test's result. The test's address is
 * replaced, so Back does not return to a finished sitting. The run is read
 * from storage at the moment of finishing: it may have been ended in another
 * tab or have expired since the screen last rendered.
 */
export function useFinish(id: string, resultPath: string): (session: Pick<BaseSession, "seed" | "dataVersion">) => void {
  return (session) => {
    const run = readRun();
    const live = run !== null && !runExpired(run, Date.now());
    const to = live && runTakes(id) && inRun(run, id, session) ? RUN_NEXT_PATH : resultPath;
    navigate(to, { replace: true });
  };
}
