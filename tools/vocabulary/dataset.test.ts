import { describe, expect, it } from "vitest";
import { HardStop, loadDataset, parseDataset, readDatasetFile } from "./dataset.ts";
import { DATASET, ITEMS } from "./rule.ts";

const committed = (name: string) => readDatasetFile(name);

describe("ds-012 (input check H1)", () => {
  it("loads the committed files with the counts of rule.ts", () => {
    const data = loadDataset();
    expect(data.persons.filter((p) => p.sample === "1")).toHaveLength(DATASET.PERSONS["1"]);
    expect(data.persons.filter((p) => p.sample === "2")).toHaveLength(DATASET.PERSONS["2"]);
    expect(data.items.map((i) => i.target)).toEqual(ITEMS.TARGETS);
    const col = ITEMS.TARGETS.indexOf("Interdiction");
    expect(data.persons.every((p) => (p.scores[col] === null) === (p.sample === "1"))).toBe(true);
    expect(data.persons.every((p) => p.scores.filter((s) => s === null).length <= 1)).toBe(true);
  });

  const responses = committed(DATASET.RESPONSES);
  const items = committed(DATASET.ITEMS);
  const stop = (f: () => unknown) => {
    try {
      f();
    } catch (e) {
      expect(e).toBeInstanceOf(HardStop);
      return (e as HardStop).id;
    }
    return "none";
  };

  it("stops on a changed score, a dropped row or unsorted rows", () => {
    const lines = responses.trimEnd().split("\n");
    expect(stop(() => parseDataset(lines.slice(0, -1).join("\n") + "\n", items))).toBe("H1");
    const bad = [...lines];
    bad[1] = (bad[1] as string).replace(/,[01]$/, ",2");
    expect(stop(() => parseDataset(bad.join("\n") + "\n", items))).toBe("H1");
    const swapped = [lines[0], ...lines.slice(1).reverse()];
    expect(stop(() => parseDataset(swapped.join("\n") + "\n", items))).toBe("H1");
  });

  it("stops on an empty cell outside the experiment 1 Interdiction column", () => {
    const lines = responses.trimEnd().split("\n");
    const i = lines.findIndex((l) => l.startsWith("2,"));
    const cells = (lines[i] as string).split(",");
    cells[1] = "";
    lines[i] = cells.join(",");
    expect(stop(() => parseDataset(lines.join("\n") + "\n", items))).toBe("H1");
  });

  it("stops on an answer that is not one of the options", () => {
    const bad = items.replace("Aware,Sad,Slow,Aware", "Aware,Sad,Slow,Known");
    expect(bad).not.toBe(items);
    expect(stop(() => parseDataset(responses, bad))).toBe("H1");
  });

  it("stops when the gate record does not match the files or the extract code changed", () => {
    const read = (patch: Partial<Record<string, string>>) => (name: string) => patch[name] ?? committed(name);
    const totals = committed(DATASET.SAMPLE_TOTALS).replace('"missingCells": 109', '"missingCells": 108');
    expect(stop(() => loadDataset(read({ [DATASET.SAMPLE_TOTALS]: totals })))).toBe("H1");
    const record = committed(DATASET.GATE_RECORD).replace('"passed": true', '"passed": false');
    expect(stop(() => loadDataset(read({ [DATASET.GATE_RECORD]: record })))).toBe("H1");
    expect(stop(() => loadDataset(committed, () => "0".repeat(64)))).toBe("H1");
  });
});
