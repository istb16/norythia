import { CONTRIBUTION_YEARS } from "../../src/config.ts";
import { failure, listStored, ownerRequest, type OwnerStore } from "./fetch.ts";

/**
 * The answers kept longer than promised (CONTRIBUTION_YEARS, #11). The time is
 * the one the store recorded, to the moment: nothing is deleted early.
 */
export function isExpired(receivedAt: string, now: number): boolean {
  const end = new Date(receivedAt);
  end.setUTCFullYear(end.getUTCFullYear() + CONTRIBUTION_YEARS);
  return end.getTime() <= now;
}

export type Expired = { readonly name: string; readonly receivedAt: string; readonly updateTime: string };

/** The expired documents, without the answers in them. */
export async function findExpired(fetchImpl: typeof fetch, store: OwnerStore, now: number): Promise<Expired[]> {
  const stored = await listStored(fetchImpl, store, "month");
  return stored
    .filter(({ createTime }) => isExpired(createTime, now))
    .map(({ name, createTime, updateTime }) => ({ name, receivedAt: createTime, updateTime }));
}

const BATCH_SIZE = 300;
/** gRPC codes of a write whose condition does not hold: the document is gone, or not as it was found. */
const NOT_AS_FOUND: readonly number[] = [5, 9];

/**
 * Deletes the documents and returns how many it deleted. Each goes only as it
 * was found: one its owner deleted meanwhile, or sent again under the same
 * number, is passed over. Throws at a failure, telling how many are known to
 * be gone (a lost reply may hide more); running it again takes the rest.
 */
export async function deleteExpired(fetchImpl: typeof fetch, store: OwnerStore, expired: readonly Expired[]): Promise<number> {
  let deleted = 0;
  const stopped = () => `少なくとも ${deleted} 人分を消したところで止まりました。もう一度実行すると、残りを消せます`;
  for (let from = 0; from < expired.length; from += BATCH_SIZE) {
    const writes = expired.slice(from, from + BATCH_SIZE).map(({ name, updateTime }) => ({ delete: name, currentDocument: { updateTime } }));
    const lost = (error: unknown): never => {
      throw new Error(`${stopped()}（${error instanceof Error ? error.message : String(error)}）`, { cause: error });
    };
    const response = await ownerRequest(fetchImpl, store, `projects/${store.projectId}/databases/(default)/documents:batchWrite`, { writes }).catch(lost);
    if (!response.ok) throw failure(stopped(), response.status);
    const { status } = (await response.json().catch(lost)) as { readonly status: readonly { readonly code?: number; readonly message?: string }[] };
    deleted += status.filter(({ code }) => !code).length;
    const failed = status.find(({ code }) => code && !NOT_AS_FOUND.includes(code));
    if (failed) throw new Error(`${stopped()}（${failed.message ?? failed.code}）`);
  }
  return deleted;
}
