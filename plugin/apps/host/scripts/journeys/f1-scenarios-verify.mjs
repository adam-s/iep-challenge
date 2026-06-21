#!/usr/bin/env node
/**
 * f1-scenarios-verify.mjs — F1 tranche verification walk.
 *
 * The F1 tranche adds `?scenario=<name>` dispatch to
 * /api/meetings/seed. This script walks the two non-default
 * scenarios and confirms the case manager sees the F3 staff CTAs
 * those fixtures are designed to exercise:
 *
 *   pwn-draft-awaiting-send       → cm sees "Send PWN →"
 *   signatures-ready-to-adjourn   → cm sees "Adjourn →"
 *
 * For each, fetch the seed endpoint with the scenario, then snapshot
 * /students/s1 as cm1 and grep for the expected CTAs.
 *
 * Snapshots land in plugin/snapshots/f1-scenarios-<mode>/.
 * Single MODE because scenario builders are deterministic — every
 * call produces the same shape.
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const MODE = process.env.MODE ?? "warm";
const PORT = process.env.PORT ?? "3000";
const BASE = `http://localhost:${PORT}`;
const SNAPSHOT_DIR = resolve(
  __dirname,
  "..",
  "..",
  "..",
  "..",
  "snapshots",
  `f1-scenarios-${MODE}`,
);
mkdirSync(SNAPSHOT_DIR, { recursive: true });

const SCENARIOS = [
  {
    name: "pwn-draft-awaiting-send",
    expectedCtas: ["Send PWN →"],
    forbiddenCtas: ["Adjourn →"],
  },
  {
    name: "signatures-ready-to-adjourn",
    expectedCtas: ["Send PWN →", "Adjourn →"],
    forbiddenCtas: [],
  },
];

const frictions = [];
function friction(scope, note) {
  frictions.push({ scope, note });
  console.log(`  ⚠ FRICTION [${scope}] ${note}`);
}

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
});
context.setDefaultNavigationTimeout(15000);
await context.addCookies([
  { name: "viewerId", value: "cm1", url: BASE, sameSite: "Lax" },
]);
const page = await context.newPage();

for (const sc of SCENARIOS) {
  console.log(`\n--- ${sc.name} ---`);
  const seedRes = await fetch(
    `${BASE}/api/meetings/seed?scenario=${sc.name}`,
  );
  const seedBody = await seedRes.json();
  console.log(`  /api/meetings/seed?scenario=${sc.name} → HTTP ${seedRes.status}`);
  if (!seedRes.ok || seedBody.ok !== true) {
    friction(sc.name, `seed failed: ${JSON.stringify(seedBody)}`);
    continue;
  }
  console.log(`  meetingId=${seedBody.meetingId}`);

  await page.goto(`${BASE}/students/${seedBody.studentId}`, {
    waitUntil: "domcontentloaded",
  });
  await page
    .locator("[data-workspace-title-bar]")
    .waitFor({ state: "visible", timeout: 5000 })
    .catch(() => friction(sc.name, "title bar didn't render"));
  await page.waitForLoadState("load");
  await page.waitForTimeout(500);
  const out = resolve(SNAPSHOT_DIR, `${sc.name}.jpg`);
  await page.screenshot({
    path: out,
    type: "jpeg",
    quality: 85,
    fullPage: true,
  });
  console.log(`  snapshot → ${out}`);

  const html = await page.content();
  for (const cta of sc.expectedCtas) {
    if (!html.includes(cta)) {
      friction(sc.name, `expected CTA "${cta}" not found in page`);
    } else {
      console.log(`  ✓ CTA present: "${cta}"`);
    }
  }
  for (const cta of sc.forbiddenCtas) {
    if (html.includes(cta)) {
      friction(sc.name, `forbidden CTA "${cta}" appeared (chart claiming an action this state shouldn't offer)`);
    }
  }
}

await browser.close();
console.log(`\n${"=".repeat(60)}`);
console.log(`Done. ${frictions.length} friction(s).`);
console.log(`Snapshots: ${SNAPSHOT_DIR}/`);
console.log("=".repeat(60));
if (frictions.length > 0) {
  for (const f of frictions) console.log(`  [${f.scope}] ${f.note}`);
  process.exit(1);
}
