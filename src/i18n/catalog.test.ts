import { describe, expect, it } from "vitest";
import { SOURCE_STEPS } from "../core/sources/sources.ts";
import {
  ALLOWED_PHRASES,
  familyOfKey,
  findCatalogViolations,
  findShortFormsWithoutNaming,
  findTerms,
  GENERAL_ESTIMATE_KEYS,
  maskAllowed,
  REFERENCE_NAMES,
} from "./claims.ts";
import { BOOT_STRINGS } from "./boot.ts";
import { en } from "./messages/en.ts";
import { ja } from "./messages/ja.ts";

const METHOD_KEYS = [
  "method.items",
  "method.model",
  "method.estimation",
  "method.interval",
  "method.order",
  "method.short",
  "method.timing",
  "method.conditions",
  "method.reference",
  "method.notScored",
  "method.status",
  "method.norms",
  "method.normsScale",
  "method.normsUs",
  "method.normsJp",
  "method.normsDeviation",
  "method.normsDeviationScale",
  "method.normsLimits",
];

/** Every key of the estimated values relative to a reference population. */
const NORM_KEYS = [
  ...[
    "heading",
    "iq",
    "deviation",
    "interval",
    "interval.outside",
    "note",
    "ageRow",
    "atOrAbove",
    "atOrBelow",
    "other",
  ].map((k) => `norm.result.${k}`),
  "norm.ref.jp.name",
  "norm.ref.us.name",
  ...["legend", "option"].map((k) => `norm.switch.${k}`),
  ...["label", "none", "option", "hint"].map((k) => `norm.age.${k}`),
  ...["include", "line", "line.outside", "scope"].map((k) => `norm.share.${k}`),
  "norm.details.ageNote",
  ...["heading", "body", "scale", "deviation", "deviationScale"].map((k) => `norm.details.what.${k}`),
  ...["chain", "assumptions", "limits", "population", "sensitivity"].flatMap((k) => [
    `norm.details.${k}.heading`,
    `norm.details.${k}.jp.body`,
    `norm.details.${k}.us.body`,
  ]),
  "norm.details.limits.sets",
  "norm.details.limits.short",
  "norm.details.sensitivity.jp.body.outside",
  "norm.details.sensitivity.us.body.outside",
  "norm.details.sensitivity.scope.all",
  "norm.details.sensitivity.scope.age",
  ...["note", "link", "default", "switch", "deviation", "separator"].map((k) => `norm.top.${k}`),
];

const REQUIRED_KEYS = [
  "practice.explain.p1",
  "practice.explain.p2",
  "disclaimer.main",
  "disclaimer.estimate",
  "sources.title",
  "sources.note",
  "sources.empty",
  ...SOURCE_STEPS.map((step) => `sources.usage.${step}`),
  ...METHOD_KEYS,
  ...NORM_KEYS,
  "sources.section.order",
  "sources.section.short",
  "sources.section.reference",
  "sources.section.norms",
  "sources.section.normsScale",
  "sources.section.normsUs",
  "sources.section.normsJp",
  "sources.section.normsDeviation",
  "sources.section.normsLimits",
  "details.reference.heading",
  "details.reference.body",
  "details.interval.sets",
  "result.referenceNote",
  "test.timer.warning",
];

/**
 * Keys of the removed band, item-selection, stopping, no-IQ and single-reference texts,
 * of the retention and deletion notices outside `/privacy`, of the complete screen and
 * of the matrix test's separate item heading (#20).
 */
const REMOVED_KEYS = [
  "start.notice.retention",
  "start.notice.logs",
  "start.consent.local",
  "start.consent.environment",
  "complete.shared.heading",
  "complete.shared.body",
  "complete.shared.delete",
  "complete.title",
  "complete.body",
  "complete.viewResult",
  "test.heading",
  "result.retention",
  "norm.switch.hint",
  "privacy.expiry.body",
  "privacy.shared.body",
  "result.band",
  "result.bandSpan",
  "result.bandNote",
  "sources.section.band",
  "sources.section.selection",
  "sources.section.stopping",
  "sources.usage.selection",
  "disclaimer.noIq",
  ...["chain", "assumptions", "limits", "population", "sensitivity"].map(
    (k) => `norm.details.${k}.body`,
  ),
];

