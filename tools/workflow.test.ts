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

  it("deploys when a release is published, not on a push to main", () => {
    const triggers = workflow.slice(workflow.indexOf("\non:"), workflow.indexOf("\npermissions:"));
    expect(triggers).toMatch(/^ {2}release:\n {4}types: \[published\]$/m);
    // A release creates its tag: without the branch filter the tag push would run the checks twice.
    expect(triggers).toMatch(/^ {2}push:\n {4}branches: \["\*\*"\]$/m);

    const deploy = workflow.slice(workflow.indexOf("  deploy:"));
    const condition = /^ {4}if: (.+)$/m.exec(deploy)?.[1];
    expect(condition).toBe(
      "github.event_name == 'release' && github.event.release.prerelease == false && github.event.repository.fork == false",
    );
    expect(deploy).toMatch(/^ {4}needs: verify$/m);
  });

  it("fetches the whole history: the pre-registration locks compare frozen files with their merge commits", () => {
    const verify = workflow.slice(workflow.indexOf("  verify:"), workflow.indexOf("  deploy:"));
    expect(verify).toMatch(/^\s*fetch-depth: 0\s*$/m);
  });

  it("checks the symmetry span pre-registration lock", () => {
    expect(workflow).toMatch(/^\s*- run: node tools\/symmetry-span\/prereg-check\.ts\s*$/m);
  });

  it("checks the mental rotation pre-registration lock in verify", () => {
    const verify = workflow.slice(workflow.indexOf("  verify:"), workflow.indexOf("  deploy:"));
    expect(verify).toMatch(/^\s*- run: node tools\/mental-rotation\/prereg-check\.ts\s*$/m);
  });

  it("checks the symbol coding pre-registration lock in verify, after the other two", () => {
    const verify = workflow.slice(workflow.indexOf("  verify:"), workflow.indexOf("  deploy:"));
    expect(verify).toMatch(/^\s*- run: node tools\/symbol-coding\/prereg-check\.ts\s*$/m);
    const at = (name: string) => verify.indexOf(`- run: node tools/${name}/prereg-check.ts`);
    expect(at("symmetry-span")).toBeLessThan(at("mental-rotation"));
    expect(at("mental-rotation")).toBeLessThan(at("symbol-coding"));
  });

  it("checks the vocabulary pre-registration lock in verify, after the other three", () => {
    const verify = workflow.slice(workflow.indexOf("  verify:"), workflow.indexOf("  deploy:"));
    expect(verify).toMatch(/^\s*- run: node tools\/vocabulary\/prereg-check\.ts\s*$/m);
    const at = (name: string) => verify.indexOf(`- run: node tools/${name}/prereg-check.ts`);
    expect(at("symbol-coding")).toBeLessThan(at("vocabulary"));
  });

  it("leaves the long simulations and the regeneration checks of rarely changing data to a hand run (npm run check:data)", () => {
    for (const step of ["test:slow", "gen:correction -- --check", "sim:series -- --check", "gen:symmetry-span -- --check", "gen:mental-rotation -- --check", "gen:symbol-coding -- --check", "gen:vocabulary -- --check"]) {
      expect(workflow, step).not.toContain(step);
    }
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { scripts: Record<string, string> };
    expect(pkg.scripts["check:data"]).toBe(
      "npm run test:slow && npm run gen:correction -- --check && npm run sim:series -- --check && npm run gen:symmetry-span -- --check && npm run gen:mental-rotation -- --check && npm run gen:symbol-coding -- --check && npm run gen:vocabulary -- --check",
    );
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
