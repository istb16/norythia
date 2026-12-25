import { use, useMemo } from "react";
import { useVisibleTests, type AnyTestDefinition } from "../../battery/context.ts";
import { buttonClass } from "../../components/ui/Button.tsx";
import { scodeComponent, thetaComponent } from "../../core/composite/components.ts";
import { compositeOf, type WeightedComponent } from "../../core/composite/compute.ts";
import { loadCompositeData } from "../../core/composite/load.ts";
import type { CompositeData, CompositeModel } from "../../core/composite/schemas.ts";
import { mrotNotes } from "../../core/mental-rotation/conditions.ts";
import { MENTAL_ROTATION_CORE } from "../../core/mental-rotation/definition.ts";
import { computeMrotResult } from "../../core/mental-rotation/engine.ts";
import { normedIq as mrotIq } from "../../core/mental-rotation/norms.ts";
import { defaultReference, estimateNormed, type NormedScore } from "../../core/norms/norms.ts";
import { claimNotes } from "../../core/session/conditions.ts";
import { MATRIX_CORE } from "../../core/session/definition.ts";
import { computeResult } from "../../core/session/engine.ts";
import { scodeNotes } from "../../core/symbol-coding/conditions.ts";
import { SYMBOL_CODING_CORE } from "../../core/symbol-coding/definition.ts";
import { computeScodeResult } from "../../core/symbol-coding/engine.ts";
import { sspanNotes } from "../../core/symmetry-span/conditions.ts";
import { SYMMETRY_SPAN_CORE } from "../../core/symmetry-span/definition.ts";
import { computeSspanResult } from "../../core/symmetry-span/engine.ts";
import { normedIq as sspanIq } from "../../core/symmetry-span/norms.ts";
import { vocabNotes } from "../../core/vocabulary/conditions.ts";
import { VOCABULARY_CORE } from "../../core/vocabulary/definition.ts";
import { computeVocabResult } from "../../core/vocabulary/engine.ts";
import { normedIq as vocabIq } from "../../core/vocabulary/norms.ts";
import { useLocale, useT, type Translate } from "../../i18n/index.ts";
import { Link } from "../../router/router.tsx";
import { useAppState, useTestState, useTestStates } from "../AppState.tsx";
import { edgeText, formatScoreBound } from "../format.ts";
import shared from "../screen.module.css";
import styles from "./CompositeCard.module.css";
import { BigValue, lineRange } from "./BigValue.tsx";
import { MATRIX_REASONS, MROT_REASONS, SCODE_REASONS, SSPAN_REASONS, VOCAB_REASONS, outsideReasons, type OutsideReason } from "./reasons.ts";
import { ShareSection } from "./ShareSection.tsx";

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

/** One task's part of the composite: its component with the weight of the form taken, its own estimate on the IQ-style scale, why its interval is a guide only (none when it is not), and whether it was taken in its Detailed form (never for a task with one form). */
type Part = { readonly id: string; readonly component: WeightedComponent; readonly iq: NormedScore; readonly reasons: readonly OutsideReason[]; readonly detailed: boolean };

/**
 * Each finished task's part, by id; a task without a value to combine has
 * none. Every value is the one the task's own result screen shows.
 */
function useParts(weights: CompositeModel["weights"]): ReadonlyMap<string, Part> {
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
        parts.set(MATRIX_CORE.id, { id: MATRIX_CORE.id, component: { ...thetaComponent(r.corrected, normed), weight: weights.matrix[matrix.session.mode] }, iq: normed.iq, reasons: claimNotes(r.outsideClaim).map((note) => MATRIX_REASONS[note]), detailed: matrix.session.mode === "standard" });
      }
    }
    if (sspan.session?.status === "finished" && sspan.data.scale.norms) {
      const r = computeSspanResult(sspan.session, sspan.data);
      if (r.corrected) {
        const normed = sspanIq(r.corrected, sspan.data.scale.norms);
        parts.set(SYMMETRY_SPAN_CORE.id, { id: SYMMETRY_SPAN_CORE.id, component: { ...thetaComponent(r.corrected, normed), weight: weights["symmetry-span"][sspan.session.form] }, iq: normed, reasons: sspanNotes(r).map((note) => SSPAN_REASONS[note]), detailed: sspan.session.form === "standard" });
      }
    }
    if (mrot.session?.status === "finished" && mrot.data.scale.norms) {
      const r = computeMrotResult(mrot.session, mrot.data);
      if (r.corrected) {
        const normed = mrotIq(r.corrected, mrot.data.scale.norms);
        parts.set(MENTAL_ROTATION_CORE.id, { id: MENTAL_ROTATION_CORE.id, component: { ...thetaComponent(r.corrected, normed), weight: weights["mental-rotation"][mrot.session.form] }, iq: normed, reasons: mrotNotes(r).map((note) => MROT_REASONS[note]), detailed: mrot.session.form === "standard" });
      }
    }
    if (scode.session?.status === "finished") {
      const r = computeScodeResult(scode.session, scode.data);
      if (r.pooled) parts.set(SYMBOL_CODING_CORE.id, { id: SYMBOL_CODING_CORE.id, component: { ...scodeComponent(r.pooled), weight: weights["symbol-coding"][scode.session.form] }, iq: r.pooled.iq, reasons: scodeNotes(r).map((note) => SCODE_REASONS[note]), detailed: false });
    }
    if (vocab.session?.status === "finished" && vocab.data.scale.norms) {
      const r = computeVocabResult(vocab.session, vocab.data);
      if (r.corrected) {
        const normed = vocabIq(r.corrected, vocab.data.scale.norms);
        parts.set(VOCABULARY_CORE.id, { id: VOCABULARY_CORE.id, component: { ...thetaComponent(r.corrected, normed), weight: weights.vocabulary[vocab.session.form] }, iq: normed, reasons: vocabNotes(r).map((note) => VOCAB_REASONS[note]), detailed: vocab.session.form === "standard" });
      }
    }
    return parts;
  }, [locale, weights, matrix, sspan, mrot, scode, vocab]);
}