const METHOD_PLACEHOLDERS = [
  "itemSeconds",
  "warningSeconds",
  "gridMin",
  "gridMax",
  "gridPoints",
  "bankSize",
  "standardCount",
  "shortCount",
  "topK",
  "guess",
  "popAgeMin",
  "popAgeMax",
  "iqMean",
  "iqSd",
  "devMean",
  "devSd",
  "calRecruited",
  "calExcluded",
  "calN",
  "calMean",
  "calSd",
  "usYear",
  "usAgeMin",
  "usAgeMax",
  "usMean",
  "usSd",
  "bridgeYear",
  "gap",
  "gapDomainSd",
  "sdRatio",
  "sdRatioDomainSd",
  "selectionAllowance",
  "transferAllowance",
  "jpAllowance",
  "zMin",
  "zMax",
  "thetaMin",
  "thetaMax",
  "correctionReplications",
  "rapidSeconds",
  "rapidCount",
  "rapidOf",
  "shortRapid",
  "standardRapid",
  "unansweredCount",
  "unansweredOf",
  "shortUnanswered",
  "standardUnanswered",
  "maxFalseFlag",
  "shortRun",
  "standardRun",
  "retakeDays",
];

const SENSITIVITY_PLACEHOLDERS = [
  "ifLower",
  "ifLowerLo",
  "ifLowerHi",
  "ifHigher",
  "ifHigherLo",
  "ifHigherHi",
];

/** The sensitivity bodies, with the variants for a result outside the claim. */
const SENSITIVITY_KEYS = [
  "norm.details.sensitivity.jp.body",
  "norm.details.sensitivity.us.body",
  "norm.details.sensitivity.jp.body.outside",
  "norm.details.sensitivity.us.body.outside",
];

const DEVIATION_KEYS = [
  "norm.result.deviation",
  "composite.deviation",
  "std.result.deviation",
  "std.share.deviation",
  "std.share.deviationOutside",
  "norm.details.what.deviation",
  "norm.details.what.deviationScale",
  "method.normsDeviation",
  "method.normsDeviationScale",
  "norm.top.deviation",
];

const GENERAL_NO_REFERENCE_KEYS = [
  "sources.method.intro",
  "sources.section.norms",
  "method.norms",
  "method.normsScale",
  "method.normsLimits",
  "about.limits.body",
];

const catalogs = { ja, en } as const;
type Key = keyof typeof ja;

const textOf = (catalog: (typeof catalogs)[keyof typeof catalogs], key: string): string =>
  catalog[key as Key];

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? "").sort();
}

function sentences(text: string): string[] {
  return text.split(/(?<=[。.])\s*/).filter((s) => s.trim() !== "");
}

