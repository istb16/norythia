import type { ContributionStore } from "../../config.ts";
import type { FetchLike } from "../data/load.ts";
import type { ContributionDocument } from "./document.ts";

/**
 * The two requests the site may make to the store, through Firestore's REST
 * API (no SDK): add one document, and delete one by its number. No cookie and
 * no referrer goes with them.
 */

const HOST = "https://firestore.googleapis.com";
const TIMEOUT_MS = 15_000;

function collectionUrl({ projectId }: ContributionStore, host: string): string {
  return `${host}/v1/projects/${projectId}/databases/(default)/documents/contributions`;
}

function request(fetchImpl: FetchLike, url: string, init: RequestInit): Promise<Response> {
  return fetchImpl(url, {
    ...init,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

/**
 * Adds the document under its number. True when the store has it, also from
 * an earlier try whose reply was lost (409: the number is taken, and only this
 * contribution knows it). Never throws.
 */
export async function sendDocument(
  fetchImpl: FetchLike,
  store: ContributionStore,
  number: string,
  document: ContributionDocument,
  host = HOST,
): Promise<boolean> {
  const fields = Object.fromEntries(Object.entries(document).map(([key, value]) => [key, { stringValue: value }]));
  const query = new URLSearchParams({ documentId: number, key: store.apiKey }).toString();
  try {
    const response = await request(fetchImpl, `${collectionUrl(store, host)}?${query}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fields }),
    });
    return response.ok || response.status === 409;
  } catch {
    return false;
  }
}

export type DeleteOutcome = "deleted" | "missing" | "failed";

/** Deletes the document with this number; `missing` when the store has none. Never throws. */
export async function deleteDocument(
  fetchImpl: FetchLike,
  store: ContributionStore,
  number: string,
  host = HOST,
): Promise<DeleteOutcome> {
  const query = new URLSearchParams({ "currentDocument.exists": "true", key: store.apiKey }).toString();
  try {
    const response = await request(fetchImpl, `${collectionUrl(store, host)}/${number}?${query}`, { method: "DELETE" });
    if (response.ok) return "deleted";
    return response.status === 404 ? "missing" : "failed";
  } catch {
    return "failed";
  }
}
