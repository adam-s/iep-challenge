/**
 * keystone-dev — the dev toolbox CLI (run via tsx). Commands:
 *   snapshot   capture each route → full + LLM-resized + contact sheet
 *   matrix     same, but route × persona (drives the persona switcher)
 *   inspect    scripted layout audit for one route/viewport
 *
 * Boots-or-reuses the dev servers (pnpm dev). The perf reviewer is a test
 * utility (`QueryTracker`, exported from the package root) — write perf
 * scenarios as tests so budgets are asserted in CI.
 *
 * Examples:
 *   pnpm snapshot
 *   pnpm exec tsx packages/dev-tools/src/cli.ts matrix
 *   ROUTE=/ VIEWPORT_W=375 pnpm exec tsx packages/dev-tools/src/cli.ts inspect
 */
import { resolve } from "node:path";
import { defaultConfig } from "./config.js";
import { capture } from "./snapshot.js";
import { inspect } from "./inspect.js";
import { ensureServer } from "./server.js";

const PLUGIN3_ROOT = resolve(import.meta.dirname, "..", "..", "..");

async function main(): Promise<void> {
  const command = process.argv[2] ?? "snapshot";
  const config = defaultConfig;
  const proc = await ensureServer(config.baseUrl, PLUGIN3_ROOT);
  try {
    switch (command) {
      case "snapshot":
        await capture(config);
        // eslint-disable-next-line no-console
        console.log(`\nDone. Open ${config.outDir}/index.html`);
        break;
      case "matrix":
        await capture(config, { matrix: true });
        // eslint-disable-next-line no-console
        console.log(`\nDone (route × persona). Open ${config.outDir}/index.html`);
        break;
      case "inspect":
        await inspect({
          url: `${config.baseUrl}${process.env["ROUTE"] ?? "/"}`,
          viewport: {
            width: Number(process.env["VIEWPORT_W"] ?? config.viewport.width),
            height: Number(process.env["VIEWPORT_H"] ?? config.viewport.height),
          },
        });
        break;
      default:
        // eslint-disable-next-line no-console
        console.error(`unknown command "${command}" — use snapshot | matrix | inspect`);
        process.exitCode = 1;
    }
  } finally {
    proc?.kill();
  }
}

main().catch((err: unknown) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
