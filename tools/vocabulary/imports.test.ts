import { readdirSync, readFileSync } from "node:fs";
import { posix } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The app code of the vocabulary task (#13): src/core/vocabulary/ stays free
 * of tools/ and Node modules, and imports no other test's core. The one
 * exception is the frozen `acceptance.ts` (and its test), which takes the
 * rounding of the symmetry span task's acceptance file, as the
 * pre-registration fixed.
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

const DIR = "src/core/vocabulary/";
const FILES = readdirSync(new URL(DIR, ROOT), { withFileTypes: true })
  .filter((d) => d.isFile() && /\.tsx?$/.test(d.name))
  .map((d) => `${DIR}${d.name}`)
  .sort();

const OTHER_CORES = ["src/core/mental-rotation/", "src/core/symmetry-span/", "src/core/symbol-coding/", "src/core/series/", "src/core/session/"];
const EXCEPTION_FILES = ["src/core/vocabulary/acceptance.ts", "src/core/vocabulary/acceptance.test.ts"];
const EXCEPTION_TARGET = "src/core/symmetry-span/acceptance.ts";

describe("src/core/vocabulary imports", () => {
  it("finds the task's files", () => {
    expect(FILES).toContain("src/core/vocabulary/engine.ts");
  });

  it("takes nothing from tools/, Node modules or another test's core", () => {
    for (const file of FILES) {
      for (const s of specifiers(read(file))) {
        expect(s.startsWith("node:"), `${file} imports ${s}`).toBe(false);
        if (!s.startsWith(".")) {
          expect(["vitest", "valibot"], `${file} imports ${s}`).toContain(s);
          continue;
        }
        const target = posix.normalize(posix.join(posix.dirname(file), s));
        expect(target.startsWith("tools/"), `${file} imports ${target}`).toBe(false);
        if (EXCEPTION_FILES.includes(file) && target === EXCEPTION_TARGET) continue;
        expect(OTHER_CORES.some((d) => target.startsWith(d)), `${file} imports ${target}`).toBe(false);
      }
    }
  });
});
