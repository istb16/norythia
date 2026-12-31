import { describe, expect, it } from "vitest";
import { deleteExpired, findExpired, isExpired, type Expired } from "./expired.ts";

const STORE = { projectId: "p", token: "t", host: "https://store.test" };
const NOW = Date.parse("2028-12-27T12:00:00Z");
const found = (id: string, receivedAt = "2026-12-27T11:00:00Z"): Expired => ({
  name: `projects/p/databases/(default)/documents/contributions/${id}`,
  receivedAt,
  updateTime: receivedAt,
});

/** A store that answers each request in turn and notes what was asked. */
function fakeStore(replies: readonly Response[]) {
  const calls: { url: URL; body: unknown }[] = [];
  const fake: typeof fetch = (url, init) => {
    calls.push({ url: new URL(url as string), body: init?.body === undefined ? null : JSON.parse(init.body as string) });
    return Promise.resolve(replies[calls.length - 1] ?? new Response("", { status: 500 }));
  };
  return { fake, calls };
}

describe("deleting the answers kept longer than promised (#11)", () => {
  it("counts two years to the moment, and never early", () => {
    expect(isExpired("2026-12-27T12:00:00Z", NOW)).toBe(true);
    expect(isExpired("2026-12-27T12:00:00.001Z", NOW)).toBe(false);
    expect(isExpired("2028-02-29T00:00:00Z", Date.parse("2030-02-28T23:59:59Z"))).toBe(false);
    expect(isExpired("2028-02-29T00:00:00Z", Date.parse("2030-03-01T00:00:00Z"))).toBe(true);
  });

  it("finds the expired ones on every page without reading the answers", async () => {
    const stored = ({ name, receivedAt, updateTime }: Expired) => ({ name, createTime: receivedAt, updateTime });
    const { fake, calls } = fakeStore([
      Response.json({ documents: [stored(found("A")), stored(found("B", "2026-12-28T00:00:00Z"))], nextPageToken: "next" }),
      Response.json({ documents: [stored(found("C"))] }),
    ]);
    expect(await findExpired(fake, STORE, NOW)).toEqual([found("A"), found("C")]);
    expect(calls.map((c) => [c.body, c.url.searchParams.get("mask.fieldPaths")])).toEqual([[null, "month"], [null, "month"]]);
  });

  it("deletes each only as it was found, and passes over one gone or changed", async () => {
    const { fake, calls } = fakeStore([Response.json({ status: [{}, { code: 9 }, { code: 5 }, {}] })]);
    const expired = ["A", "B", "C", "D"].map((id) => found(id));
    expect(await deleteExpired(fake, STORE, expired)).toBe(2);
    expect(calls.map((c) => c.body)).toEqual([
      { writes: expired.map(({ name, updateTime }) => ({ delete: name, currentDocument: { updateTime } })) },
    ]);
  });

  it("tells how many are gone when the connection or the reply breaks off", async () => {
    const many = Array.from({ length: 700 }, (_, i) => found(String(i)));
    const first = () => Response.json({ status: Array.from({ length: 300 }, () => ({})) });
    let calls = 0;
    const cut: typeof fetch = () => (++calls === 1 ? Promise.resolve(first()) : Promise.reject(new TypeError("fetch failed")));
    await expect(deleteExpired(cut, STORE, many)).rejects.toThrow(/少なくとも 300 人分を消した.*fetch failed/);
    const { fake } = fakeStore([first(), new Response("{")]);
    await expect(deleteExpired(fake, STORE, many)).rejects.toThrow(/少なくとも 300 人分を消した/);
  });

  it("stops at a failure and tells how many are gone", async () => {
    const many = Array.from({ length: 700 }, (_, i) => found(String(i)));
    const first = () => Response.json({ status: Array.from({ length: 300 }, () => ({})) });
    const refused = fakeStore([first(), new Response("", { status: 401 })]);
    await expect(deleteExpired(refused.fake, STORE, many)).rejects.toThrow(/300 人分を消した.*401.*トークン/);
    expect(refused.calls).toHaveLength(2);
    const unavailable = fakeStore([Response.json({ status: [{}, { code: 14, message: "unavailable" }] })]);
    await expect(deleteExpired(unavailable.fake, STORE, many.slice(0, 2))).rejects.toThrow(/1 人分を消した.*unavailable/);
  });
});
