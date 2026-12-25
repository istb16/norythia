import { useT, type MessageKey } from "../../i18n/index.ts";
import shared from "../screen.module.css";

export type ResultMarksProps<N extends string> = {
  /** The flags that are set, in order. */
  readonly notes: readonly N[];
  readonly keys: Readonly<Record<N, MessageKey>>;
  readonly experimental: boolean;
};

/**
 * Under the first value shown: what makes its interval a guide only, and that
 * the task is experimental (its details name the conditions).
 */
export function ResultMarks<N extends string>({ notes, keys, experimental }: ResultMarksProps<N>) {
  const t = useT();
  return (
    <>
      {notes.map((note) => (
        <p key={note} className={shared.muted} data-interval-note={note}>
          {t(keys[note])}
        </p>
      ))}
      {experimental && (
        <p className={shared.muted} data-experimental>
          {t("result.experimental")}
        </p>
      )}
    </>
  );
}
