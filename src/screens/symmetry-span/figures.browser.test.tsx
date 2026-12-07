import { cleanup, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { commands, userEvent } from "vitest/browser";
import "../../styles/tokens.css";
import "../../styles/global.css";
import { practicePatterns } from "../../core/symmetry-span/content.ts";
import { renderScreen, sspanShippedData } from "../testing.tsx";
import { PatternFigure, RecallGrid, SquareGrid } from "./figures.tsx";

declare module "vitest/browser" {
  interface BrowserCommands {
    setColorScheme: (scheme: "light" | "dark") => Promise<void>;
  }
}

const data = sspanShippedData();
const { rows, cols } = data.model.grid;

afterEach(async () => {
  cleanup();
  await commands.setColorScheme("light");
});

function Recall() {
  const [chosen, setChosen] = useState<number[]>([]);
  return (
    <>
      <button type="button">before</button>
      <RecallGrid rows={rows} cols={cols} chosen={chosen} canChoose repeats={data.model.recallRepeats} onChoose={(cell) => setChosen((c) => [...c, cell])} />
      <p data-chosen>{chosen.join(",")}</p>
    </>
  );
}

const focusedCell = () => document.activeElement?.getAttribute("data-cell");

describe("recall grid in a real browser", () => {
  it("is one tab stop, moves with the arrow keys, chooses with Enter and Space, and shows its focus", async () => {
    const { container } = renderScreen(<Recall />);
    screen.getByRole("button", { name: "before" }).focus();
    await userEvent.keyboard("{Tab}");
    expect(focusedCell()).toBe("0");
    const outline = getComputedStyle(document.activeElement as Element);
    expect(outline.outlineStyle).not.toBe("none");
    expect(parseFloat(outline.outlineWidth)).toBeGreaterThan(0);

    await userEvent.keyboard("{ArrowRight}");
    expect(focusedCell()).toBe("1");
    await userEvent.keyboard("{ArrowDown}");
    expect(focusedCell()).toBe(String(cols + 1));
    await userEvent.keyboard("{End}");
    expect(focusedCell()).toBe(String(2 * cols - 1));
    await userEvent.keyboard("{ArrowRight}");
    expect(focusedCell()).toBe(String(2 * cols - 1));
    await userEvent.keyboard("{Home}");
    expect(focusedCell()).toBe(String(cols));

    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("{ArrowUp}");
    await userEvent.keyboard(" ");
    expect(container.querySelector("[data-chosen]")?.textContent).toBe(`${cols},0`);

    // Tab leaves the grid in one step.
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement?.closest("[data-recall]") ?? null).toBeNull();
  });

  it("lays the cells out in rows of the file's column count", () => {
    const { container } = renderScreen(<Recall />);
    const cells = [...container.querySelectorAll("[data-cell]")];
    expect(cells).toHaveLength(rows * cols);
    const tops = new Set(cells.map((c) => Math.round(c.getBoundingClientRect().top)));
    expect(tops.size).toBe(rows);
    for (const c of cells) {
      const r = c.getBoundingClientRect();
      expect(r.width).toBeGreaterThan(0);
      expect(r.height).toBeGreaterThan(0);
    }
  });
});

describe("figures in a real browser", () => {
  const pattern = practicePatterns(data.model, 1, 1)[0];
  if (!pattern) throw new Error("no pattern");

  function paints(container: HTMLElement) {
    return [...container.querySelectorAll("svg rect")].map((r) => getComputedStyle(r).fill);
  }

  it("draws the pattern and the grid as SVG with a visible size, the same in both colour schemes", async () => {
    await commands.setColorScheme("light");
    const { container } = renderScreen(
      <>
        <PatternFigure pattern={pattern} />
        <SquareGrid rows={rows} cols={cols} square={5} />
      </>,
    );
    for (const svg of container.querySelectorAll("svg")) {
      const r = svg.getBoundingClientRect();
      expect(r.width).toBeGreaterThan(0);
      expect(r.height).toBeGreaterThan(0);
    }
    const filled = container.querySelector("[data-filled]");
    expect(filled).not.toBeNull();
    const light = paints(container);
    expect(new Set(light).size).toBeGreaterThan(1);

    await commands.setColorScheme("dark");
    expect(window.matchMedia("(prefers-color-scheme: dark)").matches).toBe(true);
    expect(paints(container)).toEqual(light);
  });
});
