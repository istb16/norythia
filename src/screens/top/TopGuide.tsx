import type { JSX } from "react";
import { useVisibleTests } from "../../battery/context.ts";
import { CellFigure } from "../../components/matrix/CellFigure.tsx";
import { MATRIX_CORE } from "../../core/session/definition.ts";
import { OPTION_COUNT } from "../../core/data/schemas.ts";
import { SYMMETRY_SPAN_CORE } from "../../core/symmetry-span/definition.ts";
import { MENTAL_ROTATION_CORE } from "../../core/mental-rotation/definition.ts";
import { SYMBOL_CODING_CORE } from "../../core/symbol-coding/definition.ts";
import { VOCABULARY_CORE } from "../../core/vocabulary/definition.ts";
import { useT, type MessageKey } from "../../i18n/index.ts";
import { useTestState } from "../AppState.tsx";
import { CubeFigure } from "../mental-rotation/figures.tsx";
import shared from "../screen.module.css";
import { Glyph } from "../symbol-coding/Glyph.tsx";
import { CODING_EXAMPLE, MATRIX_EXAMPLE, ROTATION_EXAMPLE, VOCAB_EXAMPLE, spanSquares, symmetricPattern } from "./examples.ts";
import { FlowSection, PrivacySection, ResultSection } from "./sections.tsx";
import styles from "./TopGuide.module.css";

/** The grid side of a figural item: the given cells and the empty one. */
const MATRIX_SIZE = 3;

/** Each registered test's ability line, in registry order. */
const ABILITY_KEYS: Readonly<Record<string, MessageKey>> = {
  [MATRIX_CORE.id]: "guide.ability.matrix",
  [SYMMETRY_SPAN_CORE.id]: "guide.ability.symmetrySpan",
  [MENTAL_ROTATION_CORE.id]: "guide.ability.mentalRotation",
  [SYMBOL_CODING_CORE.id]: "guide.ability.symbolCoding",
  [VOCABULARY_CORE.id]: "guide.ability.vocabulary",
};

/** Two panels: answering from knowledge (a book) and finding a rule in a new sequence. */
function FluidFigure() {
  const t = useT();
  return (
    <svg className={styles.gfFigure} viewBox="0 0 320 120" role="img" aria-label={t("guide.gf.figure")} data-guide-figure="gf">
      <rect className={styles.panel} x="1" y="1" width="148" height="118" rx="6" />
      <rect className={styles.panel} x="171" y="1" width="148" height="118" rx="6" />
      {/* A book: two pages and lines of text. */}
      <path className={styles.ink} d="M30 34 L75 28 L75 92 L30 98 Z M120 34 L75 28 L75 92 L120 98 Z" fill="none" strokeWidth="3" strokeLinejoin="round" />
      {[44, 56, 68, 80].map((y) => (
        <g key={y}>
          <line className={styles.muted} x1="38" y1={y} x2="68" y2={y - 4} strokeWidth="2" />
          <line className={styles.muted} x1="82" y1={y - 4} x2="112" y2={y} strokeWidth="2" />
        </g>
      ))}
      {/* A sequence that grows, then an empty cell. */}
      {[0, 1, 2].map((i) => (
        <circle key={i} className={styles.accent} cx={192 + i * 30} cy="60" r={5 + i * 4} />
      ))}
      <rect className={styles.empty} x="272" y="40" width="36" height="40" rx="4" strokeWidth="2" strokeDasharray="5 4" />
      <text className={styles.mark} x="290" y="67" textAnchor="middle">
        ?
      </text>
    </svg>
  );
}

function MatrixExample() {
  const t = useT();
  return (
    <div className={styles.example} data-guide-example="matrix">
      <p>{t("guide.example.matrix.body", { size: MATRIX_SIZE, options: OPTION_COUNT })}</p>
      <div className={styles.matrixRow}>
        <div className={styles.matrix} role="img" aria-label={t("guide.example.matrix.figure")} data-guide-figure="matrix">
          {MATRIX_EXAMPLE.cells.map((cell, i) => (
            <div key={i} className={styles.cell}>
              <CellFigure cell={cell} />
            </div>
          ))}
          <div className={`${styles.cell ?? ""} ${styles.emptyCell ?? ""}`} aria-hidden="true">
            ?
          </div>
        </div>
        <ul className={styles.rules}>
          <li>
            <span className={styles.arrow} aria-hidden="true">
              →
            </span>
            {t("guide.example.matrix.row")}
          </li>
          <li>
            <span className={styles.arrow} aria-hidden="true">
              ↓
            </span>
            {t("guide.example.matrix.column")}
          </li>
        </ul>
      </div>
      <ul className={styles.options} aria-label={t("guide.example.matrix.options")}>
        {MATRIX_EXAMPLE.options.map((cell, i) => (
          <li
            key={i}
            className={i === MATRIX_EXAMPLE.answer ? `${styles.option ?? ""} ${styles.answer ?? ""}` : styles.option}
            data-answer={i === MATRIX_EXAMPLE.answer || undefined}
          >
            <div className={styles.cell} role="img" aria-label={t("guide.example.matrix.option", { n: i + 1 })}>
              <CellFigure cell={cell} />
            </div>
            <span aria-hidden="true">{i + 1}</span>
          </li>
        ))}
      </ul>
      <p>{t("guide.example.matrix.answer", { n: MATRIX_EXAMPLE.answer + 1 })}</p>
    </div>
  );
}

