#!/usr/bin/env node
/**
 * f2-person360-allpersonas.mjs — F2 tranche cold/warm walk.
 *
 * The thesis of F2: the state chart on `/students/:id` is the
 * starting point for every persona. Each persona should land on
 * the chart and know what they need to do — without clicking
 * further.
 *
 * This script walks 9 personas (every directory kind) across two
 * representative student records:
 *
 *   s1 Annie Kowalski — `in_meeting` (safeguards presented, two
 *                       consents — one granted, one pending,
 *                       three decisions recorded, no signatures
 *                       yet)
 *   s2 Marco Reyes   — `adjourned_recording` (PWN auto-drafted +
 *                       sent, parent signed, LEA rep + sped
 *                       teacher awaiting)
 *
 * Personas walked:
 *   cm1   case manager       — Casey Liu
 *   set1  special-ed teacher — Sara Martinez
 *   get1  gen-ed teacher     — Tia Lee
 *   rsp1  related-service    — (Annie has no rsp; expect "Not your")
 *   fam1  family / parent    — Pat Rivera
 *   stu1  student            — Annie (own record on s1; not on s2)
 *   adm1  administrator      — Avery Singh
 *   eva1  evaluator          — (no relationship; expect "Not your")
 *   aud1  auditor            — universal read
 *
 * For each persona × student combo we capture a JPEG and run a
 * structural friction check:
 *
 *   1. Did the page even render the workspace title bar?
 *   2. Did the state chart render at all (data-meeting-state-timeline)?
 *   3. For every active row (data-status=active), is there a
 *      `[href][data-cta]` or the row is genuinely view-only?
 *      "Active" without a clickable CTA is the awareness-without-
 *      action gap that F2 is built to close.
 *   4. Are there hidden cross-persona references the viewer
 *      shouldn't see? (e.g., a parent seeing a staff-only "Send
 *      PWN" affordance — that would be a leakage friction.)
 *
 * Snapshots land in plugin/snapshots/f2-person360-<mode>/.
 * Frictions print to stdout AND go to a friction-log file the
 * caller can copy into journey-f2-frictions.md.
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const MODE = process.env.MODE ?? "cold";
const PORT = process.env.PORT ?? "3000";
const BASE = `http://localhost:${PORT}`;
const SNAPSHOT_DIR = resolve(
  __dirname,
  "..",
  "..",
  "..",
  "..",
  "snapshots",
  `f2-person360-${MODE}`,
);
mkdirSync(SNAPSHOT_DIR, { recursive: true });

/** The 9 personas + their expected access posture per student. */
const PERSONAS = [
  { id: "cm1", label: "cm", kind: "case_manager", expectAccess: ["s1", "s2"] },
  { id: "set1", label: "sped", kind: "special_ed_teacher", expectAccess: ["s1", "s2"] },
  { id: "get1", label: "gened", kind: "gen_ed_teacher", expectAccess: ["s1", "s2"] },
  { id: "rsp1", label: "rsp", kind: "related_service_provider", expectAccess: [] },
  { id: "fam1", label: "fam", kind: "family", expectAccess: ["s1", "s2"] },
  { id: "stu1", label: "stu", kind: "student", expectAccess: ["s1"] },
  { id: "adm1", label: "admin", kind: "administrator", expectAccess: ["s1", "s2"] },
  { id: "eva1", label: "eval", kind: "evaluator", expectAccess: [] },
  { id: "aud1", label: "aud", kind: "auditor", expectAccess: ["s1", "s2"] },
];

const STUDENTS = [
  { id: "s1", label: "annie-in-meeting" },
  { id: "s2", label: "marco-adjourned" },
];

const frictions = [];
function friction(scope, note) {
  frictions.push({ scope, note });
  console.log(`  ⚠ FRICTION [${scope}] ${note}`);
}

console.log(`F2 person-360 cold/warm walk — mode=${MODE}`);
console.log("Resetting DB to seed state…");
const seedRes = await fetch(`${BASE}/api/meetings/seed`);
console.log(`  /api/meetings/seed → HTTP ${seedRes.status}`);
if (!seedRes.ok) {
  console.error("Seed reset failed; cannot continue.");
  process.exit(1);
}

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
});
context.setDefaultNavigationTimeout(15000);

async function snap(page, name) {
  const out = resolve(SNAPSHOT_DIR, `${name}.jpg`);
  await page.screenshot({
    path: out,
    type: "jpeg",
    quality: 85,
    fullPage: true,
  });
  console.log(`  → ${name}.jpg`);
}

async function setPersona(id) {
  await context.clearCookies();
  await context.addCookies([
    { name: "viewerId", value: id, url: BASE, sameSite: "Lax" },
  ]);
}

const page = await context.newPage();

