import { spawn, type ChildProcess } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DEBUG } from "./debug";
import { processLogsDir, workspaceRoot } from "./paths";

// Spawns `apps/web` as a managed child with its DATABASE_URL pointed at
// the control-room DB. Each run resets the child so a fresh fixture
// takes effect cleanly.
//
// Stdout/stderr are streamed to disk under .snapshots/control-room/processes/
// so the dashboard and a tail can inspect what the app is doing without
// us having to multiplex output back into the orchestrator's own stream.
//
// Shared-process mode: set `IEP_WEB_SKIP_SPAWN=true` to point the harness
// at an already-running apps/web instead of spawning one. In that mode
// the orchestrator does NOT manage the lifecycle and does NOT control
// DATABASE_URL — the operator is responsible for ensuring the running
// process points at the control-room DB before invoking the harness.
// Useful when an apps/web dev server is already on port 3003 and the
// user doesn't want it stopped for a workflow run.
//
// (Earlier topology shipped two children — `apps/admin` + `apps/case`.
// Both were collapsed into `apps/web` in May 2026; this manager now
// runs a single child, but the handle map shape is preserved so future
// multi-child needs can re-introduce a second target without re-writing
// the lifecycle.)

const WEB_CHILD = "web" as const;
// Default port for a harness-spawned apps/web. Distinct from the
// canonical dev port (3003) so a harness run can coexist with an
// already-running apps/web pointing at the dev DB. Override with
// IEP_HARNESS_WEB_PORT when 3004 is also taken.
const DEFAULT_HARNESS_WEB_PORT = 3004;
// The port the operator's dev server canonically runs on. In
// skip-spawn mode the harness reuses whatever is on this port.
const SHARED_WEB_PORT = 3003;

function harnessWebPort(): number {
  const raw = process.env.IEP_HARNESS_WEB_PORT;
  if (!raw) return DEFAULT_HARNESS_WEB_PORT;
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0 || n > 65535) {
    throw new Error(
      `IEP_HARNESS_WEB_PORT must be a valid TCP port; got ${raw}`,
    );
  }
  return n;
}

export type ManagedChild = typeof WEB_CHILD;

export type ProcessHandle = {
  child: ManagedChild;
  // Absent in shared-process mode (IEP_WEB_SKIP_SPAWN=true) — the
  // orchestrator did not spawn the running server and won't stop it.
  proc?: ChildProcess;
  port: number;
  url: string;
  // Absent in shared mode — the running server writes its own logs
  // wherever it was started.
  logPath?: string;
  // Discriminates between the two modes for callers that care about the
  // teardown contract (e.g., the CLI's "stopAll" log line).
  mode: "spawned" | "shared";
};

function skipSpawnEnv(): boolean {
  const v = process.env.IEP_WEB_SKIP_SPAWN;
  return v === "true" || v === "1";
}

// Next.js 16+ writes .next/dev/lock while `next dev` is running for a
// given app directory and refuses to start a second dev server against
// the same dir even on a different port. Detect that and throw with an
// actionable error before the operator (or the UI button) waits 30s
// for "child did not become reachable". Exposed so the UI server
// action can do the same check pre-spawn for a tight error.
export function assertNoExistingDevServer(
  child: ManagedChild,
  cwd: string,
  port: number,
): void {
  const lockfilePath = resolve(cwd, ".next", "dev", "lock");
  if (!existsSync(lockfilePath)) return;
  let pid: number | null = null;
  try {
    const raw = readFileSync(lockfilePath, "utf8");
    const parsed = JSON.parse(raw);
    pid = typeof parsed?.pid === "number" ? parsed.pid : null;
  } catch {
    // Lockfile present but unreadable — still a collision.
  }
  throw new Error(
    `process-manager: apps/${child} dev server is already running` +
      (pid ? ` (pid ${pid})` : "") +
      `. Two next dev processes can't share ${cwd}, even on different ports. Options:\n` +
      `  • Stop it (\`kill ${pid ?? "<pid>"}\`) and re-run the harness — it will spawn its own on port ${port}.\n` +
      `  • Or set IEP_WEB_SKIP_SPAWN=1 and ensure the running server points at the control-room DB (DATABASE_URL=…/iep_control_room).`,
  );
}

// Default cwd for the harness apps/web child — used by the UI server
// action when it wants to pre-check the lockfile without duplicating
// path-resolution logic.
export function harnessWebCwd(): string {
  return resolve(workspaceRoot(), "apps", WEB_CHILD);
}

export type ProcessManagerOptions = {
  // URL of the control-room postgres DB. Passed to the child as DATABASE_URL.
  databaseUrl: string;
  // HMAC secret shared with the app. ≥32 chars.
  personaSecret: string;
  // Optional ISO timestamp; when set, propagated as IEP_CLOCK_FREEZE so
  // the app's composition root resolves to a frozen clock.
  clockFreezeIso?: string;
  // Workspace root. Defaults to `workspaceRoot()` from paths.ts so the
  // orchestrator can resolve `apps/web` regardless of its own cwd.
  cwd?: string;
};

// Tracks running children so we can stop them cleanly on shutdown.
const handles = new Map<ManagedChild, ProcessHandle>();

export async function startChildren(
  opts: ProcessManagerOptions,
): Promise<ProcessHandle[]> {
  mkdirSync(processLogsDir(), { recursive: true });
  const handle = await startOne(WEB_CHILD, opts);
  return [handle];
}

