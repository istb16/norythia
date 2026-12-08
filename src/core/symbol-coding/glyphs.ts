/**
 * The glyph family of the symbol coding task (#13): connected sets of
 * exactly four segments between adjacent points of a 3×3 lattice, spanning
 * the full box, taken up to the eight symmetries of the square. This file
 * holds the family, its canonical forms and the difference between two
 * glyphs; it uses no data and consults no test's symbols. The exclusion list
 * and the generator's constants live in tools/symbol-coding/rule.ts and are
 * passed in, so the app never needs them.
 *
 * Coordinates are lattice points (x, y) with x, y ∈ {0, 1, 2} and y pointing
 * down, as in SVG. Two points are adjacent when they differ by at most 1 in
 * each coordinate and are not equal: 6 horizontal, 6 vertical and 8 diagonal
 * segments, 20 in all.
 */

/** A segment as [x1, y1, x2, y2], the endpoint that comes first in (x, y) order written first. */
export type Segment = readonly [number, number, number, number];

/** A glyph as a 20-bit mask over `SEGMENTS`. */
export type Mask = number;

export const LATTICE = 3;
export const SEGMENTS_PER_GLYPH = 4;

function ordered(x1: number, y1: number, x2: number, y2: number): Segment {
  return x1 < x2 || (x1 === x2 && y1 < y2) ? [x1, y1, x2, y2] : [x2, y2, x1, y1];
}

const key = (s: Segment) => s.join(",");

/** The 20 segments, sorted by their coordinates. */
export const SEGMENTS: readonly Segment[] = (() => {
  const out = new Map<string, Segment>();
  for (let x = 0; x < LATTICE; x++) {
    for (let y = 0; y < LATTICE; y++) {
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const [u, w] = [x + dx, y + dy];
          if ((dx === 0 && dy === 0) || u < 0 || w < 0 || u >= LATTICE || w >= LATTICE) continue;
          const s = ordered(x, y, u, w);
          out.set(key(s), s);
        }
      }
    }
  }
  return Object.freeze(
    [...out.values()].sort((a, b) => {
      for (let i = 0; i < 4; i++) if (a[i] !== b[i]) return (a[i] as number) - (b[i] as number);
      return 0;
    }),
  );
})();

const INDEX = new Map(SEGMENTS.map((s, i) => [key(s), i]));

/** The index of a segment in `SEGMENTS`, in either endpoint order. Throws on a pair of points that is not a segment. */
export function segmentIndex(x1: number, y1: number, x2: number, y2: number): number {
  const i = INDEX.get(key(ordered(x1, y1, x2, y2)));
  if (i === undefined) throw new Error(`(${x1},${y1})–(${x2},${y2}) is not a segment of the lattice`);
  return i;
}

/** The mask of a list of segments; throws on a repeated segment. */
export function maskOf(segments: readonly Segment[]): Mask {
  let mask = 0;
  for (const [x1, y1, x2, y2] of segments) {
    const bit = 1 << segmentIndex(x1, y1, x2, y2);
    if (mask & bit) throw new Error("a segment is listed twice");
    mask |= bit;
  }
  return mask;
}

/** The segments of a mask, in `SEGMENTS` order. */
export function segmentsOf(mask: Mask): Segment[] {
  return SEGMENTS.filter((_, i) => (mask >>> i) & 1);
}

function bits(mask: Mask): number {
  let n = 0;
  for (let m = mask; m; m &= m - 1) n++;
  return n;
}

const M = LATTICE - 1;

/** The eight symmetries of the square, as maps of a lattice point; the identity first. */
export const SYMMETRIES: readonly ((x: number, y: number) => readonly [number, number])[] = Object.freeze([
  (x, y) => [x, y],
  (x, y) => [M - y, x],
  (x, y) => [M - x, M - y],
  (x, y) => [y, M - x],
  (x, y) => [M - x, y],
  (x, y) => [x, M - y],
  (x, y) => [y, x],
  (x, y) => [M - y, M - x],
]);

/** Each symmetry as a permutation of the segment indices. */
const PERMUTATIONS: readonly (readonly number[])[] = SYMMETRIES.map((f) =>
  SEGMENTS.map(([x1, y1, x2, y2]) => {
    const [a, b] = f(x1, y1);
    const [c, d] = f(x2, y2);
    return segmentIndex(a, b, c, d);
  }),
);

