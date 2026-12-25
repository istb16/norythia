import type { MrotStatus } from "../../core/mental-rotation/schemas.ts";
import type { Translate } from "../../i18n/index.ts";
import { thetaConditionText } from "../task/thetaResult.ts";

/** The text of one missed condition of this task. */
export function conditionText(t: Translate, condition: MrotStatus["conditions"][number]): string {
  return thetaConditionText(t, "mrot", condition, "mrot.conditionName.separator");
}
