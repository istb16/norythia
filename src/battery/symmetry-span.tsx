import { SYMMETRY_SPAN_CORE } from "../core/symmetry-span/definition.ts";
import type { SspanSession } from "../core/symmetry-span/engine.ts";
import { experimental, formModel, SSPAN_FORMS, type SspanData } from "../core/symmetry-span/schemas.ts";
import { useT } from "../i18n/index.ts";
import { useTestState } from "../screens/AppState.tsx";
import { sspanPaths, sspanRetiredPaths, taskVars } from "../screens/symmetry-span/paths.ts";
import type { TestDefinition } from "./context.ts";
import { TaskTopEntry, TaskTopNote } from "./TaskTop.tsx";

/** The start entry: what the task is, its length, and the start link. */
function SspanTopEntry({ idPrefix }: { readonly idPrefix: string }) {
  const t = useT();
  const { data } = useTestState(SYMMETRY_SPAN_CORE);
  return (
    <TaskTopEntry idPrefix={idPrefix} prefix="sspan" paths={sspanPaths} forms={SSPAN_FORMS} vars={(form) => taskVars(data, form)}>
      <p>{t("sspan.top.what", taskVars(data))}</p>
    </TaskTopEntry>
  );
}

/** The experimental notice and the note on the named estimate. */
function SspanTopNote() {
  const { data } = useTestState(SYMMETRY_SPAN_CORE);
  return <TaskTopNote prefix="sspan" experimental={experimental(data.status)} estimated={data.scale.norms !== null} />;
}

/** The symmetry span task (#13): every address under `/symmetry-span`. */
export const SYMMETRY_SPAN: TestDefinition<SspanSession, SspanData> = {
  core: SYMMETRY_SPAN_CORE,
  name: (t) => t("test.symmetrySpan.name"),
  paths: Object.values(sspanPaths),
  retiredPaths: sspanRetiredPaths,
  loadScreens: () => import("./symmetry-span.screens.tsx").then((module) => module.screens),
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