/** The image of a glyph under symmetry `g` (an index into `SYMMETRIES`). */
export function transform(mask: Mask, g: number): Mask {
  const p = PERMUTATIONS[g];
  if (p === undefined) throw new Error(`no symmetry ${g}`);
  let out = 0;
  for (let i = 0; i < SEGMENTS.length; i++) if ((mask >>> i) & 1) out |= 1 << (p[i] as number);
  return out;
}

/** The eight images of a glyph, in `SYMMETRIES` order (some may be equal). */
export function orientations(mask: Mask): Mask[] {
  return SYMMETRIES.map((_, g) => transform(mask, g));
}

/** The canonical form: the smallest mask among the eight images. */
export function canonical(mask: Mask): Mask {
  return Math.min(...orientations(mask));
}

/** Whether the segments form one connected figure, joined at lattice points. */
export function isConnected(mask: Mask): boolean {
  const segs = segmentsOf(mask);
  if (segs.length === 0) return false;
  const point = (x: number, y: number) => y * LATTICE + x;
  const parent = new Map<number, number>();
  const find = (p: number): number => {
    let r = p;
    while (parent.get(r) !== r) r = parent.get(r) as number;
    return r;
  };
  for (const [x1, y1, x2, y2] of segs) {
    for (const p of [point(x1, y1), point(x2, y2)]) if (!parent.has(p)) parent.set(p, p);
    parent.set(find(point(x1, y1)), find(point(x2, y2)));
  }
  const roots = new Set([...parent.keys()].map(find));
  return roots.size === 1;
}

/** Whether the segments reach every side of the box: x and y each from 0 to `LATTICE − 1`. */
export function spansBox(mask: Mask): boolean {
  const xs = segmentsOf(mask).flatMap(([x1, , x2]) => [x1, x2]);
  const ys = segmentsOf(mask).flatMap(([, y1, , y2]) => [y1, y2]);
  return Math.min(...xs) === 0 && Math.max(...xs) === M && Math.min(...ys) === 0 && Math.max(...ys) === M;
}

/** Whether a mask is in the family: exactly four segments, connected, spanning the box. */
export function inFamily(mask: Mask): boolean {
  return bits(mask) === SEGMENTS_PER_GLYPH && isConnected(mask) && spansBox(mask);
}

/** Every canonical form of the family, ascending by mask. This counts shapes and uses no data. */
export function canonicalForms(): Mask[] {
  const forms = new Set<Mask>();
  const n = SEGMENTS.length;
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) {
      for (let c = b + 1; c < n; c++) {
        for (let d = c + 1; d < n; d++) {
          const mask = (1 << a) | (1 << b) | (1 << c) | (1 << d);
          if (inFamily(mask)) forms.add(canonical(mask));
        }
      }
    }
  }
  return [...forms].sort((x, y) => x - y);
}

/**
 * How far apart two glyphs are: the smallest number of segments that lie in
 * exactly one of them, over the eight images of the second. Two glyphs that
 * are equal under a symmetry are 0 apart; the generator requires at least
 * `minDifference` for every pair it takes.
 */
export function difference(a: Mask, b: Mask): number {
  return Math.min(...orientations(b).map((image) => bits(a ^ image)));
}

/** An exclusion entry: a canonical form and the characters it resembles in some orientation. */
export type Exclusion = { readonly segments: readonly Segment[]; readonly resembles: string };

/** The canonical masks of an exclusion list; throws if an entry is not a canonical form of the family. */
export function exclusionMasks(list: readonly Exclusion[]): Set<Mask> {
  const out = new Set<Mask>();
  for (const e of list) {
    const mask = maskOf(e.segments);
    if (!inFamily(mask)) throw new Error(`exclusion ${e.resembles} is not in the glyph family`);
    if (canonical(mask) !== mask) throw new Error(`exclusion ${e.resembles} is not written in its canonical form`);
    if (out.has(mask)) throw new Error(`exclusion ${e.resembles} is listed twice`);
    out.add(mask);
  }
  return out;
}

/** The eligible forms: every canonical form not on the exclusion list, ascending by mask. */
export function eligibleForms(list: readonly Exclusion[]): Mask[] {
  const excluded = exclusionMasks(list);
  return canonicalForms().filter((m) => !excluded.has(m));
}
