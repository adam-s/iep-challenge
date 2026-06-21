/**
 * Unified DEBUG logging — writes to both console (cyan) and file.
 *
 * All DEBUG() calls converge on /tmp/iep-debug/debug-YYYY-MM-DD.log
 * so logs from sibling apps + scripts can be cat'd together and sorted
 * chronologically (ISO timestamp is the first token of every line).
 *
 * Enabled by default in development. Disabled in production and test.
 * Override with DEBUG_LOGGING=true or DEBUG_LOGGING=false.
 *
 * Data is computed lazily — pass a factory function, not an object:
 *   DEBUG('location', 'message', () => ({ key: expensiveCall() }))
 *
 * Isomorphic: server writes file+console, browser writes console only.
 * The fs/path imports are dynamically resolved at runtime so the browser
 * bundle never tries to require them.
 */

export const DEBUG_DIR = "/tmp/iep-debug";

const isBrowser = typeof window !== "undefined";

function isDebugEnabled(): boolean {
  const env = globalThis.process?.env;
  if (env?.DEBUG_LOGGING === "true") return true;
  if (env?.DEBUG_LOGGING === "false") return false;
  // In the browser, default ON (no NODE_ENV reliable signal in client bundles
  // beyond what Next inlines; NEXT_PUBLIC_NODE_ENV would require config).
  if (isBrowser) return true;
  return env?.NODE_ENV !== "production" && env?.NODE_ENV !== "test";
}

type DataFactory = () => Record<string, unknown>;

type FsModule = {
  appendFile: (path: string, data: string, cb: () => void) => void;
  existsSync: (path: string) => boolean;
  mkdirSync: (path: string, opts: { recursive: boolean }) => void;
};
type PathModule = { join: (...parts: string[]) => string };

let fsCache: FsModule | null = null;
let pathCache: PathModule | null = null;

function loadServerModules(): { fs: FsModule; path: PathModule } | null {
  if (isBrowser) return null;
  if (fsCache && pathCache) return { fs: fsCache, path: pathCache };
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    fsCache = require("node:fs") as FsModule;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    pathCache = require("node:path") as PathModule;
    return { fs: fsCache, path: pathCache };
  } catch {
    return null;
  }
}

function ensureDir(fs: FsModule): void {
  if (!fs.existsSync(DEBUG_DIR)) {
    fs.mkdirSync(DEBUG_DIR, { recursive: true });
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

  // Browser: plain console.log (DevTools shows it; ANSI colors are noise).
  // Server: cyan via ANSI for the dev terminal.
  if (isBrowser) {
    console.log(line);
    return;
  }
  console.log(`\x1b[36m${line}\x1b[0m`);

  const mods = loadServerModules();
  if (!mods) return;
  try {
    ensureDir(mods.fs);
    const file = mods.path.join(DEBUG_DIR, `debug-${date}.log`);
    mods.fs.appendFile(file, `${line}\n`, () => {});
  } catch {
    // silently fail file writes
  }
}
