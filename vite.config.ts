import react from "@vitejs/plugin-react";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    include: ["src/**/*.test.{ts,tsx}", "tools/**/*.test.ts"],
    // Real-browser tests need a Chromium binary and run with `npm run test:browser`
    // (vitest.browser.config.ts); long simulations run with `npm run test:slow`
    // (vitest.slow.config.ts). Neither runs with `npm test`.
    exclude: [...configDefaults.exclude, "**/*.browser.test.{ts,tsx}", "**/*.slow.test.ts"],
    environment: "node",
    // Process tokens.css normally so `tokens.css?raw` returns the real source
    // for the contrast test; other CSS stays stubbed.
    css: { include: [/tokens\.css/] },
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}", "tools/**/*.ts"],
      exclude: ["**/*.test.{ts,tsx}", "src/screens/testing.tsx", "src/vite-env.d.ts", "src/main.tsx"],
      reporter: ["text", "html"],
    },
  },
});
