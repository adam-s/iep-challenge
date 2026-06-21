#!/usr/bin/env node
// One-off screenshot — boots a server, sets the persona cookie, navigates,
// captures a PNG. Used only by the regen pass; safe to delete.

import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const ARGS = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const stripped = a.replace(/^--/, "");
    const eq = stripped.indexOf("=");
    if (eq === -1) return [stripped, true];
    return [stripped.slice(0, eq), stripped.slice(eq + 1)];
  }),
);

const route = ARGS.route ?? "/";
const personaId = ARGS.persona;
const outPath = resolve(ARGS.out ?? `.snapshots/oneoff-${Date.now()}.png`);
await mkdir(resolve(outPath, ".."), { recursive: true });

// Prefer an already-running dev server (set --port=3000 to use it). If
// --port isn't provided, spawn one on 3009. Setting --noSpawn avoids the
// spawn entirely (use this when a different process owns the project dir;
// Next 16 refuses to start a second dev for the same root).
const port = Number(ARGS.port ?? 3009);
let server = null;
if (!ARGS.noSpawn && port === 3009) {
  server = spawn("npx", ["next", "dev", "--port", String(port)], {
    stdio: ["ignore", "pipe", "pipe"],
    env: process.env,
  });
  await new Promise((resolveReady, rejectReady) => {
    const timer = setTimeout(() => rejectReady(new Error("dev timeout")), 60_000);
    const check = (chunk) => {
      if (chunk.toString().includes("Ready in")) {
        clearTimeout(timer);
        resolveReady();
      }
    };
    server.stdout.on("data", check);
    server.stderr.on("data", check);
  });
  console.log(`dev ready on :${port}`);
} else {
  console.log(`using existing dev on :${port}`);
}

try {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  if (personaId) {
    await ctx.addCookies([
      {
        name: "iep_rg_persona",
        value: personaId,
        url: `http://localhost:${port}`,
      },
    ]);
  }
  const page = await ctx.newPage();
  const url = `http://localhost:${port}${route}`;
  // First request after `Ready in` can still error while Turbopack compiles
  // the route lazily. Retry a few times with backoff before giving up.
  let lastErr;
  for (let i = 0; i < 6; i++) {
    try {
      await page.goto(url, { waitUntil: "networkidle", timeout: 30_000 });
      lastErr = null;
      break;
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  if (lastErr) throw lastErr;

  // Optional interaction: --click="selector1" --click2="selector2" before screenshot.
  for (const key of ["click", "click2", "click3"]) {
    if (ARGS[key]) {
      try {
        await page.click(ARGS[key], { timeout: 5_000 });
        await page.waitForLoadState("networkidle", { timeout: 15_000 });
        await page.waitForTimeout(800);
      } catch (e) {
        console.log(`click "${ARGS[key]}" failed:`, e.message);
      }
    }
  }

  const buf = await page.screenshot({ fullPage: ARGS.viewport !== "true" });
  await writeFile(outPath, buf);
  console.log(`wrote ${outPath} (${buf.length} bytes)`);
  await browser.close();
} finally {
  if (server) server.kill();
}
