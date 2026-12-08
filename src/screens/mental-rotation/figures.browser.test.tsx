import { cleanup, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { commands, userEvent } from "vitest/browser";
import "../../styles/tokens.css";
import "../../styles/global.css";
import { bitsOf, blockContent, correctCount, practiceContent, selectedOf, type BlockContent } from "../../core/mental-rotation/content.ts";
import { format } from "../../i18n/index.ts";
import { en } from "../../i18n/messages/en.ts";
import { mrotShippedData, renderScreen } from "../testing.tsx";
import { CubeFigure } from "./figures.tsx";
import { TrialView } from "./TrialView.tsx";

declare module "vitest/browser" {
  interface BrowserCommands {
    setColorScheme: (scheme: "light" | "dark") => Promise<void>;
  }
}

const data = mrotShippedData();
const SEED = 31;

afterEach(async () => {
  cleanup();
  await commands.setColorScheme("light");
});

/** A trial view with its own selections and a record of confirmations. */
function Trial({ block }: { readonly block: BlockContent }) {
  const trial = block.trials[0];
  const [selected, setSelected] = useState(() => "0".repeat(trial?.alternatives.length ?? 0));
  const [confirmed, setConfirmed] = useState(0);
  if (!trial) return null;
  const figure = data.figures.figures[trial.figure];
  return (
    <>
      <button type="button">before</button>
      {figure && (
        <TrialView
          cubes={figure.cubes}
          trial={trial}
          block={block}
          rows={block.alternatives === 2 ? data.model.layout.rows2 : data.model.layout.rows8}
          selected={selected}
          reveal={false}
          trialKey="t"
          onToggle={(i) => {
            const bits = selectedOf(selected);
            if (!bits[i] && bits.filter(Boolean).length >= correctCount(block)) return;
            bits[i] = !bits[i];
            setSelected(bitsOf(bits));
          }}
          onConfirm={() => setConfirmed((n) => n + 1)}
        />
      )}
      <p data-confirmed>{confirmed}</p>
    </>
  );
}

const eight = practiceContent(data, SEED, data.model.practice.trials).find((b) => b.alternatives === 8) as BlockContent;
const pressed = (i: number) => screen.getByRole("button", { name: format(en["mrot.trial.alternative"], { n: i + 1 }) }).getAttribute("aria-pressed");

describe("trial in a real browser", () => {
  it("moves through the alternatives with Tab, toggles with Space and Enter, shows the focus, and confirms from the keyboard", async () => {
    const { container } = renderScreen(<Trial block={eight} />);
    // The first alternative takes the focus when the trial is shown.
    await expect.poll(() => document.activeElement?.getAttribute("data-alternative")).toBe("0");
    const ring = getComputedStyle(document.activeElement as Element);
    expect(ring.outlineStyle).not.toBe("none");
    expect(parseFloat(ring.outlineWidth)).toBeGreaterThan(0);

    await userEvent.keyboard(" ");
    expect(pressed(0)).toBe("true");
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement?.getAttribute("data-alternative")).toBe("1");
    await userEvent.keyboard("{Enter}");
    expect(pressed(1)).toBe("true");
    await userEvent.keyboard(" ");
    expect(pressed(1)).toBe("false");

    // Past the last alternative the focus reaches the confirm button.
    for (let i = 1; i < eight.alternatives; i++) await userEvent.keyboard("{Tab}");
    expect(document.activeElement?.textContent).toBe(en["mrot.trial.confirm"]);
    await userEvent.keyboard("{Enter}");
    expect(container.querySelector("[data-confirmed]")?.textContent).toBe("1");
  });

  it("lays out the alternatives in the file's rows, beside the target, each with a visible size", () => {
    const { container } = renderScreen(<Trial block={eight} />);
    const buttons = [...container.querySelectorAll("[data-alternative]")];
    expect(buttons).toHaveLength(8);
    const tops = new Set(buttons.map((b) => Math.round(b.getBoundingClientRect().top)));
    expect(tops.size).toBe(data.model.layout.rows8);
    for (const b of buttons) {
      const r = b.getBoundingClientRect();
      expect(r.width).toBeGreaterThan(0);
      expect(r.height).toBeGreaterThan(0);
    }
    const target = container.querySelector("[data-target]")?.getBoundingClientRect();
    expect(target?.width).toBeGreaterThan(0);
  });
});

describe("figures in a real browser", () => {
  const block = blockContent(data, SEED, 0);
  const trial = block.trials[0];
  if (!trial) throw new Error("no trial");
  const cubes = data.figures.figures[trial.figure]?.cubes ?? [];

  function paints(container: HTMLElement) {
    return [...container.querySelectorAll("svg polygon, svg rect")].map((p) => {
      const style = getComputedStyle(p);
      return `${style.fill}|${style.stroke}`;
    });
  }

  it("draws a figure and its mirror image with a visible size, shaded by face, the same in both colour schemes", async () => {
    await commands.setColorScheme("light");
    const { container } = renderScreen(
      <>
        <CubeFigure cubes={cubes} angle={trial.target} mirrored={false} label="a" />
        <CubeFigure cubes={cubes} angle={trial.target} mirrored label="b" />
      </>,
    );
    for (const svg of container.querySelectorAll("svg")) {
      const r = svg.getBoundingClientRect();
      expect(r.width).toBeGreaterThan(0);
      expect(r.height).toBeGreaterThan(0);
    }
    const light = paints(container);
    expect(new Set(light).size).toBeGreaterThan(2);
    const [a, b] = [...container.querySelectorAll("svg")].map((svg) => [...svg.querySelectorAll("polygon")].map((p) => p.getAttribute("points")).join(";"));
    expect(a).not.toBe(b);

    await commands.setColorScheme("dark");
    expect(window.matchMedia("(prefers-color-scheme: dark)").matches).toBe(true);
    expect(paints(container)).toEqual(light);
  });
});