describe("catalogs", () => {
  it("key parity", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(ja).sort());
    for (const key of Object.keys(ja) as Key[]) {
      expect(new Set(placeholders(en[key])), key).toEqual(new Set(placeholders(ja[key])));
    }
    for (const [name, catalog] of Object.entries(catalogs)) {
      for (const key of REQUIRED_KEYS) {
        expect(Object.hasOwn(catalog, key), `${name}: ${key}`).toBe(true);
      }
    }
    for (const [name, catalog] of Object.entries(catalogs)) {
      for (const key of REMOVED_KEYS) {
        expect(Object.hasOwn(catalog, key), `${name}: ${key}`).toBe(false);
      }
    }
    const methodKeys = Object.keys(ja).filter((k) => k.startsWith("method."));
    expect(methodKeys.sort()).toEqual([...METHOD_KEYS].sort());
  });

  it("states that nothing is sent to a server only on the top, /start and /privacy", () => {
    for (const [name, catalog] of Object.entries(catalogs)) {
      const entries = Object.entries(catalog);
      const notSent = entries.filter(([, text]) => /サーバーに(?:は)?送信|sent to (?:a|any) server/.test(text));
      expect(notSent.map(([key]) => key).sort(), name).toEqual(["privacy.local.body", "start.notice.local", "top.intro"]);
      expect(
        entries.filter(([, text]) => /保存も送信も|neither stored nor sent/.test(text)).map(([key]) => key),
        name,
      ).toEqual([]);
    }
    expect(en["start.notice.local"]).not.toMatch(/never|any server/);
  });

  it("takes the retention periods on /privacy from placeholders", () => {
    for (const [name, catalog] of Object.entries(catalogs)) {
      const storage = catalog["privacy.storage.body"];
      expect(placeholders(storage), name).toEqual(["resultMinutes", "sessionHours"]);
      expect(storage.replace(/\{\w+\}/g, ""), name).not.toMatch(/\d/);
      const entries = Object.entries(catalog);
      expect(
        entries
          .filter(([, text]) => /(?:\d+|[０-９]+|\ban?|\bone)\s*(?:時間|分|hours?|minutes?|h\b)/i.test(text))
          .map(([key]) => key),
        name,
      ).toEqual(["result.extend.body"]);
      expect(
        entries
          .filter(([, text]) => /\{(?:sessionHours|resultMinutes)\}/.test(text))
          .map(([key]) => key)
          .sort(),
        name,
      ).toEqual(["guide.flow.result.body", "guide.privacy.periods", "privacy.storage.body", "run.keep"]);
      // The run of the tests (#18) states its periods from the same placeholders.
      expect(placeholders(catalog["run.keep"]), name).toEqual(["resultMinutes", "sessionHours"]);
      expect(catalog["run.keep"].replace(/\{\w+\}/g, ""), name).not.toMatch(/\d/);
      // The top page's explanation (#19) states the same periods from the same placeholders.
      expect(placeholders(catalog["guide.privacy.periods"]), name).toEqual(["resultMinutes", "sessionHours"]);
      expect(catalog["guide.flow.result.body"].replace(/\{\w+\}/g, ""), name).not.toMatch(/\d/);
    }
  });

  it("takes every number of the symmetry span, mental rotation and symbol coding texts from the data", () => {
    const checked = { "sspan.": 0, "mrot.": 0, "scode.": 0 };
    for (const [name, catalog] of Object.entries(catalogs)) {
      for (const [key, text] of Object.entries(catalog)) {
        const prefix = (["sspan.", "mrot.", "scode."] as const).find((p) => key.startsWith(p)) ?? null;
        if (prefix === null) continue;
        checked[prefix] += 1;
        // The standard normal prior, the nominal 95% and the n − 1 divisor are part of the method's name, not data values.
        const rest = text.replace(/\{\w+\}/g, "").replace(/N\(0,1\)/g, "").replace(/95%|95 %/g, "").replace(/n − 1/g, "");
        expect(rest, `${name}: ${key}`).not.toMatch(/[0-9０-９]/);
      }
    }
    expect(checked["sspan."]).toBeGreaterThan(0);
    expect(checked["mrot."]).toBeGreaterThan(0);
    expect(checked["scode."]).toBeGreaterThan(0);
  });

  it("states no literal day count, and takes the retake period from a placeholder", () => {
    for (const [name, catalog] of Object.entries(catalogs)) {
      const entries = Object.entries(catalog);
      expect(
        entries
          .filter(([, text]) => /(?:\d+|[０-９]+|\ban?|\bone)\s*(?:日間|日|days?)/i.test(text))
          .map(([key]) => key),
        name,
      ).toEqual([]);
      expect(
        entries.filter(([, text]) => text.includes("{retakeDays}")).map(([key]) => key).sort(),
        name,
      ).toEqual([
        "details.interval.retake",
        "method.conditions",
        "mrot.method.conditions",
        "privacy.storage.retake",
        "scode.method.conditions",
        "sspan.method.conditions",
        "vocab.method.conditions",
      ]);
      for (const key of ["privacy.storage.retake", "privacy.storage.body"] as const) {
        expect(catalog[key].replace(/\{\w+\}/g, ""), `${name}: ${key}`).not.toMatch(/[0-9０-９]/);
      }
      expect(placeholders(catalog["privacy.storage.retake"]), name).toEqual(["retakeDays"]);
    }
  });

  it("names the completion date record with one term in each language", () => {
    const terms = { ja: "完了日の記録", en: "completion date record" } as const;
    const keys = [
      "privacy.storage.body",
      "privacy.storage.retake",
      "start.notice.local",
      "top.resume.body",
      "common.deleteConfirm.body",
    ] as const;
    for (const [name, catalog] of Object.entries(catalogs)) {
      const term = terms[name as keyof typeof terms];
      for (const key of keys) {
        expect(catalog[key], `${name}: ${key}`).toContain(term);
      }
    }
  });

  it("has the same estimate keys in both languages, and only the listed ones", () => {
    const estimateKeys = (catalog: object) =>
      Object.keys(catalog)
        .filter((k) => k.startsWith("norm.") || k.startsWith("method.norms"))
        .sort();
    expect(estimateKeys(en)).toEqual(estimateKeys(ja));
    expect(estimateKeys(ja)).toEqual(
      [
        ...NORM_KEYS,
        "method.norms",
        "method.normsScale",
        "method.normsUs",
        "method.normsJp",
        "method.normsDeviation",
        "method.normsDeviationScale",
        "method.normsLimits",
      ].sort(),
    );
  });

  it("reference names match the checker", () => {
    expect(ja["norm.ref.jp.name"]).toBe(REFERENCE_NAMES.ja.jp);
    expect(ja["norm.ref.us.name"]).toBe(REFERENCE_NAMES.ja.us);
    expect(en["norm.ref.jp.name"]).toBe(REFERENCE_NAMES.en.jp);
    expect(en["norm.ref.us.name"]).toBe(REFERENCE_NAMES.en.us);
  });

  it("passes the wording check, with the labelled estimate only under estimate keys", () => {
    expect(findCatalogViolations(Object.entries(ja))).toEqual([]);
    expect(findCatalogViolations(Object.entries(en))).toEqual([]);
    for (const catalog of Object.values(catalogs)) {
      expect(catalog["norm.result.iq"]).toMatch(/参考値|reference only/);
      expect(catalog["norm.result.deviation"]).toMatch(/参考値|reference only/);
    }
  });

  it("counterexamples are caught", () => {
    const bad = [
      "推定 IQ（参考値）: 130（保証はありません）",
      "{iq} が推定 IQ（参考値）です（保証はありません）",
      "結果は 120。これがあなたの IQ です（保証はありません）",
      "結果は 120。参考です。これがあなたの IQ です（保証はありません）",
    ];
    for (const key of ["norm.share.line", "disclaimer.estimate"]) {
      for (const text of bad) {
        expect(findCatalogViolations([[key, text]]), `${key}: ${text}`).not.toEqual([]);
      }
    }
  });

  it("general texts state the naming rule", () => {
    expect(GENERAL_ESTIMATE_KEYS.length).toBeGreaterThan(0);
    for (const [name, catalog] of Object.entries(catalogs)) {
      for (const key of GENERAL_ESTIMATE_KEYS) {
        expect(findShortFormsWithoutNaming(textOf(catalog, key)), `${name}: ${key}`).toEqual([]);
      }
    }
  });

  it("keys with a short form, a goal phrase or a negated score term hold no placeholder or number", () => {
    const subjects = [...ALLOWED_PHRASES.short, ...ALLOWED_PHRASES.goal];
    let checked = 0;
    for (const [name, catalog] of Object.entries(catalogs)) {
      for (const key of Object.keys(ja)) {
        const text = textOf(catalog, key);
        // A norm family's texts may also hold that family's full label.
        const extra = familyOfKey(key)?.full ?? [];
        const bareTerm = findTerms(maskAllowed(text, "value", extra)).some((hit) =>
          ["IQ", "知能指数", "偏差値"].includes(hit.term),
        );
        if (bareTerm || subjects.some((p) => text.search(p) >= 0)) {
          checked += 1;
          expect(text, `${name}: ${key}`).not.toMatch(/[{}0-9０-９]/);
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("estimate text takes every number from a placeholder", () => {
    for (const [name, catalog] of Object.entries(catalogs)) {
      for (const key of NORM_KEYS) {
        const text = textOf(catalog, key)
          .replace(/\{\w+\}/g, "")
          .replace(/\b95(?=%)/g, "");
        expect(text, `${name}: ${key}`).not.toMatch(/[0-9０-９]/);
      }
    }
  });

  it("uses the exact texts for the reference notices", () => {
    expect(ja["norm.share.include"]).toBe("推定 IQ（参考値・{reference}基準）を含める");
    expect(en["norm.share.include"]).toBe("Include the Estimated IQ (reference only, {reference})");
    expect(ja["norm.top.default"]).toBe("この言語の表示では、{reference}を基準にした値を既定で示します。");
    expect(en["norm.top.default"]).toBe(
      "In this language, the value relative to {reference} is shown by default.",
    );
    expect(ja["norm.top.switch"]).toBe("結果の詳しい説明では、もう一方の基準の値も見られます。");
    expect(en["norm.top.switch"]).toBe("The result details also show the value for the other reference.");
    expect(ja["norm.top.deviation"]).toBe(
      "日本語の表示で日本の成人を基準にしたときは、推定偏差値（参考値・{reference}基準）も示します。",
    );
    expect(en["norm.top.deviation"]).toBe(
      "With the Japanese reference in the Japanese display, the Estimated deviation score (reference only, {reference}) is also shown.",
    );
    expect(ja["norm.result.other"]).toBe("結果の詳しい説明では、{reference}を基準にした値も見られます。");
    expect(en["norm.result.other"]).toBe("The result details also show the value relative to {reference}.");
  });

  it("norm.top keys other than the note use a full label or no score term", () => {
    for (const [name, catalog] of Object.entries(catalogs)) {
      for (const key of ["norm.top.default", "norm.top.switch", "norm.top.deviation"]) {
        const text = textOf(catalog, key);
        expect(findTerms(maskAllowed(text, "value")), `${name}: ${key}`).toEqual([]);
        for (const pattern of ALLOWED_PHRASES.short) {
          expect(text.search(pattern), `${name}: ${key}`).toBe(-1);
        }
      }
    }
  });

  it("value texts carry {reference}", () => {
    const keys = [
      "norm.result.iq",
      "norm.result.deviation",
      "norm.result.heading",
      "norm.result.ageRow",
      "norm.share.line",
      "norm.share.line.outside",
      "norm.share.include",
      "norm.details.sensitivity.jp.body",
      "norm.details.sensitivity.us.body",
      "norm.details.sensitivity.jp.body.outside",
      "norm.details.sensitivity.us.body.outside",
    ];
    for (const [name, catalog] of Object.entries(catalogs)) {
      for (const key of keys) {
        expect(placeholders(textOf(catalog, key)), `${name}: ${key}`).toContain("reference");
      }
    }
  });

  it("every value placeholder has its bounds after it in the same sentence", () => {
    const pairs: [string, string, string, string][] = [
      ["norm.share.line", "iq", "lo", "hi"],
      ["norm.share.line.outside", "iq", "lo", "hi"],
      ...SENSITIVITY_KEYS.flatMap((key): [string, string, string, string][] => [
        [key, "ifLower", "ifLowerLo", "ifLowerHi"],
        [key, "ifHigher", "ifHigherLo", "ifHigherHi"],
      ]),
    ];
    for (const [name, catalog] of Object.entries(catalogs)) {
      for (const [key, value, lo, hi] of pairs) {
        const sentence = sentences(textOf(catalog, key)).filter((s) => s.includes(`{${value}}`));
        expect(sentence, `${name}: ${key} {${value}}`).toHaveLength(1);
        const s = sentence[0] ?? "";
        const at = s.indexOf(`{${value}}`);
        const interval = s.search(/区間|interval/);
        expect(interval, `${name}: ${key} {${value}}`).toBeGreaterThan(at);
        expect(s.indexOf(`{${lo}}`), `${name}: ${key} {${lo}}`).toBeGreaterThan(interval);
        expect(s.indexOf(`{${hi}}`), `${name}: ${key} {${hi}}`).toBeGreaterThan(s.indexOf(`{${lo}}`));
      }
    }
  });

  it("the sensitivity bodies use the six value placeholders, one sentence per direction", () => {
    for (const [name, catalog] of Object.entries(catalogs)) {
      for (const key of SENSITIVITY_KEYS) {
        const used = placeholders(textOf(catalog, key));
        for (const p of SENSITIVITY_PLACEHOLDERS) {
          expect(used.filter((u) => u === p), `${name}: ${key} {${p}}`).toHaveLength(1);
        }
        const labels = [...textOf(catalog, key).matchAll(/推定 IQ（参考値・\{reference\}基準）|Estimated IQ \(reference only, \{reference\}\)/g)];
        expect(labels, `${name}: ${key}`).toHaveLength(2);
      }
    }
    expect(placeholders(ja["norm.details.sensitivity.us.body"])).toContain("allowance");
    expect(placeholders(ja["norm.details.sensitivity.jp.body"])).toEqual(
      expect.arrayContaining(["allowance", "selectionAllowance", "transferAllowance"]),
    );
  });

  it("each text labelling a session's own interval has an indicative variant without 95", () => {
    const labelled = [
      "result.interval",
      "norm.result.interval",
      "norm.share.line",
      "details.theta.values",
      "norm.details.sensitivity.jp.body",
      "norm.details.sensitivity.us.body",
    ];
    for (const [name, catalog] of Object.entries(catalogs)) {
      for (const key of labelled) {
        const about = textOf(catalog, key);
        const outside = textOf(catalog, `${key}.outside`);
        expect(about, `${name}: ${key}`).toMatch(/約 95% 区間|about 95% interval/i);
        expect(outside, `${name}: ${key}.outside`).not.toMatch(/95/);
        expect(outside, `${name}: ${key}.outside`).toMatch(/目安の区間|indicative interval/i);
        // Only the label changes.
        expect(outside, `${name}: ${key}.outside`).toBe(
          about.replace(/約 95% 区間/g, "目安の区間").replace(/About 95% interval/g, "Indicative interval").replace(/about 95% interval/g, "indicative interval"),
        );
      }
      for (const key of ["result.interval.note.extended", "result.interval.note.timeout", "details.interval.timeout", "details.interval.extended"]) {
        expect(textOf(catalog, key), `${name}: ${key}`).not.toMatch(/95/);
      }
    }
  });

  it("the other-reference pointer shows no value", () => {
    for (const [name, catalog] of Object.entries(catalogs)) {
      const text = catalog["norm.result.other"];
      expect(placeholders(text), name).toEqual(["reference"]);
      expect(text, name).not.toMatch(/IQ|偏差値|deviation|参考値|reference only/i);
    }
  });

  it("deviation wording only in deviation keys", () => {
    for (const [name, catalog] of Object.entries(catalogs)) {
      for (const key of Object.keys(ja)) {
        if (DEVIATION_KEYS.includes(key)) {
          continue;
        }
        expect(textOf(catalog, key), `${name}: ${key}`).not.toMatch(/偏差値|deviation score/i);
      }
    }
    expect(ja["norm.result.deviation"]).toContain("偏差値");
    expect(en["norm.result.deviation"]).toMatch(/deviation score/i);
  });

  it("general texts name no reference", () => {
    const names = [...Object.values(REFERENCE_NAMES.ja), ...Object.values(REFERENCE_NAMES.en)];
    for (const [name, catalog] of Object.entries(catalogs)) {
      for (const key of GENERAL_NO_REFERENCE_KEYS) {
        const text = textOf(catalog, key);
        for (const reference of names) {
          expect(text, `${name}: ${key}`).not.toContain(reference);
        }
        expect(text, `${name}: ${key}`).not.toContain("{reference}");
      }
    }
  });

  it("general method text holds no placeholder", () => {
    for (const [name, catalog] of Object.entries(catalogs)) {
      for (const key of ["method.norms", "method.normsLimits", "about.limits.body"]) {
        expect(placeholders(textOf(catalog, key)), `${name}: ${key}`).toEqual([]);
      }
    }
  });

  it("catalog texts contain no code spans", () => {
    for (const [name, catalog] of Object.entries(catalogs)) {
      for (const [key, text] of Object.entries(catalog)) {
        expect(text, `${name}: ${key}`).not.toContain("`");
      }
    }
  });

  it("English uses 'about' and 'reference only', not 'approx.' or 'reference value'", () => {
    for (const [key, text] of Object.entries(en)) {
      expect(text, key).not.toMatch(/approx\./i);
      expect(text, key).not.toMatch(/reference values?\b/i);
    }
  });

  it("does not promise that the adaptive order never starts with an easy item", () => {
    // The first item is drawn from the most informative ones at θ̂ = 0, which can be an easy one.
    expect(ja["method.order"]).toContain("易しい問題から始まるとは限らず");
    expect(en["method.order"]).toContain("does not necessarily start with easy items");
    expect(en["method.order"]).not.toMatch(/does not start with easy items/);
  });

  it("method text uses every listed placeholder and no others", () => {
    for (const [name, catalog] of Object.entries(catalogs)) {
      const used = new Set(METHOD_KEYS.flatMap((key) => placeholders(textOf(catalog, key))));
      expect([...used].sort(), name).toEqual([...METHOD_PLACEHOLDERS].sort());
    }
  });

  it("method text has no literal numbers", () => {
    for (const [name, catalog] of Object.entries(catalogs)) {
      for (const key of METHOD_KEYS) {
        const text = textOf(catalog, key)
          .replace(/\{\w+\}/g, "")
          .replaceAll("3PL", "")
          .replaceAll("N(0,1)", "")
          .replace(/\b95(?=%)/g, "");
        expect(text, `${name}: ${key}`).not.toMatch(/[0-9０-９]/);
      }
    }
  });

  it("uses the fixed source usage sentences", () => {
    expect(ja["sources.usage.construct"]).toBe("測定対象の定義にあたり参考にしました。");
    expect(ja["sources.usage.items"]).toBe("問題の設計にあたり参考にしました。");
    expect(en["sources.usage.items"]).toBe("Referenced when designing the items.");
    expect(ja["sources.usage.norms"]).toBe("基準にした集団ごとの推定値の算出にあたり参考にしました。");
    expect(en["sources.usage.norms"]).toBe(
      "Referenced when deriving the estimates for each reference population.",
    );
    expect(en["sources.empty"]).toBe("No materials are listed yet.");
  });

  it("keeps words of rank out of the symbol coding messages", () => {
    for (const [name, catalog] of Object.entries(catalogs)) {
      for (const [key, text] of Object.entries(catalog)) {
        if (!key.startsWith("scode.")) continue;
        expect(text, `${name}: ${key}`).not.toMatch(/順位|rank/i);
      }
    }
  });

  it("has no exclamation marks", () => {
    for (const catalog of Object.values(catalogs)) {
      for (const text of Object.values(catalog)) {
        expect(text).not.toMatch(/[!！]/);
      }
    }
  });

  it("the boot strings outside the catalogs pass the same checks (#74)", () => {
    expect(Object.keys(BOOT_STRINGS).sort()).toEqual(Object.keys(catalogs).sort());
    for (const [locale, strings] of Object.entries(BOOT_STRINGS)) {
      const entries = Object.entries(strings).map(([field, text]): [string, string] => [`boot.${field}`, text]);
      expect(findCatalogViolations(entries), locale).toEqual([]);
      for (const [key, text] of entries) {
        expect(text, `${locale}: ${key}`).not.toMatch(/[!！`{}0-9０-９]/);
        expect(findTerms(text), `${locale}: ${key}`).toEqual([]);
      }
    }
    // The reload button says what the catalogs' reload button says.
    expect(BOOT_STRINGS.ja.reload).toBe(ja["loadError.retry"]);
    expect(BOOT_STRINGS.en.reload).toBe(en["loadError.retry"]);
  });
});
