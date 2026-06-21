#!/usr/bin/env node
/**
 * Single dev entry point. Spawns the right combination of processes for
 * either local-only development or cloud-relay testing.
 *
 *   pnpm dev            → local: relay (8787) + next (3030) + vite (5173) + electron
 *   pnpm dev --cloud    → cloud: next (3030) + electron pointing at wss://iep.volat.io
 *
 * The cloud mode is just Electron + Next; the relay + SPA come from
 * https://iep.volat.io (ECS Fargate behind ALB). See
 * `.claude/reference/aws-relay-ops.md` for the live stack.
 *
 * Under the hood this wraps `concurrently` with the right command set —
 * keeps colored prefixes, signal forwarding, and -k (kill-others-on-fail).
 */
import { spawn } from "node:child_process";

const cloud = process.argv.includes("--cloud");

const RELAY = "pnpm --filter @iep/relay dev";
const NEXT = "pnpm dev:next";
const VITE = "pnpm --filter @iep/web dev";
const PROTOCOL = "pnpm --filter @iep/protocol dev";
const WIDGETS = "pnpm --filter @iep/widgets dev";
// `env -u ELECTRON_RUN_AS_NODE` guards against environments (e.g. some
// agent harnesses) that set the flag — without it, `electron .` would
// run as Node and fail at `app.isPackaged`.
const ELECTRON_LOCAL =
  "wait-on tcp:3030 tcp:8787 tcp:5173 && " +
  "env -u ELECTRON_RUN_AS_NODE " +
  "IEP_WEB_URL=http://localhost:5173/m " +
  "electron .";
const ELECTRON_CLOUD =
  "wait-on tcp:3030 && " +
  "env -u ELECTRON_RUN_AS_NODE " +
  "IEP_RELAY_URL=wss://iep.volat.io " +
  "IEP_RELAY_PUBLIC_URL=wss://iep.volat.io " +
  "IEP_WEB_URL=https://iep.volat.io/m " +
  "electron .";

const procs = cloud
  ? [
      { name: "protocol", color: "gray", cmd: PROTOCOL },
      { name: "widgets", color: "cyan", cmd: WIDGETS },
      { name: "next", color: "blue", cmd: NEXT },
      { name: "electron", color: "magenta", cmd: ELECTRON_CLOUD },
    ]
  : [
      { name: "protocol", color: "gray", cmd: PROTOCOL },
      { name: "widgets", color: "cyan", cmd: WIDGETS },
      { name: "relay", color: "green", cmd: RELAY },
      { name: "next", color: "blue", cmd: NEXT },
      { name: "vite", color: "yellow", cmd: VITE },
      { name: "electron", color: "magenta", cmd: ELECTRON_LOCAL },
    ];

console.log(
  `\n[dev] mode: ${cloud ? "cloud (wss://iep.volat.io)" : "local (everything on localhost)"}`,
);
console.log(`[dev] spawning: ${procs.map((p) => p.name).join(", ")}\n`);

const args = [
  "-k",
  "-n",
  procs.map((p) => p.name).join(","),
  "-c",
  procs.map((p) => p.color).join(","),
  ...procs.map((p) => p.cmd),
];

const child = spawn("pnpm", ["exec", "concurrently", ...args], {
  stdio: "inherit",
  shell: false,
});

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => child.kill(sig));
}