/** A task's value with its interval, in one line. */
function taskValueText(t: Translate, { iq, reasons }: Part): string {
  const value = formatScoreBound(iq.value, t);
  const edge = edgeText(iq.lo, iq.hi, t);
  if (edge !== null) return t("std.result.taskValueEdge", { value, edge });
  return t(reasons.length > 0 ? "std.result.taskValueOutside" : "std.result.taskValue", {
    value,
    lo: formatScoreBound(iq.lo, t),
    hi: formatScoreBound(iq.hi, t),
  });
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
  const parts = useParts(model.weights);
  const norms = data.scale.norms;
  const combined: AnyTestDefinition[] = tests.filter((test) => (model.components as readonly string[]).includes(test.core.id));
  const ready = combined.map((test) => parts.get(test.core.id));
  if (!norms || combined.length < 2 || ready.some((p) => p === undefined)) return null;
  const list = ready as Part[];
  const reasons = outsideReasons(list);
  const outside = reasons.length > 0;
  // Any task taken in its Detailed form (one that also has a shorter form) brings the intervals into the post text.
  const detailed = list.some((p) => p.detailed);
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
        <BigValue label={t("std.result.iq")} score={composite.iq} outside={outside} kind="iq" range={lineRange(norms.scores.iq, norms.display)} />
        {locale === "ja" && (
          <BigValue label={t("std.result.deviation")} score={composite.deviation} outside={outside} kind="deviation" range={lineRange(norms.scores.deviation, norms.display)} />
        )}
      </div>
      <p className={shared.muted} data-composite-caution>
        {t("std.result.caution")}
      </p>
      {reasons.map((reason) => (
        <p key={reason} className={shared.muted} data-composite-outside={reason}>
          {t(`std.result.reason.${reason}`)}
        </p>
      ))}

      {/* Sharing is the main next step, so it follows the value; each task and the longer forms come after (2026-12-21). */}
      {!busy && <ShareSection scores={{ iq: composite.iq, deviation: locale === "ja" ? composite.deviation : null }} scale={norms} outside={outside} detailed={detailed} />}

      {/* Folded: the combined value and sharing are the main way on (owner's decision 2026-12-25). */}
      <details className={styles.more} data-composite-tasks>
        <summary>{t("std.result.each")}</summary>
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
                  {taskValueText(t, part)}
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
      </details>

      <details className={styles.more} data-composite-method>
        <summary>{t("std.result.more")}</summary>
        <p data-composite-label>{t("composite.iq")}</p>
        <p className={shared.muted} data-composite-experimental>
          {t("composite.experimental")}
        </p>
        <p data-composite-assumptions>{t("composite.assumptions", { rho: model.rho, rhoLo: model.rhoRange[0], rhoHi: model.rhoRange[1], tau: model.tau })}</p>
        <p>{t("composite.formula")}</p>
        <p>{t("composite.weights", { base: model.weights.matrix.short.toFixed(1) })}</p>
        <ul data-composite-weights>
          {combined.map((test, i) => (
            <li key={test.core.id} data-composite-weight={test.core.id}>
              {test.name(t)}: {(list[i] as Part).component.weight.toFixed(1)}
            </li>
          ))}
        </ul>
        <p className={shared.muted}>{t("composite.limits")}</p>
      </details>
    </section>
  );
}
