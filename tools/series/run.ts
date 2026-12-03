import { writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { toJson } from "../items/generate.ts";
import { RECORD_URL, compareRecord, readRecord, type DesignRecord } from "./design.ts";
import { PREREG_COMMIT, gitProblems, hashProblems } from "./lock.ts";
import { frozenFilesHash } from "./prereg.ts";

/** The steps of `npm run sim:series` (`cli.ts`) around the simulation, apart so the tests can call them. */
export interface CliOptions {
  check: boolean;
  workers: number;
  /** The record to write, or with --check to compare with. */
  record: URL;
}

/** Parses the arguments; a string is the usage error (exit 2). */
export function parseCliArgs(args: readonly string[], defaultWorkers: number): CliOptions | string {
  const check = args.includes("--check");
  const workersAt = args.indexOf("--workers");
  const workers = workersAt >= 0 ? Number(args[workersAt + 1]) : defaultWorkers;
  if (!Number.isInteger(workers) || workers < 1) return "--workers needs a positive integer";
  const recordAt = args.indexOf("--record");
  if (recordAt < 0) return { check, workers, record: RECORD_URL };
  const file = args[recordAt + 1];
  if (!file || file.startsWith("--")) return "--record needs a file";
  return { check, workers, record: pathToFileURL(file) };
}

/**
 * The pre-registration lock: the frozen files' hash and `git diff` against
 * the pre-registration commit, and with --check also the committed record's
 * stored hash and commit. A missing or unreadable record has no prereg entry.
 */
export function lockProblems(options: Pick<CliOptions, "check" | "record">): string[] {
  const lock = [...hashProblems({ commit: PREREG_COMMIT, hash: frozenFilesHash() }), ...gitProblems()];
  if (options.check) {
    const committed = readRecord(options.record);
    const prereg = (committed as { prereg?: { commit: string; hash: string } } | null)?.prereg;
    lock.push(...(prereg ? hashProblems(prereg) : ["the committed record has no prereg entry"]));
  }
  return lock;
}

/**
 * After the simulation: with --check, compares with the record and never
 * writes; otherwise writes it. Returns the exit code.
 */
export function finishRecord(options: Pick<CliOptions, "check" | "record">, record: DesignRecord, log = console.log, error = console.error): number {
  const path = fileURLToPath(options.record);
  if (!options.check) {
    writeFileSync(options.record, toJson(record));
    log(`wrote ${path}`);
    return 0;
  }
  const drift = compareRecord(readRecord(options.record), record);
  if (drift.length > 0) {
    for (const line of drift.slice(0, 50)) error(line);
    if (drift.length > 50) error(`… and ${drift.length - 50} more`);
    error(`${path} does not match a recomputation`);
    return 1;
  }
  log(`${path} matches a recomputation`);
  return 0;
}
