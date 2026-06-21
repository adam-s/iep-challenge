/**
 * Unified DEBUG logging — writes to both console (cyan) and file.
 *
 * All DEBUG() calls converge on /tmp/iep-debug/debug-YYYY-MM-DD.log
 * so logs from the workflow + agent + scripts can be cat'd together and
 * sorted chronologically (ISO timestamp is the first token of every line).
 *
 * Enabled by default in development. Disabled in production and test.
 * Override with DEBUG_LOGGING=true or DEBUG_LOGGING=false.
 *
 * Data is computed lazily — pass a factory function, not an object:
 *   DEBUG('location', 'message', () => ({ key: expensiveCall() }))
 */

import { appendFile, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

export const DEBUG_DIR = "/tmp/iep-debug";

function isDebugEnabled(): boolean {
  const env = globalThis.process?.env;
  if (env?.DEBUG_LOGGING === "true") return true;
  if (env?.DEBUG_LOGGING === "false") return false;
  return env?.NODE_ENV !== "production" && env?.NODE_ENV !== "test";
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
  const loc = location ? `[${location}] ` : "";
  const dataStr = data ? ` ${JSON.stringify(data)}` : "";
  const line = `[${timestamp}] [DEBUG] ${loc}${message}${dataStr}`;

  // ANSI cyan only when stdout is a TTY; non-TTY (CI, container logs, piped
  // output) gets the raw line so escape codes don't end up in log files.
  const isTty = Boolean(globalThis.process?.stdout?.isTTY);
  console.log(isTty ? `\x1b[36m${line}\x1b[0m` : line);

  try {
    ensureDir();
    const file = join(DEBUG_DIR, `debug-${date}.log`);
    appendFile(file, `${line}\n`, () => {});
  } catch {
    // silently fail file writes
  }
}
