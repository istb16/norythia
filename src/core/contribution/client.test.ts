import { describe, expect, it, vi } from "vitest";
import type { FetchLike } from "../data/load.ts";
import { deleteDocument, sendDocument } from "./client.ts";
import type { ContributionDocument } from "./document.ts";

const STORE = { projectId: "p", apiKey: "k" };
const DOCUMENT = { format: "1", month: "2026-12" } as unknown as ContributionDocument;
const reply = (status: number) => vi.fn(() => Promise.resolve(new Response("{}", { status })));
const lost = () => Promise.reject(new TypeError("offline"));

describe("the store's two requests (#11)", () => {
  it("adds one document under its number, without cookies or referrer", async () => {
    const fetchImpl = vi.fn<FetchLike>(() => Promise.resolve(new Response("{}")));
    expect(await sendDocument(fetchImpl, STORE, "N", DOCUMENT)).toBe(true);
    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    expect(url).toBe("https://firestore.googleapis.com/v1/projects/p/databases/(default)/documents/contributions?documentId=N&key=k");
    expect(init).toMatchObject({ method: "POST", credentials: "omit", referrerPolicy: "no-referrer" });
    expect(JSON.parse(String(init?.body))).toEqual({ fields: { format: { stringValue: "1" }, month: { stringValue: "2026-12" } } });
  });

  it("a number already there was sent before; a refusal or a lost connection was not", async () => {
    expect(await sendDocument(reply(409), STORE, "N", DOCUMENT)).toBe(true);
    expect(await sendDocument(reply(403), STORE, "N", DOCUMENT)).toBe(false);
    expect(await sendDocument(lost, STORE, "N", DOCUMENT)).toBe(false);
  });

  it("deletes by number and tells a missing one from a failure", async () => {
    expect(await deleteDocument(reply(200), STORE, "N")).toBe("deleted");
    expect(await deleteDocument(reply(404), STORE, "N")).toBe("missing");
    expect(await deleteDocument(reply(500), STORE, "N")).toBe("failed");
    expect(await deleteDocument(lost, STORE, "N")).toBe("failed");
  });
});
