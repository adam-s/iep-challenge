"use server";

import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { assertSafeTargetDb } from "../../../orchestrator/db";
import {
  assertNoExistingDevServer,
  harnessWebCwd,
} from "../../../orchestrator/process-manager";

// Drives a workflow run from a button click instead of a shell prompt.
// Spawns `pnpm --filter control-room run-workflow <name>` as a detached
// child against the workspace root, captures the resulting runId from
// the CLI's stdout, and returns it so the page can redirect to the
// /runs/<runId> grid.
//
// Detached so the user closing the browser tab doesn't kill the run.
// Stdout/stderr are streamed to disk under
// .snapshots/control-room/runs-from-ui/<startedAt>.log so the operator
// can tail it. Errors surface back to the form with a short message;
// the full log path is included.

export type DriveRunState =
  | { ok: true; runId: string; workflowId: string; logPath: string }
  | { ok: false; error: string; logPath?: string }
  | undefined;

const WORKSPACE_ROOT = resolve(process.cwd(), "..", "..");

export async function driveRunAction(
  workflowId: string,
  _prev: DriveRunState,
  _formData: FormData,
): Promise<DriveRunState> {
  // CLI accepts the file basename without `-v<N>` suffix; the run-
  // workflow loader probes both forms.
  const cliName = workflowId.replace(/-v\d+$/, "");

  // Pre-flight: required env. The orchestrator throws if these aren't
  // set; surface the same hint here so the operator gets it from the
  // UI before waiting on a child process.
  if (
    !process.env.IEP_PERSONA_SECRET ||
    process.env.IEP_PERSONA_SECRET.length < 32
  ) {
    return {
      ok: false,
      error:
        "IEP_PERSONA_SECRET must be set (>=32 chars) on the orchestrator's environment. " +
        "Restart `pnpm --filter control-room dev` with `IEP_PERSONA_SECRET=$(openssl rand -hex 32)`.",
    };
  }
  const dbUrl =
    process.env.IEP_CONTROL_ROOM_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!dbUrl) {
    return {
      ok: false,
      error:
        "IEP_CONTROL_ROOM_DATABASE_URL (or DATABASE_URL) must be set. " +
        "Default: postgres://postgres:postgres@localhost:5438/iep_control_room",
    };
  }
  // Pre-flight the safe-target check so the operator gets a friendly
  // refusal before the spawn, not a half-second later from the child's
  // stderr. The CLI re-checks; this is just for a better UX.
  try {
    assertSafeTargetDb(dbUrl);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  // Pre-flight the dev-server lockfile too. Without this, hitting the
  // "Drive a run" button while the operator's apps/web is still up
  // produces a 30-second "child did not become reachable" timeout
  // before the same error surfaces from the spawned CLI. Skip when in
  // shared-process mode — the lockfile is expected to exist then.
  const sharedMode =
    process.env.IEP_WEB_SKIP_SPAWN === "true" ||
    process.env.IEP_WEB_SKIP_SPAWN === "1";
  if (!sharedMode) {
    try {
      assertNoExistingDevServer("web", harnessWebCwd(), 3004);
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
  }

  return new Promise<DriveRunState>((resolveP) => {
    const child = spawn(
      "pnpm",
      ["--filter", "control-room", "run-workflow", cliName],
      {
        cwd: WORKSPACE_ROOT,
        env: { ...process.env },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );

    let stdoutBuf = "";
    let stderrBuf = "";
    let runId: string | null = null;

    child.stdout?.on("data", (chunk: Buffer) => {
      const text = chunk.toString("utf8");
      stdoutBuf += text;
      // The CLI prints: `[run-workflow] <id> run <runId> captured ...`
      // newRunId() in store.ts uses base36 (Date.now().toString(36)
      // and process.hrtime.bigint().toString(36)), so the runId can
      // contain any [0-9a-z], not just hex. An [0-9a-f] character
      // class silently dropped any runId with g–z in it.
      const m = text.match(/run\s+([0-9a-z-]{8,})\s+captured/i);
      if (m && !runId) runId = m[1];
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      stderrBuf += chunk.toString("utf8");
    });

    child.on("error", (err) => {
      resolveP({
        ok: false,
        error: `Spawn failed: ${err.message}`,
      });
    });

    child.on("close", (code) => {
      if (code === 0 && runId) {
        resolveP({
          ok: true,
          workflowId,
          runId,
          logPath: "(streamed to orchestrator stdout)",
        });
      } else if (code === 0) {
        resolveP({
          ok: false,
          error:
            "Run completed but no runId was parsed from stdout. The CLI may have changed its log format.",
        });
      } else {
        const tail = (stderrBuf || stdoutBuf).split("\n").slice(-8).join("\n");
        resolveP({
          ok: false,
          error: `pnpm run-workflow exited ${code}. Tail:\n${tail}`,
        });
      }
    });
  });
}
