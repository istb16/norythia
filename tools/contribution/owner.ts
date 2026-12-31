import { execSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { CONTRIBUTION_STORE } from "../../src/config.ts";
import type { OwnerStore } from "./fetch.ts";

const TOKEN_COMMAND = "gcloud auth print-access-token";

/** Asks in the terminal; empty when the input ends without an answer. */
export async function ask(question: string): Promise<string> {
  const prompt = createInterface({ input: process.stdin, output: process.stderr });
  const ended = new Promise<string>((resolve) => prompt.once("close", () => resolve("")));
  const answer = await Promise.race([prompt.question(question), ended]);
  prompt.close();
  return answer.trim();
}

async function accessToken(): Promise<string> {
  try {
    // Through the shell, since gcloud is a .cmd file on Windows.
    return execSync(TOKEN_COMMAND, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    console.error(`gcloud が使えないので、https://shell.cloud.google.com を所有者のアカウントで開き、次を実行して出た文字列を貼り付けてください。\n\n  ${TOKEN_COMMAND}\n`);
    return ask("トークン: ");
  }
}

/** The store with the owner's rights; the emulator with FIRESTORE_EMULATOR_HOST. */
export async function ownerStore(): Promise<OwnerStore> {
  if (CONTRIBUTION_STORE === null) throw new Error("保存先が設定されていません（src/config.ts の CONTRIBUTION_STORE）");
  const emulator = process.env.FIRESTORE_EMULATOR_HOST;
  return emulator
    ? { projectId: process.env.GCLOUD_PROJECT ?? "demo-contribution", token: "owner", host: `http://${emulator}` }
    : { projectId: CONTRIBUTION_STORE.projectId, token: await accessToken(), host: "https://firestore.googleapis.com" };
}
