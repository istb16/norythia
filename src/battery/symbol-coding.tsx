import { buttonClass } from "../components/ui/Button.tsx";
import { SYMBOL_CODING_CORE } from "../core/symbol-coding/definition.ts";
import type { ScodeSession } from "../core/symbol-coding/engine.ts";
import { experimental, type ScData } from "../core/symbol-coding/schemas.ts";
import { useT } from "../i18n/index.ts";
import { Link } from "../router/router.tsx";
import { useTestState } from "../screens/AppState.tsx";
import shared from "../screens/screen.module.css";
import { ScodeCompleteScreen } from "../screens/symbol-coding/ScodeCompleteScreen.tsx";
import { ScodeDetailsScreen } from "../screens/symbol-coding/ScodeDetailsScreen.tsx";
import { ScodePracticeScreen } from "../screens/symbol-coding/ScodePracticeScreen.tsx";
import { ScodeResultScreen } from "../screens/symbol-coding/ScodeResultScreen.tsx";
import { ScodeStartScreen } from "../screens/symbol-coding/ScodeStartScreen.tsx";
import { ScodeTestScreen } from "../screens/symbol-coding/ScodeTestScreen.tsx";
import { scodePaths, taskVars } from "../screens/symbol-coding/paths.ts";
import type { TestDefinition } from "./context.ts";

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
  const t = useT();
  const { data } = useTestState(SYMBOL_CODING_CORE);
  return (
    <>
      {experimental(data.status) && (
        <p className={shared.notice} data-experimental>
          {t("scode.top.experimental")}
        </p>
      )}
      {data.scale.norms && <p data-scode-norm-note>{t("scode.top.estimate")}</p>}
    </>
  );
}

/** The symbol coding task (#13): every address under `/symbol-coding`. */
export const SYMBOL_CODING: TestDefinition<ScodeSession, ScData> = {
  core: SYMBOL_CODING_CORE,
  name: (t) => t("test.symbolCoding.name"),
  routes: {
    [scodePaths.start]: ScodeStartScreen,
    [scodePaths.practice]: ScodePracticeScreen,
    [scodePaths.test]: ScodeTestScreen,
    [scodePaths.complete]: ScodeCompleteScreen,
    [scodePaths.result]: ScodeResultScreen,
    [scodePaths.details]: ScodeDetailsScreen,
  },
  roles: {
    startPaths: [scodePaths.start],
    testPath: scodePaths.test,
    completePath: scodePaths.complete,
    resultPath: scodePaths.result,
    consentPaths: [scodePaths.practice, scodePaths.test],
    finishedPaths: [scodePaths.complete, scodePaths.result, scodePaths.details],
  },
  TopEntry: ScodeTopEntry,
  TopNote: ScodeTopNote,
};