for (const persona of PERSONAS) {
  for (const student of STUDENTS) {
    const scope = `${persona.label}-${student.label}`;
    const name = `${persona.label}-${student.id}`;
    console.log(`\n${persona.id} (${persona.kind}) → /students/${student.id}`);
    await setPersona(persona.id);
    const expectsAccess = persona.expectAccess.includes(student.id);

    const response = await page.goto(`${BASE}/students/${student.id}`, {
      waitUntil: "domcontentloaded",
    });
    const httpStatus = response?.status() ?? 0;

    // Wait for hydration. Workspace title bar is the canary; if it
    // doesn't appear, the page is broken.
    const titleBarVisible = await page
      .locator("[data-workspace-title-bar]")
      .waitFor({ state: "visible", timeout: 5000 })
      .then(() => true)
      .catch(() => false);
    if (!titleBarVisible) {
      friction(scope, `Workspace title bar didn't render (HTTP ${httpStatus}).`);
    }
    await page.waitForLoadState("load");
    // Small settle for client-side hydration of CTAs etc.
    await page.waitForTimeout(400);

    await snap(page, name);

    // Friction check 1: empty state vs full chart
    const emptyState = await page.locator("text=Not your student").count();
    if (emptyState > 0) {
      if (expectsAccess) {
        friction(
          scope,
          `Got "Not your student" but persona ${persona.kind} should have access to ${student.id}.`,
        );
      } else {
        console.log(`  ✓ Expected "Not your student" empty state.`);
      }
      continue;
    }
    if (!expectsAccess) {
      friction(
        scope,
        `Expected "Not your student" but page rendered with content. Access control gap?`,
      );
    }

    // Friction check 2: state chart present?
    const chartCount = await page.locator("[data-meeting-state-timeline]").count();
    if (chartCount === 0) {
      friction(scope, `No state chart on /students/${student.id}. Heart surface missing.`);
      continue;
    }

    // Friction check 3: ONLY flag rows where the viewer is the actor
    // and there's no CTA. The chart should never tell *you* something
    // is awaiting *you* without offering a path to act.
    //
    // Selection: indent ≥ 1 leaf rows (not artifact-level parents) that
    // are status=active AND whose actor line begins with "You · ". The
    // tree builder flips actor → "You" exactly when the viewer is the
    // actor. False positives are filtered out structurally.
    const youActiveRows = await page.$$eval(
      "[data-timeline-row][data-status='active']",
      (rows) =>
        rows
          .map((row) => {
            const indent = Number(row.getAttribute("data-indent") ?? "0");
            const title =
              row.querySelector(".text-body")?.textContent?.trim() ??
              "(no title)";
            const meta =
              row.querySelector(".text-muted")?.textContent?.trim() ?? "";
            const isYouRow = meta.startsWith("You · ") || meta === "You";
            const hasCta = row.querySelector('a[href*="/compliance"]') !== null;
            return { indent, title, meta, isYouRow, hasCta };
          })
          .filter((r) => r.indent >= 1 && r.isYouRow),
    );
    for (const r of youActiveRows) {
      if (!r.hasCta) {
        friction(
          scope,
          `"You" row "${r.title}" has no CTA. Meta: "${r.meta}".`,
        );
      }
    }

    // Friction check 5: milestone widget honesty. The right-rail
    // "What's next" widget should derive from active rows on the
    // chart. If the chart has zero active rows for this viewer but
    // the widget still shows pending items, that's the bug class F2
    // is built to close.
    const widgetItems = await page
      .locator('[data-widget-card="true"]:has(:text("What\'s next")) ul li')
      .count()
      .catch(() => -1);
    const activeRowCount = await page
      .locator("[data-timeline-row][data-status='active'][data-indent='1']")
      .count();
    if (widgetItems > 0 && activeRowCount === 0) {
      friction(
        scope,
        `What's-next widget has ${widgetItems} entr${widgetItems === 1 ? "y" : "ies"} but chart has 0 active leaf rows. Disconnected derivation.`,
      );
    }

    // Friction check 4: cross-persona reference leakage.
    // For parent personas (family / student), surface "Send PWN" /
    // "Adjourn meeting" / "Mark factor considered" should NOT appear —
    // those are staff actions. Surface those as frictions.
    if (persona.kind === "family" || persona.kind === "student") {
      const staffOnlyText = await page
        .locator("text=/Send PWN|Adjourn meeting|Mark factor/i")
        .count();
      if (staffOnlyText > 0) {
        friction(
          scope,
          `Parent/student persona sees staff-only affordance text. Leakage.`,
        );
      }
    }
  }
}

// ─── Done ────────────────────────────────────────────────────────────
await browser.close();
console.log(`\n${"=".repeat(60)}`);
console.log(`Done. ${frictions.length} friction(s) collected.`);
console.log(`Snapshots: ${SNAPSHOT_DIR}/`);
console.log("=".repeat(60));
if (frictions.length > 0) {
  console.log("\nFRICTIONS:");
  for (const f of frictions) {
    console.log(`  [${f.scope}] ${f.note}`);
  }
}

// Write the friction log for the caller to copy/promote.
const logPath = resolve(SNAPSHOT_DIR, "frictions.txt");
writeFileSync(
  logPath,
  frictions.length === 0
    ? "(no frictions)\n"
    : frictions.map((f) => `[${f.scope}] ${f.note}`).join("\n") + "\n",
);
console.log(`\nFriction log written to: ${logPath}`);
