/**
 * `npm run report:contributions` prints the counts, proportions correct and
 * difficulties of the contributed answers (#11), read from the store with the
 * owner's access token. It writes no file: only totals are printed.
 * `-- --skip-day 2026-12-31` leaves out a day (may be repeated).
 * With FIRESTORE_EMULATOR_HOST it reads the emulator instead.
 */
import { execSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { CONTRIBUTION_STORE } from "../../src/config.ts";
import { analyse, loadBank } from "./analyse.ts";
import { fetchReceived } from "./fetch.ts";
import { reportText } from "./text.ts";

const TOKEN_COMMAND = "gcloud auth print-access-token";

async function accessToken(): Promise<string> {
  try {
    // Through the shell, since gcloud is a .cmd file on Windows.
    return execSync(TOKEN_COMMAND, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    console.error(`gcloud が使えないので、https://shell.cloud.google.com を所有者のアカウントで開き、次を実行して出た文字列を貼り付けてください。\n\n  ${TOKEN_COMMAND}\n`);
    const prompt = createInterface({ input: process.stdin, output: process.stderr });
    const token = await prompt.question("トークン: ");
    prompt.close();
    return token.trim();
  }
}

const { values } = parseArgs({ options: { "skip-day": { type: "string", multiple: true, default: [] } } });
const skipDays = values["skip-day"];
const wrong = skipDays.find((day) => !/^\d{4}-\d{2}-\d{2}$/.test(day));
const emulator = process.env.FIRESTORE_EMULATOR_HOST;

try {
  if (wrong !== undefined) throw new Error(`--skip-day は 2026-12-31 の形で書いてください: ${wrong}`);
  if (CONTRIBUTION_STORE === null) throw new Error("保存先が設定されていません（src/config.ts の CONTRIBUTION_STORE）");
  const received = emulator
    ? await fetchReceived(fetch, process.env.GCLOUD_PROJECT ?? "demo-contribution", "owner", `http://${emulator}`)
    : await fetchReceived(fetch, CONTRIBUTION_STORE.projectId, await accessToken());
  const today = new Date().toISOString().slice(0, 10);
  console.log(reportText(analyse(received, loadBank(), today, skipDays), today));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
