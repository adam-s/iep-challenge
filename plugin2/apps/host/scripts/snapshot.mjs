#!/usr/bin/env node
/**
 * snapshot.mjs — visual receipt for every iteration that ships UI.
 *
 * Boots (or reuses) the Next.js host, walks each declared route,
 * captures a JPEG, writes it to plugin2/snapshots/<phase>/.
 *
 * Per CLAUDE.md "Snapshot is the receipt": HTTP 200 is not
 * verification — the captured image is. Open the JPEGs after
 * running and look at them.
 *
 * Usage:
 *   pnpm snapshot                       # default phase + port
 *   PHASE=00-foundation pnpm snapshot   # write to .../snapshots/00-foundation/
 *   PORT=3100 pnpm snapshot             # against a non-default port
 *   ROUTES=/,/hello pnpm snapshot       # override the route list
 */
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const HOST_DIR = resolve(__dirname, "..");
const PHASE = process.env.PHASE ?? "00-foundation";

const SNAPSHOT_DIR = resolve(HOST_DIR, "..", "..", "snapshots", PHASE);

const PORT = process.env.PORT ?? "3100";
const BASE = `http://localhost:${PORT}`;

const DEFAULT_ROUTES = [
  { name: "00-matters-list", path: "/" },
  { name: "01-matter-shell", path: "/matters/demo-001" },
];

function parseRoutesEnv(raw) {
  return raw
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)
    .map((path, idx) => ({
      name: `${String(idx).padStart(2, "0")}-${
        path.replace(/^\//, "").replace(/\//g, "-") || "home"
      }`,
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
      
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(
    `server at ${url} did not become ready within ${timeoutMs}ms`,
  );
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

    const viewportW = Number(process.env.VIEWPORT_W ?? "1280");
    const viewportH = Number(process.env.VIEWPORT_H ?? "800");
    const browser = await chromium.launch();
    const context = await browser.newContext({
      viewport: { width: viewportW, height: viewportH },
    });

    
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
      const response = await page.goto(url, {
        waitUntil: "domcontentloaded",
      });
      await page.waitForTimeout(800);
      const status = response?.status() ?? 0;
      await page.screenshot({
        path: out,
        type: "jpeg",
        quality: 85,
        fullPage: true,
      });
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
      console.error(
        "\nOne or more routes returned a non-2xx status. Open the JPEGs to inspect.",
      );
      process.exit(1);
    }
    console.log(
      `\nAll routes returned 2xx. Open the JPEGs to verify visually:\n  open ${SNAPSHOT_DIR}/`,
    );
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
