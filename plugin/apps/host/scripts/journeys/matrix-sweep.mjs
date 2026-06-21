#!/usr/bin/env node
/**
 * matrix-sweep.mjs — fixture × persona sweep.
 *
 * After F2/F3/F1/S1/S7/S10/S8/Q-chart-quality landed, the chart
 * has substantially more capability than the original journey
 * scripts covered. This script walks every named scenario × every
 * persona kind that plausibly views it, snapshots, and reports
 * frictions discovered along the way.
 *
 * Each fixture row in `MATRIX` declares the personas whose view
 * we care about for THAT shape. cm (case_manager) is always
 * included; family / admin / sped vary by relevance.
 *
 * Snapshots: plugin/snapshots/matrix-sweep/<scenario>/<persona>.jpg
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT ?? "3000";
const BASE = `http://localhost:${PORT}`;
const SNAPSHOT_ROOT = resolve(
  __dirname,
  "..",
  "..",
  "..",
  "..",
  "snapshots",
  "matrix-sweep",
);
mkdirSync(SNAPSHOT_ROOT, { recursive: true });

const PERSONAS = {
  cm: { id: "cm1", label: "cm" },
  fam: { id: "fam1", label: "fam" },
  admin: { id: "adm1", label: "admin" },
  sped: { id: "set1", label: "sped" },
};

const MATRIX = [
  { scenario: "meeting-proposed-no-notice", personas: ["cm", "admin"] },
  { scenario: "notice-sent-awaiting-convene", personas: ["cm", "fam", "admin"] },
  { scenario: "pwn-draft-awaiting-send", personas: ["cm", "fam"] },
  { scenario: "signatures-ready-to-adjourn", personas: ["cm", "fam", "admin", "sped"] },
  { scenario: "signature-disagree-parent", personas: ["cm", "fam", "admin"] },
  { scenario: "recess-pending", personas: ["cm", "fam", "admin"] },
  { scenario: "annual-review-approaching", personas: ["cm", "fam"] },
  { scenario: "default", personas: ["cm", "fam", "admin"] },
];

const frictions = [];
function friction(scope, note) {
  frictions.push({ scope, note });
  console.log(`  ⚠ [${scope}] ${note}`);
}

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
});
context.setDefaultNavigationTimeout(15000);

async function setPersona(id) {
  await context.clearCookies();
  await context.addCookies([
    { name: "viewerId", value: id, url: BASE, sameSite: "Lax" },
  ]);
}

const page = await context.newPage();

for (const row of MATRIX) {
  console.log(`\n=== scenario=${row.scenario} ===`);
  const seedRes = await fetch(
    `${BASE}/api/meetings/seed?scenario=${row.scenario}`,
  );
  if (!seedRes.ok) {
    friction(row.scenario, `seed failed HTTP ${seedRes.status}`);
    continue;
  }
  const seedBody = await seedRes.json();
  const studentId =
    typeof seedBody.studentId === "string" ? seedBody.studentId : "s1";

  const scenarioDir = resolve(SNAPSHOT_ROOT, row.scenario);
  mkdirSync(scenarioDir, { recursive: true });

  for (const pkey of row.personas) {
    const persona = PERSONAS[pkey];
    if (!persona) continue;
    await setPersona(persona.id);
    const response = await page.goto(`${BASE}/students/${studentId}`, {
      waitUntil: "domcontentloaded",
    });
    const status = response?.status() ?? 0;
    if (status !== 200) {
      friction(
        `${row.scenario}/${persona.label}`,
        `HTTP ${status} on /students/${studentId}`,
      );
      continue;
    }
    await page
      .locator("[data-workspace-title-bar]")
      .waitFor({ state: "visible", timeout: 5000 })
      .catch(() =>
        friction(`${row.scenario}/${persona.label}`, "title bar missing"),
      );
    await page.waitForLoadState("load");
    await page.waitForTimeout(400);
    const out = resolve(scenarioDir, `${persona.label}.jpg`);
    await page.screenshot({
      path: out,
      type: "jpeg",
      quality: 85,
      fullPage: true,
    });

    // Structural checks: every active leaf row should NOT say
    // "NOW" if the viewer is also marked as the actor on that row
    // without a CTA. "You · NOW" with no Sign/Acknowledge/Decide
    // link is exactly the awareness-without-action gap.
    const orphans = await page.$$eval(
      "[data-timeline-row][data-status='active']",
      (rows) =>
        rows
          .map((r) => {
            const indent = Number(r.getAttribute("data-indent") ?? "0");
            const title =
              r.querySelector(".text-body")?.textContent?.trim() ??
              "(no title)";
            const meta =
              r.querySelector(".text-muted")?.textContent?.trim() ?? "";
            const isYouRow = meta.startsWith("You · ") || meta === "You";
            const hasCta = r.querySelector('a[href*="/compliance"]') !== null;
            return { indent, title, meta, isYouRow, hasCta };
          })
          .filter((x) => x.indent >= 1 && x.isYouRow && !x.hasCta),
    );
    for (const o of orphans) {
      friction(
        `${row.scenario}/${persona.label}`,
        `"You" row "${o.title}" has no CTA. meta="${o.meta}"`,
      );
    }
    console.log(
      `  ${persona.label}: snapshot + ${orphans.length === 0 ? "0 frictions" : `${orphans.length} friction(s)`}`,
    );
  }
}

await browser.close();
console.log(`\n${"=".repeat(60)}`);
console.log(`Done. ${frictions.length} friction(s) collected.`);
console.log(`Snapshots: ${SNAPSHOT_ROOT}/`);
console.log("=".repeat(60));
const logPath = resolve(SNAPSHOT_ROOT, "frictions.txt");
writeFileSync(
  logPath,
  frictions.length === 0
    ? "(no frictions)\n"
    : frictions.map((f) => `[${f.scope}] ${f.note}`).join("\n") + "\n",
);
console.log(`Friction log: ${logPath}`);
if (frictions.length > 0) process.exit(1);
