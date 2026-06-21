import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: [
      "packages/*/src/**/*.test.ts",
      "packages/*/src/**/*.test.tsx",
      "packages/*/tests/**/*.test.ts",
      "packages/*/tests/**/*.test.tsx",
      "packages/services/*/src/**/*.test.ts",
      "packages/services/*/src/**/*.test.tsx",
      "packages/domain/*/src/**/*.test.ts",
      "packages/domain/*/src/**/*.test.tsx",
      "plugins/*/src/**/*.test.ts",
      "plugins/*/tests/**/*.test.ts",
      "apps/*/tests/**/*.test.ts",
    ],
    exclude: [
      "**/node_modules/**",
      "**/dist/**",
      "**/.next/**",
      "**/build/**",
    ],
    environment: "node",
    globals: false,
    passWithNoTests: false,
    reporters: process.env["CI"] ? ["default", "junit"] : ["default"],
  },
});
