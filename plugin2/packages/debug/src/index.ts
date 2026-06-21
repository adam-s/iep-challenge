/**
 * Timestamped DEBUG logging — console (cyan) + a per-day file.
 *
 * Lifted from the legacy @iep/debug. Every DEBUG() call converges on
 * /tmp/plugin2-debug/debug-YYYY-MM-DD.log so logs from multiple processes
 * (RSC render, route handlers, server actions, scripts) can be cat'd
 * together and sorted chronologically — the ISO timestamp is the first
 * token of every line, which is what makes timing bugs (e.g. "did the
 * publish reach the subscriber, and when?") legible.
 *
 * Enabled by default in development; no-op in production and test. Override
 * with DEBUG_LOGGING=true | false.
 *
 * Data is computed LAZILY — pass a factory, not an object, so the cost is
 * only paid when logging is enabled:
 *   DEBUG("realtime", "forwarded", () => ({ topic, viewerId }))
 *
 * Node-only (uses node:fs). Browser/client code should use console.* — a
 * bundle won't resolve node:fs.
 */

import { appendFile, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

export const DEBUG_DIR = "/tmp/plugin2-debug";

function isDebugEnabled(): boolean {
  const env = globalThis.process?.env;
  if (env?.["DEBUG_LOGGING"] === "true") return true;
  if (env?.["DEBUG_LOGGING"] === "false") return false;
  return env?.["NODE_ENV"] !== "production" && env?.["NODE_ENV"] !== "test";
}

type DataFactory = () => Record<string, unknown>;

function ensureDir(): void {
  if (!existsSync(DEBUG_DIR)) {
    mkdirSync(DEBUG_DIR, { recursive: true });
  }
}

export function DEBUG(message: string): void;
export function DEBUG(location: string, message: string): void;
export function DEBUG(location: string, dataFactory: DataFactory): void;
export function DEBUG(
  location: string,
  message: string,
  dataFactory: DataFactory,
): void;
export function DEBUG(
  arg1: string,
  arg2?: string | DataFactory,
  arg3?: DataFactory,
): void {
  if (!isDebugEnabled()) return;

  let location: string | undefined;
  let message: string;
  let dataFactory: DataFactory | undefined;

  if (typeof arg2 === "function") {
    location = arg1;
    message = "debug";
    dataFactory = arg2;
  } else if (typeof arg2 === "string") {
    location = arg1;
    message = arg2;
    dataFactory = arg3;
  } else {
    message = arg1;
  }

  let data: Record<string, unknown> | undefined;
  if (dataFactory) {
    try {
      data = dataFactory();
    } catch (e) {
      data = { _error: (e as Error).message };
    }
  }

  const timestamp = new Date().toISOString();
  const date = timestamp.split("T")[0];
  const loc = location !== undefined ? `[${location}] ` : "";
  const dataStr = data !== undefined ? ` ${JSON.stringify(data)}` : "";
  const line = `[${timestamp}] [DEBUG] ${loc}${message}${dataStr}`;

  console.log(`\x1b[36m${line}\x1b[0m`);

  try {
    ensureDir();
    const file = join(DEBUG_DIR, `debug-${date}.log`);
    appendFile(file, `${line}\n`, () => {});
  } catch {
    // file writes fail silently — console already carried the line
  }
}
