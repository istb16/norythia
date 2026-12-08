import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * The command line of the mental rotation tools (#13), spawned as `npm run`
 * spawns it. Only the fast paths run here: the argument checks exit before
 * anything is computed, and `generate --check` recomputes the exact table in
 * a few seconds. The full `estimate --check`, `calibration` and `heavy` are
 * run by hand (`heavy` runs the full `estimate --check`; its record is checked
 * by `heavy-record.test.ts`).
 */

const cli = fileURLToPath(new URL("./cli.ts", import.meta.url));
const run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", timeout: 120_000 });

describe("node tools/mental-rotation/cli.ts", () => {
  it.each([
    ["estimate", "0"],
    ["estimate", "x"],
    ["estimate", "1.5"],
    ["calibration", "-1"],
    ["heavy", "0"],
  ])("%s --workers %s exits with 2 before computing anything", (command, value) => {
    const out = run(command, "--workers", value);
    expect(out.status).toBe(2);
    expect(out.stderr).toContain("--workers needs a positive integer");
    expect(out.stdout).toBe("");
  });

  it("a --workers without a value exits with 2", () => {
    for (const args of [["estimate", "--workers"], ["estimate", "--workers", "--check"]]) {
      const out = run(...args);
      expect(out.status).toBe(2);
      expect(out.stderr).toContain("--workers needs a positive integer");
    }
  });

  it("calibration --check exits with 2: the calibration has no check of its own", () => {
    const out = run("calibration", "--check");
    expect(out.status).toBe(2);
    expect(out.stderr).toContain("the calibration has no --check");
    expect(out.stdout).toBe("");
  });

  it("heavy --check exits with 2: the heavy checks are run by hand and have no check of their own", () => {
    const out = run("heavy", "--check");
    expect(out.status).toBe(2);
    expect(out.stderr).toContain("the heavy checks have no --check");
    expect(out.stdout).toBe("");
  });

  it.each([["unknown"], []])("an unknown or missing command (%s) exits with 2 and prints the usage", (...args: string[]) => {
    const out = run(...args);
    expect(out.status).toBe(2);
    expect(out.stderr).toContain("usage: node tools/mental-rotation/cli.ts estimate|generate|calibration|heavy");
  });

  it("generate --check exits with 0 on the committed files", () => {
    const out = run("generate", "--check");
    expect(out.stderr).toBe("");
    expect(out.status).toBe(0);
    expect(out.stdout).toContain("the mental rotation data files and generation record match a regeneration");
  }, 120_000);
});
