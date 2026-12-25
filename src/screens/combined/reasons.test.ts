import { describe, expect, it } from "vitest";
import { ja } from "../../i18n/messages/ja.ts";
import { en } from "../../i18n/messages/en.ts";
import { OUTSIDE_REASONS, outsideReasons } from "./reasons.ts";

describe("why the composite's interval is a guide only", () => {
  it("gives each reason once, in the order shown, and none without a mark", () => {
    expect(outsideReasons([{ reasons: [] }, { reasons: [] }])).toEqual([]);
    expect(outsideReasons([{ reasons: ["retake", "paused"] }, { reasons: ["buttons", "retake"] }])).toEqual(["buttons", "paused", "retake"]);
  });

  it("has one plain sentence for each, without the words for marks and conditions", () => {
    for (const reason of OUTSIDE_REASONS) {
      expect(ja[`std.result.reason.${reason}`], reason).toMatch(/^[^。]+、幅はおおよそです。$/);
      expect(ja[`std.result.reason.${reason}`], reason).not.toMatch(/印|パターン|目安の区間/);
      expect(en[`std.result.reason.${reason}`], reason).toMatch(/^[^.]+, so the interval is rough\.$/);
    }
  });
});
