import type { NormReference } from "../core/data/schemas.ts";
import type { NormedEstimate, NormedScore } from "../core/norms/norms.ts";
import { useT, type MessageKey, type Translate } from "../i18n/index.ts";
import { formatScoreBound } from "./format.ts";
import styles from "./NormScores.module.css";

/** The catalog name of a reference ("Japanese adults", 「米国の成人」). */
export function referenceName(t: Translate, reference: Pick<NormReference, "id">): string {
  const key: MessageKey = `norm.ref.${reference.id}.name`;
  return t(key);
}

/** One labelled score with its approx. 95% interval. */
export function NormScore({
  label,
  score,
  kind,
}: {
  readonly label: string;
  readonly score: NormedScore;
  readonly kind: "iq" | "deviation";
}) {
  const t = useT();
  return (
    <div className={styles.normRow} data-norm={kind}>
      <p className={styles.normLabel}>{label}</p>
      <p className={styles.normValue}>{formatScoreBound(score.value, t)}</p>
      <p>
        {t("norm.result.interval", { lo: formatScoreBound(score.lo, t), hi: formatScoreBound(score.hi, t) })}
      </p>
    </div>
  );
}

/**
 * The estimated scores relative to `reference`, each labelled with the
 * reference's name. The deviation score appears only when `showDeviation`.
 */
export function NormScores({
  estimate,
  reference,
  showDeviation,
}: {
  readonly estimate: NormedEstimate;
  readonly reference: NormReference;
  readonly showDeviation: boolean;
}) {
  const t = useT();
  const name = referenceName(t, reference);
  return (
    <div className={styles.normScores}>
      <NormScore label={t("norm.result.iq", { reference: name })} score={estimate.iq} kind="iq" />
      {showDeviation && (
        <NormScore
          label={t("norm.result.deviation", { reference: name })}
          score={estimate.deviation}
          kind="deviation"
        />
      )}
    </div>
  );
}
