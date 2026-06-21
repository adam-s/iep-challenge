#!/usr/bin/env node
/**
 * Visual snapshot tool for the iep-assessment capture surface.
 *
 * Spins up `next dev` (unless --no-server), drives the page through several
 * states, and captures PNGs at three viewports (mobile / tablet / desktop)
 * plus DOM probes and console-error counts. Patterned on
 * prototypes/iep-resource-chat/scripts/snapshot-differentiate.mjs and
 * job-hunter/scripts/snapshot-extension.mjs.
 *
 * Usage:
 *   node scripts/snapshot-capture.mjs [--label=round1]
 *                                     [--headless=false]
 *                                     [--base=http://localhost:3002]
 *                                     [--no-server]
 *
 * Output:
 *   .snapshots/<label>/
 *     <state>-<viewport>.png
 *     summary.json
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
  args.label ??
  `capture-${new Date().toISOString().replace(/[:.]/g, "-")}`;
const HEADLESS = args.headless !== "false";
const START_SERVER = args["no-server"] !== "true";
const BASE = (args.base ?? "http://localhost:3002").replace(/\/$/, "");
const URL = `${BASE}/`;
const OUT = resolve(REPO, ".snapshots", LABEL);

mkdirSync(OUT, { recursive: true });

const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1280, height: 900 },
];

console.log(`\nsnapshot-capture`);
console.log(`label:    ${LABEL}`);
console.log(`headless: ${HEADLESS}`);
console.log(`server:   ${START_SERVER ? "managed" : "external"}`);
console.log(`base:     ${BASE}`);
console.log(`out:      ${OUT}\n`);

let serverProc = null;
async function ensureServer() {
  if (!START_SERVER) return;
  console.log("starting next dev …");
  // `detached: true` puts the child in its own process group so a single
  // -SIGTERM to the negative PID terminates npm AND its `next dev` grandchild.
  // Without this, killing npm orphans `next dev`, the port stays held, and
  // the next snapshot run fails with EADDRINUSE.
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
    // Kill the entire process group (negative PID), not just npm. This
    // catches `next dev` and Turbopack workers that npm forks.
    process.kill(-serverProc.pid, "SIGTERM");
  } catch {
    // Group might already be gone; fall back to direct kill.
    try {
      serverProc.kill("SIGTERM");
    } catch {
      /* nothing left to do */
    }
  }
}
// `exit` fires synchronously and can't await — register multiple signal
// handlers so the cleanup happens on Ctrl+C, kill, and unhandled errors.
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

// State drivers — each takes a Playwright page, leaves it in the named state.
const STATES = [
  {
    name: "01-initial",
    description: "Page loads with the first student selected by default.",
    drive: async (page) => {
      await page.goto(URL, { waitUntil: "networkidle" });
      await page.waitForSelector("aside h1");
    },
  },
  {
    name: "02-behavior-goal-selected",
    description:
      "Pick the student who has a behavior + interval goal so the ABC drawer trigger appears.",
    drive: async (page) => {
      await page.goto(URL, { waitUntil: "networkidle" });
      // C. Carter is the seeded student with both a duration and an interval goal.
      const cButton = page.getByRole("button", { name: /C\. Carter/ });
      if (await cButton.count()) await cButton.first().click();
      // Filter to interval to pull a behavior goal into the picker.
      const intervalCard = page.getByRole("button", {
        name: /Interval \(MTS \/ WI \/ PI\)/,
      });
      if (await intervalCard.count()) await intervalCard.first().click();
      await page.waitForTimeout(250);
    },
  },
  {
    name: "03-prompt-and-result",
    description:
      "Set a prompt level and start filling in a result so the request preview is non-null.",
    drive: async (page) => {
      await page.goto(URL, { waitUntil: "networkidle" });
      // Pick C. Carter
      const cButton = page.getByRole("button", { name: /C\. Carter/ });
      if (await cButton.count()) await cButton.first().click();
      await page.waitForTimeout(150);
      // Click the V (verbal) prompt button.
      const v = page.getByRole("button", { name: /V/, exact: false }).first();
      if (await v.count()) await v.click();
      await page.waitForTimeout(250);
    },
  },
];

// DOM probes — small queries captured per state for the summary JSON so a
// regression that only reorders a button or strips text shows up in diff.
//
// Selectors are scoped to the structural landmarks we care about:
//   - capture column = `aside`
//   - reference column = `[data-section="reference"]`
//   - inspector column = `[data-section="inspector"]`
// The page sets these data-section attributes so probes don't depend on
// arbitrary CSS-selector chains that match unrelated elements.
async function probe(page) {
  return await page.evaluate(() => {
    const text = (root, sel) =>
      Array.from((root ?? document).querySelectorAll(sel))
        .map((el) => el.textContent?.trim())
        .filter(Boolean);
    const aside = document.querySelector("aside");
    const reference = document.querySelector('[data-section="reference"]');
    const inspector = document.querySelector('[data-section="inspector"]');
    // Texas form cards are scoped to the picker section; titles are
    // `font-medium` divs inside each card button.
    const texasFormPicker = document.querySelector(
      '[data-section="texas-form-picker"]',
    );
    const texasFormCards = texasFormPicker
      ? Array.from(texasFormPicker.querySelectorAll("button"))
          .map((b) => b.textContent?.trim().split("\n")[0]?.trim())
          .filter(Boolean)
      : [];
    return {
      mainHeadings: text(aside, "h1, h2"),
      captureGoalCount: aside?.querySelectorAll("ul > li").length ?? 0,
      texasFormCards,
      inspectorHeaders: text(inspector, "header"),
      referenceHeaders: text(reference, "article header"),
      requestPreview:
        inspector?.querySelector("pre")?.textContent?.trim() ?? null,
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
    page.on("pageerror", (err) => consoleErrors.push(`pageerror: ${err.message}`));

    for (const state of STATES) {
      const startedAt = Date.now();
      try {
        await state.drive(page);
        const png = `${state.name}-${viewport.name}.png`;
        await page.screenshot({
          path: resolve(OUT, png),
          fullPage: false,
        });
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
          `  ${viewport.name.padEnd(7)} ${state.name.padEnd(28)} ${String(elapsed).padStart(4)}ms  console-errors=${consoleErrors.length}`,
        );
        consoleErrors.length = 0;
      } catch (e) {
        console.log(
          `  ${viewport.name.padEnd(7)} ${state.name.padEnd(28)} FAILED: ${e.message}`,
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
  console.log(`\nsummary: ${resolve(OUT, "summary.json")}\n`);

  stopServer();
}

main().catch((err) => {
  console.error(err);
  stopServer();
  process.exit(1);
});
