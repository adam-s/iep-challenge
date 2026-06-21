#!/usr/bin/env node
/**
 * Click-trace tool. Drives a deterministic click sequence through the
 * capture surface and captures every browser console message (DEBUG()
 * lines included) so we can see whether each click reaches the reducer
 * and whether the Inspector / Reference columns re-render.
 *
 * Each captured line is tagged with the step that produced it ("after
 * clicking C. Carter" / "after picking Frequency" / ...) so the trace
 * reads like a transcript.
 *
 * Patterned on snapshot-capture.mjs and rubiks-cube-mcp-2/scripts/snapshot.mjs.
 *
 * Usage:
 *   node scripts/click-trace.mjs [--label=trace1]
 *                                [--headless=false]
 *                                [--base=http://localhost:3002]
 *                                [--no-server]
 *
 * Output:
 *   .snapshots/<label>/
 *     console.log     plain-text trace, tagged per step
 *     trace.json      same data structured (one record per console line)
 *     summary.json    per-step click outcome + log counts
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
  args.label ?? `trace-${new Date().toISOString().replace(/[:.]/g, "-")}`;
const HEADLESS = args.headless !== "false";
const START_SERVER = args["no-server"] !== "true";
const BASE = (args.base ?? "http://localhost:3002").replace(/\/$/, "");
const OUT = resolve(REPO, ".snapshots", LABEL);

mkdirSync(OUT, { recursive: true });

console.log(`\nclick-trace`);
console.log(`label:    ${LABEL}`);
console.log(`headless: ${HEADLESS}`);
console.log(`server:   ${START_SERVER ? "managed" : "external"}`);
console.log(`base:     ${BASE}`);
console.log(`out:      ${OUT}\n`);

// --- managed dev server (mirrors snapshot-capture.mjs) ---
let serverProc = null;
async function ensureServer() {
  if (!START_SERVER) return;
  console.log("starting next dev …");
  serverProc = spawn("npm", ["run", "dev"], {
    cwd: REPO,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, FORCE_COLOR: "0", DEBUG_LOGGING: "true" },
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
      /* nothing to do */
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

// --- click steps ---
//
// Each step: a label + a function that performs one user action. The runner
// stamps every console line with the *previous* step's label so the trace
// reads "click X → these lines fired".
const STEPS = [
  {
    name: "01-load",
    description: "Initial load — first student auto-picked.",
    drive: async (page) => {
      await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
      await page.waitForSelector("aside h1");
    },
  },
  {
    name: "02-pick-student-C",
    description: "Click C. Carter (has trial-by-trial + interval goals).",
    drive: async (page) => {
      const btn = page.getByRole("button", { name: /C\. Carter/ });
      await btn.first().click();
      await page.waitForTimeout(300);
    },
  },
  {
    name: "03-filter-frequency",
    description: "Click Frequency Texas-form filter.",
    drive: async (page) => {
      const btn = page.getByRole("button", { name: /Frequency/ });
      await btn.first().click();
      await page.waitForTimeout(300);
    },
  },
  {
    name: "04-filter-trial",
    description: "Click Trial-by-Trial Texas-form filter.",
    drive: async (page) => {
      const btn = page.getByRole("button", { name: /Trial-by-Trial/ });
      await btn.first().click();
      await page.waitForTimeout(300);
    },
  },
  {
    name: "05-prompt-verbal",
    description: "Click V (verbal) prompt-level tile.",
    drive: async (page) => {
      // Prompt picker buttons render the single letter + a label below.
      // Match by exact aria-label or visible letter.
      const v = page
        .locator('[data-section="capture"]')
        .getByRole("button", { name: "V Verbal" });
      if (await v.count()) {
        await v.first().click();
      } else {
        // Fallback: the prompt-level picker section.
        const fallback = page.locator("button", { hasText: /^V$/ });
        await fallback.first().click();
      }
      await page.waitForTimeout(300);
    },
  },
  {
    name: "06-prompt-independent",
    description: "Click I (independent) prompt-level tile.",
    drive: async (page) => {
      const i = page
        .locator('[data-section="capture"]')
        .getByRole("button", { name: "I Independent" });
      if (await i.count()) {
        await i.first().click();
      } else {
        const fallback = page.locator("button", { hasText: /^I$/ });
        await fallback.first().click();
      }
      await page.waitForTimeout(300);
    },
  },
];

