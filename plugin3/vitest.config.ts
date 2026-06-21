import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: [
      "packages/*/src/**/*.test.ts",
      "packages/*/src/**/*.test.tsx",
      "plugins/*/src/**/*.test.ts",
      "plugins/*/src/**/*.test.tsx",
      "apps/*/tests/**/*.test.ts",
    ],
    exclude: ["**/node_modules/**", "**/dist/**", "**/build/**"],
    // React component tests (.tsx) get a DOM; everything else stays on node.
    environment: "node",
    environmentMatchGlobs: [["**/*.test.tsx", "happy-dom"]],
    globals: false,
    passWithNoTests: false,
  },
});
