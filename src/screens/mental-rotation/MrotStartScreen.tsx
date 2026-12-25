import { MENTAL_ROTATION_CORE } from "../../core/mental-rotation/definition.ts";
import { startMrotSession } from "../../core/mental-rotation/engine.ts";
import { experimental, type MrotForm } from "../../core/mental-rotation/schemas.ts";
import { newSeed } from "../../core/session/engine.ts";
import type { MessageKey } from "../../i18n/index.ts";
import { navigate } from "../../router/router.tsx";
import { useTestState } from "../AppState.tsx";
import { TaskStart, type TaskStartProps } from "../task/TaskStart.tsx";
import { mrotPaths, taskVars } from "./paths.ts";
import { RotationExample } from "./RotationExample.tsx";

const NOTICES = [
  "mrot.start.notice.what",
  "mrot.start.notice.vision",
  "mrot.start.notice.blocks",
  "mrot.start.notice.duration",
  "mrot.start.notice.device",
  "mrot.start.notice.clock",
  "start.notice.repeat",
] as const satisfies readonly MessageKey[];

/** The short page within the standard mode's run. */
const SIMPLE = {
  title: "std.task.mentalRotation",
  what: "std.start.mrot.what",
  points: ["std.start.mrot.time", "std.start.clock"],
} as const satisfies TaskStartProps["simple"];

export type MrotStartScreenProps = { readonly form?: MrotForm };

export function MrotStartScreen({ form = "standard" }: MrotStartScreenProps) {
  const { data, beginSession } = useTestState(MENTAL_ROTATION_CORE);

  function begin() {
    beginSession(startMrotSession(data.manifest.dataVersion, newSeed(), Date.now(), false, form));
    navigate(mrotPaths.practice, { replace: true });
  }

  return (
    <TaskStart
      core={MENTAL_ROTATION_CORE}
      prefix="mrot"
      title={form === "short" ? "mrot.start.titleShort" : "mrot.start.title"}
      notices={NOTICES}
      simple={form === "short" ? SIMPLE : null}
      shortForm={form === "short"}
      vars={taskVars(data, form)}
      experimental={experimental(data.status)}
      example={<RotationExample />}
      onBegin={begin}
    />
  );
}

/** The start of the short form (#18). */
export function MrotStartShortScreen() {
  return <MrotStartScreen form="short" />;
}
