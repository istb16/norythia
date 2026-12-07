import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Full regeneration of `estimates.json` (#13): every fit, restart and
 * bootstrap of `npm run gen:symmetry-span:estimate`, compared with the
 * committed record under the pre-registered `--check` tolerances. It runs
 * through the command line (`cli.ts estimate --check`), so the dispatch and
 * the exit code of the subcommand are checked as well (the fast cases of the
 * command line are in `cli.test.ts`).
 */
describe("gen:symmetry-span:estimate -- --check", () => {
  it("the committed estimates match a full recomputation", () => {
    const cli = fileURLToPath(new URL("./cli.ts", import.meta.url));
    const out = spawnSync(process.execPath, [cli, "estimate", "--check"], { encoding: "utf8", timeout: 590_000 });
    expect(out.stderr).toBe("");
    expect(out.status).toBe(0);
    expect(out.stdout).toMatch(/estimates\.json matches a recomputation/);
  });
});
