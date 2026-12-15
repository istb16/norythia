import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * The owner's review of the vocabulary pre-registration (#13): from the lock
 * on, `.github/CODEOWNERS` gives the owner the task's tools, its acceptance
 * conditions, the schema files that decide whether a status file is accepted
 * (added when the task is registered) and ds-012. With required code-owner
 * review on main, a change to any of them needs the owner's approval; without
 * it, the lock is tamper-evident only.
 */

const ROOT = new URL("../../", import.meta.url);
const OWNER = "@istb16";

const LINES = [
  "/tools/vocabulary/",
  "/src/core/vocabulary/acceptance.ts",
  "/src/core/vocabulary/schemas.ts",
  "/src/core/vocabulary/schemas.test.ts",
  "/docs/reference/datasets/ds-012/",
] as const;

function rules(): string[][] {
  return readFileSync(new URL(".github/CODEOWNERS", ROOT), "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("#"))
    .map((line) => line.split(/\s+/));
}

/** As on GitHub, the last matching rule decides (a trailing slash owns a folder). */
function owned(path: string, list: readonly string[][]): boolean {
  const matching = list.filter(([pattern]) => {
    const p = (pattern as string).replace(/^\//, "");
    return p === "*" || (p.endsWith("/") ? path.startsWith(p) : path === p);
  });
  const last = matching.at(-1);
  return last !== undefined && last.slice(1).includes(OWNER);
}

describe("CODEOWNERS for the vocabulary task", () => {
  it("holds the five lines, each for the owner", () => {
    const list = rules();
    for (const line of LINES) {
      expect(list.some(([pattern, ...owners]) => pattern === line && owners.includes(OWNER)), line).toBe(true);
    }
  });

  it("owns every frozen file and every file of the task's tools", () => {
    const list = rules();
    const required = [
      "src/core/vocabulary/acceptance.ts",
      "src/core/vocabulary/schemas.ts",
      ...readdirSync(new URL("docs/reference/datasets/ds-012/", ROOT)).map((name) => `docs/reference/datasets/ds-012/${name}`),
      ...readdirSync(new URL("./", import.meta.url)).map((name) => `tools/vocabulary/${name}`),
      ".github/CODEOWNERS",
    ];
    expect(required.filter((path) => !owned(path, list))).toEqual([]);
  });

  it("finds a later, broader rule with another owner", () => {
    for (const override of [["/tools/", "@someone"], ["*", "@team"]]) {
      expect(owned("tools/vocabulary/rule.ts", [...rules(), override]), String(override)).toBe(false);
    }
  });
});