/** A grid of `rows` × `cols` with numbered or filled cells. */
function SpanGrid({ rows, cols, marks, label, figure }: { rows: number; cols: number; marks: readonly (readonly [number, string | null])[]; label: string; figure: string }) {
  const lines = [];
  for (let r = 1; r < rows; r++) lines.push(<line key={`r${r}`} className={styles.gridLine} x1={0} y1={r} x2={cols} y2={r} strokeWidth={0.04} />);
  for (let c = 1; c < cols; c++) lines.push(<line key={`c${c}`} className={styles.gridLine} x1={c} y1={0} x2={c} y2={rows} strokeWidth={0.04} />);
  return (
    <svg className={styles.spanFigure} viewBox={`0 0 ${cols} ${rows}`} role="img" aria-label={label} data-guide-figure={figure}>
      <rect className={styles.paper} x={0} y={0} width={cols} height={rows} />
      {marks.map(([cell, text]) => (
        <g key={cell}>
          <rect className={text === null ? styles.square : styles.chosen} x={cell % cols} y={Math.floor(cell / cols)} width={1} height={1} />
          {text !== null && (
            <text className={styles.cellNumber} x={(cell % cols) + 0.5} y={Math.floor(cell / cols) + 0.7} textAnchor="middle">
              {text}
            </text>
          )}
        </g>
      ))}
      {lines}
      <rect className={styles.gridLine} x={0} y={0} width={cols} height={rows} fill="none" strokeWidth={0.08} />
    </svg>
  );
}

function SpanExample() {
  const t = useT();
  const { data } = useTestState(SYMMETRY_SPAN_CORE);
  const { rows, cols } = data.model.grid;
  const size = data.model.pattern.size;
  const cells = symmetricPattern(size);
  const [first, second] = spanSquares(rows, cols);
  return (
    <div className={styles.example} data-guide-example="symmetry-span">
      <p>{t("guide.example.span.body", { rows, cols })}</p>
      <ol className={styles.steps}>
        <li>
          <svg className={styles.spanFigure} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={t("guide.example.span.patternLabel")} data-guide-figure="pattern" shapeRendering="crispEdges">
            <rect className={styles.paper} x={0} y={0} width={size} height={size} />
            {cells.map((black, i) => (black ? <rect key={i} className={styles.inkFill} x={i % size} y={Math.floor(i / size)} width={1} height={1} /> : null))}
            <line className={styles.axis} x1={size / 2} y1={0} x2={size / 2} y2={size} strokeWidth={0.08} strokeDasharray="0.3 0.2" />
          </svg>
          <span>{t("guide.example.span.judge")}</span>
        </li>
        <li>
          <SpanGrid rows={rows} cols={cols} marks={[[first, null]]} label={t("guide.example.span.gridLabel", { n: 1 })} figure="square" />
          <span>{t("guide.example.span.remember")}</span>
        </li>
        <li>
          <SpanGrid
            rows={rows}
            cols={cols}
            marks={[
              [first, "1"],
              [second, "2"],
            ]}
            label={t("guide.example.span.recallLabel")}
            figure="recall"
          />
          <span>{t("guide.example.span.recall")}</span>
        </li>
      </ol>
    </div>
  );
}

