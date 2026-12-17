import { buttonClass } from "../components/ui/Button.tsx";
import { MENTAL_ROTATION_CORE } from "../core/mental-rotation/definition.ts";
import type { MrotSession } from "../core/mental-rotation/engine.ts";
import { experimental, type MrotData } from "../core/mental-rotation/schemas.ts";
import { useT } from "../i18n/index.ts";
import { Link } from "../router/router.tsx";
import { useTestState } from "../screens/AppState.tsx";
import { mrotPaths, mrotRetiredPaths, taskVars } from "../screens/mental-rotation/paths.ts";
import shared from "../screens/screen.module.css";
import type { TestDefinition } from "./context.ts";

/** The start entry: what the task is, its length, and the start link. */
function MrotTopEntry({ idPrefix }: { readonly idPrefix: string }) {
  const t = useT();
  const { data } = useTestState(MENTAL_ROTATION_CORE);
  const vars = taskVars(data);
  return (
    <>
      <p>{t("mrot.top.what")}</p>
      <div className={shared.actions}>
        <Link to={mrotPaths.start} className={buttonClass()} aria-describedby={`${idPrefix}-form-standard`}>
          {t("mrot.top.begin")}
        </Link>
      </div>
      <p id={`${idPrefix}-form-standard`} className={shared.muted}>
        {t("mrot.top.length", vars)}
      </p>
    </>
  );
}

/** The experimental notice and the note on the named estimate. */
function MrotTopNote() {
  const t = useT();
  const { data } = useTestState(MENTAL_ROTATION_CORE);
  return (
    <>
      {experimental(data.status) && (
        <p className={shared.notice} data-experimental>
          {t("mrot.top.experimental")}
        </p>
      )}
      {data.scale.norms && <p data-mrot-norm-note>{t("mrot.top.estimate")}</p>}
    </>
  );
}

/** The mental rotation task (#13): every address under `/mental-rotation`. */
export const MENTAL_ROTATION: TestDefinition<MrotSession, MrotData> = {
  core: MENTAL_ROTATION_CORE,
  name: (t) => t("test.mentalRotation.name"),
  paths: Object.values(mrotPaths),
  retiredPaths: mrotRetiredPaths,
  loadScreens: () => import("./mental-rotation.screens.tsx").then((module) => module.screens),
  loadSummary: () => import("./mental-rotation.screens.tsx").then((module) => module.Summary),
  runMinutes: (data) => [data.model.estimatedMinutes, data.model.estimatedMinutes],
  roles: {
    startPaths: [mrotPaths.start],
    testPath: mrotPaths.test,
    resultPath: mrotPaths.result,
    consentPaths: [mrotPaths.practice, mrotPaths.test],
    finishedPaths: [mrotPaths.result, mrotPaths.details],
  },
  TopEntry: MrotTopEntry,
  TopNote: MrotTopNote,
};
