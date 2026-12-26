import { readFileSync } from "node:fs";
import * as v from "valibot";
import { shuffled, rngFor } from "../../src/core/irt/rng.ts";
import { difference, eligibleForms, LATTICE, orientations, segmentsOf, type Mask, type Segment, type Exclusion } from "../../src/core/symbol-coding/glyphs.ts";
import { HardStop } from "./dataset.ts";
import { GENERATOR, GLYPH_EXCLUSIONS, SEEDS } from "./rule.ts";

/**
 * The glyph draw of rule.ts (`GENERATOR`, `SEEDS`) and the owner's review of
 * it. The eligible forms (every canonical form not on `GLYPH_EXCLUSIONS`,
 * ascending by mask) are shuffled with `rngFor(SEEDS.SEED, salt)` and taken in
 * that order, skipping a form less than `GENERATOR.MIN_DIFFERENCE` segments
 * from one already taken under some symmetry, until `GENERATOR.COUNT` are
 * taken. The salts are `SEEDS.GLYPHS`, then `glyphs:1`, `glyphs:2`, … with no
 * last salt.
 *
 * The review file `glyph-review.json` makes the draw reproducible: the
 * generator draws with the first salt not in `rejected`, and the data files
 * are written only when `accepted` names that salt (H5). `extra` lists the
 * salts of the further sets (outside the pre-registration): each sitting
 * shows one set. A set the owner turns down is left out of `extra`; glyphs
 * are never picked or edited by hand.
 */

/** The version written to `glyphs.v1.json`; change it when the draw rule changes. */
export const GLYPH_GENERATOR_VERSION = "symbol-coding-glyphs-1";

export const REVIEW_URL = new URL("./glyph-review.json", import.meta.url);

/** The salt of draw `i` (0 first). */
export function saltAt(i: number): string {
  if (!Number.isInteger(i) || i < 0) throw new Error(`saltAt: ${i} is not a draw number`);
  return i === 0 ? SEEDS.GLYPHS : `${SEEDS.GLYPHS}:${i}`;
}

/** The nine glyphs of one salt, as canonical masks in the order taken. Fewer than `GENERATOR.COUNT` is a hard stop. */
export function drawGlyphs(salt: string, list: readonly Exclusion[] = GLYPH_EXCLUSIONS, count: number = GENERATOR.COUNT): Mask[] {
  const order = shuffled(eligibleForms(list), rngFor(SEEDS.SEED, salt));
  const taken: Mask[] = [];
  for (const mask of order) {
    if (taken.length === count) break;
    if (taken.every((t) => difference(t, mask) >= GENERATOR.MIN_DIFFERENCE)) taken.push(mask);
  }
  if (taken.length < count) {
    throw new HardStop("glyphs", `the draw with salt ${salt} takes ${taken.length} glyphs, fewer than ${count}`);
  }
  return taken;
}

/** The glyphs as the data file holds them: id g1…g9, the four segments of the canonical form. */
export function glyphEntries(masks: readonly Mask[]): { id: string; segments: [number, number, number, number][] }[] {
  return masks.map((mask, i) => ({ id: `g${i + 1}`, segments: segmentsOf(mask).map((s) => [...s] as [number, number, number, number]) }));
}

const SegmentSchema = v.tuple([v.number(), v.number(), v.number(), v.number()]);
const GlyphSegments = v.pipe(v.array(SegmentSchema), v.length(4));
export const ReviewSchema = v.strictObject({
  rejected: v.array(
    v.strictObject({
      salt: v.pipe(v.string(), v.minLength(1)),
      glyphs: v.array(GlyphSegments),
      reason: v.pipe(v.string(), v.minLength(1)),
    }),
  ),
  accepted: v.nullable(v.pipe(v.string(), v.minLength(1))),
  extra: v.optional(v.array(v.pipe(v.string(), v.regex(/^glyphs:[1-9][0-9]*$/))), []),
});
export type Review = v.InferOutput<typeof ReviewSchema>;

export function parseReview(text: string): Review {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new HardStop("H5", "glyph-review.json is not JSON");
  }
  const r = v.safeParse(ReviewSchema, raw);
  if (!r.success) throw new HardStop("H5", `glyph-review.json: ${r.issues.map((i) => i.message).join("; ")}`);
  return r.output;
}

export function readReview(url: URL = REVIEW_URL): Review {
  return parseReview(readFileSync(url, "utf8"));
}

/**
 * The salt the generator draws with: the first one not in `rejected`.
 * `rejected` must be the unbroken sequence of salts from the first, each with
 * the nine glyphs that salt draws; at `SEEDS.MAX_REJECTED_DRAWS` rejected
 * draws the work stops and the question returns to the owner.
 */
export function drawSalt(review: Review): string {
  review.rejected.forEach((r, i) => {
    if (r.salt !== saltAt(i)) throw new HardStop("H5", `rejected draw ${i + 1} is ${r.salt}, not ${saltAt(i)}: the rejected salts must be the unbroken sequence from ${saltAt(0)}`);
    const drawn = JSON.stringify(glyphEntries(drawGlyphs(r.salt)).map((g) => g.segments));
    if (JSON.stringify(r.glyphs) !== drawn) throw new HardStop("H5", `rejected draw ${r.salt} does not hold the glyphs that salt draws`);
  });
  if (review.rejected.length >= SEEDS.MAX_REJECTED_DRAWS) {
    throw new HardStop("H5", `${review.rejected.length} draws were rejected; at ${SEEDS.MAX_REJECTED_DRAWS} the work stops and the question returns to the owner`);
  }
  return saltAt(review.rejected.length);
}

