// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as v from "valibot";
import { afterEach, describe, expect, it, vi } from "vitest";
import itemsJson from "../../../public/data/items.v1.json";
import { FILLS, ItemsFileSchema, SHAPES, TONES, type Cell } from "../../core/data/schemas.ts";
import { I18nProvider, type Locale } from "../../i18n/index.ts";
import { CellFigure } from "./CellFigure.tsx";
import { MatrixFigure } from "./MatrixFigure.tsx";
import { OptionGrid } from "./OptionGrid.tsx";

afterEach(cleanup);

const items = v.parse(ItemsFileSchema, itemsJson).items;

/** Words that would describe the figures (and so could hint at the answer). */
const SHAPE_WORDS = [
  ...SHAPES,
  ...FILLS,
  ...TONES,
  "hatched",
  "filled",
  "line",
  "dot",
  "円",
  "丸",
  "四角",
  "正方形",
  "三角",
  "十字",
  "矢印",
  "塗り",
  "斜線",
  "線",
];

function renderMatrix(cells: readonly Cell[], locale: Locale) {
  return render(
    <I18nProvider initialLocale={locale}>
      <MatrixFigure cells={cells} current={3} />
    </I18nProvider>,
  );
}

/** Markup with the per-instance pattern id prefix removed. */
function normalizedSvg(svg: SVGSVGElement): string {
  const id = svg.querySelector("pattern")?.id ?? "";
  const prefix = id.slice(0, id.indexOf("-hatch-"));
  expect(prefix).not.toBe("");
  return svg.outerHTML.split(prefix).join("ID");
}

describe("MatrixFigure", () => {
  // The first render in this file pays the cold start of React and the bank parse, which can pass
  // 5 s when the whole suite runs in parallel.
  it("render", { timeout: 15_000 }, () => {
    const item = items[0];
    if (!item) throw new Error("no items");

    for (const locale of ["ja", "en"] as const) {
      const { container, unmount } = renderMatrix(item.cells, locale);

      const figure = screen.getByRole("img");
      expect(container.querySelectorAll("svg")).toHaveLength(8);
      expect(container.querySelectorAll("[data-empty]")).toHaveLength(1);
      expect(figure.lastElementChild?.hasAttribute("data-empty")).toBe(true);
      expect(figure.children).toHaveLength(9);

      const label = figure.getAttribute("aria-label") ?? "";
      expect(label).toContain("3");
      for (const word of SHAPE_WORDS) {
        expect(label.toLowerCase()).not.toContain(word);
      }
      for (const svg of container.querySelectorAll("svg")) {
        expect(svg.getAttribute("aria-hidden")).toBe("true");
      }
      unmount();
    }

    // Every item in the bank draws without throwing, and the same cell data
    // gives the same SVG in two separate instances.
    for (const bankItem of items) {
      for (const cell of [...bankItem.cells, ...bankItem.options]) {
        const copy = JSON.parse(JSON.stringify(cell)) as Cell;
        const { container } = render(
          <>
            <CellFigure cell={cell} />
            <CellFigure cell={copy} />
          </>,
        );
        const [a, b] = container.querySelectorAll("svg");
        if (!a || !b) throw new Error("svg missing");
        expect(a.querySelector("pattern")?.id).not.toBe(b.querySelector("pattern")?.id);
        expect(normalizedSvg(a)).toBe(normalizedSvg(b));
        cleanup();
      }
    }
  });

  it("draws xs figures at their lattice positions", () => {
    const item = items.find((i) => i.cells[0]?.layers.some((l) => l.size === "xs"));
    const layer = item?.cells[0]?.layers[0];
    if (!item || !layer) throw new Error("no multi-element item");
    const { container } = render(<CellFigure cell={{ layers: [layer] }} />);
    const group = container.querySelector("svg > g");
    expect(group?.getAttribute("transform")).toBe(`translate(${12.5 * (1 + layer.x)} ${12.5 * (1 + layer.y)})`);
    expect(group?.querySelectorAll("circle, rect, polygon")).toHaveLength(1);
  });
});

