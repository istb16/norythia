import { newSeed } from "../../core/session/engine.ts";
import { SYMBOL_CODING_CORE } from "../../core/symbol-coding/definition.ts";
import { startScodeSession } from "../../core/symbol-coding/engine.ts";
import { experimental } from "../../core/symbol-coding/schemas.ts";
import type { MessageKey } from "../../i18n/index.ts";
import { navigate } from "../../router/router.tsx";
import { useTestState } from "../AppState.tsx";
import { TaskStart, type TaskStartProps } from "../task/TaskStart.tsx";
import { scodePaths, taskVars } from "./paths.ts";

const NOTICES = [
  "scode.start.notice.what",
  "scode.start.notice.time",
  "scode.start.notice.duration",
  "scode.start.notice.device",
  "scode.start.notice.halfWidth",
  "scode.start.notice.vision",
  "scode.start.notice.clock",
  "start.notice.repeat",
] as const satisfies readonly MessageKey[];

/** The short page within the standard mode's run. */
const SIMPLE = {
  title: "std.task.symbolCoding",
  what: "std.start.scode.what",
  points: ["std.start.scode.time", "std.start.scode.keyboard", "std.start.clock"],
} as const satisfies TaskStartProps["simple"];

export function ScodeStartScreen() {
  const { data, beginSession } = useTestState(SYMBOL_CODING_CORE);

  function begin() {
    beginSession(startScodeSession(data.manifest.dataVersion, newSeed(), Date.now()));
    navigate(scodePaths.practice, { replace: true });
  }

  return (
    <TaskStart
      core={SYMBOL_CODING_CORE}
      prefix="scode"
      title="scode.start.title"
      notices={NOTICES}
      simple={SIMPLE}
      vars={taskVars(data)}
      experimental={experimental(data.status)}
      onBegin={begin}
    />
  );
}
