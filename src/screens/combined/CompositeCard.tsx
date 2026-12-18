import { use, useId, useMemo, useState } from "react";
import { useVisibleTests, type AnyTestDefinition } from "../../battery/context.ts";
import { ShareImage } from "../../components/share/ShareImage.tsx";
import { buttonClass } from "../../components/ui/Button.tsx";
import { scodeComponent, thetaComponent } from "../../core/composite/components.ts";
import { compositeOf, type Composite, type CompositeComponent, type CompositeScale } from "../../core/composite/compute.ts";
import { loadCompositeData } from "../../core/composite/load.ts";
import type { CompositeData } from "../../core/composite/schemas.ts";
import { isOutsideClaim as mrotOutside } from "../../core/mental-rotation/conditions.ts";
import { MENTAL_ROTATION_CORE } from "../../core/mental-rotation/definition.ts";
import { computeMrotResult } from "../../core/mental-rotation/engine.ts";
import { normedIq as mrotIq } from "../../core/mental-rotation/norms.ts";
import { defaultReference, estimateNormed, type NormedScore } from "../../core/norms/norms.ts";
import { MAX_WEIGHTED_LENGTH, buildIntentUrl, weightedLength } from "../../core/share/share.ts";
import { MATRIX_CORE } from "../../core/session/definition.ts";
import { computeResult, isOutsideClaim } from "../../core/session/engine.ts";
import { isOutsideClaim as scodeOutside } from "../../core/symbol-coding/conditions.ts";
import { SYMBOL_CODING_CORE } from "../../core/symbol-coding/definition.ts";
import { computeScodeResult } from "../../core/symbol-coding/engine.ts";
import { isOutsideClaim as sspanOutside } from "../../core/symmetry-span/conditions.ts";
import { SYMMETRY_SPAN_CORE } from "../../core/symmetry-span/definition.ts";
import { computeSspanResult } from "../../core/symmetry-span/engine.ts";
import { normedIq as sspanIq } from "../../core/symmetry-span/norms.ts";
import { isOutsideClaim as vocabOutside } from "../../core/vocabulary/conditions.ts";
import { VOCABULARY_CORE } from "../../core/vocabulary/definition.ts";
import { computeVocabResult } from "../../core/vocabulary/engine.ts";
import { normedIq as vocabIq } from "../../core/vocabulary/norms.ts";
import { useLocale, useT, type Translate } from "../../i18n/index.ts";
import { Link } from "../../router/router.tsx";
import { useAppState, useTestState, useTestStates } from "../AppState.tsx";
import { formatScoreBound } from "../format.ts";
import results from "../ResultScreen.module.css";
import shared from "../screen.module.css";
import styles from "./CompositeCard.module.css";
import { compositeShare } from "./share.ts";

let dataPromise: Promise<CompositeData> | null = null;

/** The composite's data, fetched once; a failed fetch is dropped so the next visit tries again. */
export function compositeData(): Promise<CompositeData> {
  dataPromise ??= loadCompositeData((input, init) => fetch(input, init)).catch((error: unknown) => {
    dataPromise = null;
    throw error;
  });
  return dataPromise;
}

/** For tests: forget the fetched data. */
export function resetCompositeData(): void {
  dataPromise = null;
}

/** One task's part of the composite: its component, its own estimate on the IQ-style scale and its marks. */
type Part = { readonly id: string; readonly component: CompositeComponent; readonly iq: NormedScore; readonly outside: boolean };

/**
 * Each finished task's part, by id; a task without a value to combine has
 * none. Every value is the one the task's own result screen shows.
 */
