import { useId, type ReactNode } from "react";
import styles from "./TopArt.module.css";

/*
 * The top page's pictures (#18): drawn here from lines, circles and squares,
 * not taken from any item, practice or other test. They load with the top
 * page, so they import nothing but React and their styles. Every picture is
 * decoration next to its words and is hidden from assistive technology.
 */

/** Drawn inside an `aria-hidden` SVG of the given box. */
function Art({ box, className, children, name }: { readonly box: string; readonly className: string | undefined; readonly children: ReactNode; readonly name: string }) {
  return (
    <svg className={className} viewBox={box} aria-hidden="true" focusable="false" data-top-art={name}>
      {children}
    </svg>
  );
}

/** One shape of the picture's grid: a circle, a square or a triangle of size `s` centred on (x, y). */
function Shape({ kind, x, y, s, className }: { readonly kind: number; readonly x: number; readonly y: number; readonly s: number; readonly className: string | undefined }) {
  if (kind === 0) return <circle className={className} cx={x} cy={y} r={s / 2} />;
  if (kind === 1) return <rect className={className} x={x - s / 2} y={y - s / 2} width={s} height={s} rx={1} />;
  return <path className={className} d={`M${x} ${y - s / 2} L${x + s / 2} ${y + s / 2} L${x - s / 2} ${y + s / 2} Z`} />;
}

/** Three sizes, one per column; each row keeps one shape. */
const SIZES = [10, 14, 18] as const;

/**
 * The band's picture: three cards, a grid of shapes with its last cell left
 * open in front, a turned figure and a symbol key behind.
 */
export function HeroArt() {
  const cell = 24;
  return (
    <Art box="0 0 240 200" className={styles.hero} name="hero">
      {/* The back card: a symbol and its digit. */}
      <g transform="rotate(-8 70 70)">
        <rect className={styles.card} x="20" y="24" width="100" height="84" rx="8" />
        <path className={styles.stroke} d="M38 46 L60 46 L60 68 M38 68 L50 56" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path className={styles.stroke} d="M78 46 L100 68 M78 68 L100 46" strokeWidth="3" fill="none" strokeLinecap="round" />
        <rect className={styles.rule} x="36" y="92" width="68" height="2" rx="1" />
      </g>
      {/* The middle card: an L-shape and the same shape turned. */}
      <g transform="rotate(7 190 70)">
        <rect className={styles.card} x="140" y="22" width="88" height="84" rx="8" />
        <path className={styles.accentFill} d="M156 38 h12 v24 h12 v12 h-24 Z" />
        <path className={styles.warmFill} d="M188 44 h12 v24 h12 v12 h-24 Z" transform="rotate(40 200 62)" />
      </g>
      {/* The front card: a 3 × 3 grid whose last cell is open. */}
      <rect className={styles.card} x="64" y="70" width="112" height="112" rx="10" />
      {[0, 1, 2].flatMap((row) =>
        [0, 1, 2].map((col) => {
          const x = 84 + col * (cell + 12);
          const y = 90 + row * (cell + 12);
          if (row === 2 && col === 2) {
            return (
              <g key="open">
                <rect className={styles.open} x={x - cell / 2} y={y - cell / 2} width={cell} height={cell} rx="3" strokeWidth="1.5" strokeDasharray="4 3" />
                <text className={styles.question} x={x} y={y + 5} textAnchor="middle">
                  ?
                </text>
              </g>
            );
          }
          return <Shape key={`${row}${col}`} kind={row} x={x} y={y} s={SIZES[col] ?? 8} className={row === 1 ? styles.accentFill : styles.inkFill} />;
        }),
      )}
    </Art>
  );
}

/**
 * The band's pattern: the logo's dots and the grid's shapes, tiled faintly
 * across the band's whole width. The tile is a pattern, so it needs an id of
 * its own on each page.
 */
