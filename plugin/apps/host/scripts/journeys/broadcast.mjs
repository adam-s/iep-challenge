#!/usr/bin/env node
/**
 * workflow-broadcast-journey.mjs — drive a broadcast creation
 * workflow end-to-end. Lands on /administrator/broadcasts/new as
 * the administrator persona (a1), fills the form, submits, and
 * captures the resulting thread reader.
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PHASE = process.env.PHASE ?? "workflow-broadcast-journey";
const PERSONA = process.env.PERSONA ?? "a1";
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

console.log("Step 1: broadcasts list");
await page.goto(`${BASE}/administrator/broadcasts`, {
  waitUntil: "networkidle",
});
await snap("00-list");

console.log("Step 2: new broadcast form");
await page.click('a:has-text("New broadcast")');
await page.waitForLoadState("networkidle");
await snap("01-form");

console.log("Step 3: fill + submit");
await page.fill(
  "textarea",
  "Reminder — Tuesday's IEP team meeting moved to 10am to accommodate Mr. Patel's evaluation conflict. Recording link unchanged.",
);
await page.click('button:has-text("Send broadcast")');
// router.push to /feed/[threadId]
await page.waitForURL(/\/feed\/th_/, { timeout: 10_000 });
await page.waitForLoadState("networkidle");
await snap("02-sent-thread-reader");

console.log("Step 4: back to broadcasts list to see it");
await page.goto(`${BASE}/administrator/broadcasts`, {
  waitUntil: "networkidle",
});
await snap("03-list-with-new");

console.log("Step 5: check it on /feed too");
await page.goto(`${BASE}/feed`, { waitUntil: "networkidle" });
await snap("04-feed-with-new");

await browser.close();
console.log("Done.");
