import { useState } from "react";
import type { CompositeScale } from "../../core/composite/compute.ts";
import { useT } from "../../i18n/index.ts";
import { SharePost } from "../task/SharePost.tsx";
import styles from "./CompositeCard.module.css";
import { compositeShare, type ShareScores } from "./share.ts";

/**
 * Sharing a mode's result (#18): the post text, editable, with its weighted
 * length and the link to X's post screen, and the image. Both say the
 * values in the modes' short words; the details stay on the site.
 * The text follows the value again when the value changes.
 */
export function ShareSection({ scores, scale, outside, detailed, title }: { readonly scores: ShareScores; readonly scale: CompositeScale; readonly outside: boolean; readonly detailed: boolean; readonly title?: string }) {
  const t = useT();
  const share = compositeShare(t, scores, scale, { outside, detailed, title });
  const [edited, setEdited] = useState<{ readonly base: string; readonly text: string } | null>(null);
  const text = edited && edited.base === share.text ? edited.text : share.text;
  return (
    <section className={styles.share} aria-labelledby="composite-share" data-composite-share>
      <h3 id="composite-share" className={styles.eachHeading}>
        {t("result.share.heading")}
      </h3>
      <SharePost text={text} onEdit={(value) => setEdited({ base: share.text, text: value })} rows={5} card={share.card} />
    </section>
  );
}
