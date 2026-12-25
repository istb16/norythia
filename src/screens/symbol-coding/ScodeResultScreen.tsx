import { useMemo, useState } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { Checkbox } from "../../components/ui/Checkbox.tsx";
import { isOutsideClaim, scodeNotes, type ScodeNote } from "../../core/symbol-coding/conditions.ts";
import { SYMBOL_CODING_CORE } from "../../core/symbol-coding/definition.ts";
import { computeScodeResult } from "../../core/symbol-coding/engine.ts";
import { experimental } from "../../core/symbol-coding/schemas.ts";
import { useT, type MessageKey } from "../../i18n/index.ts";
import { Link } from "../../router/router.tsx";
import { useTestState } from "../AppState.tsx";
import { intervalText } from "../format.ts";
import { NormScore } from "../NormScores.tsx";
import styles from "../ResultScreen.module.css";
import shared from "../screen.module.css";
import { ResultMarks } from "../task/ResultMarks.tsx";
import { SharePost } from "../task/SharePost.tsx";
import { scodePaths, taskVars } from "./paths.ts";
import { cardFor, formatZ, referenceVars, shareFor, zInterval } from "./result.ts";

const NOTE_KEYS = {
  accuracy: "scode.result.note.accuracy",
  interrupted: "scode.result.note.interrupted",
  capped: "scode.result.note.capped",
  pointer: "scode.result.note.pointer",
  retake: "result.interval.note.retake",
} as const satisfies Record<ScodeNote, MessageKey>;

export function ScodeResultScreen() {
  const t = useT();
  const { data, session } = useTestState(SYMBOL_CODING_CORE);
  const result = useMemo(() => (session ? computeScodeResult(session, data) : null), [session, data]);
  const [includeZ, setIncludeZ] = useState(false);
  // The estimate is in the post by default (#46); the box and the text area stay visible before posting.
  const [includeEstimate, setIncludeEstimate] = useState(true);
  const [edited, setEdited] = useState<string | null>(null);

  if (!session || !result || session.status !== "finished") return null;
  const pooled = result.pooled;
  const outside = isOutsideClaim(result);
  const isExperimental = experimental(data.status);
  const norms = data.scale.norms;

  const shareOptions = { includeZ, includeEstimate, notes: scodeNotes(result), experimental: isExperimental };
  const share = pooled ? shareFor(t, data, pooled, shareOptions) : null;

  const marks = <ResultMarks notes={scodeNotes(result)} keys={NOTE_KEYS} experimental={isExperimental} />;

  return (
    <Page title={t("result.titleNamed", { name: t("test.symbolCoding.name") })}>
      {norms && pooled && (
        <section className={styles.score} aria-labelledby="scode-norms" data-norms>
          <h2 id="scode-norms" className={styles.scoreLabel}>
            {t("scode.result.norm.heading", { ageMin: norms.reference.ageMin, ageMax: norms.reference.ageMax })}
          </h2>
          <NormScore label={t("scode.result.iq")} score={pooled.iq} kind="iq" outside={outside} />
          {marks}
          <p data-norm-limits>{t("scode.result.norm.limits", referenceVars(norms))}</p>
          <p data-age-note>{t("scode.result.age")}</p>
          <p className={shared.muted}>{t("scode.result.norm.note")}</p>
        </section>
      )}

      <section className={styles.score} aria-labelledby="scode-score">
        <h2 id="scode-score" className={styles.scoreLabel}>
          {t("scode.result.scoreLabel")}
        </h2>
        {pooled && (
          <>
            <p className={styles.scoreValue} data-z>
              {formatZ(pooled.z, t)}
            </p>
            <p data-z-interval>
              {intervalText(zInterval(pooled, t), outside, t)}
            </p>
          </>
        )}
        {!(norms && pooled) && marks}
        <p className={shared.muted} data-count>
          {t("scode.result.count", { ...taskVars(data), count: result.count, responses: result.responses })}
        </p>
        {pooled && <p className={shared.muted}>{t("scode.result.referenceNote")}</p>}
        <p className={shared.muted} data-self-timed>
          {t("scode.result.selfTimed")}
        </p>
        <p className={shared.muted} data-device>
          {t("scode.result.device")}
        </p>
      </section>

      <p>
        <Link to={scodePaths.details} className={shared.textLink}>
          {t("result.details")}
        </Link>
      </p>

      {pooled && share && (
        <section className={shared.section} aria-labelledby="scode-share">
          <h2 id="scode-share" className={shared.sectionTitle}>
            {t("result.share.heading")}
          </h2>
          <Checkbox
            label={t("scode.share.includeZ")}
            checked={includeZ}
            onChange={(value) => {
              setIncludeZ(value);
              setEdited(null);
            }}
          />
          {norms && (
            <Checkbox
              label={t("scode.share.include")}
              checked={includeEstimate}
              onChange={(value) => {
                setIncludeEstimate(value);
                setEdited(null);
              }}
            />
          )}
          {includeZ && !share.z && edited === null && (
            <p className={shared.muted} data-z-dropped>
              {t("scode.share.zDropped")}
            </p>
          )}
          <SharePost text={edited ?? share.text} onEdit={setEdited} rows={5} card={cardFor(t, data, pooled, shareOptions)} />
        </section>
      )}
    </Page>
  );
}
