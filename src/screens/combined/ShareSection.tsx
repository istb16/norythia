import { useId, useState } from "react";
import { ShareImage } from "../../components/share/ShareImage.tsx";
import type { CompositeScale } from "../../core/composite/compute.ts";
import { MAX_WEIGHTED_LENGTH, weightedLength } from "../../core/share/share.ts";
import { useT } from "../../i18n/index.ts";
import { PostLink } from "../PostLink.tsx";
import results from "../ResultScreen.module.css";
import shared from "../screen.module.css";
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
  const textId = useId();
  const counterId = useId();
  const share = compositeShare(t, scores, scale, { outside, detailed, title });
  const [edited, setEdited] = useState<{ readonly base: string; readonly text: string } | null>(null);
  const text = edited && edited.base === share.text ? edited.text : share.text;
  const length = weightedLength(text);
  const tooLong = length > MAX_WEIGHTED_LENGTH;
  return (
    <section className={styles.share} aria-labelledby="composite-share" data-composite-share>
      <h3 id="composite-share" className={styles.eachHeading}>
        {t("result.share.heading")}
      </h3>
      <label htmlFor={textId} className={results.fieldLabel}>
        {t("result.share.textLabel")}
      </label>
      <textarea
        id={textId}
        className={results.textarea}
        rows={5}
        value={text}
        aria-describedby={counterId}
        onChange={(event) => setEdited({ base: share.text, text: event.currentTarget.value })}
      />
      <p id={counterId} className={tooLong ? results.counterOver : results.counter} aria-live="polite">
        {t("result.share.counter", { count: length, max: MAX_WEIGHTED_LENGTH })}
        {tooLong && ` ${t("result.share.tooLong")}`}
      </p>
      <div className={shared.actions}>
        <PostLink text={text} disabled={tooLong} />
      </div>
      <ShareImage card={share.card} text={text} disabled={tooLong} />
    </section>
  );
}
