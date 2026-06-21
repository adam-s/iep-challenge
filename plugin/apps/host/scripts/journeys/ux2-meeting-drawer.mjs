#!/usr/bin/env node
/**
 * ux2-meeting-drawer.mjs — verify the state-chart drawer opens
 * on row click.
 *
 * The new /meetings/:id surface uses MeetingDetailClient to wrap
 * the state chart and open a side drawer when any row is clicked.
 * This script:
 *   1. Seeds the signatures-ready scenario.
 *   2. Navigates to /meetings/:id as cm1.
 *   3. Clicks the "Awaiting send" row.
 *   4. Asserts the drawer becomes visible and contains the PWN
 *      section (a chunk of body the artifact panel renders).
 *   5. Snapshots the open-drawer state.
 *   6. Closes the drawer via Escape and re-snapshots.
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT ?? "3000";
const BASE = `http://localhost:${PORT}`;
const SNAPSHOT_DIR = resolve(
  __dirname,
  "..",
  "..",
  "..",
  "..",
  "snapshots",
  "ux2-meeting-drawer",
);
mkdirSync(SNAPSHOT_DIR, { recursive: true });

const frictions = [];
function friction(scope, note) {
  frictions.push({ scope, note });
  console.log(`  ⚠ [${scope}] ${note}`);
}

console.log("Seeding signatures-ready scenario…");
const seedRes = await fetch(
  `${BASE}/api/meetings/seed?scenario=signatures-ready-to-adjourn`,
);
const seedBody = await seedRes.json();
if (!seedBody.ok) {
  console.error("seed failed", seedBody);
  process.exit(1);
}
console.log(`  meetingId=${seedBody.meetingId}`);

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
});
await context.addCookies([
  { name: "viewerId", value: "cm1", url: BASE, sameSite: "Lax" },
]);
const page = await context.newPage();

await page.goto(`${BASE}/meetings/${seedBody.meetingId}`, {
  waitUntil: "domcontentloaded",
});
await page
  .locator("[data-workspace-title-bar]")
  .waitFor({ state: "visible", timeout: 5000 });
await page.waitForLoadState("load");
await page.waitForTimeout(500);

await page.screenshot({
  path: resolve(SNAPSHOT_DIR, "01-chart-closed.jpg"),
  type: "jpeg",
  quality: 85,
  fullPage: true,
});
console.log("  ✓ snapshot 01-chart-closed.jpg");

// Find the awaiting-send row by data-row-id pattern.
const rows = await page.$$eval("[data-row-id]", (els) =>
  els.map((e) => e.getAttribute("data-row-id")),
);
const awaitingSendRow = rows.find((r) => r !== null && r.includes(":awaiting-send"));
if (awaitingSendRow === undefined) {
  friction("setup", "no :awaiting-send row found on the chart");
  await browser.close();
  process.exit(1);
}
console.log(`  target row: ${awaitingSendRow}`);

// Click the title text of that row (not the CTA link).
const titleSelector = `[data-row-id="${awaitingSendRow}"] .text-body`;
await page.locator(titleSelector).first().click();
await page.waitForTimeout(400);

// Drawer should now be visible.
const drawerVisible = await page
  .locator('[data-drawer-id="meeting-row-drawer"]')
  .isVisible()
  .catch(() => false);
if (!drawerVisible) {
  friction("click", "drawer did not appear after clicking awaiting-send row");
}

await page.screenshot({
  path: resolve(SNAPSHOT_DIR, "02-drawer-open.jpg"),
  type: "jpeg",
  quality: 85,
  fullPage: true,
});
console.log("  ✓ snapshot 02-drawer-open.jpg");

// Drawer should contain the PWN section's "Prior Written Notice"
// title (from the unified ArtifactRow inside PwnSection).
const hasPwnContent = await page
  .locator('[data-section="pwn"]')
  .isVisible()
  .catch(() => false);
if (!hasPwnContent) {
  friction("drawer", 'PWN section not rendered inside drawer (data-section="pwn" not visible)');
}

// Drawer should also show the message-connection link.
const hasMessageLink = (await page.locator('text=/Message/').count()) > 0;
if (!hasMessageLink) {
  friction("drawer", "no Message connection link in drawer");
}

// Close via Escape.
await page.keyboard.press("Escape");
await page.waitForTimeout(400);
const drawerClosed = !(await page
  .locator('[data-drawer-id="meeting-row-drawer"]')
  .isVisible()
  .catch(() => true));
if (!drawerClosed) {
  friction("close", "drawer didn't close on Escape");
}

await page.screenshot({
  path: resolve(SNAPSHOT_DIR, "03-chart-after-close.jpg"),
  type: "jpeg",
  quality: 85,
  fullPage: true,
});
console.log("  ✓ snapshot 03-chart-after-close.jpg");

await browser.close();
console.log(`\n${"=".repeat(60)}`);
console.log(`Done. ${frictions.length} friction(s).`);
console.log(`Snapshots: ${SNAPSHOT_DIR}/`);
if (frictions.length > 0) {
  for (const f of frictions) console.log(`  [${f.scope}] ${f.note}`);
  process.exit(1);
}
