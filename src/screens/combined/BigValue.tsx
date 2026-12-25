import type { CompositeScale } from "../../core/composite/compute.ts";
import type { NormedScore } from "../../core/norms/norms.ts";
import { useT, type Translate } from "../../i18n/index.ts";
import { formatScore, formatScoreBound } from "../format.ts";
import styles from "./CompositeCard.module.css";

/** A value with its interval, as one line: "about 95%" normally, "rough" when a mark makes it a guide only. */
function rangeText(t: Translate, score: NormedScore, outside: boolean): string {
  return t(outside ? "std.result.rangeOutside" : "std.result.range", { lo: formatScoreBound(score.lo, t), hi: formatScoreBound(score.hi, t) });
}

/** The shown span of a scale: its mean and SD over the display's z range. */
type LineRange = { readonly min: number; readonly max: number };

export function lineRange(score: { readonly mean: number; readonly sd: number }, display: CompositeScale["display"]): LineRange {
  return { min: score.mean + display.zMin * score.sd, max: score.mean + display.zMax * score.sd };
}

const LINE_WIDTH = 300;
const LINE_PAD = 20;

/**
 * The value on its line (#18): the display's span with its two ends, the
 * interval as a band and the value as a dot. It repeats the words above it,
 * so it is hidden from assistive technology.
 */
function ValueLine({ score, range, kind }: { readonly score: NormedScore; readonly range: LineRange; readonly kind: string }) {
  const x = (v: number) => LINE_PAD + Math.min(LINE_WIDTH, Math.max(0, ((v - range.min) / (range.max - range.min)) * LINE_WIDTH));
  const lo = x(score.lo.value);
  const hi = x(score.hi.value);
  return (
    <svg className={styles.line} viewBox={`0 0 ${LINE_WIDTH + LINE_PAD * 2} 64`} aria-hidden="true" focusable="false" data-composite-line={kind}>
      <line className={styles.lineAxis} x1={LINE_PAD} y1={28} x2={LINE_WIDTH + LINE_PAD} y2={28} strokeWidth={2} strokeLinecap="round" />
      {[LINE_PAD, LINE_WIDTH + LINE_PAD].map((end) => (
        <line key={end} className={styles.lineAxis} x1={end} y1={22} x2={end} y2={34} strokeWidth={2} strokeLinecap="round" />
      ))}
      <rect className={styles.lineBand} x={lo} y={16} width={Math.max(4, hi - lo)} height={24} rx={6} strokeWidth={1.5} data-composite-band />
      <circle className={styles.lineDot} cx={x(score.value.value)} cy={28} r={9} strokeWidth={3} data-composite-dot />
      <text className={styles.lineEnd} x={LINE_PAD} y={58} textAnchor="middle">
        {formatScore(range.min)}
      </text>
      <text className={styles.lineEnd} x={LINE_WIDTH + LINE_PAD} y={58} textAnchor="middle">
        {formatScore(range.max)}
      </text>
    </svg>
  );
}

/** The big value of a mode's result: its label, the number, its line and its interval. */
export function BigValue({ label, score, outside, kind, range }: { readonly label: string; readonly score: NormedScore; readonly outside: boolean; readonly kind: string; readonly range: LineRange }) {
  const t = useT();
  return (
    <div className={styles.big} data-composite-value={kind}>
      <p className={styles.bigLabel}>{label}</p>
      <p className={styles.bigNumber}>{formatScoreBound(score.value, t)}</p>
      <ValueLine score={score} range={range} kind={kind} />
      <p className={styles.bigRange}>{rangeText(t, score, outside)}</p>
    </div>
  );
}
