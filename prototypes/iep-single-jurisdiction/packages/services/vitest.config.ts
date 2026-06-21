import { defineConfig } from "vitest/config";

// Stub `server-only` so integration tests can import composition.ts
// without tripping its server-component guard. The guard exists to
// prevent React client bundles from pulling in DB code; in vitest the
// runtime distinction doesn't apply.
export default defineConfig({
  test: {
    server: {
      deps: {
        inline: ["server-only"],
      },
    },
  },
  resolve: {
    alias: {
      "server-only": new URL(
        "./test/server-only-stub.ts",
        import.meta.url,
      ).pathname,
    },
  },
});
