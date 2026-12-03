import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { toJson } from "../items/generate.ts";
import { RECORD_URL, readRecord, type DesignRecord } from "./design.ts";
import { finishRecord, lockProblems, parseCliArgs } from "./run.ts";

const dir = mkdtempSync(join(tmpdir(), "series-cli-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const committed = readRecord() as DesignRecord;
const silent = () => undefined;

describe("sim:series arguments", () => {
  it("takes --check, --workers and --record", () => {
    expect(parseCliArgs([], 8)).toEqual({ check: false, workers: 8, record: RECORD_URL });
    expect(parseCliArgs(["--check", "--workers", "3"], 8)).toEqual({ check: true, workers: 3, record: RECORD_URL });
    const file = join(dir, "r.json");
    expect(parseCliArgs(["--record", file], 8)).toEqual({ check: false, workers: 8, record: pathToFileURL(file) });
  });

  it.each([["0"], ["-1"], ["1.5"], ["x"], []])("rejects --workers %s", (...value: string[]) => {
    expect(parseCliArgs(["--workers", ...value], 8)).toBe("--workers needs a positive integer");
  });

  it("rejects --record without a file", () => {
    expect(parseCliArgs(["--record"], 8)).toBe("--record needs a file");
    expect(parseCliArgs(["--record", "--check"], 8)).toBe("--record needs a file");
  });
});

describe("sim:series lock and record", () => {
  it("--check fails the lock on a missing or corrupt record, and passes on the committed one", () => {
    const missing = pathToFileURL(join(dir, "missing.json"));
    const corrupt = pathToFileURL(join(dir, "corrupt.json"));
    writeFileSync(corrupt, "{ not json");
    const noPrereg = pathToFileURL(join(dir, "no-prereg.json"));
    writeFileSync(noPrereg, toJson({ ...committed, prereg: undefined }));
    for (const record of [missing, corrupt, noPrereg]) {
      expect(lockProblems({ check: true, record })).toContain("the committed record has no prereg entry");
    }
    const wrongHash = pathToFileURL(join(dir, "wrong-hash.json"));
    writeFileSync(wrongHash, toJson({ ...committed, prereg: { ...committed.prereg, hash: "0".repeat(64) } }));
    expect(lockProblems({ check: true, record: wrongHash }).length).toBeGreaterThan(0);
    expect(lockProblems({ check: true, record: RECORD_URL })).toEqual([]);
    // Without --check the record is not read.
    expect(lockProblems({ check: false, record: missing })).toEqual([]);
  });

  it("--check compares and never writes; without it the record is written", () => {
    const file = pathToFileURL(join(dir, "record.json"));
    const text = toJson(committed);
    writeFileSync(file, text);
    const before = statSync(file).mtimeMs;
    expect(finishRecord({ check: true, record: file }, committed, silent, silent)).toBe(0);
    const drifted = { ...committed, outcome: "passed" } as DesignRecord;
    const errors: string[] = [];
    expect(finishRecord({ check: true, record: file }, drifted, silent, (line: string) => errors.push(line))).toBe(1);
    expect(errors[0]).toMatch(/record\.outcome: committed "missed", recomputed "passed"/);
    expect(readFileSync(file, "utf8")).toBe(text);
    expect(statSync(file).mtimeMs).toBe(before);
    // A missing record is drift under --check, and is not created.
    const absent = pathToFileURL(join(dir, "absent.json"));
    expect(finishRecord({ check: true, record: absent }, committed, silent, silent)).toBe(1);
    expect(existsSync(absent)).toBe(false);

    const out = pathToFileURL(join(dir, "written.json"));
    expect(finishRecord({ check: false, record: out }, committed, silent, silent)).toBe(0);
    expect(readFileSync(out, "utf8")).toBe(text);
  });
});

describe("sim:series command", () => {
  const cli = fileURLToPath(new URL("./cli.ts", import.meta.url));
  const run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", timeout: 60_000 });

  it.each([["0"], ["1.5"], []])("exits with 2 on --workers %s", (...value: string[]) => {
    const out = run("--check", "--workers", ...value);
    expect(out.status).toBe(2);
    expect(out.stderr).toContain("--workers needs a positive integer");
  });

  it("--check with no committed record exits 1 before simulating, and writes nothing", () => {
    const file = join(dir, "cli-missing.json");
    const out = run("--check", "--record", file);
    expect(out.status).toBe(1);
    expect(out.stderr).toContain("the committed record has no prereg entry");
    expect(out.stderr).toContain("nothing was simulated");
    expect(out.stdout).not.toContain("REML");
    expect(existsSync(file)).toBe(false);
  });

  it("--check with a corrupt record exits 1 and leaves it as it was", () => {
    const file = join(dir, "cli-corrupt.json");
    writeFileSync(file, "{ not json");
    const before = statSync(file).mtimeMs;
    const out = run("--check", "--record", file);
    expect(out.status).toBe(1);
    expect(out.stderr).toContain("the committed record has no prereg entry");
    expect(readFileSync(file, "utf8")).toBe("{ not json");
    expect(statSync(file).mtimeMs).toBe(before);
  });
});
