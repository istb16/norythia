import type { VocabStatus } from "../../core/vocabulary/schemas.ts";
import type { Translate } from "../../i18n/index.ts";
import { thetaConditionText } from "../task/thetaResult.ts";

/** The text of one missed condition of this task. */
export function conditionText(t: Translate, condition: VocabStatus["conditions"][number]): string {
  return thetaConditionText(t, "vocab", condition, "vocab.conditionName.separator");
}
