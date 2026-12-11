// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MAX_ATTEMPT } from "../../core/symmetry-span/engine.ts";
import { missedConditions, type SspanData } from "../../core/symmetry-span/schemas.ts";
import { format } from "../../i18n/index.ts";
import { en } from "../../i18n/messages/en.ts";
import { ja } from "../../i18n/messages/ja.ts";
import { SourcesScreen } from "../SourcesScreen.tsx";
import { MATRIX_ONLY, renderScreen, sspanShippedData, sspanSlot } from "../testing.tsx";
import { SSPAN_METHOD_SECTIONS, sspanMethodVars } from "./method.ts";
import { formatPercent } from "../format.ts";

afterEach(cleanup);

const data = sspanShippedData();
const t = (key: keyof typeof en, vars?: Record<string, string | number>) => format(en[key], vars);

describe("/sources for the symmetry span task", () => {
  it("lists every method section, with the missed conditions and the attribution", () => {
    const { container } = renderScreen(<SourcesScreen />, { path: "/sources", others: [sspanSlot(data)] });
    expect(screen.getByRole("heading", { level: 2, name: en["sources.sspan.heading"] })).toBeTruthy();
    expect([...container.querySelectorAll("[data-sspan-method]")].map((s) => s.getAttribute("data-sspan-method"))).toEqual([...SSPAN_METHOD_SECTIONS]);
    const status = container.querySelector('[data-sspan-method="status"]')?.textContent ?? "";
    for (const id of missedConditions(data.status)) expect(status).toContain(en[`sspan.conditionName.${id}`]);
    expect(container.querySelector("[data-sspan-attribution]")?.textContent).toBe(data.items.parameterSource.attribution);
    expect(container.querySelector('[data-sspan-method="task"]')?.textContent).toContain("wereszczynski2025");
  });

  it("fills every placeholder from the data", () => {
    const vars = sspanMethodVars(t as never, data);
    for (const catalog of [en, ja]) {
      for (const [key, text] of Object.entries(catalog)) {
        if (!key.startsWith("sspan.method.")) continue;
        for (const [, name] of text.matchAll(/\{(\w+)\}/g)) {
          if (key === "sspan.method.order.fixed") continue;
          expect(vars, `${key}: ${name}`).toHaveProperty(name as string);
        }
      }
    }
    expect(vars.maxAttempt).toBe(MAX_ATTEMPT);
    // The same notation as the result details: a percentage, not the raw fraction.
    expect(vars.minAccuracy).toBe(formatPercent(data.model.conditions.processing.minAccuracy));
    expect(vars.normN).toBe(data.scale.norms?.reference.n);
    expect(vars.n).toBe(data.items.parameterSource.n);
  });

  it("hides the norm sections without norms, and says when every condition is met", () => {
    const met: SspanData = {
      ...data,
      scale: { ...data.scale, norms: null },
      status: { ...data.status, conditions: data.status.conditions.map((c) => ({ ...c, met: true })) },
    };
    const { container } = renderScreen(<SourcesScreen />, { path: "/sources", others: [sspanSlot(met)] });
    const shown = [...container.querySelectorAll("[data-sspan-method]")].map((s) => s.getAttribute("data-sspan-method"));
    expect(shown).not.toContain("norms");
    expect(shown).not.toContain("normsScale");
    expect(shown).not.toContain("limits");
    expect(container.querySelector('[data-sspan-method="status"]')?.textContent).toContain(en["sspan.method.status.met"]);
  });

  it("is absent when the task is not registered", () => {
    const { container } = renderScreen(<SourcesScreen />, { path: "/sources", tests: MATRIX_ONLY });
    expect(container.querySelector("[data-method-group]")).toBeNull();
  });
});
