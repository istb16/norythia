/**
 * Checks `contribution-store/firestore.rules` against the Firestore emulator
 * with the app's own client. Run by hand after a change of the rules or of
 * the document (docs/development/contribution-store.md); it needs Java. It
 * ends by deleting every document of the emulator as expired.
 */
import { deleteDocument, sendDocument } from "../../src/core/contribution/client.ts";
import type { ContributionDocument } from "../../src/core/contribution/document.ts";
import { newNumber, utcMonth } from "../../src/core/contribution/record.ts";
import { deleteExpired, findExpired } from "./expired.ts";
import { listStored } from "./fetch.ts";

const HOST = `http://${process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8787"}`;
const STORE = { projectId: process.env.GCLOUD_PROJECT ?? "demo-contribution", apiKey: "none" };
const COLLECTION = `${HOST}/v1/projects/${STORE.projectId}/databases/(default)/documents/contributions`;

const items = (n: number) => Array.from({ length: n }, (_, i) => `t${String(i + 10)}-md:${i % 5 === 4 ? "x" : i % 4}:4321`).join(";");
const GOOD: ContributionDocument = {
  format: "1",
  month: utcMonth(Date.now()),
  language: "ja",
  device: "phone",
  age: "70+",
  sex: "na",
  education: "college",
  matrix: `short|2026.12.17-2|4294967295|${items(24)}`,
  extra: `2026.12.26-1|${items(8)}`,
  symmetry_span: "short|2026.12.24-1|7|3200;0:0:1,2,-1:2:1",
  mental_rotation: "short|2026.12.26-1|7|2-mixed:0:0:0101:0110@1200,1001@2400",
  symbol_coding: "standard|2026.12.26-1|7|0:0:3k1200,4p2400",
  vocabulary: "",
};

let failed = 0;
function check(name: string, ok: boolean): void {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
  if (!ok) failed += 1;
}
const send = (number: string, document: object) => sendDocument(fetch, STORE, number, document as ContributionDocument, HOST);

const number = newNumber();
check("a well-formed document is accepted", await send(number, GOOD));
check("a second try of the same number counts as sent", await send(number, GOOD));
check("the standard form is accepted", await send(newNumber(), { ...GOOD, matrix: `standard|2026.12.17-2|1|${items(64)}` }));
check("no extra items is accepted", await send(newNumber(), { ...GOOD, extra: "" }));

const refused: readonly (readonly [string, object])[] = [
  ["another field", { ...GOOD, note: "x" }],
  ["a missing field", Object.fromEntries(Object.entries(GOOD).filter(([key]) => key !== "age"))],
  ["another month", { ...GOOD, month: "2020-01" }],
  ["an unknown age", { ...GOOD, age: "42" }],
  ["free text in the answers", { ...GOOD, matrix: `${GOOD.matrix};hello world` }],
  ["too few items", { ...GOOD, matrix: `short|2026.12.17-2|1|${items(3)}` }],
  ["too long a task", { ...GOOD, vocabulary: `short|1|1|${"1".repeat(2000)}` }],
];
for (const [name, document] of refused) check(`${name} is refused`, !(await send(newNumber(), document)));
check("a number of another shape is refused", !(await send("short", GOOD)));

check("reading is refused", (await fetch(`${COLLECTION}/${number}`)).status === 403);
check("listing is refused", (await fetch(COLLECTION)).status === 403);
const patched = await fetch(`${COLLECTION}/${number}`, {
  method: "PATCH",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ fields: { age: { stringValue: "na" } } }),
});
check("changing is refused", patched.status === 403);

check("the number deletes the document", (await deleteDocument(fetch, STORE, number, HOST)) === "deleted");
check("deleting it again finds nothing", (await deleteDocument(fetch, STORE, number, HOST)) === "missing");
check("the document can no longer be read or listed", (await fetch(`${COLLECTION}/${number}`)).status === 403);

// The owner's deletion of expired answers (`npm run expire:contributions`), with the clock moved on.
const owner = { projectId: STORE.projectId, token: "owner", host: HOST };
const kept = (await listStored(fetch, owner)).length;
check("no answer is expired today", kept > 0 && (await findExpired(fetch, owner, Date.now())).length === 0);
const later = new Date();
later.setUTCFullYear(later.getUTCFullYear() + 3);
const expired = await findExpired(fetch, owner, later.getTime());
check("every answer is expired three years later", expired.length === kept);
const changed = expired.slice(0, 1).map((x) => ({ ...x, updateTime: "2020-01-01T00:00:00Z" }));
check("a document that is not as it was found stays", (await deleteExpired(fetch, owner, changed)) === 0);
check("the owner deletes the expired answers", (await deleteExpired(fetch, owner, expired)) === kept);
check("deleting them again deletes nothing", (await deleteExpired(fetch, owner, expired)) === 0);
check("none is left", (await listStored(fetch, owner)).length === 0);

process.exitCode = failed === 0 ? 0 : 1;
