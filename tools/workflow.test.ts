import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SITE_URL } from "../src/config.ts";

function readRootFile(name: string): string {
  return readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
}

const workflow = readRootFile(".github/workflows/ci.yml");
const configTs = readRootFile("src/config.ts");
const deployment = readRootFile("docs/development/deployment.md");

/**
 * The line the deploy guard requires in `src/config.ts`, for an expected site URL.
 * Mirrors `grep -qxF "<pattern>" src/config.ts` in the workflow.
 */
function guardLine(expected: string): string {
  const match = /grep -qxF "((?:[^"\\]|\\.)*)" src\/config\.ts/.exec(workflow);
  if (!match?.[1]) throw new Error("SITE_URL guard not found in ci.yml");
  return match[1].replace(/\\(.)/g, "$1").split("${expected}").join(expected);
}

/** `grep -qxF`: some whole line equals the pattern. A trailing CR is part of the line, as in grep. */
function grepWholeLine(text: string, pattern: string): boolean {
  return text.split("\n").includes(pattern);
}

describe("workflow", () => {
  it("SITE_URL guard", () => {
    // Without the `production` variable SITE_URL, the guard expects the Hosting default domain.
    expect(workflow).toContain("EXPECTED_SITE_URL: ${{ vars.SITE_URL }}");
    expect(workflow).toContain('expected="${EXPECTED_SITE_URL:-https://${FIREBASE_PROJECT_ID}.web.app}"');
    expect(SITE_URL).toMatch(/^https:\/\/[a-z0-9.-]+$/);

    // The guard passes for the URL SITE_URL holds, and only that one.
    expect(grepWholeLine(configTs, guardLine(SITE_URL))).toBe(true);
    expect(grepWholeLine(configTs, guardLine("https://elsewhere.example"))).toBe(false);

    // A matching URL elsewhere in the file does not satisfy it.
    const other = "https://other.example";
    const decoy = [
      `// "${other}"`,
      `export const OTHER = "${other}";`,
      `export const SITE_URL = "https://elsewhere.example";`,
    ].join("\n");
    expect(grepWholeLine(decoy, guardLine(other))).toBe(false);
  });

  it("regenerates the correction tables in full and fails on drift", () => {
    expect(workflow).toMatch(/^\s*- run: npm run gen:correction -- --check\s*$/m);
  });

  it("recomputes the number-series design and checks its pre-registration lock with the whole history", () => {
    expect(workflow).toMatch(/^\s*- run: npm run sim:series -- --check\s*$/m);
    // `git diff` against the pre-registration commit needs it in the clone.
    const verify = workflow.slice(workflow.indexOf("  verify:"), workflow.indexOf("  deploy:"));
    expect(verify).toMatch(/^\s*fetch-depth: 0\s*$/m);
  });

  it("checks the symmetry span pre-registration lock and regenerates its data files", () => {
    expect(workflow).toMatch(/^\s*- run: node tools\/symmetry-span\/prereg-check\.ts\s*$/m);
    expect(workflow).toMatch(/^\s*- run: npm run gen:symmetry-span -- --check\s*$/m);
  });

  it("checks the mental rotation pre-registration lock in verify", () => {
    const verify = workflow.slice(workflow.indexOf("  verify:"), workflow.indexOf("  deploy:"));
    expect(verify).toMatch(/^\s*- run: node tools\/mental-rotation\/prereg-check\.ts\s*$/m);
  });

  it("regenerates the mental rotation data files in verify, after its lock", () => {
    const verify = workflow.slice(workflow.indexOf("  verify:"), workflow.indexOf("  deploy:"));
    expect(verify).toMatch(/^\s*- run: npm run gen:mental-rotation -- --check\s*$/m);
    expect(verify.indexOf("gen:mental-rotation -- --check")).toBeGreaterThan(verify.indexOf("tools/mental-rotation/prereg-check.ts"));
  });

  it("runs the long simulations as a step of their own", () => {
    expect(workflow).toMatch(/^\s*- run: npm run test:slow\s*$/m);
  });

  it("least privilege", () => {
    expect(workflow).not.toMatch(/:\s*write\b/);
  });

  it("actions are pinned to the SHAs in docs/development/deployment.md", () => {
    const uses = [...workflow.matchAll(/^\s*(?:-\s+)?uses:\s*(\S+?)@(\S+)(?:\s+#\s*(\S+))?\s*$/gm)].map((m) => ({
      action: m[1] ?? "",
      sha: m[2] ?? "",
      tag: m[3] ?? "",
    }));
    expect(uses.length).toBeGreaterThan(0);
    expect(workflow.match(/\buses:/g)).toHaveLength(uses.length);

    const table = new Map<string, { tag: string; sha: string }>();
    for (const m of deployment.matchAll(/^\|\s*`([\w.-]+\/[\w.-]+)`\s*\|\s*`([^`]+)`\s*\|\s*`([^`]+)`\s*\|\s*$/gm)) {
      const [, action, tag, sha] = m;
      if (action && tag && sha) table.set(action, { tag, sha });
    }

    for (const u of uses) {
      expect(u.sha, `${u.action} must be pinned to a full commit SHA`).toMatch(/^[0-9a-f]{40}$/);
      expect(table.get(u.action), `${u.action} in the docs/development/deployment.md table`).toEqual({ tag: u.tag, sha: u.sha });
    }
    expect([...table.keys()].sort()).toEqual([...new Set(uses.map((u) => u.action))].sort());
  });
});
