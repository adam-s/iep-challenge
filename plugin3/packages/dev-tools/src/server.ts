/**
 * Boot-or-reuse the dev servers. If the SPA is already up (you ran `pnpm dev`
 * in another terminal) we attach to it; otherwise we spawn `pnpm dev` (mprocs
 * → backend + SPA) and wait for it, killing it when done.
 */
import { spawn, type ChildProcess } from "node:child_process";

export async function isUp(url: string, timeoutMs = 1500): Promise<boolean> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    return res.status >= 200 && res.status < 600;
  } catch {
    return false;
  }
}

export async function waitForServer(url: string, timeoutMs = 90_000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isUp(url)) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`server at ${url} did not become ready within ${timeoutMs}ms`);
}

/** Returns the spawned process (caller must kill it) or null when reusing an existing server. */
export async function ensureServer(baseUrl: string, cwd: string): Promise<ChildProcess | null> {
  if (await isUp(baseUrl)) {
    // eslint-disable-next-line no-console
    console.log(`Reusing server at ${baseUrl}`);
    return null;
  }
  // eslint-disable-next-line no-console
  console.log(`Starting dev servers (pnpm dev) in ${cwd}…`);
  const proc = spawn("pnpm", ["dev"], { cwd, stdio: "inherit" });
  await waitForServer(baseUrl);
  return proc;
}
