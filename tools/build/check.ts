/**
 * Checks the production bundle (#74): `npm run check:build`, after `npm run build`.
 *
 * Builds once more in memory (nothing is written) and reads the bundler's own
 * output, then checks it against the files in `dist/`:
 * - every emitted JS file is in `dist/assets` with the same name and size, so
 *   the checks below apply to the built artifact;
 * - no JS file is over 500 kB;
 * - the first load (the entry, its static imports and the larger catalog) is
 *   within FIRST_LOAD_BUDGET;
 * - each test's screens (`*.screens.tsx`) and each catalog is a dynamic entry
 *   that the entry does not reach statically;
 * - React DOM has its own chunk, outside the entry;
 * - the built `index.html` has no inline script or style.
 *
 * Prints raw and gzip sizes of every chunk; `-- --modules` also prints each
 * module's rendered size per chunk.
 */
import { readFileSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { relative } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import type { Rollup } from "vite";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const DIST = `${ROOT}dist/`;

/** The issue's limit on any single JS file, in bytes (kB as the bundler prints them). */
export const CHUNK_LIMIT = 500_000;

/**
 * The most the first load may take, in bytes: the value measured after the
 * split (#74, 479.63 kB with the Japanese catalog) plus about 3% for ordinary
 * growth, raised once when the vocabulary task was registered (#13: its
 * definition, loader and catalog text brought the first load to 528.44 kB)
 * to that value plus about 3%, and again when the combined mode became the
 * main feature (#18: its catalog text brought the first load to 546.20 kB with
 * the run pages loading on demand) to that value plus about 3%, and again when
 * the top page was drawn with pictures (#18, owner's decision 2026-12-18: the
 * band, its pattern, the tasks' and the steps' pictures and their words load
 * with the top page, which brought the first load to 565.17 kB) to that value
 * plus about 3%. Raised again when contributing answers was turned on (#11):
 * its words are in the catalog and its record is read at startup, which
 * brought the first load to 582.99 kB; loading the sending on demand saved
 * nothing. Set to that value plus about 3%. Raise it only with a reason
 * recorded in the commit.
 */
export const FIRST_LOAD_BUDGET = 600_000;

/** Number of tests whose screens load on demand. */
export const SCREEN_CHUNKS = 5;

/** The catalogs that load on demand. */
export const CATALOG_MODULES = ["src/i18n/messages/ja.ts", "src/i18n/messages/en.ts"] as const;

type Chunk = Rollup.OutputChunk;

function rel(id: string | null): string {
  return id === null ? "" : relative(ROOT, id).replaceAll("\\", "/");
}

function kB(bytes: number): string {
  return `${(bytes / 1000).toFixed(2)} kB`;
}

function gzipSize(code: string): number {
  return gzipSync(code).length;
}

/** Builds in memory with the project's config and returns the output. */
export async function bundle(): Promise<Rollup.OutputBundle[string][]> {
  const result = await build({
    root: ROOT,
    configFile: `${ROOT}vite.config.ts`,
    logLevel: "silent",
    build: { write: false },
  });
  const outputs = Array.isArray(result) ? result : [result];
  const items: Rollup.OutputBundle[string][] = [];
  for (const output of outputs) {
    if (!("output" in output)) throw new Error("unexpected watcher from build()");
    items.push(...output.output);
  }
  return items;
}

/** The entry chunk and every chunk it reaches through static imports. */
export function staticClosure(chunks: readonly Chunk[], entry: Chunk): Chunk[] {
  const byName = new Map(chunks.map((c) => [c.fileName, c]));
  const seen = new Set<string>();
  const order: Chunk[] = [];
  const visit = (chunk: Chunk) => {
    if (seen.has(chunk.fileName)) return;
    seen.add(chunk.fileName);
    order.push(chunk);
    for (const name of chunk.imports) {
      const next = byName.get(name);
      if (next) visit(next);
    }
  };
  visit(entry);
  return order;
}

function moduleIds(chunk: Chunk): string[] {
  return Object.keys(chunk.modules).map(rel);
}

async function main(): Promise<void> {
  const showModules = process.argv.includes("--modules");
  const items = await bundle();
  const chunks = items.filter((item): item is Chunk => item.type === "chunk");
  const failures: string[] = [];
  const fail = (message: string) => failures.push(message);

  // The artifact: same names and sizes as this build.
  for (const chunk of chunks) {
    const size = Buffer.byteLength(chunk.code);
    let onDisk: number | null = null;
    try {
      onDisk = statSync(`${DIST}${chunk.fileName}`).size;
    } catch {
      onDisk = null;
    }
    if (onDisk === null) fail(`${chunk.fileName} is not in dist/ (run npm run build first)`);
    else if (onDisk !== size) fail(`${chunk.fileName}: ${onDisk} bytes in dist/, ${size} in this build`);
  }

  const entries = chunks.filter((c) => c.isEntry);
  const entry = entries[0];
  if (entries.length !== 1 || !entry) {
    fail(`expected one entry chunk, found ${entries.length}`);
    report(chunks, null, showModules);
    finish(failures);
    return;
  }
  const closure = staticClosure(chunks, entry);
  const closureNames = new Set(closure.map((c) => c.fileName));
  const closureModules = new Set(closure.flatMap(moduleIds));

  for (const chunk of chunks) {
    const size = Buffer.byteLength(chunk.code);
    if (size > CHUNK_LIMIT) fail(`${chunk.fileName} is ${kB(size)}, over ${kB(CHUNK_LIMIT)}`);
  }

  const screenEntries = chunks.filter((c) => c.isDynamicEntry && rel(c.facadeModuleId).endsWith(".screens.tsx"));
  if (screenEntries.length !== SCREEN_CHUNKS) {
    fail(`expected ${SCREEN_CHUNKS} dynamic entries for *.screens.tsx, found ${screenEntries.length}`);
  }
  const catalogChunks: Chunk[] = [];
  for (const id of CATALOG_MODULES) {
    const chunk = chunks.find((c) => c.isDynamicEntry && rel(c.facadeModuleId) === id);
    if (chunk) catalogChunks.push(chunk);
    else fail(`${id} is not a dynamic entry`);
  }
  for (const chunk of [...screenEntries, ...catalogChunks]) {
    if (closureNames.has(chunk.fileName)) fail(`${rel(chunk.facadeModuleId)} is reached statically from the entry`);
  }
  for (const id of closureModules) {
    if (id.endsWith(".screens.tsx") || (CATALOG_MODULES as readonly string[]).includes(id)) {
      fail(`${id} is in the entry's static closure`);
    }
  }

  const reactChunk = chunks.find((c) => !c.isEntry && moduleIds(c).some((id) => id.includes("node_modules/react-dom/")));
  if (!reactChunk) fail("React DOM has no chunk of its own");
  if (moduleIds(entry).some((id) => id.includes("node_modules/react-dom/") || id.includes("node_modules/react/"))) {
    fail("the entry chunk holds React modules");
  }

  const closureSize = closure.reduce((sum, c) => sum + Buffer.byteLength(c.code), 0);
  const largestCatalog = Math.max(0, ...catalogChunks.map((c) => Buffer.byteLength(c.code)));
  const firstLoad = closureSize + largestCatalog;
  if (firstLoad > FIRST_LOAD_BUDGET) fail(`first load is ${kB(firstLoad)}, over the budget ${kB(FIRST_LOAD_BUDGET)}`);

  let html = "";
  try {
    html = readFileSync(`${DIST}index.html`, "utf8");
  } catch {
    fail("dist/index.html is missing");
  }
  for (const [, attrs, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (!/\ssrc=/.test(attrs ?? "") || (body ?? "").trim() !== "") fail("dist/index.html has an inline script");
  }
  if (/<style\b/i.test(html) || /<[^>]*\sstyle\s*=/i.test(html)) fail("dist/index.html has an inline style");

  report(chunks, { closure, catalogChunks }, showModules);
  finish(failures);
}

function report(
  chunks: readonly Chunk[],
  load: { readonly closure: readonly Chunk[]; readonly catalogChunks: readonly Chunk[] } | null,
  showModules: boolean,
): void {
  const label = (c: Chunk) =>
    c.isEntry ? "entry" : c.isDynamicEntry ? `dynamic ${rel(c.facadeModuleId)}` : "shared";
  for (const chunk of [...chunks].sort((a, b) => a.fileName.localeCompare(b.fileName))) {
    const size = Buffer.byteLength(chunk.code);
    console.log(`${chunk.fileName.padEnd(48)} ${kB(size).padStart(12)}  gzip ${kB(gzipSize(chunk.code)).padStart(10)}  ${label(chunk)}`);
    if (showModules) {
      const modules = Object.entries(chunk.modules)
        .map(([id, m]) => [rel(id), m.renderedLength] as const)
        .sort((a, b) => b[1] - a[1]);
      for (const [id, length] of modules) console.log(`    ${kB(length).padStart(12)}  ${id}`);
    }
  }
  if (!load) return;
  const closureRaw = load.closure.reduce((s, c) => s + Buffer.byteLength(c.code), 0);
  const closureGzip = load.closure.reduce((s, c) => s + gzipSize(c.code), 0);
  console.log(`\nentry and its static imports: ${kB(closureRaw)} (gzip ${kB(closureGzip)})`);
  for (const catalog of load.catalogChunks) {
    const raw = Buffer.byteLength(catalog.code);
    const gz = gzipSize(catalog.code);
    console.log(
      `first load with ${rel(catalog.facadeModuleId)}: ${kB(closureRaw + raw)} (gzip ${kB(closureGzip + gz)})`,
    );
  }
}

function finish(failures: readonly string[]): void {
  if (failures.length === 0) {
    console.log("\ncheck:build passed");
    return;
  }
  for (const message of failures) console.error(`check:build: ${message}`);
  process.exitCode = 1;
}

await main();
