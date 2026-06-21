import { resolve } from "node:path";

// Single source of truth for control-room artifact paths. Everything we
// capture from a run — process stdout, persona JSON, screenshots — lives
// under `<workspaceRoot>/.snapshots/control-room/`. That's the repo-wide
// artifact root (already gitignored), kept off /tmp so the artifacts
// survive a reboot and are easy to inspect alongside the code.

export function workspaceRoot(): string {
  if (process.env.CONTROL_ROOM_WORKSPACE_ROOT) {
    return resolve(process.env.CONTROL_ROOM_WORKSPACE_ROOT);
  }
  // CLI and orchestrator processes run from apps/control-room/, so
  // climbing two levels reaches the workspace root.
  return resolve(process.cwd(), "..", "..");
}

export function artifactsRoot(): string {
  return resolve(workspaceRoot(), ".snapshots", "control-room");
}

export function processLogsDir(): string {
  return resolve(artifactsRoot(), "processes");
}

export function runsDir(): string {
  return resolve(artifactsRoot(), "runs");
}
