#!/usr/bin/env node
/**
 * Visual snapshot tool for the iep-assessment dashboard surface.
 *
 * Drives /students, /students/[id], /students/new across three viewports
 * and writes screenshots + DOM probes + console-error counts to
 * .snapshots/<label>/. Patterned on snapshot-capture.mjs.
 *
 * Usage:
 *   node scripts/snapshot-dashboard.mjs [--label=round1]
 *                                       [--headless=false]
 *                                       [--base=http://localhost:3002]
 *                                       [--no-server]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(__dirname, "..");

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .filter((a) => a.startsWith("--"))
    .map((a) => {
      const [k, v] = a.replace(/^--/, "").split("=");
      return [k, v ?? "true"];
    }),
);

const LABEL =
  args.label ?? `dashboard-${new Date().toISOString().replace(/[:.]/g, "-")}`;
const HEADLESS = args.headless !== "false";
const START_SERVER = args["no-server"] !== "true";
const BASE = (args.base ?? "http://localhost:3002").replace(/\/$/, "");
const OUT = resolve(REPO, ".snapshots", LABEL);

mkdirSync(OUT, { recursive: true });

const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1280, height: 900 },
];

console.log(`\nsnapshot-dashboard`);
console.log(`label:    ${LABEL}`);
console.log(`headless: ${HEADLESS}`);
console.log(`server:   ${START_SERVER ? "managed" : "external"}`);
console.log(`base:     ${BASE}`);
console.log(`out:      ${OUT}\n`);

let serverProc = null;
async function ensureServer() {
  if (!START_SERVER) return;
  console.log("starting next dev …");
  serverProc = spawn("npm", ["run", "dev"], {
    cwd: REPO,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, FORCE_COLOR: "0" },
    detached: true,
  });
  serverProc.stdout?.on("data", (chunk) => {
    const text = String(chunk);
    if (/Ready in|error|Error|Compil/.test(text)) {
      process.stdout.write(`  [dev] ${text}`);
    }
  });
  serverProc.stderr?.on("data", (chunk) =>
    process.stderr.write(`  [dev:err] ${chunk}`),
  );
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE}/api/students`);
      if (res.ok) {
        console.log("dev server ready\n");
        return;
      }
    } catch {
      /* not yet */
    }
    await delay(500);
  }
  throw new Error(`dev server did not become ready at ${BASE}`);
}

function stopServer() {
  if (!serverProc || serverProc.killed || serverProc.exitCode !== null) return;
  try {
    process.kill(-serverProc.pid, "SIGTERM");
  } catch {
    try {
      serverProc.kill("SIGTERM");
    } catch {
      /* gone */
    }
  }
}
process.on("exit", stopServer);
process.on("SIGINT", () => {
  stopServer();
  process.exit(130);
});
process.on("SIGTERM", () => {
  stopServer();
  process.exit(143);
});
process.on("uncaughtException", (err) => {
  console.error(err);
  stopServer();
  process.exit(1);
});

const STATES = [
  {
    name: "01-caseload",
    description: "Caseload landing — table + metric tiles.",
    drive: async (page) => {
      await page.goto(`${BASE}/students`, { waitUntil: "networkidle" });
      await page.waitForSelector("h2");
    },
  },
  {
    name: "02-student-detail",
    description: "Click first row → student detail.",
    drive: async (page) => {
      await page.goto(`${BASE}/students`, { waitUntil: "networkidle" });
      const link = page
        .locator('a[href^="/students/"]')
        .filter({ hasNotText: "Caseload" })
        .first();
      await link.click();
      await page.waitForLoadState("networkidle");
      await page.waitForSelector("h1, h2");
    },
  },
  {
    name: "03-new-student",
    description: "Create-student form (empty).",
    drive: async (page) => {
      await page.goto(`${BASE}/students/new`, { waitUntil: "networkidle" });
      await page.waitForSelector("form");
    },
  },
];

async function probe(page) {
  return await page.evaluate(() => {
    const text = (root, sel) =>
      Array.from((root ?? document).querySelectorAll(sel))
        .map((el) => el.textContent?.trim())
        .filter(Boolean);
    return {
      url: location.pathname,
      headings: text(document, "h1, h2, h3"),
      tableRows: document.querySelectorAll("table tbody tr").length,
      sidebarLinks: text(document, '[data-slot="sidebar"] a, nav a').slice(0, 8),
      tabsTriggers: text(document, '[role="tab"]'),
    };
  });
}

async function main() {
  await ensureServer();
  const browser = await chromium.launch({ headless: HEADLESS });
  const summary = {
    label: LABEL,
    timestamp: new Date().toISOString(),
    base: BASE,
    states: [],
  };

  for (const viewport of VIEWPORTS) {
    const ctx = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
    });
    const page = await ctx.newPage();
    const consoleErrors = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) =>
      consoleErrors.push(`pageerror: ${err.message}`),
    );

    for (const state of STATES) {
      const startedAt = Date.now();
      try {
        await state.drive(page);
        const png = `${state.name}-${viewport.name}.png`;
        await page.screenshot({ path: resolve(OUT, png), fullPage: false });
        const probes = await probe(page);
        const elapsed = Date.now() - startedAt;
        summary.states.push({
          state: state.name,
          viewport: viewport.name,
          elapsedMs: elapsed,
          consoleErrorCount: consoleErrors.length,
          probes,
          png,
        });
        console.log(
          `  ${viewport.name.padEnd(7)} ${state.name.padEnd(20)} ${String(elapsed).padStart(4)}ms  console-errors=${consoleErrors.length}`,
        );
        consoleErrors.length = 0;
      } catch (e) {
        console.log(
          `  ${viewport.name.padEnd(7)} ${state.name.padEnd(20)} FAILED: ${e.message}`,
        );
        summary.states.push({
          state: state.name,
          viewport: viewport.name,
          error: e.message,
          consoleErrorCount: consoleErrors.length,
        });
      }
    }
    await ctx.close();
  }

  await browser.close();
  writeFileSync(resolve(OUT, "summary.json"), JSON.stringify(summary, null, 2));
  console.log(`\nsummary written: ${resolve(OUT, "summary.json")}`);
  stopServer();
}

main().catch((err) => {
  console.error(err);
  stopServer();
  process.exit(1);
});
