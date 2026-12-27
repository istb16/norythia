import { describe, expect, it } from "vitest";
import { newRun } from "../battery/run.ts";
import { continued, EMPTY_RECORD, newContribution, newNumber, parseContribution, pruneContribution, readNumber, showNumber, withNumber, withoutNumber } from "./record.ts";

const NOW = Date.UTC(2026, 11, 26);

describe("the contribution record (#11)", () => {
  it("a deletion number survives being shown and typed, also with look-alike letters", () => {
    const number = newNumber();
    expect(readNumber(showNumber(number))).toBe(number);
    expect(readNumber(" o1lI0-abcde fghjk-mnpqr ")).toBe("01110ABCDEFGHJKMNPQR");
    expect(readNumber("short")).toBeNull();
    expect(readNumber(`${number}0`)).toBeNull();
    expect(newNumber()).not.toBe(number);
  });

  it("the contribution goes with its run", () => {
    const record = { ...EMPTY_RECORD, current: newContribution(NOW) };
    expect(pruneContribution(record, newRun(NOW), NOW).current).toEqual(record.current);
    expect(pruneContribution(record, newRun(NOW + 1), NOW).current).toBeNull();
    expect(pruneContribution(record, null, NOW).current).toBeNull();
  });

  it("going on to the normal mode reopens what was sent or tried, not what was excluded or deleted", () => {
    const current = newContribution(1);
    const tried = withNumber({ ...EMPTY_RECORD, current: { ...current, state: "sent" } }, current.number, Date.now());
    expect(continued(tried).current).toMatchObject({ state: "open", replaces: true });
    expect(continued({ ...EMPTY_RECORD, current }).current).toEqual(current);
    for (const state of ["excluded", "deleted"] as const) {
      const over = { ...tried, current: { ...current, state } };
      expect(continued(over)).toBe(over);
    }
  });

  it("a number is kept as long as its answers can be in the store", () => {
    const number = newNumber();
    const record = withNumber(withNumber(EMPTY_RECORD, number, NOW), number, NOW);
    expect(record.numbers).toEqual([{ number, month: "2026-12" }]);
    expect(pruneContribution(record, null, Date.UTC(2029, 0, 31)).numbers).toHaveLength(1);
    expect(pruneContribution(record, null, Date.UTC(2029, 1, 1)).numbers).toHaveLength(0);
    expect(withoutNumber(record, number).numbers).toEqual([]);
  });

  it("answers sent again later are kept track of from the later month", () => {
    const number = newNumber();
    const again = withNumber(withNumber(EMPTY_RECORD, number, NOW), number, Date.UTC(2027, 1, 1));
    expect(again.numbers).toEqual([{ number, month: "2027-02" }]);
    expect(pruneContribution(again, null, Date.UTC(2029, 1, 1)).numbers).toHaveLength(1);
  });

  it("reads only a well-formed record", () => {
    const record = withNumber({ ...EMPTY_RECORD, current: newContribution(NOW) }, newNumber(), NOW);
    expect(parseContribution(JSON.stringify(record))).toEqual(record);
    expect(parseContribution(JSON.stringify({ ...record, name: "x" }))).toBeNull();
    expect(parseContribution("{")).toBeNull();
    expect(parseContribution(null)).toBeNull();
  });
});