describe("OptionGrid", () => {
  it("digits choose by display position, report the bank index, and Enter confirms", () => {
    const item = items[0];
    if (!item) throw new Error("no items");
    const order = [2, 0, 3, 1];
    const onChange = vi.fn();
    const onConfirm = vi.fn();

    const { rerender } = render(
      <I18nProvider initialLocale="en">
        <OptionGrid
          options={item.options}
          order={order}
          value={null}
          onChange={onChange}
          onConfirm={onConfirm}
          name="answer"
        />
      </I18nProvider>,
    );

    const radios = screen.getAllByRole("radio");
    expect(radios).toHaveLength(4);
    expect(screen.getByRole("radio", { name: "Option 1" })).toBe(radios[0]);
    expect(screen.getByRole("group", { name: "Options" })).toBeTruthy();

    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.keyDown(document.body, { key: "3" });
    expect(onChange).toHaveBeenLastCalledWith(3);
    for (const key of ["0", "5", "8", "9"]) fireEvent.keyDown(document.body, { key });
    expect(onChange).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("radio", { name: "Option 1" }));
    expect(onChange).toHaveBeenLastCalledWith(2);

    rerender(
      <I18nProvider initialLocale="en">
        <OptionGrid
          options={item.options}
          order={order}
          value={3}
          onChange={onChange}
          onConfirm={onConfirm}
          name="answer"
        />
      </I18nProvider>,
    );
    expect((screen.getByRole("radio", { name: "Option 3" }) as HTMLInputElement).checked).toBe(true);
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  function renderGrid(props: { value?: number | null; disabled?: boolean } = {}) {
    const item = items[0];
    if (!item) throw new Error("no items");
    const onChange = vi.fn();
    const onConfirm = vi.fn();
    const result = render(
      <I18nProvider initialLocale="en">
        <textarea aria-label="Notes" />
        <input type="text" aria-label="Name" />
        <button type="button">Submit</button>
        <a href="/about">About</a>
        <div contentEditable aria-label="Editor" />
        <OptionGrid
          options={item.options}
          value={props.value ?? null}
          onChange={onChange}
          onConfirm={onConfirm}
          name="answer"
          disabled={props.disabled}
        />
      </I18nProvider>,
    );
    return { ...result, onChange, onConfirm };
  }

  it("leaves keys typed into other controls to them", () => {
    const { onChange, onConfirm } = renderGrid({ value: 2 });
    const targets: HTMLElement[] = [
      screen.getByRole("textbox", { name: "Notes" }),
      screen.getByRole("textbox", { name: "Name" }),
      screen.getByRole("button", { name: "Submit" }),
      screen.getByRole("link", { name: "About" }),
    ];
    const editor = document.querySelector<HTMLElement>("[contenteditable]");
    if (!editor) throw new Error("editor missing");
    // jsdom does not implement isContentEditable.
    Object.defineProperty(editor, "isContentEditable", { value: true });
    targets.push(editor);

    for (const target of targets) {
      target.focus();
      fireEvent.keyDown(target, { key: "1" });
      fireEvent.keyDown(target, { key: "Enter" });
    }
    expect(onChange).not.toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();

    // A focused radio in the grid is not one of them.
    const radio = screen.getByRole("radio", { name: "Option 1" });
    fireEvent.keyDown(radio, { key: "4" });
    expect(onChange).toHaveBeenLastCalledWith(3);
    fireEvent.keyDown(radio, { key: "Enter" });
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("ignores modified and already handled keys", () => {
    const { onChange, onConfirm } = renderGrid({ value: 2 });
    for (const modifier of ["ctrlKey", "metaKey", "altKey"] as const) {
      fireEvent.keyDown(document.body, { key: "1", [modifier]: true });
      fireEvent.keyDown(document.body, { key: "Enter", [modifier]: true });
    }

    const handled = (event: KeyboardEvent) => event.preventDefault();
    document.body.addEventListener("keydown", handled);
    fireEvent.keyDown(document.body, { key: "1" });
    fireEvent.keyDown(document.body, { key: "Enter" });
    document.body.removeEventListener("keydown", handled);

    expect(onChange).not.toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.keyDown(document.body, { key: "1" });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("disabled", () => {
    const { onChange, onConfirm } = renderGrid({ value: 2, disabled: true });
    fireEvent.keyDown(document.body, { key: "1" });
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(onChange).not.toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
    expect((screen.getByRole("group", { name: "Options" }) as HTMLFieldSetElement).disabled).toBe(true);
  });
});
