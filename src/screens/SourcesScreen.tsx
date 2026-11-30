import { Page } from "../components/layout/Page.tsx";
import type { LoadedData } from "../core/data/load.ts";
import { cutpointsOf } from "../core/session/engine.ts";
import { SOURCES, sourcesForStep, type SourceEntry, type SourceStep } from "../core/sources/sources.ts";
import { useT, type FormatVars, type MessageKey } from "../i18n/index.ts";
import { useAppState } from "./AppState.tsx";
import shared from "./screen.module.css";
import styles from "./SourcesScreen.module.css";

/** The method sections in display order, with the source step each one cites. */
const METHOD_SECTIONS = [
  ["items", "items"],
  ["model", "model"],
  ["estimation", "estimation"],
  ["interval", "estimation"],
  ["selection", "selection"],
  ["stopping", null],
  ["timing", null],
  ["band", null],
  ["notScored", null],
  ["status", null],
] as const satisfies readonly (readonly [string, SourceStep | null])[];

/**
 * Placeholder values for the `method.*` text, all taken from the loaded
 * model, scale and item bank so the explanation cannot drift from the data.
 */
export function methodVars(data: Pick<LoadedData, "model" | "scale" | "items">): FormatVars {
  const { quadrature, selection, stopping, timing } = data.model;
  const cuts = cutpointsOf(data.scale);
  return {
    minItems: stopping.minItems,
    maxItems: stopping.maxItems,
    seTarget: stopping.seTarget.toFixed(2),
    itemSeconds: timing.itemSeconds,
    gridMin: quadrature.min,
    gridMax: quadrature.max,
    gridPoints: quadrature.points,
    topK: selection.topK,
    maxSameRule: selection.maxSameRule,
    bankSize: data.items.items.length,
    ...Object.fromEntries(cuts.map((c, i) => [`c${i + 1}`, String(c)])),
  };
}

function SourceItem({ entry }: { readonly entry: SourceEntry }) {
  const t = useT();
  const href = entry.doi !== undefined ? `https://doi.org/${entry.doi}` : entry.url;
  return (
    <li className={styles.entry} data-source={entry.id}>
      <p className={styles.citation}>
        <span>{entry.authors}</span> <span>({entry.year}).</span> <cite>{entry.title}</cite>.{" "}
        <span>{entry.venue}</span>.
      </p>
      <p>
        <a href={href} className={styles.link}>
          {entry.doi !== undefined ? t("sources.doi", { doi: entry.doi }) : t("sources.link")}
        </a>
      </p>
      <ul className={styles.usage}>
        {entry.usedFor.map((step) => {
          const key: MessageKey = `sources.usage.${step}`;
          return <li key={step}>{t(key)}</li>;
        })}
      </ul>
    </li>
  );
}

export type SourcesScreenProps = {
  /** The listed materials; the shipped list unless a test passes a fixture. */
  readonly sources?: readonly SourceEntry[];
};

export function SourcesScreen({ sources = SOURCES }: SourcesScreenProps) {
  const t = useT();
  const { data } = useAppState();
  const vars = methodVars(data);

  return (
    <Page title={t("sources.title")}>
      <p>{t("sources.intro")}</p>

      <section className={shared.section} aria-labelledby="sources-list">
        <h2 id="sources-list" className={shared.sectionTitle}>
          {t("sources.list.heading")}
        </h2>
        <p>{t("sources.list.intro")}</p>
        {sources.length === 0 ? (
          <p className={shared.muted}>{t("sources.empty")}</p>
        ) : (
          <ul className={styles.entries}>
            {sources.map((entry) => (
              <SourceItem key={entry.id} entry={entry} />
            ))}
          </ul>
        )}
        <p className={shared.notice}>{t("sources.note")}</p>
      </section>

      <section className={shared.section} aria-labelledby="sources-method">
        <h2 id="sources-method" className={shared.sectionTitle}>
          {t("sources.method.heading")}
        </h2>
        <p>{t("sources.method.intro")}</p>
        <p className={shared.notice}>{t("disclaimer.noIq")}</p>
        {METHOD_SECTIONS.map(([section, step]) => {
          const heading: MessageKey = `sources.section.${section}`;
          const body: MessageKey = `method.${section}`;
          const related = step === null ? [] : sourcesForStep(step, sources);
          return (
            <section key={section} className={styles.method} aria-labelledby={`method-${section}`} data-method={section}>
              <h3 id={`method-${section}`} className={styles.methodTitle}>
                {t(heading)}
              </h3>
              <p>{t(body, vars)}</p>
              {related.length > 0 && (
                <p className={shared.muted}>
                  {t("sources.method.related", { ids: related.map((s) => s.id).join(", ") })}
                </p>
              )}
            </section>
          );
        })}
      </section>
    </Page>
  );
}