export async function startOne(
  child: ManagedChild,
  opts: ProcessManagerOptions,
): Promise<ProcessHandle> {
  if (handles.has(child)) {
    throw new Error(`process-manager: ${child} already running — call stopOne first`);
  }
  // Shared mode reuses the dev port; spawned mode picks its own port
  // (default 3004) so the operator's dev server on 3003 isn't disturbed.
  const port = skipSpawnEnv() ? SHARED_WEB_PORT : harnessWebPort();

  // Shared-process mode — don't spawn, just verify the running server
  // is reachable. Operator owns the lifecycle.
  if (skipSpawnEnv()) {
    DEBUG("process-manager", "skip-spawn — using already-running apps/web", () => ({
      child,
      port,
    }));
    try {
      await waitForPort("127.0.0.1", port, 5_000);
    } catch {
      throw new Error(
        `process-manager: IEP_WEB_SKIP_SPAWN is set but no server is reachable on 127.0.0.1:${port}. ` +
          `Either start apps/web first (pnpm --filter web dev) and ensure DATABASE_URL points at the control-room DB, ` +
          `or unset IEP_WEB_SKIP_SPAWN to have the orchestrator spawn its own.`,
      );
    }
    const handle: ProcessHandle = {
      child,
      port,
      url: `http://localhost:${port}`,
      mode: "shared",
    };
    handles.set(child, handle);
    return handle;
  }

  const root = opts.cwd ?? workspaceRoot();
  const cwd = resolve(root, "apps", child);
  const logPath = resolve(processLogsDir(), `${child}.log`);

  assertNoExistingDevServer(child, cwd, port);

  const logStream = createWriteStream(logPath, { flags: "a" });

  DEBUG("process-manager", "starting child", () => ({
    child,
    port,
    cwd,
    logPath,
  }));

  const env: NodeJS.ProcessEnv = {
    ...process.env,
    DATABASE_URL: opts.databaseUrl,
    IEP_PERSONA_SECRET: opts.personaSecret,
    // Next.js respects PORT; pin the harness child to a non-dev port
    // so it doesn't collide with the operator's apps/web on 3003.
    PORT: String(port),
    NODE_ENV: "development",
  };
  if (opts.clockFreezeIso) env.IEP_CLOCK_FREEZE = opts.clockFreezeIso;

  // Next.js dev server. Invoking `next` directly (via pnpm exec) so we
  // can pass `-p <port>` as a CLI flag — apps/web's package.json
  // hardcodes `next dev -p 3003`, and PORT env doesn't override
  // a CLI flag. pnpm exec resolves the workspace-local next binary.
  const proc = spawn("pnpm", ["exec", "next", "dev", "-p", String(port)], {
    cwd,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  proc.stdout?.pipe(logStream);
  proc.stderr?.pipe(logStream);

  proc.on("exit", (code, signal) => {
    DEBUG("process-manager", "child exited", () => ({
      child,
      code,
      signal,
    }));
    handles.delete(child);
  });

  await waitForPort("127.0.0.1", port, 30_000);

  const handle: ProcessHandle = {
    child,
    proc,
    port,
    url: `http://localhost:${port}`,
    logPath,
    mode: "spawned",
  };
  handles.set(child, handle);
  return handle;
}

export async function stopOne(child: ManagedChild): Promise<void> {
  const handle = handles.get(child);
  if (!handle) return;
  if (handle.mode === "shared" || !handle.proc) {
    DEBUG("process-manager", "stopOne — shared mode, leaving running", () => ({
      child,
    }));
    handles.delete(child);
    return;
  }
  DEBUG("process-manager", "stopping child", () => ({ child }));
  await terminate(handle.proc);
  handles.delete(child);
}

export async function stopAll(): Promise<void> {
  await Promise.all([...handles.keys()].map((c) => stopOne(c)));
}

export async function restartAll(
  opts: ProcessManagerOptions,
): Promise<ProcessHandle[]> {
  await stopAll();
  return startChildren(opts);
}

// Poll TCP `host:port` until a connection succeeds, or timeout. Throws on
// timeout with a hint. We poll because the Next.js server takes ~2s to be
// ready and "process started" doesn't mean "accepting requests."
async function waitForPort(
  host: string,
  port: number,
  timeoutMs: number,
): Promise<void> {
  const start = Date.now();
  const net = await import("node:net");
  // eslint-disable-next-line no-constant-condition
  while (true) {
    try {
      await new Promise<void>((res, rej) => {
        const sock = new net.Socket();
        sock.setTimeout(500);
        sock.once("connect", () => {
          sock.destroy();
          res();
        });
        sock.once("timeout", () => {
          sock.destroy();
          rej(new Error("timeout"));
        });
        sock.once("error", (err) => rej(err));
        sock.connect(port, host);
      });
      return;
    } catch {
      if (Date.now() - start > timeoutMs) {
        throw new Error(
          `process-manager: child did not become reachable on ${host}:${port} within ${timeoutMs}ms`,
        );
      }
      await sleep(250);
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((res) => setTimeout(res, ms));
}

// Try SIGTERM, fall back to SIGKILL after a grace window.
function terminate(proc: ChildProcess): Promise<void> {
  if (!proc.pid || proc.killed) return Promise.resolve();
  return new Promise((res) => {
    const onExit = () => res();
    proc.once("exit", onExit);
    try {
      proc.kill("SIGTERM");
    } catch {
      // already gone
      res();
      return;
    }
    setTimeout(() => {
      if (!proc.killed) {
        try {
          proc.kill("SIGKILL");
        } catch {
          // ignore
        }
      }
    }, 5_000);
  });
}

export function logDir(): string {
  return processLogsDir();
}
