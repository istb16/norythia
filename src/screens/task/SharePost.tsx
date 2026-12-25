import { useId } from "react";
import { ShareImage } from "../../components/share/ShareImage.tsx";
import type { ShareCard } from "../../core/share/card.ts";
import { MAX_WEIGHTED_LENGTH, weightedLength } from "../../core/share/share.ts";
import { useT } from "../../i18n/index.ts";
import { PostLink } from "../PostLink.tsx";
import results from "../ResultScreen.module.css";
import shared from "../screen.module.css";

export type SharePostProps = {
  readonly text: string;
  readonly onEdit: (text: string) => void;
  readonly rows: number;
  /** The share image; an edit of the text does not change it. */
  readonly card: ShareCard;
};

/** The post text of a result, editable, with its weighted length, the link to X's post screen, and the share image. */
export function SharePost({ text, onEdit, rows, card }: SharePostProps) {
  const t = useT();
  const textId = useId();
  const counterId = useId();
  const length = weightedLength(text);
  const tooLong = length > MAX_WEIGHTED_LENGTH;
  return (
    <>
      <label htmlFor={textId} className={results.fieldLabel}>
        {t("result.share.textLabel")}
      </label>
      <textarea
        id={textId}
        className={results.textarea}
        rows={rows}
        value={text}
        aria-describedby={counterId}
        onChange={(event) => onEdit(event.currentTarget.value)}
      />
      <p id={counterId} className={tooLong ? results.counterOver : results.counter} aria-live="polite">
        {t("result.share.counter", { count: length, max: MAX_WEIGHTED_LENGTH })}
        {tooLong && ` ${t("result.share.tooLong")}`}
      </p>
      <div className={shared.actions}>
        <PostLink text={text} disabled={tooLong} />
      </div>
      <ShareImage card={card} text={text} disabled={tooLong} />
    </>
  );
}
