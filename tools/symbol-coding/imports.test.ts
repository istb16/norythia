import { readdirSync, readFileSync } from "node:fs";
import { posix } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The reuse rule of the symbol coding task (#13): its files import from
 * their own two folders and from the few shared files listed below only, so
 * nothing of another test's rule, core or tools reaches it; the app code in
 * src/core/symbol-coding/ stays free of tools/ and Node modules; and no other
 * test's code imports from this task.
 */

const ROOT = new URL("../../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, ROOT), "utf8");

/** Every specifier a file imports or re-exports, type-only imports included. */
function specifiers(source: string): string[] {
  const out: string[] = [];
  for (const m of source.matchAll(/\b(?:import|export)\b[^;"]*?\bfrom\s+"([^"]+)"|\bimport\s+"([^"]+)"|\bimport\(\s*"([^"]+)"\s*\)/g)) {
    out.push((m[1] ?? m[2] ?? m[3]) as string);
  }
  return out;
}

function filesUnder(dir: string, withTests: boolean): string[] {
  return readdirSync(new URL(dir, ROOT), { withFileTypes: true })
    .filter((d) => d.isFile() && /\.tsx?$/.test(d.name) && (withTests || !/\.test\.tsx?$/.test(d.name)))
    .map((d) => `${dir}${d.name}`)
    .sort();
}

/** The task's own folders; `testing.ts` reads the shipped data files of its own directory. */
const OWN = ["tools/symbol-coding/", "src/core/symbol-coding/", "public/data/symbol-coding/"];
/**
 * The shared files this task may import, each by path; `gitReader` is the
 * only name allowed from another test's tools. The app step adds the frame's
 * shared files (the battery's session types, the data loader, the share
 * length, the site settings, the score point type); none of them is another
 * test's core.
 */
const ALLOWED = new Set([
  "src/core/irt/rng.ts",
  "tools/markdown-section.ts",
  "tools/symmetry-span/prereg-check.ts",
  "src/core/battery/schema.ts",
  "src/core/battery/types.ts",
  "src/core/data/load.ts",
  "src/core/data/schemas.ts",
  "src/core/share/share.ts",
  "src/core/norms/norms.ts",
  "src/config.ts",
]);
/** The core folders of the other tests, which nothing of this task's non-test code may import. */
const OTHER_CORES = ["src/core/mental-rotation/", "src/core/symmetry-span/", "src/core/series/", "src/core/session/"];

const TOOLS = filesUnder("tools/symbol-coding/", false);
const CORE = filesUnder("src/core/symbol-coding/", false);

function repoImports(file: string): string[] {
  return specifiers(read(file))
    .filter((s) => s.startsWith("."))
    .map((s) => posix.normalize(posix.join(posix.dirname(file), s)));
}

/** What is wrong with the imports of tools/symmetry-span/prereg-check.ts in one file: anything but `{ gitReader }`. */
function preregImportProblems(file: string, source: string): string[] {
  const problems: string[] = [];
  for (const m of source.matchAll(/\bimport\b([^;"]*?)\bfrom\s+"([^"]+)"/g)) {
    const spec = m[2] as string;
    if (!spec.startsWith(".") || posix.normalize(posix.join(posix.dirname(file), spec)) !== "tools/symmetry-span/prereg-check.ts") continue;
    const clause = (m[1] as string).trim();
    if (!/^\{\s*gitReader\s*,?\s*\}$/.test(clause)) problems.push(`${file} imports ${clause} from ${spec}`);
  }
  return problems;
}

describe("the reuse rule", () => {
  it("finds the task's files", () => {
    expect(TOOLS).toContain("tools/symbol-coding/extract.ts");
    expect(CORE).toContain("src/core/symbol-coding/acceptance.ts");
  });

  it("imports only from the task's own folders and the listed shared files", () => {
    for (const file of [...TOOLS, ...CORE]) {
      for (const target of repoImports(file)) {
        const ok = OWN.some((d) => target.startsWith(d)) || ALLOWED.has(target);
        expect(ok, `${file} imports ${target}`).toBe(true);
      }
    }
  });

  it("imports nothing from another test's core folder, and no shared file listed is one", () => {
    for (const file of [...TOOLS, ...CORE]) {
      for (const target of repoImports(file)) {
        expect(OTHER_CORES.some((d) => target.startsWith(d)), `${file} imports ${target}`).toBe(false);
      }
    }
    for (const shared of ALLOWED) expect(OTHER_CORES.some((d) => shared.startsWith(d)), shared).toBe(false);
  });

  it("takes only gitReader from another test's tools", () => {
    // prereg-check.ts takes `{ gitReader }` and nothing else.
    expect(TOOLS.filter((f) => repoImports(f).includes("tools/symmetry-span/prereg-check.ts"))).toEqual(["tools/symbol-coding/prereg-check.ts"]);
    for (const file of TOOLS) expect(preregImportProblems(file, read(file)), file).toEqual([]);
  });

  it("finds a default, a namespace or an extra named import of prereg-check.ts, and accepts gitReader alone", () => {
    const at = (clause: string) => preregImportProblems("tools/symbol-coding/x.ts", `import ${clause} from "../symmetry-span/prereg-check.ts";`);
    expect(at("{ gitReader }")).toEqual([]);
    expect(at("{\n  gitReader,\n}")).toEqual([]);
    expect(at("* as p")).toHaveLength(1);
    expect(at("p")).toHaveLength(1);
    expect(at("p, { gitReader }")).toHaveLength(1);
    expect(at("{ gitReader, other }")).toHaveLength(1);
    expect(at("{ gitReader as g }")).toHaveLength(1);
    expect(preregImportProblems("tools/symbol-coding/x.ts", 'import { other } from "../symmetry-span/rng.ts";')).toEqual([]);
  });

  it("keeps src/core/symbol-coding free of tools/ and Node modules", () => {
    for (const file of filesUnder("src/core/symbol-coding/", true)) {
      for (const s of specifiers(read(file))) {
        expect(s.startsWith("node:"), `${file} imports ${s}`).toBe(false);
        if (s.startsWith(".")) expect(posix.normalize(posix.join(posix.dirname(file), s)).startsWith("tools/"), `${file} imports ${s}`).toBe(false);
        if (!s.startsWith(".")) expect(["vitest", "valibot"], `${file} imports ${s}`).toContain(s);
      }
    }
  });

  it("is imported by no other test's code", () => {
    const others = ["tools/mental-rotation/", "tools/symmetry-span/", "tools/series/", "src/core/mental-rotation/", "src/core/symmetry-span/", "src/core/series/"];
    for (const dir of others) {
      for (const file of filesUnder(dir, true)) {
        for (const target of repoImports(file)) expect(target.includes("symbol-coding"), `${file} imports ${target}`).toBe(false);
      }
    }
  });
});
