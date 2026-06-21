#!/usr/bin/env node
/**
 * snapshot.mjs — visual receipt for every iteration that ships UI.
 *
 * Boots (or reuses) the Next.js host, walks each declared route,
 * captures a JPEG, writes it to plugin/snapshots/<phase>/.
 *
 * Per CLAUDE.md "Snapshot is the receipt": HTTP 200 is not
 * verification — the captured image is. Open the JPEGs after running
 * and look at them.
 *
 * Usage:
 *   pnpm snapshot                       # default phase + port
 *   PHASE=phase-6 pnpm snapshot         # write to plugin/snapshots/phase-6/
 *   PORT=3001 pnpm snapshot             # against a non-default port
 *   ROUTES=/,/admin pnpm snapshot       # override the route list
 *
 * Adding a route: append to DEFAULT_ROUTES below. Each route needs a
 * stable filename for diff-on-commit.
 */
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const HOST_DIR = resolve(__dirname, "..");
const PHASE = process.env.PHASE ?? "phase-5";
const SNAPSHOT_DIR = resolve(HOST_DIR, "..", "..", "snapshots", PHASE);

const PORT = process.env.PORT ?? "3000";
const BASE = `http://localhost:${PORT}`;

/**
 * Default routes the host knows how to render today. As new phases
 * land, append entries — the filename prefix orders the gallery.
 */
const DEFAULT_ROUTES = [
  { name: "00-home", path: "/" },
  { name: "01-admin-index", path: "/admin" },
  { name: "02-admin-gates", path: "/admin/gates" },
  { name: "03-admin-audiences", path: "/admin/audiences" },
];

function parseRoutesEnv(raw) {
  return raw
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)
    .map((path, idx) => ({
      name: `${String(idx).padStart(2, "0")}-${path
        .replace(/^\//, "")
        .replace(/\//g, "-") || "home"}`,
      path,
    }));
}

const ROUTES = process.env.ROUTES
  ? parseRoutesEnv(process.env.ROUTES)
  : DEFAULT_ROUTES;

async function waitForServer(url, timeoutMs = 60_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`server at ${url} did not become ready within ${timeoutMs}ms`);
}

async function isPortInUse(port) {
  try {
    const res = await fetch(`http://localhost:${port}/`, {
      signal: AbortSignal.timeout(1500),
    });
    return res.ok || (res.status >= 200 && res.status < 600);
  } catch {
    return false;
  }
}

async function main() {
  mkdirSync(SNAPSHOT_DIR, { recursive: true });

  const reuseExisting = await isPortInUse(PORT);
  let devProc = null;

  if (!reuseExisting) {
    console.log(`Starting dev server on port ${PORT}...`);
    devProc = spawn("pnpm", ["dev"], {
      cwd: HOST_DIR,
      env: { ...process.env, PORT },
      stdio: "inherit",
    });
  } else {
    console.log(`Reusing existing server at ${BASE}`);
  }

  try {
    await waitForServer(BASE);
    console.log(`Server ready. Capturing into ${SNAPSHOT_DIR}`);

    const browser = await chromium.launch();
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    // Iter 7 (IEP product loop): support per-persona snapshots via
    // COOKIE env var. Form: `COOKIE=viewerId=cm1`. Multi-cookie
    // form: `COOKIE="viewerId=cm1; other=x"`. The dev persona
    // switcher reads `viewerId`; production auth would read a
    // signed cookie name configured elsewhere.
    const cookieEnv = process.env.COOKIE;
    if (cookieEnv) {
      const cookies = cookieEnv.split(";").map((c) => {
        const [name, ...rest] = c.trim().split("=");
        return {
          name: name ?? "",
          value: rest.join("="),
          url: BASE,
        };
      });
      await context.addCookies(cookies);
    }
    const page = await context.newPage();

    const results = [];
    for (const route of ROUTES) {
      const url = `${BASE}${route.path}`;
      const out = resolve(SNAPSHOT_DIR, `${route.name}.jpg`);
      console.log(`  ${url} → ${out}`);
      // Iter 38: realtime SSE keeps a connection open, so
      // networkidle never fires. Use domcontentloaded + a short
      // settle delay to give the page a chance to render its
      // server-fetched content + any deferred JS.
      const response = await page.goto(url, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(800);
      const status = response?.status() ?? 0;
      await page.screenshot({ path: out, type: "jpeg", quality: 85, fullPage: true });
      results.push({ name: route.name, path: route.path, status, out });
    }
    await browser.close();

    console.log("\nSnapshot capture complete:");
    for (const r of results) {
      const tag = r.status >= 200 && r.status < 400 ? "OK " : "BAD";
      console.log(`  ${tag} ${String(r.status)} ${r.path} → ${r.out}`);
    }
    const allOk = results.every((r) => r.status >= 200 && r.status < 400);
    if (!allOk) {
      console.error("\nOne or more routes returned a non-2xx status. Open the JPEGs to inspect.");
      process.exit(1);
    }
    console.log(`\nAll routes returned 2xx. Open the JPEGs to verify visually:\n  open ${SNAPSHOT_DIR}/`);
  } finally {
    if (devProc !== null) {
      devProc.kill();
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
