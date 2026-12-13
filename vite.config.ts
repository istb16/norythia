import react from "@vitejs/plugin-react";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        // React, React DOM and the scheduler change only with an upgrade, so
        // they get a chunk of their own beside the entry (#74). Each test's
        // screens and each catalog are split by their dynamic imports.
        codeSplitting: {
          groups: [{ name: "react", test: /[\\/]node_modules[\\/](?:react|react-dom|scheduler)[\\/]/ }],
        },
      },
    },
  },
  test: {
    // Puts both catalogs in the cache, as if loaded (src/i18n/testing.ts), and
    // stands in for the layout calls jsdom lacks (src/dom.testing.ts).
    setupFiles: ["src/i18n/testing.ts", "src/dom.testing.ts"],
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
      exclude: ["**/*.test.{ts,tsx}", "src/screens/testing.tsx", "src/i18n/testing.ts", "src/dom.testing.ts", "src/vite-env.d.ts", "src/main.tsx"],
      reporter: ["text", "html"],
    },
  },
});
