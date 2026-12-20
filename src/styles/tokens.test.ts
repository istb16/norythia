import { describe, expect, it } from "vitest";
import { contrastRatio, relativeLuminance } from "./contrast.ts";
import tokensCss from "./tokens.css?raw";

type Tokens = Record<string, string>;

const DARK_QUERY = "@media (prefers-color-scheme: dark)";

function readColours(css: string): Tokens {
  const tokens: Tokens = {};
  for (const match of css.matchAll(/--([\w-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    const [, name, value] = match;
    if (name && value) {
      tokens[name] = value.toLowerCase();
    }
  }
  return tokens;
}

function parseThemes(css: string): { light: Tokens; dark: Tokens } {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const split = withoutComments.indexOf(DARK_QUERY);
  if (split < 0) {
    throw new Error(`tokens.css has no "${DARK_QUERY}" block`);
  }
  const light = readColours(withoutComments.slice(0, split));
  const dark = { ...light, ...readColours(withoutComments.slice(split)) };
  return { light, dark };
}

const themes = parseThemes(tokensCss);

function colour(tokens: Tokens, name: string): string {
  const value = tokens[name];
  if (!value) {
    throw new Error(`Missing token --${name}`);
  }
  return value;
}

const TEXT_PAIRS: [fg: string, bg: string][] = [
  ["color-text", "color-bg"],
  ["color-text", "color-surface"],
  ["color-text-muted", "color-bg"],
  ["color-text-muted", "color-surface"],
  ["color-primary", "color-bg"],
  ["color-primary", "color-surface"],
  ["color-on-primary", "color-primary"],
  ["color-accent", "color-bg"],
  ["color-accent", "color-surface"],
  // The top page's band (#18): its text, the meta line and the accent, and the start drawn in the band's colour on its text colour.
  ["color-hero-text", "color-hero-bg"],
  ["color-hero-muted", "color-hero-bg"],
  ["color-hero-accent", "color-hero-bg"],
];

const BORDER_PAIRS: [fg: string, bg: string][] = [
  ["color-control-border", "color-bg"],
  ["color-control-border", "color-surface"],
];

const ITEM_PAIRS: [fg: string, bg: string][] = [
  ["item-ink", "item-paper"],
  ["item-accent", "item-paper"],
  ["item-warm", "item-paper"],
  ["card-ink", "card-paper"],
  ["card-muted", "card-paper"],
  ["card-primary", "card-paper"],
  ["card-accent", "card-paper"],
];

describe("contrast helpers", () => {
  it("matches the WCAG reference points", () => {
    expect(relativeLuminance("#000000")).toBe(0);
    expect(relativeLuminance("#FFFFFF")).toBeCloseTo(1, 10);
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 10);
    expect(contrastRatio("#777777", "#777777")).toBe(1);
    expect(contrastRatio("#2b3a8c", "#f7f8fa")).toBe(
      contrastRatio("#f7f8fa", "#2b3a8c"),
    );
  });

  it("rejects malformed colours", () => {
    expect(() => relativeLuminance("#fff")).toThrow();
    expect(() => relativeLuminance("red")).toThrow();
  });
});

describe("tokens.css", () => {
  it("contrast", () => {
    for (const [name, tokens] of Object.entries(themes)) {
      for (const [fg, bg] of TEXT_PAIRS) {
        const ratio = contrastRatio(colour(tokens, fg), colour(tokens, bg));
        expect(ratio, `${name}: --${fg} on --${bg} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
      }
      for (const [fg, bg] of BORDER_PAIRS) {
        const ratio = contrastRatio(colour(tokens, fg), colour(tokens, bg));
        expect(ratio, `${name}: --${fg} on --${bg} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(3);
      }
    }
    for (const [fg, bg] of ITEM_PAIRS) {
      const ratio = contrastRatio(colour(themes.light, fg), colour(themes.light, bg));
      expect(ratio, `--${fg} on --${bg} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps the item palette theme-independent", () => {
    const itemNames = Object.keys(themes.light).filter((n) => n.startsWith("item-"));
    expect(itemNames.sort()).toEqual(["item-accent", "item-ink", "item-paper", "item-warm"]);
    const darkBlock = tokensCss.slice(tokensCss.indexOf(DARK_QUERY));
    expect(darkBlock).not.toMatch(/--item-/);
  });

  it("keeps the share image palette theme-independent (#47)", () => {
    const cardNames = Object.keys(themes.light).filter((n) => n.startsWith("card-"));
    expect(cardNames.sort()).toEqual(["card-accent", "card-ink", "card-muted", "card-paper", "card-primary", "card-rule"]);
    const darkBlock = tokensCss.slice(tokensCss.indexOf(DARK_QUERY));
    expect(darkBlock).not.toMatch(/--card-/);
    const ratio = contrastRatio(colour(themes.light, "card-rule"), colour(themes.light, "card-paper"));
    expect(ratio).toBeGreaterThanOrEqual(3);
  });

  it("overrides every theme colour in dark mode", () => {
    const darkBlock = tokensCss.slice(tokensCss.indexOf(DARK_QUERY));
    const darkOwn = readColours(darkBlock);
    const lightThemeNames = Object.keys(themes.light).filter((n) => n.startsWith("color-"));
    expect(Object.keys(darkOwn).sort()).toEqual(lightThemeNames.sort());
  });
});