// --- snapshot of view-relevant DOM at the end of each step ---
async function probe(page) {
  return await page.evaluate(() => {
    const inspector = document.querySelector('[data-section="inspector"]');
    const reference = document.querySelector('[data-section="reference"]');
    const aside = document.querySelector('[data-section="capture"]');
    const text = (el) => el?.textContent?.trim().replace(/\s+/g, " ") ?? null;
    const requestPre = inspector?.querySelector("pre");
    const referenceActive = Array.from(
      reference?.querySelectorAll("li.border-primary, li.border-l-primary") ??
        [],
    )
      .map((el) => el.textContent?.trim().split("\n")[0]?.trim())
      .filter(Boolean);
    return {
      requestPreview: text(requestPre),
      referenceActiveRows: referenceActive,
      captureSelectedStudent: text(
        aside?.querySelector("button[aria-pressed='true']") ?? null,
      ),
    };
  });
}

async function main() {
  await ensureServer();

  const browser = await chromium.launch({ headless: HEADLESS });
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await ctx.newPage();

  // Capture EVERY console message + page errors. Each message is tagged
  // with the most-recent step name so the trace reads chronologically.
  let currentStep = "00-pre-step";
  const trace = []; // { step, type, text, ts }
  page.on("console", (msg) => {
    trace.push({
      step: currentStep,
      type: msg.type(),
      text: msg.text(),
      ts: new Date().toISOString(),
    });
  });
  page.on("pageerror", (err) => {
    trace.push({
      step: currentStep,
      type: "pageerror",
      text: err.message,
      ts: new Date().toISOString(),
    });
  });

  const summary = {
    label: LABEL,
    timestamp: new Date().toISOString(),
    base: BASE,
    steps: [],
  };

  for (const step of STEPS) {
    currentStep = step.name;
    const startedAt = Date.now();
    const before = trace.length;
    try {
      await step.drive(page);
      const probes = await probe(page);
      const png = `${step.name}.png`;
      await page.screenshot({ path: resolve(OUT, png), fullPage: false });
      const newLines = trace.length - before;
      const elapsed = Date.now() - startedAt;
      summary.steps.push({
        step: step.name,
        description: step.description,
        elapsedMs: elapsed,
        consoleLineCount: newLines,
        probes,
        png,
      });
      console.log(
        `  ${step.name.padEnd(28)} ${String(elapsed).padStart(4)}ms  console-lines=${newLines}`,
      );
    } catch (e) {
      summary.steps.push({
        step: step.name,
        description: step.description,
        error: e.message,
      });
      console.log(`  ${step.name.padEnd(28)} FAILED: ${e.message}`);
    }
  }

  await ctx.close();
  await browser.close();

  // --- write artifacts ---

  writeFileSync(resolve(OUT, "summary.json"), JSON.stringify(summary, null, 2));
  writeFileSync(resolve(OUT, "trace.json"), JSON.stringify(trace, null, 2));

  // Plain-text trace, grouped by step. Filter noise by default — keep only
  // lines that look like our DEBUG output, plus errors. Pass --all to keep
  // everything.
  const KEEP_ALL = args.all === "true";
  const isInteresting = (t) =>
    KEEP_ALL ||
    /^\[\d{4}-\d{2}-\d{2}T.*?\] \[DEBUG\]/.test(t) ||
    /pageerror|Warning|Error/i.test(t);

  const lines = [];
  let lastStep = null;
  for (const entry of trace) {
    if (!isInteresting(entry.text)) continue;
    if (entry.step !== lastStep) {
      lines.push("");
      lines.push(`=== ${entry.step} ===`);
      lastStep = entry.step;
    }
    lines.push(`  ${entry.type.padEnd(7)} ${entry.text}`);
  }
  writeFileSync(resolve(OUT, "console.log"), lines.join("\n") + "\n");

  console.log(`\nartifacts:`);
  console.log(`  ${resolve(OUT, "console.log")}`);
  console.log(`  ${resolve(OUT, "trace.json")}`);
  console.log(`  ${resolve(OUT, "summary.json")}`);
  console.log("");

  stopServer();
}

main().catch((err) => {
  console.error(err);
  stopServer();
  process.exit(1);
});
