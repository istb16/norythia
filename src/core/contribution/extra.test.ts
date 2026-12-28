import { describe, expect, it, vi } from "vitest";
import candidatesJson from "../../../public/data/candidates/items.v1.json";
import { CONTRIBUTION_EXTRA_ITEMS } from "../../config.ts";
import { drawExtra, loadCandidates } from "./extra.ts";

const serve = () => Promise.resolve(new Response(JSON.stringify(candidatesJson), { headers: { "Content-Type": "application/json" } }));

describe("a contributor's extra items (#11, #18)", () => {
  it("one item of each of eight structures, the same for the same seed", async () => {
    const file = await loadCandidates(serve);
    const ids = drawExtra(file, 7, CONTRIBUTION_EXTRA_ITEMS);
    expect(new Set(ids.map((id) => id.slice(0, 4))).size).toBe(8);
    expect(drawExtra(file, 7, CONTRIBUTION_EXTRA_ITEMS)).toEqual(ids);
    expect(drawExtra(file, 8, CONTRIBUTION_EXTRA_ITEMS)).not.toEqual(ids);
  });

  it("every item comes about equally often", async () => {
    const file = await loadCandidates(serve);
    const counts = new Map(file.items.map((item) => [item.id, 0]));
    const n = 6000;
    for (let seed = 0; seed < n; seed++) {
      for (const id of drawExtra(file, seed, CONTRIBUTION_EXTRA_ITEMS)) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    const expected = (n * CONTRIBUTION_EXTRA_ITEMS) / file.items.length;
    for (const [id, count] of counts) expect(Math.abs(count / expected - 1), id).toBeLessThan(0.25);
  });

  it("a load that stalls is given up", async () => {
    const limit = new AbortController();
    const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(limit.signal);
    const loading = loadCandidates(
      (_input, init) => new Promise((_resolve, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("aborted")))),
    );
    limit.abort();
    await expect(loading).rejects.toThrow();
    timeout.mockRestore();
  });

  it("a malformed file is refused", async () => {
    await expect(loadCandidates(() => Promise.resolve(new Response("{}", { headers: { "Content-Type": "application/json" } })))).rejects.toThrow();
  });
});
