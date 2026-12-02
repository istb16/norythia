import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { correctionInputsHash } from "../../src/core/irt/correction.ts";
import { BASELINE_URL, parseBaselineFile, type BaselineFile } from "../reestimate/baseline.ts";
import { baselineArgument, exitCode, readExtraBaseline } from "./extra-baseline.ts";
import { readInputs } from "./generate.ts";
import { precisionFailures, type MarginalRow } from "./validate.ts";

const inputs = readInputs();
const bank = { dataVersion: inputs.items.dataVersion, inputsHash: correctionInputsHash(inputs.items.items, inputs.model) };
const committed = parseBaselineFile(JSON.parse(readFileSync(BASELINE_URL, "utf8")) as unknown);
const dir = mkdtempSync(join(tmpdir(), "norythia-baseline-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function written(name: string, file: BaselineFile): string {
  const path = join(dir, name);
  writeFileSync(path, JSON.stringify(file));
  return path;
}

describe("baselineArgument", () => {
  it("is undefined without the option and the file with it", () => {
    expect(baselineArgument([])).toBeUndefined();
    expect(baselineArgument(["--baseline", "a.json"])).toBe("a.json");
  });

  it("throws when the option has no file", () => {
    expect(() => baselineArgument(["--baseline"])).toThrow(/needs a file/);
    expect(() => baselineArgument(["--baseline", "--other"])).toThrow(/needs a file/);
  });
});

describe("readExtraBaseline", () => {
  it("returns the values of a file that belongs to the bank", () => {
    expect(readExtraBaseline(written("ok.json", committed), bank)).toEqual({ standard: committed.standard, short: committed.short });
  });

  it("rejects another inputsHash", () => {
    const path = written("hash.json", { ...committed, inputsHash: `${committed.inputsHash}0` });
    expect(() => readExtraBaseline(path, bank)).toThrow(/is for .*, the committed bank is .*sim:baseline/);
  });

  it("rejects another dataVersion", () => {
    const path = written("version.json", { ...committed, dataVersion: "1999.01.01-1" });
    expect(() => readExtraBaseline(path, bank)).toThrow(/is for 1999.01.01-1\//);
  });

  it("rejects a malformed file", () => {
    const path = written("shape.json", { ...committed, extra: 1 } as BaselineFile);
    expect(() => readExtraBaseline(path, bank)).toThrow(/keys/);
  });
});

describe("exitCode", () => {
  it("is 0 only when nothing failed, and 1 for a failure of any of the three", () => {
    expect(exitCode([], [], [])).toBe(0);
    expect(exitCode(["bound"], [], [])).toBe(1);
    expect(exitCode([], ["strict"], [])).toBe(1);
    expect(exitCode([], [], ["against the extra baseline"])).toBe(1);
  });

  it("fails against an extra baseline that the default one passes", () => {
    const row = {
      form: "standard",
      rmse: 0.2,
      corrected: { errorVariance: 0.95 },
      correctedErrorVarianceSe: 0.001,
    } as MarginalRow;
    const lenient = { standard: { reliability: 0.5, rmse: 0.9 }, short: { reliability: 0.5, rmse: 0.9 } };
    const strict = { standard: { reliability: 0.99, rmse: 0.1 }, short: { reliability: 0.99, rmse: 0.1 } };
    expect(precisionFailures([row], "strict", lenient)).toEqual([]);
    const recomputed = precisionFailures([row], "strict", strict);
    expect(recomputed.length).toBeGreaterThan(0);
    expect(exitCode([], precisionFailures([row], "strict", lenient), recomputed)).toBe(1);
  });
});

describe("validate-cli", () => {
  const cli = new URL("./validate-cli.ts", import.meta.url);
  const run = (...args: string[]) => spawnSync(process.execPath, [fileURLToPath(cli), ...args], { encoding: "utf8" });

  it("exits 2 for --baseline without a file", () => {
    const out = run("--baseline");
    expect(out.status).toBe(2);
    expect(out.stderr).toMatch(/--baseline needs a file/);
  }, 30_000);

  it("exits 2 for a baseline of another bank", () => {
    const out = run("--baseline", written("cli-hash.json", { ...committed, inputsHash: `${committed.inputsHash}0` }));
    expect(out.status).toBe(2);
    expect(out.stderr).toMatch(/run npm run sim:baseline/);
  }, 30_000);

  it("exits 2 for a baseline of another dataVersion", () => {
    const out = run("--baseline", written("cli-version.json", { ...committed, dataVersion: "1999.01.01-1" }));
    expect(out.status).toBe(2);
    expect(out.stderr).toMatch(/1999.01.01-1/);
  }, 30_000);
});
