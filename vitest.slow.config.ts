import { defineConfig } from "vitest/config";
import viteConfig from "./vite.config.ts";

/**
 * Long simulations (`*.slow.test.ts`), run with `npm run test:slow`.
 *
 * They are kept out of `npm test` so the default run stays short and does not
 * approach a timeout on a slow machine; CI runs them as a step of their own.
 * Put here only runs whose size is the point of the test (the near-tie scan
 * over thousands of sessions, the regression run of the correction tables
 * against the pre-registered bounds, the precision floor). A smaller run of
 * the same code stays in `npm test`.
 */
export default defineConfig({
  plugins: viteConfig.plugins,
  test: {
    include: ["src/**/*.slow.test.ts", "tools/**/*.slow.test.ts"],
    environment: "node",
    testTimeout: 600_000,
    hookTimeout: 600_000,
  },
});
