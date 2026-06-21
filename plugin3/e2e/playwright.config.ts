import { defineConfig, devices } from "@playwright/test";

/**
 * E2E config. Boots BOTH servers the SPA needs — the Hono backend (:7007) and
 * the Vite SPA (:3000, which proxies /api → backend) — then runs the browser
 * tests against the SPA. `reuseExistingServer` lets you point at an already-running
 * `pnpm dev`. Serial (the realtime test coordinates two contexts).
 */
export default defineConfig({
  testDir: "./tests",
  timeout: 30_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "pnpm -C ../apps/backend start",
      url: "http://localhost:7007/api/config",
      reuseExistingServer: !process.env["CI"],
      timeout: 60_000,
    },
    {
      command: "pnpm -C ../apps/app dev",
      url: "http://localhost:3000",
      reuseExistingServer: !process.env["CI"],
      timeout: 60_000,
    },
  ],
});