function useParts(): ReadonlyMap<string, Part> {
  const [locale] = useLocale();
  const matrix = useAppState();
  const sspan = useTestState(SYMMETRY_SPAN_CORE);
  const mrot = useTestState(MENTAL_ROTATION_CORE);
  const scode = useTestState(SYMBOL_CODING_CORE);
  const vocab = useTestState(VOCABULARY_CORE);
  return useMemo(() => {
    const parts = new Map<string, Part>();
    if (matrix.session?.status === "finished" && matrix.data.scale.norms) {
      const r = computeResult(matrix.session, matrix.data);
      const norms = matrix.data.scale.norms;
      if (r.corrected) {
        const normed = estimateNormed(r.corrected, defaultReference(norms, locale).overall, norms);
        parts.set(MATRIX_CORE.id, { id: MATRIX_CORE.id, component: thetaComponent(r.corrected, normed), iq: normed.iq, outside: isOutsideClaim(r) });
      }
    }
    if (sspan.session?.status === "finished" && sspan.data.scale.norms) {
      const r = computeSspanResult(sspan.session, sspan.data);
      if (r.corrected) {
        const normed = sspanIq(r.corrected, sspan.data.scale.norms);
        parts.set(SYMMETRY_SPAN_CORE.id, { id: SYMMETRY_SPAN_CORE.id, component: thetaComponent(r.corrected, normed), iq: normed, outside: sspanOutside(r) });
      }
    }
    if (mrot.session?.status === "finished" && mrot.data.scale.norms) {
      const r = computeMrotResult(mrot.session, mrot.data);
      if (r.corrected) {
        const normed = mrotIq(r.corrected, mrot.data.scale.norms);
        parts.set(MENTAL_ROTATION_CORE.id, { id: MENTAL_ROTATION_CORE.id, component: thetaComponent(r.corrected, normed), iq: normed, outside: mrotOutside(r) });
      }
    }
    if (scode.session?.status === "finished") {
      const r = computeScodeResult(scode.session, scode.data);
      if (r.pooled) parts.set(SYMBOL_CODING_CORE.id, { id: SYMBOL_CODING_CORE.id, component: scodeComponent(r.pooled), iq: r.pooled.iq, outside: scodeOutside(r) });
    }
    if (vocab.session?.status === "finished" && vocab.data.scale.norms) {
      const r = computeVocabResult(vocab.session, vocab.data);
      if (r.corrected) {
        const normed = vocabIq(r.corrected, vocab.data.scale.norms);
        parts.set(VOCABULARY_CORE.id, { id: VOCABULARY_CORE.id, component: thetaComponent(r.corrected, normed), iq: normed, outside: vocabOutside(r) });
      }
    }
    return parts;
  }, [locale, matrix, sspan, mrot, scode, vocab]);
}

/** A value with its interval, as one line: "about 95%" normally, "rough" when a mark makes it a guide only. */
function rangeText(t: Translate, score: NormedScore, outside: boolean): string {
  return t(outside ? "std.result.rangeOutside" : "std.result.range", { lo: formatScoreBound(score.lo, t), hi: formatScoreBound(score.hi, t) });
}

/** The big value of the composite: its label, the number and its interval. */
function BigValue({ label, score, outside, kind }: { readonly label: string; readonly score: NormedScore; readonly outside: boolean; readonly kind: string }) {
  const t = useT();
  return (
    <div className={styles.big} data-composite-value={kind}>
      <p className={styles.bigLabel}>{label}</p>
      <p className={styles.bigNumber}>{formatScoreBound(score.value, t)}</p>
      <p className={styles.bigRange}>{rangeText(t, score, outside)}</p>
    </div>
  );
}

/**
 * The standard mode's result (#18, owner's decision 2026-12-17): the
 * composite of the visible tasks it combines, on the IQ-style scale and, in
 * the Japanese display, the deviation-style one, each with its interval and
 * in plain words; then each task's value with the way to its result and to
 * its Standard form; the assumptions, the method and the limits stay one
 * step away. Loaded on demand with its data; suspends while the data loads.
 */
