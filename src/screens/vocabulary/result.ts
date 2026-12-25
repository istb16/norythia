import type { CorrectedEstimate } from "../../core/irt/correction.ts";
import type { ShareCard } from "../../core/share/card.ts";
import type { TaskShare } from "../../core/share/taskShare.ts";
import type { VocabData, VocabStatus } from "../../core/vocabulary/schemas.ts";
import type { Translate } from "../../i18n/index.ts";
import { thetaConditionText, thetaShare, thetaShareCard, type ThetaShareOptions } from "../task/thetaResult.ts";

export { iqOf } from "../task/thetaResult.ts";

/** The text of one missed condition of this task. */
export function conditionText(t: Translate, condition: VocabStatus["conditions"][number]): string {
  return thetaConditionText(t, "vocab", condition, "vocab.conditionName.separator");
}

/** The share text of a result of this task. */
export function shareFor(t: Translate, data: VocabData, corrected: CorrectedEstimate, options: ThetaShareOptions): TaskShare {
  return thetaShare(t, "vocab", data, corrected, options);
}

/** The share image of a result of this task (#47). */
export function cardFor(t: Translate, data: VocabData, corrected: CorrectedEstimate, options: ThetaShareOptions): ShareCard {
  return thetaShareCard(t, "vocab", data, corrected, options);
}
