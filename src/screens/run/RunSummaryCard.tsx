import type { NormedScore } from "../../core/norms/norms.ts";
import { useT } from "../../i18n/index.ts";
import { Link } from "../../router/router.tsx";
import { NormScore } from "../NormScores.tsx";
import styles from "../ResultScreen.module.css";
import shared from "../screen.module.css";

export type RunSummaryCardProps = {
  /** The name of the test's own value (θ or z), as its result screen labels it. */
  readonly label: string;
  readonly value: string;
  readonly lo: string;
  readonly hi: string;
  /** The result is outside the claim: its intervals are indicative. */
  readonly outside: boolean;
  readonly experimental: boolean;
  /** The estimate labelled with its reference's name, or null when the test has no norms. */
  readonly norm: { readonly label: string; readonly score: NormedScore } | null;
  readonly resultPath: string;
};

/**
 * One finished test's values on the run screen (#18): the same values, labels
 * and intervals as its result screen, and a link to it for the notes. Loaded
 * with the test's screens, never at startup.
 */
export function RunSummaryCard({ label, value, lo, hi, outside, experimental, norm, resultPath }: RunSummaryCardProps) {
  const t = useT();
  return (
    <div data-run-summary>
      <p className={styles.scoreLabel}>{label}</p>
      <p className={styles.scoreValue} data-run-value>
        {value}
      </p>
      <p>{t(outside ? "result.interval.outside" : "result.interval", { lo, hi })}</p>
      {norm && <NormScore label={norm.label} score={norm.score} kind="iq" outside={outside} />}
      {outside && (
        <p className={shared.muted} data-run-outside>
          {t("run.summary.outside")}
        </p>
      )}
      {experimental && (
        <p className={shared.muted} data-run-experimental>
          {t("run.summary.experimental")}
        </p>
      )}
      <p>
        <Link to={resultPath} className={shared.textLink}>
          {t("run.summary.toResult")}
        </Link>
      </p>
    </div>
  );
}
