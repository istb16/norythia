import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SITE_URL } from "../src/config.ts";

function readRootFile(name: string): string {
  return readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
}

const workflow = readRootFile(".github/workflows/ci.yml");
const configTs = readRootFile("src/config.ts");
const readme = readRootFile("README.md");

/**
 * The line the deploy guard requires in `src/config.ts`, for a project id.
 * Mirrors `grep -qxF "<pattern>" src/config.ts` in the workflow.
 */
function guardLine(projectId: string): string {
  const match = /grep -qxF "((?:[^"\\]|\\.)*)" src\/config\.ts/.exec(workflow);
  if (!match?.[1]) throw new Error("SITE_URL guard not found in ci.yml");
  return match[1].replace(/\\(.)/g, "$1").split("${FIREBASE_PROJECT_ID}").join(projectId);
}

/** `grep -qxF`: some whole line equals the pattern. A trailing CR is part of the line, as in grep. */
function grepWholeLine(text: string, pattern: string): boolean {
  return text.split("\n").includes(pattern);
}

describe("workflow", () => {
  it("SITE_URL guard", () => {
    const projectId = /^https:\/\/([a-z0-9-]+)\.web\.app$/.exec(SITE_URL)?.[1];
    expect(projectId, "SITE_URL must be https://<project>.web.app").toBeTruthy();
    if (!projectId) return;

    // The guard passes for the project SITE_URL names, and only that one.
    expect(grepWholeLine(configTs, guardLine(projectId))).toBe(true);
    expect(grepWholeLine(configTs, guardLine(`${projectId}-other`))).toBe(false);

    // A matching URL elsewhere in the file does not satisfy it.
    const decoy = [
      `// "https://${projectId}-other.web.app"`,
      `export const OTHER = "https://${projectId}-other.web.app";`,
      `export const SITE_URL = "https://elsewhere.web.app";`,
    ].join("\n");
    expect(grepWholeLine(decoy, guardLine(`${projectId}-other`))).toBe(false);
  });

  it("least privilege", () => {
    expect(workflow).not.toMatch(/:\s*write\b/);
  });

  it("actions are pinned to the SHAs in the README", () => {
    const uses = [...workflow.matchAll(/^\s*(?:-\s+)?uses:\s*(\S+?)@(\S+)(?:\s+#\s*(\S+))?\s*$/gm)].map((m) => ({
      action: m[1] ?? "",
      sha: m[2] ?? "",
      tag: m[3] ?? "",
    }));
    expect(uses.length).toBeGreaterThan(0);
    expect(workflow.match(/\buses:/g)).toHaveLength(uses.length);

    const table = new Map<string, { tag: string; sha: string }>();
    for (const m of readme.matchAll(/^\|\s*`([\w.-]+\/[\w.-]+)`\s*\|\s*`([^`]+)`\s*\|\s*`([^`]+)`\s*\|\s*$/gm)) {
      const [, action, tag, sha] = m;
      if (action && tag && sha) table.set(action, { tag, sha });
    }

    for (const u of uses) {
      expect(u.sha, `${u.action} must be pinned to a full commit SHA`).toMatch(/^[0-9a-f]{40}$/);
      expect(table.get(u.action), `${u.action} in the README table`).toEqual({ tag: u.tag, sha: u.sha });
    }
    expect([...table.keys()].sort()).toEqual([...new Set(uses.map((u) => u.action))].sort());
  });
});
