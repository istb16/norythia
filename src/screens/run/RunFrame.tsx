import { runStartPath, useVisibleTests, type AnyTestDefinition } from "../../battery/context.ts";
import { buttonClass } from "../../components/ui/Button.tsx";
import { useContribution } from "../../contribution/contribution.ts";
import { CONTRIBUTE_EXTRA_PATH, inRun, nextInRun, RUN_PATH, RUN_PATHS, runIds, runTakes, stepOf } from "../../core/battery/run.ts";
import { extrasDue } from "../../core/contribution/document.ts";
import { useT } from "../../i18n/index.ts";
import { Link, Redirect, useRoute } from "../../router/router.tsx";
import { useAppState, useRun, useTestStates } from "../AppState.tsx";
import runStyles from "../RunScreen.module.css";
import { aboutMinutes, runMinutes } from "./RunMinutes.tsx";

/**
 * The next task of the run, in registry order among the visible tests, with
 * where it is taken up: its test page while it is in progress in the run (as
 * the run's row continues it), so its start page cannot begin it again, or
 * its start page otherwise. Null once every one is finished.
 */
export function useNextInRun(): { readonly test: AnyTestDefinition; readonly path: string } | null | undefined {
  const tests = useVisibleTests();
  const states = useTestStates();
  const { run } = useRun();
  if (run === null) return undefined;
  const sessionOf = (id: string) => states.find((s) => s.id === id)?.session ?? null;
  const next = nextInRun(run, tests.map((test) => ({ id: test.core.id, session: sessionOf(test.core.id) })));
  const test = tests.find((t) => t.core.id === next);
  if (!test) return null;
  const continued = stepOf(run, test.core.id, sessionOf(test.core.id)) === "in-progress";
  return { test, path: continued ? test.roles.testPath : runStartPath(test) };
}

/**
 * Where a task finished in the run leads (owner's decision 2026-12-21):
 * straight to the next task's start page (its test page while it is in
 * progress in the run), or to the run's page (its result) once every task
 * is finished, or when there is no run; a contributor's extra items come
 * before that result (#11). Its own address is replaced, so Back does not
 * return to it.
 */
export function RunAdvance() {
  const next = useNextInRun();
  const { run } = useRun();
  const { data, session } = useAppState();
  const contribution = useContribution(run);
  if (next === null && extrasDue(contribution, session, data)) return <Redirect to={CONTRIBUTE_EXTRA_PATH} />;
  return <Redirect to={next ? next.path : run ? RUN_PATHS[run.plan] : RUN_PATH} />;
}

/**
 * On the result page of a task finished in the run (opened from the run's
 * page): the way on, to the next task or to the composite. Nothing elsewhere,
 * or outside a run.
 */
export function RunNext() {
  const t = useT();
  const { path } = useRoute();
  const tests = useVisibleTests();
  const states = useTestStates();
  const { run } = useRun();
  const next = useNextInRun();
  const nextTest = next?.test;
  if (run === null) return null;
  const owner = tests.find((test) => test.roles.resultPath === path);
  const own = owner ? states.find((s) => s.id === owner.core.id) : undefined;
  if (!owner || own?.session?.status !== "finished" || !runTakes(owner.core.id, run.plan) || !inRun(run, owner.core.id, own.session)) return null;
  return (
    <nav aria-label={t("std.next.label")} className={runStyles.next} data-run-next={nextTest?.core.id ?? "done"}>
      <p>{nextTest ? t("std.next.body", { name: nextTest.name(t) }) : t("run.next.done")}</p>
      <Link to={next ? next.path : RUN_PATHS[run.plan]} className={buttonClass("primary", "large")}>
        {t(nextTest ? "std.next.link" : "std.next.summary")}
      </Link>
    </nav>
  );
}

/** On a task's start page while the run takes it: the task, its place among the run's, and what is left; null elsewhere. */
function useRunPlace(): { readonly id: string; readonly index: number; readonly total: number; readonly done: number; readonly minutes: number } | null {
  const { path } = useRoute();
  const tests = useVisibleTests();
  const states = useTestStates();
  const { run } = useRun();
  if (run === null) return null;
  const owner = tests.find((test) => test.roles.startPaths.includes(path));
  if (!owner || !runTakes(owner.core.id, run.plan)) return null;
  const own = states.find((s) => s.id === owner.core.id);
  if (own?.session?.status === "finished" && inRun(run, owner.core.id, own.session)) return null;
  const ids = runIds(tests.map((test) => test.core.id), run.plan);
  const index = ids.indexOf(owner.core.id);
  if (index < 0) return null;
  const left = tests.flatMap((test) => {
    const state = states.find((s) => s.id === test.core.id);
    return state && ids.includes(test.core.id) && stepOf(run, test.core.id, state.session) !== "finished" ? [{ test, state }] : [];
  });
  return { id: owner.core.id, index: index + 1, total: ids.length, done: ids.length - left.length, minutes: aboutMinutes(runMinutes(left)[0]) };
}

/** True on the start page of a task the run takes. */
export function useRunStart(): boolean {
  return useRunPlace() !== null;
}

/**
 * On a task's start page while the run takes it: which of the run's tasks
 * this is (from the second on, how many are done and the time left), and the
 * way back to the run's list, so the start does not feel like a page of its
 * own (#18). A run of one task has no list to go back to.
 */
export function RunContext() {
  const t = useT();
  const place = useRunPlace();
  if (place === null || place.total < 2) return null;
  return (
    <nav aria-label={t("std.next.label")} className={runStyles.next} data-run-context={place.id}>
      <p>
        {place.done === 0
          ? t("std.context.body", { index: place.index, total: place.total })
          : t("std.context.left", { done: place.done, total: place.total, minutes: place.minutes })}
      </p>
      <Link to={RUN_PATH} className={runStyles.nextLink}>
        {t("std.context.back")}
      </Link>
    </nav>
  );
}
