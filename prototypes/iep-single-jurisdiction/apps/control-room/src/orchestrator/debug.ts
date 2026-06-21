import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

// Same shape as packages/iep-resource-chat/src/lib/debug.ts:
// ISO timestamp first token, [location] prefix, lazy data factory so
// off-mode is free. Output: console (cyan in TTY) + per-day log file
// under /tmp/iep-debug so logs from orchestrator + dashboard + apps
// can be `cat`'d together and sorted chronologically.

const DEBUG_DIR = "/tmp/iep-debug";

let dirEnsured = false;
function ensureDir(): void {
  if (dirEnsured) return;
  try {
    mkdirSync(DEBUG_DIR, { recursive: true });
    dirEnsured = true;
  } catch {
    // best-effort — if /tmp isn't writable we still log to console
  }
}

function isEnabled(): boolean {
  // Default on in dev, off in test, off in production. The control-room
  // orchestrator is itself a "dev" process so we default to on; override
  // explicitly to silence.
  if (process.env.DEBUG_LOGGING === "false") return false;
  if (process.env.DEBUG_LOGGING === "true") return true;
  if (process.env.NODE_ENV === "test") return false;
  if (process.env.NODE_ENV === "production") return false;
  return true;
}

type DataFactory = () => unknown;

export function DEBUG(message: string): void;
export function DEBUG(location: string, message: string): void;
export function DEBUG(location: string, data: DataFactory): void;
export function DEBUG(
  location: string,
  message: string,
  data: DataFactory,
): void;
export function DEBUG(
  a: string,
  b?: string | DataFactory,
  c?: DataFactory,
): void {
  if (!isEnabled()) return;

  let location: string | undefined;
  let message: string;
  let factory: DataFactory | undefined;

  if (typeof b === "function") {
    location = a;
    message = "debug";
    factory = b;
  } else if (typeof b === "string") {
    location = a;
    message = b;
    factory = c;
  } else {
    message = a;
  }

  let dataStr = "";
  if (factory) {
    try {
      const v = factory();
      dataStr = " " + JSON.stringify(v);
    } catch (err) {
      dataStr = ` {"_dataFactoryError":"${(err as Error).message}"}`;
    }
  }

  const ts = new Date().toISOString();
  const date = ts.slice(0, 10);
  const loc = location ? `[${location}] ` : "";
  const line = `[${ts}] [DEBUG] ${loc}${message}${dataStr}`;

  // Cyan in a TTY, plain otherwise.
  const colored = process.stdout.isTTY ? `\x1b[36m${line}\x1b[0m` : line;
  // eslint-disable-next-line no-console
  console.log(colored);

  ensureDir();
  try {
    appendFileSync(join(DEBUG_DIR, `debug-${date}.log`), line + "\n");
  } catch {
    // best-effort
  }
}
