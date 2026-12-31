import type { ContributionDocument } from "../../src/core/contribution/document.ts";

/** Where the owner reads the contributed answers, and with which access token. */
export type OwnerStore = { readonly projectId: string; readonly token: string; readonly host: string };

/** One document as the owner reads it. Its number, which would let anyone delete it, is dropped. */
export type Received = {
  /** When the store received it, as it recorded the time itself. */
  readonly receivedAt: string;
  readonly document: ContributionDocument;
};

type StoredDocument = {
  /** The path of the document, which ends in its number. */
  readonly name: string;
  readonly createTime: string;
  readonly updateTime: string;
  readonly fields?: Readonly<Record<string, { readonly stringValue?: string }>>;
};
type Page = { readonly documents?: readonly StoredDocument[]; readonly nextPageToken?: string };

const PAGE_SIZE = 300;

/** A request with the owner's rights (a POST when it has a body), which the rules of the store do not limit. */
export function ownerRequest(fetchImpl: typeof fetch, store: OwnerStore, path: string, body?: object): Promise<Response> {
  return fetchImpl(`${store.host}/v1/${path}`, {
    headers: { Authorization: `Bearer ${store.token}`, "x-goog-user-project": store.projectId, ...(body && { "Content-Type": "application/json" }) },
    ...(body && { method: "POST", body: JSON.stringify(body) }),
  });
}

/** What a refused request means, for the owner. */
export function failure(what: string, status: number): Error {
  const hint = status === 401 || status === 403 ? "。所有者のアカウントのトークンか、期限（1 時間）が切れていないかを確かめてください" : "";
  return new Error(`${what}（HTTP ${status}）${hint}`);
}

/** Every contributed document as stored; only the fields in `only`, when given. Throws when a page cannot be read. */
export async function listStored(fetchImpl: typeof fetch, store: OwnerStore, only?: string): Promise<StoredDocument[]> {
  const stored: StoredDocument[] = [];
  let pageToken = "";
  do {
    const query = new URLSearchParams({
      pageSize: String(PAGE_SIZE),
      ...(only && { "mask.fieldPaths": only }),
      ...(pageToken && { pageToken }),
    }).toString();
    const response = await ownerRequest(fetchImpl, store, `projects/${store.projectId}/databases/(default)/documents/contributions?${query}`);
    if (!response.ok) throw failure("保存先から読めませんでした", response.status);
    const page = (await response.json()) as Page;
    stored.push(...(page.documents ?? []));
    pageToken = page.nextPageToken ?? "";
  } while (pageToken);
  return stored;
}

/** Reads every contributed document. Nothing is written to disk. */
export async function fetchReceived(fetchImpl: typeof fetch, store: OwnerStore): Promise<Received[]> {
  return (await listStored(fetchImpl, store)).map(({ createTime, fields }) => {
    const document = Object.fromEntries(Object.entries(fields ?? {}).map(([key, value]) => [key, value.stringValue ?? ""]));
    return { receivedAt: createTime, document: document as ContributionDocument };
  });
}
