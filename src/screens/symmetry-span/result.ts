import type { SspanStatus } from "../../core/symmetry-span/schemas.ts";
import type { Translate } from "../../i18n/index.ts";
import { thetaConditionText } from "../task/thetaResult.ts";

/** The text of one missed condition of this task. */
export function conditionText(t: Translate, condition: SspanStatus["conditions"][number]): string {
  return thetaConditionText(t, "sspan", condition, "sspan.share.separator");
}
