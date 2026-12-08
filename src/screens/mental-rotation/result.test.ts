import { describe, expect, it } from "vitest";
import { MAX_FAILED_REFIT_SHARE } from "../../core/mental-rotation/acceptance.ts";
import type { MrotStatus } from "../../core/mental-rotation/schemas.ts";
import { mrotShippedFiles } from "../../core/mental-rotation/testing.ts";
import { format, type Translate } from "../../i18n/index.ts";
import { en } from "../../i18n/messages/en.ts";
import { ja } from "../../i18n/messages/ja.ts";
import { mrotBodyKey, mrotMethodVars } from "./method.ts";
import { conditionText } from "./result.ts";

const data = mrotShippedFiles();

type Condition = MrotStatus["conditions"][number];
type FitCondition = Extract<Condition, { refits: unknown }>;
const fit = data.status.conditions[0] as FitCondition;

const catalogs = { en, ja } as const;
const translate = (locale: keyof typeof catalogs): Translate => (key, vars) => format(catalogs[locale][key], vars);

describe("conditionText", () => {
  it("shows the value and threshold, and no refit sentence at or under the allowed share", () => {
    for (const locale of ["en", "ja"] as const) {
      const t = translate(locale);
      const atLimit = { ...fit, refits: { total: 1000, failed: MAX_FAILED_REFIT_SHARE * 1000 } };
      const text = conditionText(t, atLimit);
      expect(text).toBe(conditionText(t, { ...fit, refits: { total: 1000, failed: 0 } }));
      expect(text).not.toMatch(/[{}]/);
    }
  });

  it("adds the failed-refit share above the allowed share", () => {
    for (const locale of ["en", "ja"] as const) {
      const t = translate(locale);
      const failed = { ...fit, refits: { total: 1000, failed: 20 } };
      const text = conditionText(t, failed);
      const plain = conditionText(t, { ...fit, refits: { total: 1000, failed: 0 } });
      expect(text.startsWith(plain)).toBe(true);
      expect(text).toContain(t("mrot.conditionName.separator"));
      expect(text).toContain("0.0200");
      expect(text).toContain("0.01");
      expect(text).not.toMatch(/[{}]/);
    }
  });

  it("has no refit sentence for a condition without refits", () => {
    const a3 = data.status.conditions[2] as Condition;
    expect("refits" in a3).toBe(false);
    expect(conditionText(translate("en"), a3)).not.toContain(en["mrot.condition.refits"].slice(0, 20));
  });
});

describe("mrotBodyKey for the status section", () => {
  const allMet = { conditions: data.status.conditions.map((c) => ({ ...c, met: true })) } as MrotStatus;

  it("is the missed text while a condition is missed, and the met text when every condition is met", () => {
    expect(mrotBodyKey("status", data)).toBe("mrot.method.status.missed");
    expect(mrotBodyKey("status", { status: allMet })).toBe("mrot.method.status.met");
  });

  it("renders the met text with nothing left to fill", () => {
    for (const locale of ["en", "ja"] as const) {
      const t = translate(locale);
      const edited = { ...data, status: allMet };
      const text = catalogs[locale][mrotBodyKey("status", edited)];
      expect(format(text, mrotMethodVars(t, edited))).not.toMatch(/[{}]/);
    }
  });
});
