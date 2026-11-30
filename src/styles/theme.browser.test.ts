import { afterEach, describe, expect, it } from "vitest";
import { commands } from "vitest/browser";
import "./tokens.css";

declare module "vitest/browser" {
  interface BrowserCommands {
    setColorScheme: (scheme: "light" | "dark") => Promise<void>;
  }
}

function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim().toLowerCase();
}

afterEach(async () => {
  await commands.setColorScheme("light");
});

describe("theme tokens in a real browser", () => {
  it("switches the page colours with prefers-color-scheme", async () => {
    await commands.setColorScheme("light");
    const lightBg = token("--color-bg");
    const lightText = token("--color-text");

    await commands.setColorScheme("dark");
    expect(window.matchMedia("(prefers-color-scheme: dark)").matches).toBe(true);
    expect(token("--color-bg")).not.toBe(lightBg);
    expect(token("--color-text")).not.toBe(lightText);
  });

  it("keeps the item stimulus palette identical in both themes", async () => {
    const names = ["--item-paper", "--item-ink", "--item-accent", "--item-warm"];

    await commands.setColorScheme("light");
    const light = names.map(token);
    await commands.setColorScheme("dark");
    const dark = names.map(token);

    expect(light.every((v) => v !== "")).toBe(true);
    expect(dark).toEqual(light);
  });
});
