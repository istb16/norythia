import { use, useMemo } from "react";
import { scodeComponent, thetaComponent } from "../../core/composite/components.ts";
import { compositeOf, type CompositeComponent } from "../../core/composite/compute.ts";
import { loadCompositeData } from "../../core/composite/load.ts";
import type { CompositeData } from "../../core/composite/schemas.ts";
import { defaultReference, estimateNormed } from "../../core/norms/norms.ts";
import { computeResult, isOutsideClaim } from "../../core/session/engine.ts";
import { isOutsideClaim as sspanOutside } from "../../core/symmetry-span/conditions.ts";
import { SYMMETRY_SPAN_CORE } from "../../core/symmetry-span/definition.ts";
import { computeSspanResult } from "../../core/symmetry-span/engine.ts";
import { normedIq } from "../../core/symmetry-span/norms.ts";
import { isOutsideClaim as scodeOutside } from "../../core/symbol-coding/conditions.ts";
import { SYMBOL_CODING_CORE } from "../../core/symbol-coding/definition.ts";
import { computeScodeResult } from "../../core/symbol-coding/engine.ts";
import { useLocale, useT } from "../../i18n/index.ts";
import { useAppState, useTestState } from "../AppState.tsx";
import { NormScore } from "../NormScores.tsx";
import shared from "../screen.module.css";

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

type Inputs = { readonly components: readonly CompositeComponent[]; readonly outside: boolean };

/** Each task's component and marks, or null while a task has no value to combine. */
function useInputs(): Inputs | null {
  const [locale] = useLocale();
  const matrix = useAppState();
  const sspan = useTestState(SYMMETRY_SPAN_CORE);
  const scode = useTestState(SYMBOL_CODING_CORE);
  return useMemo(() => {
    if (matrix.session?.status !== "finished" || sspan.session?.status !== "finished" || scode.session?.status !== "finished") return null;
    const m = computeResult(matrix.session, matrix.data);
    const norms = matrix.data.scale.norms;
    const s = computeSspanResult(sspan.session, sspan.data);
    const c = computeScodeResult(scode.session, scode.data);
    const sspanNorms = sspan.data.scale.norms;
    if (!m.corrected || !norms || !s.corrected || !sspanNorms || !c.pooled) return null;
    return {
      components: [
        thetaComponent(m.corrected, estimateNormed(m.corrected, defaultReference(norms, locale).overall, norms)),
        thetaComponent(s.corrected, normedIq(s.corrected, sspanNorms)),
        scodeComponent(c.pooled),
      ],
      outside: isOutsideClaim(m) || sspanOutside(s) || scodeOutside(c),
    };
  }, [locale, matrix, sspan, scode]);
}

/**
 * The combined mode's composite (#18): the estimate on the IQ-style scale and,
 * in the Japanese display, the deviation-style one, each with its interval;
 * the assumptions, how it is computed and its limits. Loaded on demand with
 * its data; suspends while the data loads.
 */
export function CompositeCard() {
  const t = useT();
  const [locale] = useLocale();
  const { data } = useAppState();
  const { model } = use(compositeData());
  const inputs = useInputs();
  const norms = data.scale.norms;
  if (!inputs || !norms) return null;
  const composite = compositeOf(inputs.components, model, norms);
  return (
    <section className={shared.section} aria-labelledby="composite-heading" data-composite>
      <h2 id="composite-heading" className={shared.sectionTitle}>
        {t("composite.heading")}
      </h2>
      <NormScore label={t("composite.iq")} score={composite.iq} kind="iq" outside={inputs.outside} />
      {locale === "ja" && <NormScore label={t("composite.deviation")} score={composite.deviation} kind="deviation" outside={inputs.outside} />}
      {inputs.outside && (
        <p className={shared.muted} data-composite-outside>
          {t("composite.outside")}
        </p>
      )}
      <p className={shared.muted} data-composite-experimental>
        {t("composite.experimental")}
      </p>
      <p data-composite-assumptions>
        {t("composite.assumptions", { rho: model.rho, rhoLo: model.rhoRange[0], rhoHi: model.rhoRange[1], tau: model.tau })}
      </p>
      <details>
        <summary>{t("composite.method")}</summary>
        <p>{t("composite.formula")}</p>
      </details>
      <p className={shared.muted}>{t("composite.limits")}</p>
    </section>
  );
}
