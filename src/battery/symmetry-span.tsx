import { buttonClass } from "../components/ui/Button.tsx";
import { SYMMETRY_SPAN_CORE } from "../core/symmetry-span/definition.ts";
import type { SspanSession } from "../core/symmetry-span/engine.ts";
import { experimental, type SspanData } from "../core/symmetry-span/schemas.ts";
import { useT } from "../i18n/index.ts";
import { Link } from "../router/router.tsx";
import { useTestState } from "../screens/AppState.tsx";
import shared from "../screens/screen.module.css";
import { SspanCompleteScreen } from "../screens/symmetry-span/SspanCompleteScreen.tsx";
import { SspanDetailsScreen } from "../screens/symmetry-span/SspanDetailsScreen.tsx";
import { sspanPaths, taskVars } from "../screens/symmetry-span/paths.ts";
import { SspanPracticeScreen } from "../screens/symmetry-span/SspanPracticeScreen.tsx";
import { SspanResultScreen } from "../screens/symmetry-span/SspanResultScreen.tsx";
import { SspanStartScreen } from "../screens/symmetry-span/SspanStartScreen.tsx";
import { SspanTestScreen } from "../screens/symmetry-span/SspanTestScreen.tsx";
import type { TestDefinition } from "./context.ts";

/** The start entry: what the task is, its length, and the start link. */
function SspanTopEntry({ idPrefix }: { readonly idPrefix: string }) {
  const t = useT();
  const { data } = useTestState(SYMMETRY_SPAN_CORE);
  const vars = taskVars(data);
  return (
    <>
      <p>{t("sspan.top.what", vars)}</p>
      <div className={shared.actions}>
        <Link to={sspanPaths.start} className={buttonClass()} aria-describedby={`${idPrefix}-form-standard`}>
          {t("sspan.top.begin")}
        </Link>
      </div>
      <p id={`${idPrefix}-form-standard`} className={shared.muted}>
        {t("sspan.top.length", vars)}
      </p>
    </>
  );
}

/** The experimental notice and the note on the named estimate. */
function SspanTopNote() {
  const t = useT();
  const { data } = useTestState(SYMMETRY_SPAN_CORE);
  return (
    <>
      {experimental(data.status) && (
        <p className={shared.notice} data-experimental>
          {t("sspan.top.experimental")}
        </p>
      )}
      {data.scale.norms && <p data-sspan-norm-note>{t("sspan.top.estimate")}</p>}
    </>
  );
}

/** The symmetry span task (#13): every address under `/symmetry-span`. */
export const SYMMETRY_SPAN: TestDefinition<SspanSession, SspanData> = {
  core: SYMMETRY_SPAN_CORE,
  name: (t) => t("test.symmetrySpan.name"),
  routes: {
    [sspanPaths.start]: SspanStartScreen,
    [sspanPaths.practice]: SspanPracticeScreen,
    [sspanPaths.test]: SspanTestScreen,
    [sspanPaths.complete]: SspanCompleteScreen,
    [sspanPaths.result]: SspanResultScreen,
    [sspanPaths.details]: SspanDetailsScreen,
  },
  roles: {
    startPaths: [sspanPaths.start],
    testPath: sspanPaths.test,
    completePath: sspanPaths.complete,
    resultPath: sspanPaths.result,
    consentPaths: [sspanPaths.practice, sspanPaths.test],
    finishedPaths: [sspanPaths.complete, sspanPaths.result, sspanPaths.details],
  },
  TopEntry: SspanTopEntry,
  TopNote: SspanTopNote,
};
