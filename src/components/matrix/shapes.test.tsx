import { renderToStaticMarkup } from "react-dom/server";
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import itemsJson from "../../../public/data/items.v1.json";
import practiceJson from "../../../public/data/practice.v1.json";
import {
  FILLS,
  ItemsFileSchema,
  PracticeFileSchema,
  SHAPES,
  SIZES,
  TONES,
  type FigureLayer,
} from "../../core/data/schemas.ts";
import styles from "./matrix.module.css";
import { CELL_SIZE, HatchDefs, figureBounds, hatchIds, narrowestInside, renderLayer } from "./shapes.tsx";

const items = v.parse(ItemsFileSchema, itemsJson).items;
const practice = v.parse(PracticeFileSchema, practiceJson).items;
const cells = [...items, ...practice].flatMap((item) =>
  [...item.cells, ...item.options].map((cell) => [item.id, cell] as const),
);

const ids = hatchIds("t");
const markup = (layer: FigureLayer) => renderToStaticMarkup(<svg>{renderLayer(layer, 0, ids)}</svg>);

type Tag = { readonly name: string; readonly attrs: Readonly<Record<string, string>> };

/** Every opening tag of the markup, in order, with its attributes. */
function tags(html: string): Tag[] {
  return [...html.matchAll(/<([a-z]+)((?:\s+[a-zA-Z0-9-]+="[^"]*")*)\s*\/?>/g)].map(([, name = "", rest = ""]) => ({
    name,
    attrs: Object.fromEntries([...rest.matchAll(/([a-zA-Z0-9-]+)="([^"]*)"/g)].map(([, k = "", val = ""]) => [k, val])),
  }));
}

/** The drawn shape element (the one inside the positioning `<g>`). */
function shapeTag(layer: FigureLayer): Tag {
  const [svg, g, shape] = tags(markup(layer));
  expect(svg?.name).toBe("svg");
  expect(g?.name).toBe("g");
  if (!shape) throw new Error("no shape drawn");
  return shape;
}

const classList = (tag: Tag) => (tag.attrs.class ?? "").split(/\s+/).filter(Boolean);

const STROKE = { ink: styles.strokeInk, accent: styles.strokeAccent, warm: styles.strokeWarm } as const;
const SOLID = { ink: styles.solidInk, accent: styles.solidAccent, warm: styles.solidWarm } as const;

describe("shapes", () => {
  it("draws each fill with its own paint, not only a different colour", () => {
    const paints = [styles.paperFill, ...Object.values(STROKE), ...Object.values(SOLID)];
    expect(paints.every((name) => typeof name === "string" && name.length > 0)).toBe(true);
    expect(new Set(paints).size).toBe(paints.length);
    // A new fill must get its own structural check below.
    expect([...FILLS].sort()).toEqual(["hatch", "outline", "solid"]);
    for (const shape of SHAPES) {
      for (const size of SIZES) {
        for (const tone of TONES) {
          const at = `${shape} ${size} ${tone}`;
          const figure = { shape, size, tone, x: 3, y: 3 } as const;

          const outline = shapeTag({ ...figure, fill: "outline" });
          expect(outline.attrs.fill, at).toBeUndefined();
          expect(classList(outline), at).toContain(styles.paperFill);
          expect(classList(outline), at).not.toContain(SOLID[tone]);
          expect(classList(outline), at).toContain(STROKE[tone]);

          const hatch = shapeTag({ ...figure, fill: "hatch" });
          expect(hatch.attrs.fill, at).toBe(`url(#${ids[tone]})`);
          expect(classList(hatch), at).not.toContain(styles.paperFill);
          expect(classList(hatch), at).not.toContain(SOLID[tone]);
          expect(classList(hatch), at).toContain(STROKE[tone]);

          const solid = shapeTag({ ...figure, fill: "solid" });
          expect(solid.attrs.fill, at).toBeUndefined();
          expect(classList(solid), at).toContain(SOLID[tone]);
          expect(classList(solid), at).not.toContain(styles.paperFill);
          expect(classList(solid), at).toContain(STROKE[tone]);
        }
      }
    }
  });

  it("defines a hatch pattern for every id the figures reference", () => {
    const defs = tags(renderToStaticMarkup(<svg>{<HatchDefs ids={ids} />}</svg>));
    const patterns = defs.filter((tag) => tag.name === "pattern").map((tag) => tag.attrs.id);
    expect(patterns.sort()).toEqual(TONES.map((tone) => ids[tone]).sort());
  });

  it("keeps the hatch legible inside the smallest figure", () => {
    const defs = tags(renderToStaticMarkup(<svg>{<HatchDefs ids={ids} />}</svg>));
    const pattern = defs.find((tag) => tag.name === "pattern");
    const line = defs.find((tag) => tag.name === "line");
    const spacing = Number(pattern?.attrs.width);
    const lineWidth = Number(line?.attrs["stroke-width"]);
    expect(Number(pattern?.attrs.height)).toBe(spacing);
    expect(lineWidth).toBeGreaterThan(0);
    // The paper gap between lines is at least as wide as a line, so the stripes
    // do not merge into a solid-looking fill.
    expect(spacing - lineWidth).toBeGreaterThanOrEqual(lineWidth);

    // The narrowest part inside every shape (cross arm, arrow shaft, triangle)
    // holds at least one full hatch period at the smallest size, so the hatch
    // does not vanish or show a single stray stripe there.
    for (const shape of SHAPES) {
      const xs = { shape, size: "xs", fill: "hatch", tone: "ink", x: 3, y: 3 } as const;
      expect(narrowestInside(xs) / spacing, shape).toBeGreaterThanOrEqual(1);
    }
  });

  it("keeps every figure inside its cell and apart from the others", () => {
    const sizes = new Set<string>();
    for (const [id, cell] of cells) {
      const bounds = cell.layers.map((layer) => {
        sizes.add(layer.size);
        return figureBounds(layer);
      });
      for (const { cx, cy, r } of bounds) {
        expect(cx - r, id).toBeGreaterThanOrEqual(0);
        expect(cy - r, id).toBeGreaterThanOrEqual(0);
        expect(cx + r, id).toBeLessThanOrEqual(CELL_SIZE);
        expect(cy + r, id).toBeLessThanOrEqual(CELL_SIZE);
      }
      bounds.forEach((p, i) => {
        for (const q of bounds.slice(i + 1)) {
          expect(Math.hypot(p.cx - q.cx, p.cy - q.cy), id).toBeGreaterThanOrEqual(p.r + q.r);
        }
      });
    }
    expect([...sizes].sort()).toEqual([...SIZES].sort());
  });

  it("places figures on the lattice", () => {
    expect(figureBounds({ shape: "circle", size: "xs", fill: "solid", tone: "warm", x: 0, y: 6 })).toEqual({
      cx: 12.5,
      cy: 87.5,
      r: 11.5,
    });
    expect(figureBounds({ shape: "circle", size: "l", fill: "solid", tone: "warm", x: 3, y: 3 })).toMatchObject({
      cx: 50,
      cy: 50,
    });
  });
});
