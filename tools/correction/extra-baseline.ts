import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseBaselineFile, type PrecisionBaseline } from "../reestimate/baseline.ts";

/**
 * The `--baseline <file>` option of `validate-cli.ts` (#51): which file, and
 * whether it belongs to the committed bank and model. Kept apart from the CLI
 * so that the guards can be tested.
 */

/** The file after `--baseline`, `undefined` without the option; throws when the option has no file. */
export function baselineArgument(args: readonly string[]): string | undefined {
  const at = args.indexOf("--baseline");
  if (at < 0) return undefined;
  const path = args[at + 1];
  if (!path || path.startsWith("--")) throw new Error("--baseline needs a file");
  return path;
}

/**
 * The fixed-form values of a baseline file, checked to belong to the bank with
 * `dataVersion` and `inputsHash`; throws otherwise.
 */
export function readExtraBaseline(path: string, bank: { dataVersion: string; inputsHash: string }): PrecisionBaseline {
  const file = parseBaselineFile(JSON.parse(readFileSync(resolve(path), "utf8")) as unknown);
  if (file.dataVersion !== bank.dataVersion || file.inputsHash !== bank.inputsHash) {
    throw new Error(
      `${path} is for ${file.dataVersion}/${file.inputsHash}, the committed bank is ${bank.dataVersion}/${bank.inputsHash}; run npm run sim:baseline`,
    );
  }
  return { standard: file.standard, short: file.short };
}

/** The exit code of a run: 1 when a bound, the strict criterion or the extra baseline's criterion failed, else 0. */
export function exitCode(failures: readonly string[], precision: readonly string[], recomputed: readonly string[]): 0 | 1 {
  return failures.length > 0 || precision.length > 0 || recomputed.length > 0 ? 1 : 0;
}
