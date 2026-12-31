/**
 * `npm run report:contributions` prints the counts, proportions correct and
 * difficulties of the contributed answers (#11), read from the store with the
 * owner's access token. It writes no file: only totals are printed.
 * `-- --skip-day 2026-12-31` leaves out a day (may be repeated).
 * With FIRESTORE_EMULATOR_HOST it reads the emulator instead.
 */
import { parseArgs } from "node:util";
import { analyse, loadBank } from "./analyse.ts";
import { fetchReceived } from "./fetch.ts";
import { ownerStore } from "./owner.ts";
import { reportText } from "./text.ts";

const { values } = parseArgs({ options: { "skip-day": { type: "string", multiple: true, default: [] } } });
const skipDays = values["skip-day"];
const wrong = skipDays.find((day) => !/^\d{4}-\d{2}-\d{2}$/.test(day));

try {
  if (wrong !== undefined) throw new Error(`--skip-day は 2026-12-31 の形で書いてください: ${wrong}`);
  const received = await fetchReceived(fetch, await ownerStore());
  const now = Date.now();
  console.log(reportText(analyse(received, loadBank(), now, skipDays), new Date(now).toISOString().slice(0, 10)));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