export function CompositeCard() {
  const t = useT();
  const [locale] = useLocale();
  const { data } = useAppState();
  const { model } = use(compositeData());
  const tests = useVisibleTests();
  const states = useTestStates();
  const parts = useParts();
  const norms = data.scale.norms;
  const combined: AnyTestDefinition[] = tests.filter((test) => (model.components as readonly string[]).includes(test.core.id));
  const ready = combined.map((test) => parts.get(test.core.id));
  if (!norms || combined.length < 2 || ready.some((p) => p === undefined)) return null;
  const list = ready as Part[];
  const outside = list.some((p) => p.outside);
  const composite = compositeOf(
    list.map((p) => p.component),
    model,
    norms,
  );
  const busy = states.some((s) => s.session?.status === "in-progress");
  return (
    <section className={styles.card} aria-labelledby="composite-heading" data-composite>
      <h2 id="composite-heading" className={styles.visuallyHidden}>
        {t("std.result.iq")}
      </h2>
      <div className={styles.values}>
        <BigValue label={t("std.result.iq")} score={composite.iq} outside={outside} kind="iq" />
        {locale === "ja" && <BigValue label={t("std.result.deviation")} score={composite.deviation} outside={outside} kind="deviation" />}
      </div>
      <p className={shared.muted} data-composite-caution>
        {t("std.result.caution")}
      </p>
      {outside && (
        <p className={shared.muted} data-composite-outside>
          {t("composite.outside")}
        </p>
      )}

      <h3 className={styles.eachHeading}>{t("std.result.each")}</h3>
      <ul className={styles.each} data-composite-each>
        {combined.map((test, i) => {
          const part = list[i] as Part;
          const id = test.core.id;
          // The longer form is offered only where the task has a shorter one: a task with a single form was already taken in full.
          const [standard, shorter] = test.roles.startPaths;
          return (
            <li key={id} className={styles.row} data-composite-task={id}>
              <span className={styles.rowName} id={`composite-${id}-name`}>
                {test.name(t)}
              </span>
              <span className={styles.rowValue} data-composite-task-value>
                {t(part.outside ? "std.result.taskValueOutside" : "std.result.taskValue", {
                  value: formatScoreBound(part.iq.value, t),
                  lo: formatScoreBound(part.iq.lo, t),
                  hi: formatScoreBound(part.iq.hi, t),
                })}
              </span>
              <span className={styles.rowLinks}>
                <Link
                  id={`composite-${id}-result`}
                  to={test.roles.resultPath}
                  className={shared.textLink}
                  aria-labelledby={`composite-${id}-result composite-${id}-name`}
                >
                  {t("std.result.details")}
                </Link>
                {!busy && standard && shorter && (
                  <Link
                    id={`composite-${id}-standard`}
                    to={standard}
                    className={buttonClass("secondary")}
                    aria-labelledby={`composite-${id}-standard composite-${id}-name`}
                    data-composite-standard
                  >
                    {t("std.result.standard")}
                  </Link>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      <p className={shared.muted} data-composite-standard-note>
        {t("std.result.standardNote")}
      </p>

      <details className={styles.more}>
        <summary>{t("std.result.more")}</summary>
        <p data-composite-label>{t("composite.iq")}</p>
        <p className={shared.muted} data-composite-experimental>
          {t("composite.experimental")}
        </p>
        <p data-composite-assumptions>{t("composite.assumptions", { rho: model.rho, rhoLo: model.rhoRange[0], rhoHi: model.rhoRange[1], tau: model.tau })}</p>
        <p>{t("composite.formula")}</p>
        <p className={shared.muted}>{t("composite.limits")}</p>
      </details>
      {!busy && <CompositeShareSection composite={composite} scale={norms} outside={outside} />}
    </section>
  );
}

/**
 * Sharing the composite (#18): the post text, editable, with its weighted
 * length and the link to X's post screen, and the image. Both say the
 * composite in the standard mode's short words; the details stay on the site.
 * The text follows the value again when the value changes.
 */
function CompositeShareSection({ composite, scale, outside }: { readonly composite: Composite; readonly scale: CompositeScale; readonly outside: boolean }) {
  const t = useT();
  const [locale] = useLocale();
  const textId = useId();
  const counterId = useId();
  const share = compositeShare(t, locale, composite, scale, outside);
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
        {tooLong ? (
          <button type="button" className={results.shareLink} disabled>
            {t("result.share.open")}
          </button>
        ) : (
          <a className={results.shareLink} href={buildIntentUrl(text)} target="_blank" rel="noopener noreferrer">
            {t("result.share.open")}
            <span className={results.visuallyHidden}> {t("common.newTab")}</span>
          </a>
        )}
      </div>
      <ShareImage card={share.card} text={text} disabled={tooLong} />
    </section>
  );
}
