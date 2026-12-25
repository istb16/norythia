import { MENTAL_ROTATION_CORE } from "../core/mental-rotation/definition.ts";
import type { MrotSession } from "../core/mental-rotation/engine.ts";
import { experimental, formMinutes, MROT_FORMS, type MrotData } from "../core/mental-rotation/schemas.ts";
import { useT } from "../i18n/index.ts";
import { useTestState } from "../screens/AppState.tsx";
import { mrotPaths, mrotRetiredPaths, taskVars } from "../screens/mental-rotation/paths.ts";
import type { TestDefinition } from "./context.ts";
import { TaskTopEntry, TaskTopNote } from "./TaskTop.tsx";

/** The start entry: what the task is, its length, and the start link. */
function MrotTopEntry({ idPrefix }: { readonly idPrefix: string }) {
  const t = useT();
  const { data } = useTestState(MENTAL_ROTATION_CORE);
  return (
    <TaskTopEntry idPrefix={idPrefix} prefix="mrot" paths={mrotPaths} forms={MROT_FORMS} vars={(form) => taskVars(data, form)}>
      <p>{t("mrot.top.what")}</p>
    </TaskTopEntry>
  );
}

/** The experimental notice and the note on the named estimate. */
function MrotTopNote() {
  const { data } = useTestState(MENTAL_ROTATION_CORE);
  return <TaskTopNote prefix="mrot" experimental={experimental(data.status)} estimated={data.scale.norms !== null} />;
}

/** The mental rotation task (#13): every address under `/mental-rotation`. */
export const MENTAL_ROTATION: TestDefinition<MrotSession, MrotData> = {
  core: MENTAL_ROTATION_CORE,
  name: (t) => t("test.mentalRotation.name"),
  paths: Object.values(mrotPaths),
  retiredPaths: mrotRetiredPaths,
  loadScreens: () => import("./mental-rotation.screens.tsx").then((module) => module.screens),
  runMinutes: (data) => [formMinutes(data.model, "short"), formMinutes(data.model, "standard")],
  roles: {
    startPaths: [mrotPaths.start, mrotPaths.startShort],
    shortStartPath: mrotPaths.startShort,
    testPath: mrotPaths.test,
    resultPath: mrotPaths.result,
    consentPaths: [mrotPaths.practice, mrotPaths.test],
    finishedPaths: [mrotPaths.result, mrotPaths.details],
  },
  TopEntry: MrotTopEntry,
  TopNote: MrotTopNote,
};
