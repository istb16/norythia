import type { CorrectedEstimate } from "../../core/irt/correction.ts";
import type { ShareCard } from "../../core/share/card.ts";
import type { TaskShare } from "../../core/share/taskShare.ts";
import type { SspanData, SspanStatus } from "../../core/symmetry-span/schemas.ts";
import type { Translate } from "../../i18n/index.ts";
import { thetaConditionText, thetaShare, thetaShareCard, type ThetaShareOptions } from "../task/thetaResult.ts";

export { iqOf } from "../task/thetaResult.ts";

/** The text of one missed condition of this task. */
export function conditionText(t: Translate, condition: SspanStatus["conditions"][number]): string {
  return thetaConditionText(t, "sspan", condition, "sspan.share.separator");
}

/** The share text of a result of this task. */
export function shareFor(t: Translate, data: SspanData, corrected: CorrectedEstimate, options: ThetaShareOptions): TaskShare {
  return thetaShare(t, "sspan", data, corrected, options);
}

/** The share image of a result of this task (#47). */
export function cardFor(t: Translate, data: SspanData, corrected: CorrectedEstimate, options: ThetaShareOptions): ShareCard {
  return thetaShareCard(t, "sspan", data, corrected, options);
}