function RotationExample() {
  const t = useT();
  const { cubes, target, turned, mirrored } = ROTATION_EXAMPLE;
  const figures = [
    { key: "target", angle: target, mirror: false, label: t("guide.example.rotation.target") },
    { key: "turned", angle: turned, mirror: false, label: t("guide.example.rotation.turned") },
    { key: "mirrored", angle: mirrored, mirror: true, label: t("guide.example.rotation.mirrored") },
  ];
  return (
    <div className={styles.example} data-guide-example="mental-rotation">
      <p>{t("guide.example.rotation.body")}</p>
      <ul className={styles.figures}>
        {figures.map((f) => (
          <li key={f.key} className={f.key === "target" ? styles.target : undefined} data-rotation={f.key}>
            <CubeFigure cubes={cubes} angle={f.angle} mirrored={f.mirror} label={f.label} />
            <span aria-hidden="true">{f.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function CodingExample() {
  const t = useT();
  const asked = CODING_EXAMPLE.key[CODING_EXAMPLE.asked];
  if (!asked) return null;
  return (
    <div className={styles.example} data-guide-example="symbol-coding">
      <p>{t("guide.example.coding.body")}</p>
      <div className={styles.coding}>
        <figure className={styles.codingKey}>
          <figcaption>{t("guide.example.coding.key")}</figcaption>
          <ul className={styles.keyRow}>
            {CODING_EXAMPLE.key.map(({ digit, segments }, i) => (
              <li key={digit}>
                <Glyph segments={segments} label={t("guide.example.coding.glyph", { n: i + 1 })} />
                <span>{digit}</span>
              </li>
            ))}
          </ul>
        </figure>
        <figure className={styles.codingAsked}>
          <figcaption>{t("guide.example.coding.asked")}</figcaption>
          <Glyph segments={asked.segments} label={t("guide.example.coding.glyph", { n: CODING_EXAMPLE.asked + 1 })} />
        </figure>
      </div>
      <p>{t("guide.example.coding.answer", { digit: asked.digit })}</p>
    </div>
  );
}

function VocabExample() {
  const t = useT();
  const { target, options, answer } = VOCAB_EXAMPLE;
  return (
    <div className={styles.example} data-guide-example="vocabulary">
      <p>{t("guide.example.vocabulary.body")}</p>
      <dl className={styles.vocab}>
        <dt>{t("guide.example.vocabulary.word")}</dt>
        <dd className={styles.vocabWord} lang="en">
          {target}
        </dd>
        <dt>{t("guide.example.vocabulary.options")}</dt>
        <dd>
          <ul className={styles.vocabOptions}>
            {options.map((option) => (
              <li key={option} lang="en">
                {option}
              </li>
            ))}
          </ul>
        </dd>
      </dl>
      <p>
        {t("guide.example.vocabulary.answer", { answer: options[answer] ?? "" })}
      </p>
    </div>
  );
}

const EXAMPLES: Readonly<Record<string, () => JSX.Element | null>> = {
  [MATRIX_CORE.id]: MatrixExample,
  [SYMMETRY_SPAN_CORE.id]: SpanExample,
  [MENTAL_ROTATION_CORE.id]: RotationExample,
  [SYMBOL_CODING_CORE.id]: CodingExample,
  [VOCABULARY_CORE.id]: VocabExample,
};

/**
 * The explanation below the entries (#19), loaded on demand: what the tasks
 * measure, what fluid reasoning is, and an example of each registered task.
 */
export default function TopGuide() {
  const t = useT();
  const tests = useVisibleTests();
  const hasMatrix = tests.some((test) => test.core.id === MATRIX_CORE.id);
  return (
    <div className={styles.guide} data-top-guide>
      <section className={shared.section} aria-labelledby="guide-abilities">
        <h2 id="guide-abilities" className={shared.sectionTitle}>
          {t("guide.abilities.heading")}
        </h2>
        <ul className={styles.abilities}>
          {tests.map((test) => {
            const key = ABILITY_KEYS[test.core.id];
            return key ? (
              <li key={test.core.id} data-ability={test.core.id}>
                <strong>{test.name(t)}</strong>
                <span>{t(key)}</span>
              </li>
            ) : null;
          })}
        </ul>
      </section>

      {hasMatrix && (
        <section className={shared.section} aria-labelledby="guide-gf">
          <h2 id="guide-gf" className={shared.sectionTitle}>
            {t("guide.gf.heading")}
          </h2>
          <FluidFigure />
          <div className={styles.columns}>
            <div>
              <h3 className={styles.subTitle}>{t("guide.gf.known.title")}</h3>
              <p>{t("guide.gf.known.body")}</p>
            </div>
            <div>
              <h3 className={styles.subTitle}>{t("guide.gf.novel.title")}</h3>
              <p>{t("guide.gf.novel.body")}</p>
            </div>
          </div>
        </section>
      )}

      <section className={shared.section} aria-labelledby="guide-examples">
        <h2 id="guide-examples" className={shared.sectionTitle}>
          {t("guide.examples.heading")}
        </h2>
        <p className={shared.muted}>{t("guide.examples.note")}</p>
        {tests.map((test) => {
          const Example = EXAMPLES[test.core.id];
          return Example ? (
            <div key={test.core.id} className={styles.exampleBlock}>
              <h3 className={styles.subTitle}>{test.name(t)}</h3>
              <Example />
            </div>
          ) : null;
        })}
      </section>

      <FlowSection />
      {hasMatrix && <ResultSection />}
      <PrivacySection />
    </div>
  );
}
