import { existsSync, mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import {
  canonicalForms,
  exclusionMasks,
  LATTICE,
  maskOf,
  orientations,
  segmentsOf,
  type Exclusion,
  type Mask,
} from "../../src/core/symbol-coding/glyphs.ts";
import { GLYPH_EXCLUSIONS } from "./rule.ts";

/**
 * The review sheet of the glyph family for the owner (PR 1): every canonical
 * form, each with its eight orientations, and the forms on the exclusion list
 * marked with the characters they resemble. It draws no glyph set and uses
 * no data.
 *
 *   node tools/symbol-coding/forms-sheet.ts <folder outside the repository>
 *
 * It writes `forms.html` into that folder and nothing else; a folder inside
 * the repository (and so inside `public/`) is refused.
 */

export const SHEET_NAME = "forms.html";
const REPO_ROOT = fileURLToPath(new URL("../../", import.meta.url));

/**
 * The real path of `path`: the nearest existing ancestor with its links and
 * junctions resolved, and the part that does not exist yet appended.
 */
function realPath(path: string): string {
  let existing = resolve(path);
  while (!existsSync(existing)) {
    const parent = dirname(existing);
    if (parent === existing) return resolve(path);
    existing = parent;
  }
  return resolve(realpathSync.native(existing), relative(existing, resolve(path)));
}

/**
 * Whether `folder` lies outside `root` (neither equal to it nor below it),
 * compared by real paths, so a link or junction into the repository counts as
 * inside. A child whose name starts with two dots (`..preview`) is inside.
 */
export function isOutside(folder: string, root: string = REPO_ROOT): boolean {
  const rel = relative(realPath(root), realPath(folder));
  return rel !== "" && (rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel));
}

function svg(mask: Mask, size: number): string {
  const pad = 0.5;
  const span = LATTICE - 1 + 2 * pad;
  const lines = segmentsOf(mask)
    .map(([x1, y1, x2, y2]) => `<line x1="${x1 + pad}" y1="${y1 + pad}" x2="${x2 + pad}" y2="${y2 + pad}"/>`)
    .join("");
  const dots = Array.from({ length: LATTICE * LATTICE }, (_, i) => {
    const x = (i % LATTICE) + pad;
    const y = Math.floor(i / LATTICE) + pad;
    return `<circle cx="${x}" cy="${y}" r="0.04"/>`;
  }).join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${span} ${span}">` +
    `<rect x="0" y="0" width="${span}" height="${span}" fill="#ffffff" stroke="#cccccc" stroke-width="0.02"/>` +
    `<g fill="#bbbbbb">${dots}</g>` +
    `<g stroke="#111111" stroke-width="0.14" stroke-linecap="round">${lines}</g></svg>`
  );
}

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export type Sheet = { readonly html: string; readonly forms: number; readonly excluded: number };

/** The sheet's HTML: every canonical form in ascending mask order, numbered from 1. */
export function sheet(list: readonly Exclusion[] = GLYPH_EXCLUSIONS): Sheet {
  const forms = canonicalForms();
  const excluded = exclusionMasks(list);
  const resembles = new Map(list.map((e) => [maskOf(e.segments), e.resembles]));
  const cards = forms.map((mask, i) => {
    const mark = resembles.get(mask);
    const segs = segmentsOf(mask)
      .map((s) => `[${s.join(",")}]`)
      .join(" ");
    const turns = orientations(mask)
      .map((m) => svg(m, 44))
      .join("");
    return (
      `<div class="card${mark === undefined ? "" : " excluded"}">` +
      `<div class="head">#${i + 1}<span class="mask">mask ${mask}</span></div>` +
      `<div class="main">${svg(mask, 120)}</div>` +
      `<div class="turns">${turns}</div>` +
      `<div class="segs">${segs}</div>` +
      (mark === undefined ? "" : `<div class="mark">除外の案: ${escape(mark)}</div>`) +
      `</div>`
    );
  });
  const html = `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<title>符号置換課題の図形の候補（正準形 ${forms.length} 個）</title>
<style>
body { font-family: sans-serif; margin: 16px; color: #111111; background: #ffffff; }
.grid { display: flex; flex-wrap: wrap; gap: 12px; }
.card { border: 2px solid #dddddd; padding: 8px; width: 400px; }
.card.excluded { border-color: #c62828; background: #fff5f5; }
.head { font-weight: bold; }
.mask { font-weight: normal; color: #666666; margin-left: 8px; font-size: 12px; }
.turns svg { margin-right: 2px; }
.segs { font-family: monospace; font-size: 11px; color: #444444; margin-top: 4px; }
.mark { color: #c62828; font-weight: bold; margin-top: 4px; }
</style>
</head>
<body>
<h1>符号置換課題の図形の候補</h1>
<p>3×3 の格子の隣り合う点を結ぶ線分（20 本）からちょうど 4 本を選び、つながっていて、枠の 4 辺に届くものを、正方形の 8 つの対称（回転と鏡映）で同じとみなした正準形の全部です（${forms.length} 個）。各カードの大きい図が正準形、下の 8 個がその向き（恒等、90°、180°、270°、左右反転、上下反転、主対角線、反対角線の順）です。</p>
<p>赤枠は <code>tools/symbol-coding/rule.ts</code> の <code>GLYPH_EXCLUSIONS</code> にある除外の案（${excluded.size} 個）で、どれかの向きで文字・数字・よく使う記号に見えるものです。座標は (x, y)、y は下向きです。この表は形を数えただけで、データも既存の検査の記号も使っていません。</p>
<div class="grid">
${cards.join("\n")}
</div>
</body>
</html>
`;
  return { html, forms: forms.length, excluded: excluded.size };
}

export function main(args: readonly string[]): number {
  const folder = args[0];
  if (folder === undefined || args.length !== 1) {
    console.error("usage: node tools/symbol-coding/forms-sheet.ts <folder outside the repository>");
    return 2;
  }
  if (!isOutside(folder)) {
    console.error(`${folder} is inside the repository; the sheet is written outside it only`);
    return 2;
  }
  const s = sheet();
  mkdirSync(folder, { recursive: true });
  const path = join(folder, SHEET_NAME);
  writeFileSync(path, s.html);
  console.log(`wrote ${path}: ${s.forms} canonical forms, ${s.excluded} on the exclusion list`);
  return 0;
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main(process.argv.slice(2)));
}
