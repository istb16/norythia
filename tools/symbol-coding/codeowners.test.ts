import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * The owner's review of the symbol coding pre-registration (#13): from the
 * pre-registration on, `.github/CODEOWNERS` gives the owner the task's tools,
 * its acceptance conditions, the schema files that decide whether a status
 * file and the constants are accepted (added in the computation step), the
 * table reading with its interval rule and error and reliability formulas
 * (`table.ts`, which H4 and the shown interval use) with its test, and ds-011. With required code-owner review on main, a change to any of them
 * needs the owner's approval; without it, the lock is tamper-evident only.
 */

const ROOT = new URL("../../", import.meta.url);
const OWNER = "@istb16";

const LINES = [
  "/tools/symbol-coding/",
  "/src/core/symbol-coding/acceptance.ts",
  "/src/core/symbol-coding/glyphs.ts",
  "/src/core/symbol-coding/normal.ts",
  "/src/core/symbol-coding/schemas.ts",
  "/src/core/symbol-coding/schemas.test.ts",
  "/src/core/symbol-coding/table.ts",
  "/src/core/symbol-coding/table.test.ts",
  "/docs/reference/datasets/ds-011/",
] as const;

function rules(): string[][] {
  return readFileSync(new URL(".github/CODEOWNERS", ROOT), "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("#"))
    .map((line) => line.split(/\s+/));
}

/**
 * Whether a repository path is owned by the owner under the given rules (a
 * trailing slash owns a folder). As on GitHub, the last matching rule decides:
 * a broader rule added after the owner's lines takes the path away.
 */
function owned(path: string, list: readonly string[][]): boolean {
  const matching = list.filter(([pattern]) => {
    const p = (pattern as string).replace(/^\//, "");
    return p === "*" || (p.endsWith("/") ? path.startsWith(p) : path === p);
  });
  const last = matching.at(-1);
  return last !== undefined && last.slice(1).includes(OWNER);
}

describe("CODEOWNERS for the symbol coding task", () => {
  it("holds the nine lines, each for the owner", () => {
    const list = rules();
    for (const line of LINES) {
      expect(list.some(([pattern, ...owners]) => pattern === line && owners.includes(OWNER)), line).toBe(true);
    }
  });

  it("owns every frozen file and every file of the task's tools", () => {
    const list = rules();
    const required = [
      "tools/symbol-coding/rule.ts",
      "src/core/symbol-coding/acceptance.ts",
      "src/core/symbol-coding/glyphs.ts",
      "src/core/symbol-coding/normal.ts",
      "src/core/symbol-coding/schemas.ts",
      "src/core/symbol-coding/schemas.test.ts",
      "src/core/symbol-coding/table.ts",
      "src/core/symbol-coding/table.test.ts",
      ...readdirSync(new URL("docs/reference/datasets/ds-011/", ROOT)).map((name) => `docs/reference/datasets/ds-011/${name}`),
      ...readdirSync(new URL("./", import.meta.url)).map((name) => `tools/symbol-coding/${name}`),
      ".github/CODEOWNERS",
    ];
    expect(required.filter((path) => !owned(path, list))).toEqual([]);
  });

  it("finds a later, broader rule with another owner, since the last matching rule wins", () => {
    for (const override of [["/tools/", "@someone"], ["*", "@team"], ["/docs/reference/datasets/", "@someone"]]) {
      const list = [...rules(), override];
      expect(owned("tools/symbol-coding/rule.ts", list) && owned("docs/reference/datasets/ds-011/sc-scores.csv", list), String(override)).toBe(false);
    }
    // A later rule that names the owner too keeps the lock.
    expect(owned("tools/symbol-coding/rule.ts", [...rules(), ["/tools/", OWNER, "@someone"]])).toBe(true);
  });

  it("finds a missing line", () => {
    const without = rules().filter(([pattern]) => pattern !== "/src/core/symbol-coding/schemas.ts");
    expect(owned("src/core/symbol-coding/schemas.ts", without)).toBe(false);
    for (const file of ["glyphs.ts", "normal.ts", "table.ts"]) {
      const lacking = rules().filter(([pattern]) => pattern !== `/src/core/symbol-coding/${file}`);
      expect(owned(`src/core/symbol-coding/${file}`, lacking), file).toBe(false);
    }
    // Owning the two frozen modules does not reach the rest of the app's folder.
    expect(owned("src/core/symbol-coding/glyphs.test.ts", rules())).toBe(false);
  });
});
