#!/usr/bin/env node
/**
 * workflow-pwn-journey.mjs — drive a PWN authoring workflow end-to-
 * end as the cm1 persona. Captures the screen at each step so a
 * reviewer can see the full flow:
 *
 *   1. land on the meeting's PWN page (empty)
 *   2. fill the form
 *   3. click Draft PWN
 *   4. screenshot the populated PWN list with Send/Acknowledge buttons
 *   5. click Send
 *   6. screenshot the "sent" state
 *   7. click Acknowledge
 *   8. screenshot the "acknowledged" state
 *
 * Smoke-test for the entire pwnFlow lifecycle through the lifted UI.
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PHASE = process.env.PHASE ?? "workflow-pwn-journey";
const PERSONA = process.env.PERSONA ?? "cm1";
const PORT = process.env.PORT ?? "3002";
const BASE = `http://localhost:${PORT}`;
const MEETING_ID = process.env.MEETING_ID;
if (MEETING_ID === undefined) {
  console.error("MEETING_ID env var required");
  process.exit(1);
}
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
  {
    name: "viewerId",
    value: PERSONA,
    url: BASE,
    sameSite: "Lax",
  },
]);
const page = await context.newPage();

async function snap(name) {
  const out = resolve(SNAPSHOT_DIR, `${name}.jpg`);
  await page.screenshot({ path: out, type: "jpeg", quality: 85, fullPage: true });
  console.log(`  → ${out}`);
}

// 1. Land on the PWN page.
console.log("Step 1: landing on PWN page");
await page.goto(`${BASE}/meetings/${MEETING_ID}/pwn`, {
  waitUntil: "networkidle",
});
await snap("00-empty");

// 2. Fill the form.
console.log("Step 2: filling form");
const inputs = await page.$$("textarea");
if (inputs.length < 3) {
  throw new Error(`expected 3 textareas, found ${inputs.length}`);
}
await inputs[0].fill(
  "Proposing change of placement from co-taught classroom to resource room for 50% of the school day.",
);
await inputs[1].fill(
  "Reading progress monitoring (3-month data) shows the student is not making expected progress in the co-taught setting. The resource room offers smaller groups + targeted intervention.",
);
await inputs[2].fill(
  "Continuing the current placement (rejected — data shows insufficient progress). Full-time resource room (rejected — student benefits from peer modeling in co-taught for math).",
);
await snap("01-filled");

// 3. Click Draft PWN — wait for the new row's "Draft" badge.
console.log("Step 3: drafting");
await page.click('button:has-text("Draft PWN")');
await page.waitForSelector('li span:has-text("Draft")', { timeout: 10_000 });
await snap("02-drafted");

// 4. Click row-level Send — wait for the "Sent" badge.
console.log("Step 4: sending");
await page.click('li button:has-text("Send")');
await page.waitForSelector('li span:has-text("Sent")', { timeout: 10_000 });
await snap("03-sent");

// 5. Click row-level Acknowledge — wait for the "Acknowledged" badge.
console.log("Step 5: acknowledging");
await page.click('li button:has-text("Acknowledge")');
await page.waitForSelector('li span:has-text("Acknowledged")', {
  timeout: 10_000,
});
await snap("04-acknowledged");

// 6. Navigate to audit trail to confirm the events landed.
console.log("Step 6: audit trail");
await page.goto(`${BASE}/meetings/${MEETING_ID}/audit`, {
  waitUntil: "networkidle",
});
await snap("05-audit");

await browser.close();
console.log("Done.");
