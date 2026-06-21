#!/usr/bin/env node
/**
 * workflow-reply-journey.mjs — open the Annie K. thread, type a
 * reply, send via ⌘Enter, screenshot the populated thread, then
 * reply once more via the Send button to capture the grouped-
 * messages render path.
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PHASE = process.env.PHASE ?? "workflow-reply-journey";
const PERSONA = process.env.PERSONA ?? "cm1";
const PORT = process.env.PORT ?? "3002";
const BASE = `http://localhost:${PORT}`;
const SNAPSHOT_DIR = resolve(
  __dirname,
  "..",
  "..",
  "..",
  "..",
  "snapshots",
  PHASE,
);
mkdirSync(SNAPSHOT_DIR, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
});
await context.addCookies([
  { name: "viewerId", value: PERSONA, url: BASE, sameSite: "Lax" },
]);
const page = await context.newPage();

async function snap(name) {
  const out = resolve(SNAPSHOT_DIR, `${name}.jpg`);
  await page.screenshot({
    path: out,
    type: "jpeg",
    quality: 85,
    fullPage: true,
  });
  console.log(`  → ${out}`);
}

// Find the Annie K. thread (not a broadcast).
console.log("Step 1: locating Annie K. thread on /feed");
await page.goto(`${BASE}/feed`, { waitUntil: "networkidle" });
const annieLink = page.locator('a:has-text("Annie K. — IEP meeting")').first();
const href = await annieLink.getAttribute("href");
console.log(`  Annie thread: ${href}`);
await annieLink.click();
await page.waitForLoadState("networkidle");
await snap("00-thread-empty-composer");

console.log("Step 2: typing first reply");
await page.fill(
  "textarea",
  "Tuesday 2pm works for me. I'll bring the new behavior data.",
);
await snap("01-typed");

console.log("Step 3: submit via Send button");
await page.click('button[type="submit"]:has-text("Send")');
// Wait for textarea to clear (composer resets on success).
await page.waitForFunction(
  () => document.querySelector("textarea")?.value === "",
  { timeout: 10_000 },
);
await page.waitForLoadState("networkidle");
await snap("02-after-first-reply");

console.log("Step 4: second reply (grouped with first because same author)");
await page.fill("textarea", "Also — should we invite the OT?");
await page.click('button[type="submit"]:has-text("Send")');
await page.waitForFunction(
  () => document.querySelector("textarea")?.value === "",
  { timeout: 10_000 },
);
await snap("03-after-second-reply");

await browser.close();
console.log("Done.");
