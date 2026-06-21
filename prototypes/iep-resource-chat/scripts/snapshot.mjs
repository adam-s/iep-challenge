#!/usr/bin/env node
/**
 * Visual snapshot tool for the IEP Resource Chat web app.
 *
 * Drives the running Next.js app with Playwright and captures each UI state at
 * three viewports — mobile (390), tablet (768), desktop (1280). Writes PNGs +
 * summary JSON + DOM probes + per-page console error log.
 *
 * States:
 *   - welcome              (default audience=teacher, jurisdiction=ALL)
 *   - audience-parent      (audience switched to parent)
 *   - jurisdiction-ny      (jurisdiction switched to NY)
 *   - all-filters          (audience=all, jurisdiction=ALL)
 *   - composer-typed       (a draft message in the composer, not sent)
 *
 * Usage:
 *   node scripts/snapshot.mjs [--label=round1] [--headless=false]
 *                             [--base=http://localhost:3000] [--no-server]
 *
 * By default the script will start `next dev` itself, wait for readiness,
 * run the snapshots, and shut it down. Pass `--no-server` if you already
 * have one running on `--base`.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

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
  args.label ?? `snap-${new Date().toISOString().replace(/[:.]/g, "-")}`;
const HEADLESS = args.headless !== "false";
const START_SERVER = args["no-server"] !== "true";
const BASE = (args.base ?? "http://localhost:3000").replace(/\/$/, "");
const OUT = resolve(REPO, ".snapshots", LABEL);
mkdirSync(OUT, { recursive: true });

const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1280, height: 900 },
];

// --- States --------------------------------------------------------------

const STATES = [
  {
    name: "welcome",
    async setup() {},
  },
  {
    name: "audience-parent",
    async setup(page) {
      await page.locator('select').nth(0).selectOption("parent");
      await page.waitForTimeout(150);
    },
  },
  {
    name: "jurisdiction-ny",
    async setup(page) {
      await page.locator('select').nth(1).selectOption("NY");
      await page.waitForTimeout(150);
    },
  },
  {
    name: "all-filters",
    async setup(page) {
      await page.locator('select').nth(0).selectOption("all");
      await page.locator('select').nth(1).selectOption("ALL");
      await page.waitForTimeout(150);
    },
  },
  {
    name: "composer-typed",
    async setup(page) {
      const composer = page.getByRole("textbox", { name: /message input/i });
      await composer.fill(
        "What does IDEA require for a 7th grader's IEP reading goals?",
      );
      await page.waitForTimeout(150);
    },
  },
];

// --- Server lifecycle ----------------------------------------------------

async function waitForServer(url, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { method: "GET" });
      if (res.ok || res.status === 404) return true;
    } catch {
      // not ready yet
    }
    await delay(500);
  }
  throw new Error(`Server at ${url} did not become ready in ${timeoutMs}ms`);
}

async function startDevServer() {
  const child = spawn("npm", ["run", "dev"], {
    cwd: REPO,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, BROWSER: "none" },
  });

  let stderrBuffer = "";
  child.stdout.on("data", () => {});
  child.stderr.on("data", (d) => {
    stderrBuffer += d.toString();
  });

  const earlyExit = new Promise((_, reject) => {
    child.once("exit", (code) => {
      reject(
        new Error(
          `next dev exited early (code=${code}):\n${stderrBuffer.slice(-2000)}`,
        ),
      );
    });
  });

  await Promise.race([waitForServer(BASE), earlyExit]);
  return child;
}

// --- Main ----------------------------------------------------------------

async function main() {
  console.log("\nIEP Resource Chat snapshot");
  console.log(`label:     ${LABEL}`);
  console.log(`base:      ${BASE}`);
  console.log(
    `viewports: ${VIEWPORTS.map((v) => `${v.name}=${v.width}×${v.height}`).join(", ")}`,
  );
  console.log(`output:    ${OUT}\n`);

  let playwright;
  try {
    playwright = await import("playwright");
  } catch {
    console.error(
      "playwright is not installed. Run:\n  npm install --save-dev playwright && npx playwright install chromium",
    );
    process.exit(1);
  }

  let server;
  if (START_SERVER) {
    process.stdout.write("  starting next dev ...");
    server = await startDevServer();
    console.log(" ready");
  } else {
    process.stdout.write("  waiting for server ...");
    await waitForServer(BASE);
    console.log(" ready");
  }

  const browser = await playwright.chromium.launch({ headless: HEADLESS });
  const results = [];

  try {
    for (const s of STATES) {
      process.stdout.write(`  ${s.name.padEnd(18)}`);
      for (const vp of VIEWPORTS) {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          deviceScaleFactor: 1,
        });
        const page = await context.newPage();

        const consoleErrors = [];
        page.on("console", (m) => {
          if (m.type() === "error") consoleErrors.push(m.text());
        });
        page.on("pageerror", (e) => consoleErrors.push(`pageerror: ${e.message}`));

        await page.goto(BASE, { waitUntil: "networkidle" });
        // Wait for the welcome heading so React has mounted.
        await page
          .getByRole("heading", { name: /IEP Resource Chat/i })
          .first()
          .waitFor({ timeout: 10_000 });

        await s.setup(page);
        await page.waitForTimeout(300);

        const foldPath = resolve(OUT, `${s.name}-${vp.name}-fold.png`);
        const fullPath = resolve(OUT, `${s.name}-${vp.name}-full.png`);
        await page.screenshot({ path: foldPath, fullPage: false });
        await page.screenshot({ path: fullPath, fullPage: true });

        const dom = await page.evaluate(() => {
          const composer = document.querySelector(
            'textarea[aria-label="Message input"]',
          );
          const headerHeight = document
            .querySelector("header")
            ?.getBoundingClientRect().height;
          const selects = Array.from(document.querySelectorAll("select")).map(
            (sel) => sel.value,
          );
          return {
            title: document.title,
            headerHeight,
            headerWrapped: (headerHeight ?? 0) > 80,
            audience: selects[0] ?? null,
            jurisdiction: selects[1] ?? null,
            composerValue:
              composer instanceof HTMLTextAreaElement ? composer.value : null,
            suggestionCount: document.querySelectorAll(
              ".aui-thread-welcome-suggestion",
            ).length,
            messageCount: document.querySelectorAll(
              '[data-slot="aui_assistant-message-root"], [data-slot="aui_user-message-root"]',
            ).length,
          };
        });

        results.push({
          state: s.name,
          viewport: vp.name,
          size: `${vp.width}x${vp.height}`,
          foldPath,
          fullPath,
          dom,
          consoleErrors,
        });

        await context.close();
      }
      console.log(" ✓");
    }
  } finally {
    await browser.close();
    if (server) {
      server.kill("SIGTERM");
      // Give next a moment to shut down cleanly.
      await delay(500);
    }
  }

  const summary = {
    label: LABEL,
    base: BASE,
    timestamp: new Date().toISOString(),
    viewports: VIEWPORTS,
    results,
  };
  writeFileSync(resolve(OUT, "summary.json"), JSON.stringify(summary, null, 2));
  console.log(`\nsummary: ${resolve(OUT, "summary.json")}`);

  // Quick table
  console.log(
    "\n  state              mobile hdr  tablet hdr  desktop hdr  errors",
  );
  for (const s of STATES) {
    const m = results.find(
      (r) => r.state === s.name && r.viewport === "mobile",
    );
    const t = results.find(
      (r) => r.state === s.name && r.viewport === "tablet",
    );
    const d = results.find(
      (r) => r.state === s.name && r.viewport === "desktop",
    );
    const errs =
      (m?.consoleErrors.length ?? 0) +
      (t?.consoleErrors.length ?? 0) +
      (d?.consoleErrors.length ?? 0);
    const fmt = (r) =>
      String(Math.round(r?.dom.headerHeight ?? 0)).padStart(4) + "px";
    console.log(
      `  ${s.name.padEnd(18)} ${fmt(m)}      ${fmt(t)}      ${fmt(d)}       ${errs}`,
    );
  }
  console.log("");
}

main().catch((err) => {
  console.error("snapshot failed:", err);
  process.exit(1);
});
