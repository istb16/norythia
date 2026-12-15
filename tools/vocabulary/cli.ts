import { availableParallelism } from "node:os";
import { runCalibration } from "./calibration.ts";
import { runEstimate } from "./estimates.ts";
import { runGenerate } from "./generate.ts";

// Usage:
//   node tools/vocabulary/cli.ts estimate [--check] [--workers n]   (npm run gen:vocabulary:estimate)
//   node tools/vocabulary/cli.ts generate [--check]                 (npm run gen:vocabulary)
//   node tools/vocabulary/cli.ts calibration [--workers n]          (npm run sim:vocabulary:calibration)
// Each command checks the pre-registration lock (#13) before it computes
// anything. A hard stop (H1–H8) exits non-zero, names its id and writes
// nothing. With --check, a command recomputes and compares with the
// committed files instead of writing.
const [command, ...args] = process.argv.slice(2);
const check = args.includes("--check");
const at = args.indexOf("--workers");
const workers = at >= 0 ? Number(args[at + 1]) : availableParallelism();
if (!Number.isInteger(workers) || workers < 1) {
  console.error("--workers needs a positive integer");
  process.exit(2);
}

switch (command) {
  case "estimate":
    process.exitCode = await runEstimate({ check, workers, onProgress: (stage) => console.log(`… ${stage} ${new Date().toISOString().slice(11, 19)}`) });
    break;
  case "generate":
    process.exitCode = runGenerate({ check });
    break;
  case "calibration":
    if (check) {
      console.error("the calibration has no --check; it is run by hand and its record is checked by the tests");
      process.exit(2);
    }
    process.exitCode = await runCalibration({
      workers,
      onProgress: (done, total) => {
        if (done % 20 === 0 || done === total) console.log(`… ${done}/${total} datasets ${new Date().toISOString().slice(11, 19)}`);
      },
    });
    break;
  default:
    console.error("usage: node tools/vocabulary/cli.ts estimate|generate|calibration [--check] [--workers n]");
    process.exit(2);
}
