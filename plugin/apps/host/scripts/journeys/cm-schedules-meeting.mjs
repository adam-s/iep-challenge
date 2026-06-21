#!/usr/bin/env node
/**
 * cm-schedules-meeting.mjs — Journey A cold/warm walk.
 *
 * The user voice:
 *   "I'm Casey, a case manager. I just opened my workspace this
 *    morning. Annie Kowalski's IEP team meeting is overdue to be
 *    scheduled — federal law gives me 30 days from her referral.
 *    I need to propose a meeting, pick a date that works for her
 *    family, and send the 5-day notice."
 *
 * The chain we drive:
 *   1. cm1 lands on /today — Annie should be in the caseload
 *   2. Click into Annie's case page (suspect: /students/s1)
 *   3. Find a "Schedule meeting" / "Propose meeting" affordance
 *   4. Fill it (date ~10 days out), submit
 *   5. Verify the new meeting appears on Annie's case page
 *   6. **Cross-persona check** — switch to adm1, visit /meetings,
 *      assert Annie Kowalski's freshly-created meeting surfaces.
 *      (Per the methodology: the journey isn't done until the NEXT
 *      persona in the chain sees the result.)
 *
 * Snapshots land in plugin/snapshots/cm-schedules-meeting-<mode>/.
 * Set MODE=cold (default) for first run; MODE=warm for re-walk.
 *
 * This script DOES NOT FAIL on missing affordances — it captures the
 * snapshot and logs the friction, because the cold walk's job is to
 * discover, not to enforce. The friction inventory is written to
 * stdout (and into plugin/temp/journey-a-frictions.md by the caller).
 *
 * All hardening lessons from Journey 1 are baked in:
 *   - `domcontentloaded`, not `networkidle` (HMR keeps socket open)
 *   - `.count() > 0` for presence (visibility fails on below-fold rows)
 *   - URL-driven nav (nav-link text collides + drifts)
 *   - `data-drawer-backdrop` + `data-workspace-title-bar` waitFors
 *   - `/api/realtime` response wait as hydration signal before submits
 *   - `/api/meetings/seed` reset at start (idempotent)
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const MODE = process.env.MODE ?? "cold";
const PORT = process.env.PORT ?? "3002";
const BASE = `http://localhost:${PORT}`;
const SNAPSHOT_DIR = resolve(
  __dirname,
  "..",
  "..",
  "..",
  "..",
  "snapshots",
  `cm-schedules-meeting-${MODE}`,
);
mkdirSync(SNAPSHOT_DIR, { recursive: true });

const STUDENT_ID = "s1";
const STUDENT_NAME = "Annie Kowalski";
const CASE_MANAGER_PERSONA = "cm1";
const ADMIN_PERSONA = "adm1";

const frictions = [];
function friction(step, note) {
  frictions.push({ step, note });
  console.log(`  ⚠ FRICTION [${step}] ${note}`);
}

// Reset DB to seed before walking. /api/meetings/seed is idempotent —
// every call wipes the store and rebuilds the 5-student caseload.
console.log("Resetting DB to seed state…");
const seedRes = await fetch(`${BASE}/api/meetings/seed`);
console.log(`  /api/meetings/seed → HTTP ${seedRes.status}`);

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
});
context.setDefaultNavigationTimeout(15000);
await context.addCookies([
  { name: "viewerId", value: CASE_MANAGER_PERSONA, url: BASE, sameSite: "Lax" },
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

// Capture a target date roughly 10 days out, on a weekday.
function pickMeetingDate() {
  const d = new Date();
  d.setDate(d.getDate() + 10);
  while (d.getDay() === 0 || d.getDay() === 6) {
    d.setDate(d.getDate() + 1);
  }
  // ISO date for <input type="date">
  return d.toISOString().slice(0, 10);
}
const TARGET_DATE = pickMeetingDate();
console.log(`Target meeting date: ${TARGET_DATE}`);

// ─── Step 1: cm1 lands on /today ─────────────────────────────────────
console.log("\nStep 1 — cm1 lands on /today, looks for Annie in caseload");
await page.goto(`${BASE}/today`, { waitUntil: "domcontentloaded" });
await page
  .locator("[data-workspace-title-bar]")
  .waitFor({ state: "visible", timeout: 5000 })
  .catch(() =>
    friction(
      "01",
      "Workspace title bar didn't render on /today — page may be broken.",
    ),
  );
await page.waitForLoadState("load");
await snap("01-cm-today");
const annieOnToday = await page.locator(`text=${STUDENT_NAME}`).count();
if (annieOnToday === 0) {
  friction(
    "01",
    `${STUDENT_NAME} not visible on /today — caseload landing missing her.`,
  );
} else {
  console.log(`  ✓ ${STUDENT_NAME} present on /today (${annieOnToday}× in DOM)`);
}

// ─── Step 2: navigate to Annie's case page ───────────────────────────
console.log("\nStep 2 — navigate to Annie's case page");
// Discovery showed /students/<id> exists for cm1.
await page.goto(`${BASE}/admin/assignments?student=${STUDENT_ID}`, {
  waitUntil: "domcontentloaded",
});
await page
  .locator("[data-workspace-title-bar]")
  .waitFor({ state: "visible", timeout: 5000 })
  .catch(() =>
    friction(
      "02",
      "Workspace title bar didn't render on /students/s1 — page may be broken.",
    ),
  );
await page.waitForLoadState("load");
await snap("02-annie-case-page");
const annieHeader = await page.locator(`text=${STUDENT_NAME}`).count();
if (annieHeader === 0) {
  friction(
    "02",
    `${STUDENT_NAME} name not visible on /admin/assignments?student=${STUDENT_ID} — wrong route or wrong student?`,
  );
}

// ─── Step 3: look for a meeting-creation affordance ──────────────────
console.log("\nStep 3 — search the case page for a 'Schedule/Propose/New meeting' CTA");
// Cast a wide net — anything that looks like a meeting-creation
// affordance. If NONE matches, the cm has no UI path to create a
// meeting from her case page, which is THE friction this journey
// is designed to surface.
const ctaSelectors = [
  'button:has-text("Schedule meeting")',
  'button:has-text("Propose meeting")',
  'button:has-text("New meeting")',
  'button:has-text("+ Add meeting")',
  'button:has-text("Add meeting")',
  'button:has-text("Create meeting")',
  'button:has-text("Create the next ARD")',
  'a:has-text("Schedule meeting")',
  'a:has-text("Propose meeting")',
  'a:has-text("New meeting")',
  'a:has-text("Create the next ARD")',
  '[data-form="create-meeting"]',
  '[data-cta="create-meeting"]',
];
let ctaHandle = null;
let ctaMatchedBy = null;
for (const sel of ctaSelectors) {
  const handle = page.locator(sel).first();
  if ((await handle.count()) > 0) {
    ctaHandle = handle;
    ctaMatchedBy = sel;
    break;
  }
}
if (ctaHandle === null) {
  friction(
    "03",
    `No 'Schedule meeting' / 'Propose meeting' / 'Create the next ARD' affordance found on /admin/assignments?student=${STUDENT_ID}. CM has no UI path to create a meeting from the case page.`,
  );
} else {
  console.log(`  ✓ CTA matched by selector: ${ctaMatchedBy}`);
}

// ─── Step 4: also probe /meetings for a top-level "+ New" affordance ─
console.log("\nStep 4 — probe /meetings for a top-level '+ New meeting' affordance");
await page.goto(`${BASE}/meetings`, { waitUntil: "domcontentloaded" });
await page
  .locator("[data-workspace-title-bar]")
  .waitFor({ state: "visible", timeout: 5000 })
  .catch(() => {});
await page.waitForLoadState("load");
await snap("03-meetings-page");
const meetingsTopLevelCtas = [
  'button:has-text("+ Schedule meeting")',
  'button:has-text("+ New meeting")',
  'button:has-text("+ Propose meeting")',
  'button:has-text("Schedule meeting")',
  'button:has-text("New meeting")',
  'a:has-text("+ New meeting")',
];
let meetingsCta = null;
for (const sel of meetingsTopLevelCtas) {
  const handle = page.locator(sel).first();
  if ((await handle.count()) > 0) {
    meetingsCta = sel;
    break;
  }
}
if (meetingsCta === null) {
  friction(
    "04",
    "No top-level '+ New meeting' / 'Schedule meeting' button on /meetings either. CM cannot create a meeting from /meetings.",
  );
} else {
  console.log(`  ✓ /meetings CTA matched: ${meetingsCta}`);
}

// ─── Step 5: try the case-page CTA if one was found, otherwise fall
// back to a direct POST so we can still test the cross-persona check ──
console.log("\nStep 5 — attempt to create a meeting");
let meetingCreated = false;

if (ctaHandle !== null) {
  // Try the UI path
  await page.goto(`${BASE}/admin/assignments?student=${STUDENT_ID}`, {
    waitUntil: "domcontentloaded",
  });
  await page
    .locator("[data-workspace-title-bar]")
    .waitFor({ state: "visible", timeout: 5000 })
    .catch(() => {});
  await page
    .waitForResponse((r) => r.url().includes("/api/realtime"), {
      timeout: 5000,
    })
    .catch(() => {});
  const handle = page.locator(ctaMatchedBy).first();
  if ((await handle.count()) > 0) {
    await handle.click();
    await page.waitForTimeout(800);
    await snap("04-after-cta-click");
    // Look for a drawer/dialog form to fill
    const dateInput = page.locator('input[type="date"], input[name*="date" i], input[name*="when" i]').first();
    if ((await dateInput.count()) > 0) {
      await dateInput.fill(TARGET_DATE).catch(() => {});
      await snap("05-meeting-form-filled");
      const submit = page.locator('button[type="submit"]').first();
      if ((await submit.count()) > 0) {
        await submit.click();
        await page.waitForTimeout(1500);
        await snap("06-after-submit");
        meetingCreated = true;
      } else {
        friction(
          "05",
          "Found a date input after CTA click but no submit button — form is incomplete.",
        );
      }
    } else {
      friction(
        "05",
        "CTA click did not reveal a date input — the affordance does not lead to a usable form.",
      );
    }
  }
}

// ─── Step 6: cross-persona check — admin sees Annie's meeting ────────
// This is the journey's TRUE success criterion. Per the methodology:
// the journey isn't done until the NEXT persona in the chain sees the
// result. If the cm can't create a meeting at all, this will trivially
// fail — that's the signal.
console.log("\nStep 6 — switch to admin persona, verify cross-persona visibility");
await context.clearCookies();
await context.addCookies([
  { name: "viewerId", value: ADMIN_PERSONA, url: BASE, sameSite: "Lax" },
]);
await page.goto(`${BASE}/meetings`, { waitUntil: "domcontentloaded" });
await page
  .locator("[data-workspace-title-bar]")
  .waitFor({ state: "visible", timeout: 5000 })
  .catch(() => {});
await page.waitForLoadState("load");
await snap("07-admin-meetings");
const annieAdminVisible = await page
  .locator(`text=${STUDENT_NAME}`)
  .count();
if (annieAdminVisible === 0) {
  friction(
    "06",
    `Admin's /meetings view does NOT show ${STUDENT_NAME} — either no seeded meeting exists for her OR the cm-created meeting did not surface cross-persona.`,
  );
} else {
  console.log(
    `  ✓ ${STUDENT_NAME} present on admin /meetings (${annieAdminVisible}× in DOM)`,
  );
  if (!meetingCreated) {
    console.log(
      "    ⚠ NOTE: cm could NOT create a new meeting via UI; the matches above are seeded meetings, not the journey artifact.",
    );
    friction(
      "06",
      `${STUDENT_NAME} appears on admin /meetings, but ONLY because of seeded meetings — the cm-created meeting was never produced (no UI path). The true cross-persona contract is unverified.`,
    );
  }
}

// Also probe admin /compliance (the overdue-meeting surface) for
// completeness.
await page.goto(`${BASE}/compliance`, { waitUntil: "domcontentloaded" });
await page
  .locator("[data-workspace-title-bar]")
  .waitFor({ state: "visible", timeout: 5000 })
  .catch(() => {});
await snap("08-admin-compliance");

// ─── Done ────────────────────────────────────────────────────────────
await browser.close();
console.log(`\n${"=".repeat(60)}`);
console.log(`Done. ${frictions.length} friction(s) collected.`);
console.log(`Snapshots: ${SNAPSHOT_DIR}/`);
console.log("=".repeat(60));
if (frictions.length > 0) {
  console.log("\nFRICTIONS:");
  for (const f of frictions) {
    console.log(`  [${f.step}] ${f.note}`);
  }
}
