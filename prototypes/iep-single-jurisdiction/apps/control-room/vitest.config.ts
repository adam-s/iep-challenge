import { defineConfig } from "vitest/config";

// Empty for now — tests land alongside features. `passWithNoTests` keeps
// `pnpm -w test` green during scaffolding.
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    passWithNoTests: true,
  },
});
