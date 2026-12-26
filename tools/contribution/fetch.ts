import type { ContributionDocument } from "../../src/core/contribution/document.ts";

/** One document as the owner reads it. Its number, which would let anyone delete it, is dropped. */
export type Received = {
  /** The UTC day the store received it. */
  readonly day: string;
  readonly document: ContributionDocument;
};

type Page = {
  readonly documents?: readonly {
    readonly createTime: string;
    readonly fields?: Readonly<Record<string, { readonly stringValue?: string }>>;
  }[];
  readonly nextPageToken?: string;
};

const PAGE_SIZE = 300;

/** Reads every contributed document with the owner's access token. Nothing is written to disk. Throws when a page cannot be read. */
export async function fetchReceived(
  fetchImpl: typeof fetch,
  projectId: string,
  token: string,
  host = "https://firestore.googleapis.com",
): Promise<Received[]> {
  const received: Received[] = [];
  let pageToken = "";
  do {
    const query = new URLSearchParams({ pageSize: String(PAGE_SIZE), ...(pageToken && { pageToken }) }).toString();
    const response = await fetchImpl(`${host}/v1/projects/${projectId}/databases/(default)/documents/contributions?${query}`, {
      headers: { Authorization: `Bearer ${token}`, "x-goog-user-project": projectId },
    });
    if (!response.ok) {
      const hint = response.status === 401 || response.status === 403 ? "。所有者のアカウントのトークンか、期限（1 時間）が切れていないかを確かめてください" : "";
      throw new Error(`保存先から読めませんでした（HTTP ${response.status}）${hint}`);
    }
    const page = (await response.json()) as Page;
    for (const { createTime, fields } of page.documents ?? []) {
      const document = Object.fromEntries(Object.entries(fields ?? {}).map(([key, value]) => [key, value.stringValue ?? ""]));
      received.push({ day: createTime.slice(0, 10), document: document as ContributionDocument });
    }
    pageToken = page.nextPageToken ?? "";
  } while (pageToken);
  return received;
}
