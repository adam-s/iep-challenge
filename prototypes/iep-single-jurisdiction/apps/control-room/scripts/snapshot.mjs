#!/usr/bin/env node
/**
 * Visual snapshot for the control-room dashboard itself.
 *
 * Walks: /, /workflows/<id> for every workflow JSON checked in, and
 * /runs/<runId> for every run on disk. Also drives the drawer-open
 * and modal-open states on one workflow detail page so the right-side
 * pattern is captured.
 *
 * Captures at MacBook Pro 14" logical resolution (1512×982).
 *
 * Usage:
 *   pnpm --filter control-room dev &              # ensure dashboard running on :4444
 *   node apps/control-room/scripts/snapshot.mjs
 *   node apps/control-room/scripts/snapshot.mjs --label=batch-N
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .filter((a) => a.startsWith("--"))
    .map((a) => {
      const [k, v] = a.replace(/^--/, "").split("=");
      return [k, v ?? "true"];
    }),
);
const LABEL = args.label ?? `snap-${new Date().toISOString().replace(/[:.]/g, "-")}`;
const BASE = (args.base ?? "http://localhost:4444").replace(/\/$/, "");
const OUT = resolve(ROOT, ".snapshots", "dashboard", LABEL);
mkdirSync(OUT, { recursive: true });

const VIEWPORT = { width: 1512, height: 982 };

function listWorkflows() {
  const dir = resolve(ROOT, "workflows");
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => {
      const raw = readFileSync(resolve(dir, f), "utf8");
      const parsed = JSON.parse(raw);
      return { id: parsed.id, file: f };
    })
    .filter((w) => typeof w.id === "string")
    .sort((a, b) => a.id.localeCompare(b.id));
}

function listRuns() {
  const root = resolve(ROOT, "..", "..", ".snapshots", "control-room", "runs");
  let workflows;
  try {
    workflows = readdirSync(root);
  } catch {
    return [];
  }
  const out = [];
  for (const wf of workflows) {
    const dir = resolve(root, wf);
    let runs;
    try {
      runs = readdirSync(dir);
    } catch {
      continue;
    }
    for (const runId of runs) {
      try {
        const stat = statSync(resolve(dir, runId));
        if (stat.isDirectory()) {
          out.push({ workflowId: wf, runId, mtimeMs: stat.mtimeMs });
        }
      } catch {
        // skip
      }
    }
  }
  return out;
}

// Cheap TCP probe of apps/web on its canonical dev port. Used to skip
// iframe-fidelity checks when the operator has apps/web stopped (we
// don't want the diff between "real regression" and "you killed your
// dev server" to be silently lost in chrome-error JPEGs).
async function isApsWebReachable() {
  const net = await import("node:net");
  return new Promise((res) => {
    const sock = new net.Socket();
    sock.setTimeout(800);
    sock.once("connect", () => {
      sock.destroy();
      res(true);
    });
    sock.once("timeout", () => {
      sock.destroy();
      res(false);
    });
    sock.once("error", () => res(false));
    sock.connect(3003, "127.0.0.1");
  });
}

// Group runs by workflow and order each group most-recent-first by
// directory mtime. Matches findPreviousRunId() in page.tsx so the
// diff capture (step 4a) targets the same baseline the dashboard's
// "compare with previous" button picks.
function groupRunsByWorkflow(runs) {
  const byWf = new Map();
  for (const r of runs) {
    const bucket = byWf.get(r.workflowId) ?? [];
    bucket.push(r);
    byWf.set(r.workflowId, bucket);
  }
  const out = new Map();
  for (const [wf, bucket] of byWf) {
    bucket.sort((a, b) => b.mtimeMs - a.mtimeMs);
    out.set(
      wf,
      bucket.map((r) => r.runId),
    );
  }
  return out;
}

async function captureRoute(browser, label, path) {
  const ctx = await browser.newContext({ viewport: VIEWPORT });
  const consoleErrors = [];
  let probe = null;
  let foldPath = null;
  let fullPath = null;
  let err = null;
  try {
    const page = await ctx.newPage();
    page.on("console", (m) => {
      if (m.type() === "error") consoleErrors.push(m.text());
    });
    page.on("pageerror", (e) => consoleErrors.push(`pageerror: ${e.message}`));
    const url = `${BASE}${path}`;
    await page.goto(url, { waitUntil: "networkidle", timeout: 20000 });
    await page.waitForTimeout(400);
    foldPath = resolve(OUT, `${label}-fold.jpg`);
    fullPath = resolve(OUT, `${label}-full.jpg`);
    await page.screenshot({ path: foldPath, fullPage: false, type: "jpeg", quality: 80 });
    await page.screenshot({ path: fullPath, fullPage: true, type: "jpeg", quality: 80 });
    probe = await page.evaluate(() => {
      const doc = document.documentElement;
      return {
        title: document.title,
        h1: document.querySelector("h1")?.textContent?.trim() ?? null,
        horizontalOverflow: doc.scrollWidth > doc.clientWidth + 1,
        overflowDelta: Math.max(0, doc.scrollWidth - doc.clientWidth),
      };
    });
  } catch (e) {
    err = e.message;
  } finally {
    await ctx.close();
  }
  return { label, path, consoleErrors, probe, foldPath, fullPath, error: err };
}

// Click one cell per persona row and assert the iframe lands on the
// persona's own URL — not whichever persona the browser cookie last
// pointed at. Regression guard for the cookie-leak bug where every
// drawer rendered the case_manager shell regardless of row clicked.
//
// Each persona is checked in a FRESH browser context to also exercise
// the no-cookie path: the auth-redirect endpoint must set iep_persona
// from the personaKind alone.
async function assertPersonaIframeFidelity(browser, workflowId) {
  // Each row's first reachable URL by persona. These mirror PERSONA_HOME
  // in PreviewGrid.tsx — what the persona's iframe should land on when
  // no prior `navigate` step has placed them anywhere else.
  const EXPECTED = {
    administrator: "/admin",
    case_manager: "/case-manager",
    teacher: "/teacher",
    guardian: "/parent",
    specialist: "/specialist",
    auditor: "/audit",
  };

  // apps/web on :3003 is what the iframe loads. If it's down, every
  // check would fail with chrome-error://chromewebdata/ noise. Probe
  // first; on unreachable, return a "skipped" result so the snapshot
  // doesn't claim a regression that's really an environment issue.
  const reachable = await isApsWebReachable();
  if (!reachable) {
    return { workflowId, skipped: true, reason: "apps/web on :3003 unreachable" };
  }

  const checks = [];
  let firstWorkflowErr = null;
  let cast = null;
  try {
    const probe = await browser.newContext({ viewport: VIEWPORT });
    const page = await probe.newPage();
    await page.goto(`${BASE}/workflows/${workflowId}`, {
      waitUntil: "networkidle",
      timeout: 20000,
    });
    // The workflow page renders one row per persona in `cast` — read
    // the row labels from the live DOM so the assertion stays in sync
    // when a workflow's cast changes.
    cast = await page.evaluate(() => {
      const cells = Array.from(
        document.querySelectorAll('[role="button"][aria-label^="open 0."]'),
      );
      const labels = new Set();
      for (const c of cells) {
        const m = c.getAttribute("aria-label")?.match(/^open 0\.(.+)$/);
        if (m) labels.add(m[1]);
      }
      return Array.from(labels);
    });
    await probe.close();
  } catch (e) {
    firstWorkflowErr = e.message;
  }
  if (firstWorkflowErr || !cast) {
    return { workflowId, error: firstWorkflowErr ?? "no cast", checks: [] };
  }

  for (const persona of cast) {
    const expected = EXPECTED[persona];
    const check = { persona, expected, observed: null, ok: false, error: null };
    if (!expected) {
      check.error = `no expected URL for persona ${persona}`;
      checks.push(check);
      continue;
    }
    const ctx = await browser.newContext({ viewport: VIEWPORT });
    try {
      const page = await ctx.newPage();
      await page.goto(`${BASE}/workflows/${workflowId}`, {
        waitUntil: "networkidle",
        timeout: 20000,
      });
      const cell = page
        .locator(`[role="button"][aria-label="open 0.${persona}"]`)
        .first();
      await cell.waitFor({ state: "visible", timeout: 5000 });
      await cell.click();
      const iframe = page.locator('div[role="dialog"] iframe').first();
      await iframe.waitFor({ state: "visible", timeout: 5000 });
      // The 302 from /api/session/persona resolves to the persona's
      // path; we want the post-redirect URL, not the initial src.
      // Locator.contentFrame() returns a FrameLocator (no .url());
      // ElementHandle.contentFrame() returns a Frame.
      const handle = await iframe.elementHandle();
      const frame = await handle.contentFrame();
      if (!frame) throw new Error("iframe has no contentFrame");
      await frame.waitForLoadState("domcontentloaded", { timeout: 10000 });
      const observed = frame.url();
      check.observed = observed;
      check.ok =
        observed.endsWith(expected) || observed.includes(`${expected}?`);
      if (!check.ok) {
        check.error = `expected URL to end with ${expected}, got ${observed}`;
      }
    } catch (e) {
      check.error = e.message;
    } finally {
      await ctx.close();
    }
    checks.push(check);
  }
  return { workflowId, checks };
}

async function captureWorkflowWithDrawer(browser, workflowId) {
  const label = `workflow-${workflowId}-drawer-open`;
  const ctx = await browser.newContext({ viewport: VIEWPORT });
  const consoleErrors = [];
  let err = null;
  let drawerPath = null;
  let modalPath = null;
  try {
    const page = await ctx.newPage();
    page.on("console", (m) => {
      if (m.type() === "error") consoleErrors.push(m.text());
    });
    page.on("pageerror", (e) => consoleErrors.push(`pageerror: ${e.message}`));
    await page.goto(`${BASE}/workflows/${workflowId}`, {
      waitUntil: "networkidle",
      timeout: 20000,
    });
    await page.waitForTimeout(400);

    // Click the first cell in the preview grid (the first non-corner,
    // non-header cell — the persona's row cell at step 0). It's a
    // <div role="button">.
    const firstCell = page.locator('[role="button"][aria-label^="open 0."]').first();
    await firstCell.waitFor({ state: "visible", timeout: 5000 });
    await firstCell.click();

    // vaul drawer animation takes ~350ms. Wait for it to settle by
    // anchoring on the drawer's title element + a generous timeout.
    // Without this the capture catches mid-transform and content
    // appears to bleed across the page.
    const drawerTitle = page.locator('div[role="dialog"]').first();
    await drawerTitle.waitFor({ state: "visible", timeout: 5000 });
    await page.waitForTimeout(900);
    drawerPath = resolve(OUT, `${label}.jpg`);
    await page.screenshot({ path: drawerPath, fullPage: false, type: "jpeg", quality: 80 });

    // Now click the "Open full preview" button to open the modal.
    const zoomButton = page.getByRole("button", { name: /open full preview/i });
    await zoomButton.waitFor({ state: "visible", timeout: 5000 });
    await zoomButton.click();
    await page.waitForTimeout(900);
    modalPath = resolve(OUT, `workflow-${workflowId}-modal-open.jpg`);
    await page.screenshot({ path: modalPath, fullPage: false, type: "jpeg", quality: 80 });
  } catch (e) {
    err = e.message;
  } finally {
    await ctx.close();
  }
  return { label, consoleErrors, drawerPath, modalPath, error: err };
}

async function main() {
  console.log(`base:      ${BASE}`);
  console.log(`viewport:  ${VIEWPORT.width}×${VIEWPORT.height}`);
  console.log(`label:     ${LABEL}`);
  console.log(`output:    ${OUT}`);
  console.log("");

  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ headless: true });
  const summary = { label: LABEL, base: BASE, captures: [], interactions: [] };
  let totalErrors = 0;

  try {
    // 1. Dashboard root.
    {
      const r = await captureRoute(browser, "index", "/");
      summary.captures.push(r);
      totalErrors += r.consoleErrors.length;
      printLine(r);
    }

    // 2. Per-workflow detail pages.
    const workflows = listWorkflows();
    for (const w of workflows) {
      const r = await captureRoute(
        browser,
        `workflow-${w.id}`,
        `/workflows/${w.id}`,
      );
      summary.captures.push(r);
      totalErrors += r.consoleErrors.length;
      printLine(r);
    }

    // 3. Drawer + modal interaction for EVERY workflow. Previously
    // only workflows[0] got this coverage, so a drawer-stack bug in
    // any other workflow's preview (different cast, different first
    // cell shape) would ship silently. Each interaction is its own
    // browser context so a failure in one doesn't poison the next.
    for (const w of workflows) {
      const interaction = await captureWorkflowWithDrawer(browser, w.id);
      summary.interactions.push(interaction);
      totalErrors += interaction.consoleErrors.length;
      const errFlag =
        interaction.consoleErrors.length > 0
          ? ` ⚠ ${interaction.consoleErrors.length} err`
          : "";
      const status = interaction.error ? `✗ ${interaction.error}` : "✓ drawer + modal";
      console.log(`  ${interaction.label.padEnd(48)} ${status}${errFlag}`);
    }

    // 3a. Persona-iframe fidelity: clicking a persona row must land
    // the iframe on that persona's URL, not on whichever persona the
    // browser cookie last pointed at. Regression guard.
    if (workflows.length > 0) {
      const fidelity = await assertPersonaIframeFidelity(
        browser,
        workflows[0].id,
      );
      summary.fidelity = fidelity;
      if (fidelity.skipped) {
        console.log(
          `  ${`persona-iframe-fidelity`.padEnd(48)} ⊘ skipped (${fidelity.reason})`,
        );
      } else if (fidelity.error) {
        totalErrors += 1;
        console.log(`  ${`persona-iframe-fidelity`.padEnd(48)} ✗ ${fidelity.error}`);
      } else {
        for (const c of fidelity.checks) {
          if (!c.ok) totalErrors += 1;
          const status = c.ok ? `✓ ${c.expected}` : `✗ ${c.error}`;
          console.log(
            `  ${`fidelity:${c.persona}`.padEnd(48)} ${status}`,
          );
        }
      }
    }

    // 4. Existing run detail pages.
    const runs = listRuns();
    for (const r of runs) {
      const cap = await captureRoute(
        browser,
        `run-${r.runId}`,
        `/runs/${r.runId}?wf=${encodeURIComponent(r.workflowId)}`,
      );
      summary.captures.push(cap);
      totalErrors += cap.consoleErrors.length;
      printLine(cap);
    }

    // 4a. Diff view: for each workflow with ≥2 runs on disk, capture
    // the most recent run with ?vs=<next-most-recent>. Catches
    // regressions in the diff feature (e.g., the DiffControls header,
    // the indigo Δ cell tint, the unchanged-vs-baseline drawer state)
    // that would otherwise only surface when someone manually navigated
    // to the diff URL.
    const runsByWorkflow = groupRunsByWorkflow(runs);
    for (const [workflowId, runIds] of runsByWorkflow) {
      if (runIds.length < 2) continue;
      // Most recent first, baseline second — matches what
      // findPreviousRunId in page.tsx picks by default.
      const [current, baseline] = runIds;
      const cap = await captureRoute(
        browser,
        `diff-${current}-vs-${baseline}`.slice(0, 80),
        `/runs/${current}?wf=${encodeURIComponent(workflowId)}&vs=${encodeURIComponent(baseline)}`,
      );
      summary.captures.push(cap);
      totalErrors += cap.consoleErrors.length;
      printLine(cap);
    }
  } finally {
    await browser.close();
  }

  writeFileSync(
    resolve(OUT, "summary.json"),
    JSON.stringify(summary, null, 2),
  );

  console.log("");
  console.log(`captures:  ${summary.captures.length}`);
  console.log(`errors:    ${totalErrors}`);
  console.log(`output:    ${OUT}`);

  process.exit(totalErrors > 0 ? 1 : 0);
}

function printLine(r) {
  const errFlag = r.consoleErrors.length > 0 ? ` ⚠ ${r.consoleErrors.length} err` : "";
  const overflowFlag = r.probe?.horizontalOverflow
    ? ` ⚠ overflow +${r.probe.overflowDelta}`
    : "";
  const status = r.error ? `✗ ${r.error}` : `✓ ${(r.probe?.h1 ?? "—").slice(0, 30)}`;
  console.log(`  ${r.label.padEnd(48)} ${status}${errFlag}${overflowFlag}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
