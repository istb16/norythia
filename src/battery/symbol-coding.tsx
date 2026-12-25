import { buttonClass } from "../components/ui/Button.tsx";
import { SYMBOL_CODING_CORE } from "../core/symbol-coding/definition.ts";
import type { ScodeSession } from "../core/symbol-coding/engine.ts";
import { experimental, type ScData } from "../core/symbol-coding/schemas.ts";
import { useT } from "../i18n/index.ts";
import { Link } from "../router/router.tsx";
import { useTestState } from "../screens/AppState.tsx";
import shared from "../screens/screen.module.css";
import { scodePaths, scodeRetiredPaths, taskVars } from "../screens/symbol-coding/paths.ts";
import type { TestDefinition } from "./context.ts";
import { TaskTopNote } from "./TaskTop.tsx";

/** The start entry: what the task is, its length, and the start link. */
function ScodeTopEntry({ idPrefix }: { readonly idPrefix: string }) {
  const t = useT();
  const { data } = useTestState(SYMBOL_CODING_CORE);
  return (
    <>
      <p>{t("scode.top.what")}</p>
      <div className={shared.actions}>
        <Link to={scodePaths.start} className={buttonClass()} aria-describedby={`${idPrefix}-form-standard`}>
          {t("scode.top.begin")}
        </Link>
      </div>
      <p id={`${idPrefix}-form-standard`} className={shared.muted}>
        {t("scode.top.length", taskVars(data))}
      </p>
    </>
  );
}

/** The experimental notice and the note on the named estimate. */
function ScodeTopNote() {
  const { data } = useTestState(SYMBOL_CODING_CORE);
  return <TaskTopNote prefix="scode" experimental={experimental(data.status)} estimated={data.scale.norms !== null} />;
}

/** The symbol coding task (#13): every address under `/symbol-coding`. */
export const SYMBOL_CODING: TestDefinition<ScodeSession, ScData> = {
  core: SYMBOL_CODING_CORE,
  name: (t) => t("test.symbolCoding.name"),
  paths: Object.values(scodePaths),
  retiredPaths: scodeRetiredPaths,
  loadScreens: () => import("./symbol-coding.screens.tsx").then((module) => module.screens),
  runMinutes: (data) => [data.model.estimatedMinutes, data.model.estimatedMinutes],
  roles: {
    startPaths: [scodePaths.start],
    testPath: scodePaths.test,
    resultPath: scodePaths.result,
    consentPaths: [scodePaths.practice, scodePaths.test],
    finishedPaths: [scodePaths.result, scodePaths.details],
  },
  TopEntry: ScodeTopEntry,
  TopNote: ScodeTopNote,
};
