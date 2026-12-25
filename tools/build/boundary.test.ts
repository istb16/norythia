import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * The startup boundary (#74): the code that loads at once must not reach,
 * through static value imports, a test's screens or a catalog. They load on
 * demand through `loadScreens` and `loadCatalog`; a static import would pull
 * them back into the entry. `/sources` must also render without them.
 */

const ROOT = fileURLToPath(new URL("../../", import.meta.url));

function rel(path: string): string {
  return relative(ROOT, path).replaceAll("\\", "/");
}

/** The relative module specifiers `source` imports statically as values (and side effects). */
export function staticValueImports(source: string): string[] {
  const specifiers: string[] = [];
  const pattern = /^\s*(import|export)\s+(type\s+)?([^"';]*?)\s*(?:from\s+)?["']([^"']+)["'];?/gm;
  for (const match of source.matchAll(pattern)) {
    const [, keyword, typeOnly, clause = "", specifier = ""] = match;
    if (typeOnly) continue;
    if (keyword === "export" && !/\bfrom\b/.test(match[0])) continue;
    const named = /^\{([^}]*)\}$/.exec(clause.trim());
    if (named) {
      const names = (named[1] ?? "").split(",").map((n) => n.trim()).filter(Boolean);
      if (names.length > 0 && names.every((n) => n.startsWith("type "))) continue;
    }
    specifiers.push(specifier);
  }
  return specifiers;
}

function resolveImport(from: string, specifier: string): string | null {
  if (!specifier.startsWith(".")) return null;
  const path = resolve(dirname(from), specifier.replace(/\?.*$/, ""));
  // A relative import the walk cannot find would hide everything behind it.
  if (!existsSync(path)) throw new Error(`${from}: cannot resolve "${specifier}"`);
  return path;
}

/** Every file reached from `entry` through static value imports, as paths relative to the root. */
function staticClosure(entry: string): Set<string> {
  const seen = new Set<string>();
  const queue = [resolve(ROOT, entry)];
  while (queue.length > 0) {
    const file = queue.pop() ?? "";
    const id = rel(file);
    if (seen.has(id)) continue;
    seen.add(id);
    if (!/\.(ts|tsx)$/.test(file)) continue;
    for (const specifier of staticValueImports(readFileSync(file, "utf8"))) {
      const next = resolveImport(file, specifier);
      if (next) queue.push(next);
    }
  }
  return seen;
}

/** The screens modules, and the screen components each of them imports. */
function lazyScreens(): { readonly modules: string[]; readonly screens: Set<string> } {
  const dir = resolve(ROOT, "src/battery");
  const modules = readdirSync(dir)
    .filter((name) => name.endsWith(".screens.tsx"))
    .map((name) => resolve(dir, name));
  const screens = new Set<string>();
  for (const file of modules) {
    for (const specifier of staticValueImports(readFileSync(file, "utf8"))) {
      const target = resolveImport(file, specifier);
      if (target && /Screen\.tsx$/.test(target)) screens.add(rel(target));
    }
  }
  return { modules: modules.map(rel), screens };
}

const LAZY_PATTERNS: readonly RegExp[] = [
  /^src\/battery\/[^/]+\.screens\.tsx$/,
  /^src\/i18n\/messages\//,
  /^src\/screens\/NormScores\.tsx$/,
  /^src\/screens\/[^/]+\/result\.ts$/,
  /^src\/screens\/task\//,
  /^src\/core\/share\//,
  /^src\/core\/[^/]+\/share\.ts$/,
  /^src\/components\/matrix\//,
];

function forbidden(closure: ReadonlySet<string>): string[] {
  const { screens } = lazyScreens();
  return [...closure].filter((id) => screens.has(id) || LAZY_PATTERNS.some((p) => p.test(id))).sort();
}

describe("startup boundary", () => {
  it("reads value imports and skips type-only ones", () => {
    const source = [
      'import { a } from "./a.ts";',
      'import type { B } from "./b.ts";',
      'import { type C } from "./c.ts";',
      'import { type D, e } from "./d.ts";',
      'import "./side.css";',
      'export { f } from "./f.ts";',
      'export type { G } from "./g.ts";',
      'const lazy = () => import("./lazy.ts");',
      "import {",
      "  h,",
      "  i,",
      '} from "./h.ts";',
    ].join("\n");
    expect(staticValueImports(source)).toEqual(["./a.ts", "./d.ts", "./side.css", "./f.ts", "./h.ts"]);
  });

  it("has five screens modules, each listing screen components", () => {
    const { modules, screens } = lazyScreens();
    expect(modules).toHaveLength(5);
    expect(screens.size).toBeGreaterThanOrEqual(5 * 5);
  });

  it("the entry reaches no test screen, catalog or result code statically", () => {
    const closure = staticClosure("src/main.tsx");
    expect(closure.has("src/battery/registry.ts")).toBe(true);
    expect(closure.has("src/i18n/catalogs.ts")).toBe(true);
    expect(forbidden(closure)).toEqual([]);
  });

  it("/sources renders without any of them", () => {
    const closure = staticClosure("src/screens/SourcesScreen.tsx");
    expect(forbidden(closure)).toEqual([]);
  });

  it("finds a static import of a lazy file", () => {
    const closure = staticClosure("src/battery/matrix.screens.tsx");
    expect(forbidden(closure)).toContain("src/screens/ResultScreen.tsx");
  });
});
