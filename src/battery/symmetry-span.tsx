import { buttonClass } from "../components/ui/Button.tsx";
import { SYMMETRY_SPAN_CORE } from "../core/symmetry-span/definition.ts";
import type { SspanSession } from "../core/symmetry-span/engine.ts";
import { experimental, formModel, SSPAN_FORMS, type SspanData } from "../core/symmetry-span/schemas.ts";
import { useT } from "../i18n/index.ts";
import { Link } from "../router/router.tsx";
import { useTestState } from "../screens/AppState.tsx";
import shared from "../screens/screen.module.css";
import { sspanPaths, sspanRetiredPaths, taskVars } from "../screens/symmetry-span/paths.ts";
import type { TestDefinition } from "./context.ts";

/** The start entry: what the task is, its length, and the start link. */
function SspanTopEntry({ idPrefix }: { readonly idPrefix: string }) {
  const t = useT();
  const { data } = useTestState(SYMMETRY_SPAN_CORE);
  return (
    <>
      <p>{t("sspan.top.what", taskVars(data))}</p>
      <div className={shared.actions}>
        <Link to={sspanPaths.start} className={buttonClass()} aria-describedby={`${idPrefix}-form-standard`}>
          {t("sspan.top.begin")}
        </Link>
        <Link to={sspanPaths.startShort} className={buttonClass("secondary")} aria-describedby={`${idPrefix}-form-short`}>
          {t("top.startShort")}
        </Link>
      </div>
      {SSPAN_FORMS.map((form) => (
        <p key={form} id={`${idPrefix}-form-${form}`} className={shared.muted}>
          {t("sspan.top.length", { ...taskVars(data, form), version: t(`form.${form}.name`) })}
        </p>
      ))}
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
  paths: Object.values(sspanPaths),
  retiredPaths: sspanRetiredPaths,
  loadScreens: () => import("./symmetry-span.screens.tsx").then((module) => module.screens),
  loadSummary: () => import("./symmetry-span.screens.tsx").then((module) => module.Summary),
  runMinutes: (data) => [formModel(data.model, "short").estimatedMinutes, data.model.estimatedMinutes],
  roles: {
    startPaths: [sspanPaths.start, sspanPaths.startShort],
    shortStartPath: sspanPaths.startShort,
    testPath: sspanPaths.test,
    resultPath: sspanPaths.result,
    consentPaths: [sspanPaths.practice, sspanPaths.test],
    finishedPaths: [sspanPaths.result, sspanPaths.details],
  },
  TopEntry: SspanTopEntry,
  TopNote: SspanTopNote,
};
