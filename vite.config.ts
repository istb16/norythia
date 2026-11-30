import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    include: ["src/**/*.test.{ts,tsx}", "tools/**/*.test.ts"],
    environment: "node",
    // Process tokens.css normally so `tokens.css?raw` returns the real source
    // for the contrast test; other CSS stays stubbed.
    css: { include: [/tokens\.css/] },
  },
});