export function HeroPattern() {
  const id = useId();
  return (
    <svg className={styles.pattern} aria-hidden="true" focusable="false" data-top-art="pattern">
      <defs>
        <pattern id={id} width="120" height="120" patternUnits="userSpaceOnUse">
          {[0, 1, 2].flatMap((row) => [0, 1, 2].map((col) => <circle key={`${row}${col}`} cx={10 + col * 10} cy={10 + row * 10} r="2.5" />))}
          <rect x="70" y="16" width="22" height="22" rx="3" fill="none" strokeWidth="3" />
          <circle cx="30" cy="88" r="12" fill="none" strokeWidth="3" />
          <path d="M84 72 L98 96 L70 96 Z" fill="none" strokeWidth="3" strokeLinejoin="round" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

/** Each task's small picture, by the task's id: what one item looks like, in a few lines. */
const TASK_ART: Readonly<Record<string, () => ReactNode>> = {
  matrix: () => (
    <>
      {[0, 1, 2].flatMap((row) =>
        [0, 1, 2].map((col) =>
          row === 2 && col === 2 ? (
            <rect key="open" className={styles.open} x="44" y="44" width="14" height="14" rx="2" strokeWidth="1.5" strokeDasharray="3 2" />
          ) : (
            <Shape key={`${row}${col}`} kind={row} x={14 + col * 18} y={14 + row * 18} s={6 + col * 3} className={row === 1 ? styles.accentFill : styles.inkFill} />
          ),
        ),
      )}
    </>
  ),
  "symmetry-span": () => (
    <>
      {[0, 1, 2, 3].flatMap((row) =>
        [0, 1, 2, 3].map((col) => (
          <rect key={`${row}${col}`} className={(row === 1 && col === 2) || (row === 3 && col === 0) ? styles.accentFill : styles.cell} x={6 + col * 14} y={6 + row * 14} width="12" height="12" rx="2" />
        )),
      )}
      <text className={styles.cellNumber} x="41" y="31" textAnchor="middle">
        1
      </text>
      <text className={styles.cellNumber} x="13" y="59" textAnchor="middle">
        2
      </text>
    </>
  ),
  "mental-rotation": () => (
    <>
      <path className={styles.inkFill} d="M8 14 h8 v18 h10 v8 h-18 Z" />
      <path className={styles.stroke} d="M30 20 q6 -8 14 -2" fill="none" strokeWidth="2" strokeLinecap="round" />
      <path className={styles.stroke} d="M44 18 l1 -6 M44 18 l-6 -1" fill="none" strokeWidth="2" strokeLinecap="round" />
      <path className={styles.accentFill} d="M58 34 v8 h-18 v8 h-8 v-16 Z" />
    </>
  ),
  "symbol-coding": () => (
    <>
      <rect className={styles.cell} x="6" y="8" width="24" height="24" rx="3" />
      <rect className={styles.cell} x="34" y="8" width="24" height="24" rx="3" />
      <path className={styles.stroke} d="M12 14 L24 14 L24 26 M12 26 L20 18" fill="none" strokeWidth="2" strokeLinecap="round" />
      <path className={styles.stroke} d="M40 14 L52 26 M40 26 L52 14" fill="none" strokeWidth="2" strokeLinecap="round" />
      <text className={styles.digit} x="18" y="52" textAnchor="middle">
        3
      </text>
      <text className={styles.digit} x="46" y="52" textAnchor="middle">
        7
      </text>
    </>
  ),
  vocabulary: () => (
    <>
      <rect className={styles.accentFill} x="6" y="8" width="52" height="14" rx="3" />
      {[30, 42, 54].map((y) => (
        <g key={y}>
          <circle className={y === 42 ? styles.inkFill : styles.ring} cx="12" cy={y} r="4" strokeWidth="1.5" />
          <rect className={styles.cell} x="22" y={y - 3} width={y === 42 ? 32 : 26} height="6" rx="3" />
        </g>
      ))}
    </>
  ),
};

/** A task's small picture, or nothing for a task without one. */
export function TaskArt({ id }: { readonly id: string }) {
  const draw = TASK_ART[id];
  return draw ? (
    <Art box="0 0 64 64" className={styles.task} name={`task-${id}`}>
      {draw()}
    </Art>
  ) : null;
}

/** The three steps' pictures: a press, a grid of tasks, and the value on its line. */
const STEP_ART: readonly (() => ReactNode)[] = [
  () => (
    <>
      <rect className={styles.accentFill} x="10" y="22" width="44" height="20" rx="10" />
      <path className={styles.paperFill} d="M28 27 L38 32 L28 37 Z" />
    </>
  ),
  () => (
    <>
      {[0, 1].flatMap((row) => [0, 1].map((col) => <rect key={`${row}${col}`} className={row === 1 && col === 1 ? styles.accentFill : styles.cell} x={12 + col * 22} y={12 + row * 22} width="18" height="18" rx="3" />))}
    </>
  ),
  () => (
    <>
      <rect className={styles.rule} x="6" y="38" width="52" height="2" rx="1" />
      <rect className={styles.band} x="20" y="32" width="24" height="14" rx="3" />
      <circle className={styles.inkFill} cx="32" cy="39" r="4" />
      <rect className={styles.accentFill} x="24" y="14" width="16" height="10" rx="2" />
    </>
  ),
];

/** The picture of step `index` (0, 1 or 2). */
export function StepArt({ index }: { readonly index: number }) {
  const draw = STEP_ART[index];
  return draw ? (
    <Art box="0 0 64 64" className={styles.step} name={`step-${index + 1}`}>
      {draw()}
    </Art>
  ) : null;
}
