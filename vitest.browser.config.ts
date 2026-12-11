import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import type { BrowserCommand } from "vitest/node";
import viteConfig from "./vite.config.ts";

/**
 * Real-browser tests (`*.browser.test.ts(x)`), run with `npm run test:browser`.
 *
 * They are kept out of `npm test` because they need a Chromium binary
 * (`npx playwright install chromium`). Only put here what jsdom cannot check:
 * - where focus actually goes (`document.activeElement`) after real key input
 * - layout (`getBoundingClientRect`) of the SVG figures
 * - computed styles, including `prefers-color-scheme: dark`
 * - the adaptive item selection run by the browser's JavaScript engine on the
 *   browser bundle (the pinned paths)
 * Pure logic and anything jsdom can assert stays in `npm test`.
 */
const setColorScheme: BrowserCommand<["light" | "dark"]> = async (ctx, scheme) => {
  if (ctx.provider.name !== "playwright") {
    throw new Error("setColorScheme needs the playwright provider");
  }
  await ctx.page.emulateMedia({ colorScheme: scheme });
};

// Only the plugins come from vite.config.ts: mergeConfig would concatenate the
// unit-test `include` list and run every unit test in the browser as well.
export default defineConfig({
  plugins: viteConfig.plugins,
  test: {
    include: ["src/**/*.browser.test.{ts,tsx}"],
    // Puts both catalogs in the cache, as if loaded (src/i18n/testing.ts).
    setupFiles: ["src/i18n/testing.ts"],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      screenshotFailures: false,
      instances: [{ browser: "chromium" }],
      commands: { setColorScheme },
    },
  },
});
