/**
 * Unified DEBUG logging — writes to both console (cyan) and a single file.
 *
 * All DEBUG() calls converge on /tmp/keystone-debug/debug-YYYY-MM-DD.log so
 * logs from multiple processes (backend, scripts, dev-tools) can be cat'd
 * together and sorted chronologically (the ISO timestamp is the first token).
 *
 * Enabled by default in development; disabled in production + test. Override
 * with DEBUG_LOGGING=true|false.
 *
 * Data is computed lazily — pass a factory, not an object:
 *   DEBUG("location", "message", () => ({ key: expensiveCall() }))
 *
 * Node-only (`node:fs`). Lifted from plugin2 so dev logging lives in plugin3.
 */
import { appendFile, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

export const DEBUG_DIR = "/tmp/keystone-debug";

function isDebugEnabled(): boolean {
  const env = globalThis.process?.env;
  if (env?.["DEBUG_LOGGING"] === "true") return true;
  if (env?.["DEBUG_LOGGING"] === "false") return false;
  return env?.["NODE_ENV"] !== "production" && env?.["NODE_ENV"] !== "test";
}

type DataFactory = () => Record<string, unknown>;

function ensureDir(): void {
  if (!existsSync(DEBUG_DIR)) mkdirSync(DEBUG_DIR, { recursive: true });
}

export function DEBUG(message: string): void;
export function DEBUG(location: string, message: string): void;
export function DEBUG(location: string, dataFactory: DataFactory): void;
export function DEBUG(location: string, message: string, dataFactory: DataFactory): void;
export function DEBUG(arg1: string, arg2?: string | DataFactory, arg3?: DataFactory): void {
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
  const loc = location ? `[${location}] ` : "";
  const dataStr = data ? ` ${JSON.stringify(data)}` : "";
  const line = `[${timestamp}] [DEBUG] ${loc}${message}${dataStr}`;

  // eslint-disable-next-line no-console
  console.log(`\x1b[36m${line}\x1b[0m`);

  try {
    ensureDir();
    appendFile(join(DEBUG_DIR, `debug-${date}.log`), `${line}\n`, () => {});
  } catch {
    // file write is best-effort
  }
}
