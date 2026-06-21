import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: [
      "__tests__/**/*.test.ts",
      "__tests__/**/*.test.tsx",
      "packages/*/src/**/*.test.ts",
      "packages/*/src/**/*.test.tsx",
      "packages/*/tests/**/*.test.ts",
      "packages/*/tests/**/*.test.tsx",
      "packages/services/*/src/**/*.test.ts",
      "packages/services/*/src/**/*.test.tsx",
      "packages/domain/*/src/**/*.test.ts",
      "packages/domain/*/src/**/*.test.tsx",
      "plugins/*/src/**/*.test.ts",
      "plugins/*/src/**/*.test.tsx",
      "plugins/*/tests/**/*.test.ts",
      "plugins/*/tests/**/*.test.tsx",
      "apps/*/src/**/*.test.ts",
      "apps/*/src/**/*.test.tsx",
      "apps/*/tests/**/*.test.ts",
      "apps/*/tests/**/*.test.tsx",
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