/** H5: the review file accepts the salt the generator draws with. Returns that salt. */
export function checkH5(review: Review): string {
  const salt = drawSalt(review);
  if (review.accepted === null) throw new HardStop("H5", `no draw is accepted; the owner reviews the draw with salt ${salt} (npm run gen:symbol-coding -- --preview <file>)`);
  if (review.accepted !== salt) throw new HardStop("H5", `the accepted salt ${review.accepted} is not ${salt}, the first salt not rejected`);
  const others = new Set([salt, ...review.rejected.map((r) => r.salt)]);
  for (const extra of review.extra) {
    if (others.has(extra)) throw new HardStop("H5", `the extra salt ${extra} is listed twice, accepted or rejected`);
    others.add(extra);
  }
  return salt;
}

// ---------------------------------------------------------------------------
// The review sheet

const ORIENTATION_NAMES = ["恒等", "90°", "180°", "270°", "左右反転", "上下反転", "主対角線", "反対角線"];

function svg(segments: readonly Segment[], size: number): string {
  const pad = 0.5;
  const span = LATTICE - 1 + 2 * pad;
  const lines = segments.map(([x1, y1, x2, y2]) => `<line x1="${x1 + pad}" y1="${y1 + pad}" x2="${x2 + pad}" y2="${y2 + pad}"/>`).join("");
  const dots = Array.from({ length: LATTICE * LATTICE }, (_, i) => `<circle cx="${(i % LATTICE) + pad}" cy="${Math.floor(i / LATTICE) + pad}" r="0.04"/>`).join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${span} ${span}">` +
    `<rect x="0" y="0" width="${span}" height="${span}" fill="#ffffff" stroke="#cccccc" stroke-width="0.02"/>` +
    `<g fill="#bbbbbb">${dots}</g>` +
    `<g stroke="#111111" stroke-width="0.14" stroke-linecap="round">${lines}</g></svg>`
  );
}

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The review sheet of one draw: the nine glyphs large with their canonical segments, each in its eight orientations, and the salt. */
export function reviewSheet(salt: string, masks: readonly Mask[], review: Review): string {
  const cards = masks.map((mask, i) => {
    const segs = segmentsOf(mask);
    const turns = orientations(mask)
      .map((m, g) => `<figure>${svg(segmentsOf(m), 56)}<figcaption>${ORIENTATION_NAMES[g]}</figcaption></figure>`)
      .join("");
    return (
      `<div class="card"><div class="head">g${i + 1}<span class="mask">mask ${mask}</span></div>` +
      `<div class="main">${svg(segs, 200)}</div>` +
      `<div class="segs">${segs.map((s) => `[${s.join(",")}]`).join(" ")}</div>` +
      `<div class="turns">${turns}</div></div>`
    );
  });
  const legend = masks.map((mask, i) => `<figure>${svg(segmentsOf(mask), 64)}<figcaption>${i + 1}</figcaption></figure>`).join("");
  const history =
    review.rejected.length === 0
      ? "<p>退けた引きはまだありません。</p>"
      : `<ul>${review.rejected.map((r) => `<li><code>${escape(r.salt)}</code>: ${escape(r.reason)}</li>`).join("")}</ul>`;
  const pairs: string[] = [];
  for (let a = 0; a < masks.length; a++) {
    for (let b = a + 1; b < masks.length; b++) pairs.push(`${difference(masks[a] as Mask, masks[b] as Mask)}`);
  }
  const minPair = Math.min(...pairs.map(Number));
  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<title>符号置換課題の記号の引き（salt ${escape(salt)}）</title>
<style>
body { font-family: sans-serif; margin: 16px; color: #111111; background: #ffffff; }
.grid { display: flex; flex-wrap: wrap; gap: 12px; }
.card { border: 2px solid #dddddd; padding: 8px; width: 540px; }
.head { font-weight: bold; font-size: 18px; }
.mask { font-weight: normal; color: #666666; margin-left: 8px; font-size: 12px; }
.segs { font-family: monospace; font-size: 12px; color: #444444; margin: 4px 0; }
.turns, .legend { display: flex; flex-wrap: wrap; gap: 4px; }
figure { margin: 0; text-align: center; font-size: 11px; color: #444444; }
code { font-size: 14px; }
</style>
</head>
<body>
<h1>符号置換課題の記号の引き</h1>
<p>salt: <code>${escape(salt)}</code>（シード ${SEEDS.SEED}）。生成器の版: <code>${GLYPH_GENERATOR_VERSION}</code>。</p>
<p>除外の一覧（${GLYPH_EXCLUSIONS.length} 個）を除いた正準形を、この salt で並べ替え、どの対称でも ${GENERATOR.MIN_DIFFERENCE} 本以上違うものだけを順に ${GENERATOR.COUNT} 個取りました。いちばん近い 2 つの違いは ${minPair} 本です。座標は (x, y)、y は下向きで、線分は正準形のものです。下の 8 個は、恒等、90°、180°、270°、左右反転、上下反転、主対角線、反対角線の順の向きです。</p>
<h2>対応表の並び（数字はこの表での番号で、受検ごとに並べ替えます）</h2>
<div class="legend">${legend}</div>
<h2>9 つの記号</h2>
<div class="grid">
${cards.join("\n")}
</div>
<h2>見直しの記録</h2>
${history}
<p>受け入れるときは <code>tools/symbol-coding/glyph-review.json</code> の <code>accepted</code> をこの salt にします。退けるときは <code>rejected</code> にこの salt と 9 つの記号と理由を足します。記号を手で選んだり直したりはしません。</p>
</body>
</html>
`;
}
