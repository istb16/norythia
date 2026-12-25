import { newSeed } from "../../core/session/engine.ts";
import { SYMMETRY_SPAN_CORE } from "../../core/symmetry-span/definition.ts";
import { startSspanSession } from "../../core/symmetry-span/engine.ts";
import { experimental, type SspanForm } from "../../core/symmetry-span/schemas.ts";
import type { MessageKey } from "../../i18n/index.ts";
import { navigate } from "../../router/router.tsx";
import { useTestState } from "../AppState.tsx";
import { TaskStart, type TaskStartProps } from "../task/TaskStart.tsx";
import { sspanPaths, taskVars } from "./paths.ts";

const NOTICES = [
  "sspan.start.notice.what",
  "sspan.start.notice.vision",
  "start.notice.screen",
  "sspan.start.notice.trials",
  "sspan.start.notice.duration",
  "sspan.start.notice.deadline",
  "sspan.start.notice.restart",
  "start.notice.repeat",
] as const satisfies readonly MessageKey[];

/** The short page within the standard mode's run. */
const SIMPLE = {
  title: "std.task.symmetrySpan",
  what: "std.start.sspan.what",
  points: ["std.start.sspan.practice", "std.start.sspan.leave"],
} as const satisfies TaskStartProps["simple"];

export type SspanStartScreenProps = { readonly form?: SspanForm };

export function SspanStartScreen({ form = "standard" }: SspanStartScreenProps) {
  const { data, beginSession } = useTestState(SYMMETRY_SPAN_CORE);

  function begin() {
    beginSession(startSspanSession(data.manifest.dataVersion, newSeed(), Date.now(), false, form));
    navigate(sspanPaths.practice, { replace: true });
  }

  return (
    <TaskStart
      core={SYMMETRY_SPAN_CORE}
      prefix="sspan"
      title={form === "short" ? "sspan.start.titleShort" : "sspan.start.title"}
      notices={NOTICES}
      simple={form === "short" ? SIMPLE : null}
      shortForm={form === "short"}
      vars={taskVars(data, form)}
      experimental={experimental(data.status)}
      onBegin={begin}
    />
  );
}

/** The start of the short form (#18). */
export function SspanStartShortScreen() {
  return <SspanStartScreen form="short" />;
}
