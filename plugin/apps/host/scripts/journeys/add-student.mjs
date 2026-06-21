#!/usr/bin/env node
/**
 * workflow-add-student-journey.mjs — Journey 1 cold/warm walk.
 *
 * Drives the chain:
 *   1. Administrator (adm1) adds Sasha Coleman (kind=family) via /admin/people
 *   2. Administrator adds student Avery Coleman via /admin/students,
 *      attempts to pick Sasha from the existing-guardian dropdown
 *      (this reproduces the user's "parent didn't exist in choices"
 *      complaint if it fires)
 *   3. Administrator opens /admin/assignments?student=<id>, assigns
 *      case manager cm1 (Pat Smith)
 *   4. Switch persona to cm1, visit /, /today, /meetings — assert
 *      Avery Coleman appears somewhere in the case-manager's view
 *
 * Snapshots land in plugin/snapshots/journey-1-<mode>/. Set MODE=cold
 * (default) for first run; MODE=warm for the post-fix re-walk.
 *
 * This script DOES NOT FAIL on missing affordances — it captures the
 * snapshot and logs the friction, because the cold walk's job is to
 * discover, not to enforce. The friction inventory is written to
 * stdout (and piped into plugin/temp/journey-1-frictions.md by the
 * caller).
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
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
  `journey-1-${MODE}`,
);
mkdirSync(SNAPSHOT_DIR, { recursive: true });

const FAMILY_FIRST = "Sasha";
const FAMILY_LAST = "Coleman";
const FAMILY_NAME = `${FAMILY_FIRST} ${FAMILY_LAST}`;
const STUDENT_FIRST = "Avery";
const STUDENT_LAST = "Coleman";
const STUDENT_NAME = `${STUDENT_FIRST} ${STUDENT_LAST}`;
const STUDENT_DOB = "2014-09-12";
const STUDENT_GRADE = "4";
const CASE_MANAGER_PERSONA = "cm1";

const frictions = [];
function friction(step, note) {
  frictions.push({ step, note });
  console.log(`  ⚠ FRICTION [${step}] ${note}`);
}

// Reset DB to a known seed state before walking. The /api/meetings/seed
// endpoint is idempotent — every call wipes the meetings store and
// rebuilds the 5-student fictional caseload. Without this, repeat
// runs accumulate Sasha/Avery duplicates that pollute the friction
// inventory.
console.log("Resetting DB to seed state…");
const seedRes = await fetch(`${BASE}/api/meetings/seed`);
console.log(`  /api/meetings/seed → HTTP ${seedRes.status}`);

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
});
// Next dev keeps an HMR websocket open, so "networkidle" never fires.
// Use domcontentloaded everywhere; SSR is done by that point.
context.setDefaultNavigationTimeout(15000);
await context.addCookies([
  { name: "viewerId", value: "adm1", url: BASE, sameSite: "Lax" },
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

// ─── Step 1: Land on /admin/people as admin ──────────────────────────
console.log("\nStep 1 — admin lands on /admin/people");
await page.goto(`${BASE}/admin/people`, { waitUntil: "domcontentloaded" });
await page
  .locator('[data-workspace-title-bar]')
  .waitFor({ state: "visible", timeout: 5000 });
await page.waitForLoadState("load");
await snap("01-people-landing");

// ─── Step 2: Open the Add person drawer ──────────────────────────────
console.log("\nStep 2 — open Add person drawer");
const addPersonTrigger = page.getByRole("button", { name: "+ Add person" });
if ((await addPersonTrigger.count()) === 0) {
  friction("02", "No \"+ Add person\" button found on /admin/people.");
} else {
  await addPersonTrigger.click();
  await page
    .locator('[data-drawer-backdrop]')
    .waitFor({ state: "visible", timeout: 5000 })
    .catch(() => friction("02", "Drawer backdrop did not appear after clicking \"+ Add person\"."));
  await snap("02-add-person-drawer");
}

// ─── Step 3: Fill Sasha Coleman, role=family, submit ─────────────────
console.log("\nStep 3 — add Sasha Coleman as family");
const personForm = page.locator('[data-form="add-person"]');
if (!(await personForm.isVisible().catch(() => false))) {
  friction("03", "Add-person form did not appear in drawer.");
} else {
  await personForm.locator('input[name="displayName"]').fill(FAMILY_NAME);
  // Select primitive renders: hidden input[name=kind] + button[aria-haspopup=listbox].
  // There's exactly one Select in this form (the Role field).
  const roleCombo = personForm.locator('button[aria-haspopup="listbox"]').first();
  if (await roleCombo.isVisible().catch(() => false)) {
    await roleCombo.click();
    await page.waitForTimeout(200);
    const listbox = page.locator('[role="listbox"]');
    // Option label is "Family / guardian" — not just "Family".
    const familyOption = listbox.locator('[role="option"]').filter({ hasText: /^Family ?\/ ?guardian/i }).first();
    if (await familyOption.isVisible().catch(() => false)) {
      await familyOption.click();
    } else {
      friction("03", "No \"Family\" option in Role select (only staff kinds?).");
      // Close the listbox by pressing Escape so the submit isn't blocked
      await page.keyboard.press("Escape");
    }
  } else {
    friction("03", "Role select trigger button not found in add-person form.");
  }
  await snap("03-add-person-filled");
  const submitBtn = personForm.locator('button[type="submit"]').first();
  await submitBtn.click();
  // Wait for drawer to close (onSuccess closes it) or for an error
  await page.waitForTimeout(1200);
  await snap("04-after-add-person");
  // Use .count() not .isVisible() — visibility checks fail for
  // below-fold rows in long lists. Presence in the DOM is the right
  // signal that the data layer + refresh wired up.
  const sashaCount = await page.locator(`text=${FAMILY_NAME}`).count();
  if (sashaCount === 0) {
    friction(
      "04",
      `${FAMILY_NAME} not in DOM on /admin/people after add. Did the drawer close? Did the list refresh?`,
    );
  } else {
    console.log(`  ✓ ${FAMILY_NAME} present (${sashaCount}× in DOM)`);
  }
}

// ─── Step 4: Navigate to /admin/students ─────────────────────────────
console.log("\nStep 4 — navigate to /admin/students");
// Drive by URL, not by clicking a nav-link. Nav labels can change
// (and "Students" appears twice in the sidebar today — see F1).
// URL navigation is the journey's true contract.
await page.goto(`${BASE}/admin/students`, { waitUntil: "domcontentloaded" });
// Wait for the workspace title bar AND hydration to settle — the
// title-bar's onClick handlers only work after client hydration,
// and clicking too soon silently no-ops the button.
await page
  .locator('[data-workspace-title-bar]')
  .waitFor({ state: "visible", timeout: 5000 });
await page.waitForLoadState("load");
await snap("05-students-landing");

// ─── Step 5: Open Add student drawer ─────────────────────────────────
console.log("\nStep 5 — open Add student drawer");
// The trigger label is exactly "+ Add student" in the title-bar actions
// (StudentsWorkspace.tsx:354). Match by exact text + role for stability.
const addStudentTrigger = page.getByRole("button", { name: "+ Add student" });
if ((await addStudentTrigger.count()) === 0) {
  friction("05", "No \"+ Add student\" button found on /admin/students.");
} else {
  await addStudentTrigger.click();
  // Wait for the Drawer's backdrop to mount — that's the deterministic
  // signal that the drawer is open, not a fixed 300ms guess.
  await page
    .locator('[data-drawer-backdrop]')
    .waitFor({ state: "visible", timeout: 5000 })
    .catch(() => friction("05", "Drawer backdrop did not appear after clicking \"+ Add student\"."));
  await snap("06-add-student-drawer");
}

// ─── Step 6: Fill student fields ─────────────────────────────────────
console.log("\nStep 6 — fill Avery Coleman fields");
const studentForm = page.locator('[data-form="add-student"]');
if (!(await studentForm.isVisible().catch(() => false))) {
  friction("06", "Add-student form did not appear.");
} else {
  await studentForm.locator('input[name="firstName"]').fill(STUDENT_FIRST);
  await studentForm.locator('input[name="lastName"]').fill(STUDENT_LAST);
  await studentForm.locator('input[name="dateOfBirth"]').fill(STUDENT_DOB);
  await studentForm.locator('input[name="grade"]').fill(STUDENT_GRADE);
  await snap("07-student-basic-fields");
}

// ─── Step 7: Inspect guardian dropdown — the friction-hunt step ──────
console.log("\nStep 7 — open guardian dropdown, check for Sasha");
const guardianCombo = studentForm.locator('button[aria-haspopup="listbox"]').first();
let sashaInDropdown = false;
if (await guardianCombo.isVisible().catch(() => false)) {
  await guardianCombo.click();
  await page.waitForTimeout(300);
  await snap("08-guardian-dropdown-open");
  const listbox = page.locator('[role="listbox"]');
  const sashaOption = listbox.locator('[role="option"]').filter({ hasText: FAMILY_NAME }).first();
  sashaInDropdown = await sashaOption.isVisible().catch(() => false);
  if (sashaInDropdown) {
    console.log(`  ✓ ${FAMILY_NAME} appears in guardian dropdown`);
    await sashaOption.click();
    await snap("09-guardian-sasha-picked");
  } else {
    friction(
      "08",
      `${FAMILY_NAME} NOT visible in guardian dropdown — reproduces the user's complaint. Will fall back to inline "+ Add new parent".`,
    );
    const addNewOption = listbox.locator('[role="option"]').filter({ hasText: /add new parent/i }).first();
    if (await addNewOption.isVisible().catch(() => false)) {
      await addNewOption.click();
      await page.waitForTimeout(300);
      await snap("09-guardian-add-new-fallback");
      await studentForm.locator('input[name="newGuardianFirstName"]').fill(FAMILY_FIRST);
      await studentForm.locator('input[name="newGuardianLastName"]').fill(FAMILY_LAST);
    } else {
      friction(
        "09",
        "Couldn't find \"+ Add new parent\" fallback in guardian dropdown either.",
      );
      await page.keyboard.press("Escape");
    }
  }
} else {
  friction("07", "Guardian combobox not found in add-student form.");
}

// ─── Step 8: Submit Add student ──────────────────────────────────────
console.log("\nStep 8 — submit Add student");
const studentSubmit = studentForm.locator('button[type="submit"]').first();
if (await studentSubmit.isVisible().catch(() => false)) {
  await studentSubmit.click();
  await page.waitForTimeout(1200);
  await snap("10-after-add-student");
}

// ─── Step 9: Find Avery in the students list ─────────────────────────
console.log("\nStep 9 — verify Avery appears in students list");
const averyCount = await page.locator(`text=${STUDENT_NAME}`).count();
if (averyCount === 0) {
  friction(
    "10",
    `${STUDENT_NAME} not in DOM on /admin/students after submit. Did router.refresh fire?`,
  );
} else {
  console.log(`  ✓ ${STUDENT_NAME} present (${averyCount}× in DOM)`);
}
await snap("11-students-with-avery");

// ─── Step 10: Look for "next step" affordance after creation ─────────
console.log("\nStep 10 — look for \"next step\" cue after creation");
const nextStepHints = await page.locator(
  'a:has-text("Assign"), a:has-text("Open case"), button:has-text("Assign")',
).count();
if (nextStepHints === 0) {
  friction(
    "11",
    "No \"Assign case manager\" / \"Open case\" CTA visible after adding student. User has to know to navigate to /admin/assignments.",
  );
}

// ─── Step 11: Navigate to Avery's case ───────────────────────────────
console.log("\nStep 11 — navigate to Avery's case on /admin/assignments");
// Today the case page is /admin/assignments?student=<id>. Try to
// derive Avery's id from a link in the students list — if the list
// links to /admin/students/<id> or /admin/assignments?student=<id>,
// follow it; otherwise URL-construct from the slugify rule.
const averyLink = page.locator(`a:has-text("${STUDENT_NAME}")`).first();
let landedOnAveryCase = false;
if (await averyLink.count() > 0) {
  const href = await averyLink.getAttribute("href");
  if (href !== null && (href.includes("/admin/assignments") || href.includes("/admin/students/"))) {
    await page.goto(`${BASE}${href}`, { waitUntil: "domcontentloaded" });
    landedOnAveryCase = page.url().includes("student=") || page.url().includes("/admin/students/");
  }
}
if (!landedOnAveryCase) {
  friction(
    "12",
    "The Avery row on /admin/students has no link into her case — admin has to URL-construct /admin/assignments?student=<id>.",
  );
  // URL-construct: the slugify rule prefixes "s-" then 3-char random tail.
  // We don't know the exact id; query the DOM for any data-row-id on
  // her row, else default to the first student.
  await page.goto(`${BASE}/admin/assignments`, { waitUntil: "domcontentloaded" });
}
await snap("13-assignments-page");

// ─── Step 12: Assign case manager ─────────────────────────────────────
console.log("\nStep 12 — assign case manager");
const addCmForm = page.locator('[data-form="add-case_manager"]');
if ((await addCmForm.count()) === 0) {
  friction(
    "14",
    "No add-case_manager form visible on the case page. Where does the admin assign one?",
  );
} else {
  // Wait for client hydration before clicking submit. Without this,
  // clicking too early triggers a native form GET (preventDefault
  // hasn't bound yet) that LOOKS like success in the network log but
  // leaves the DB untouched. The /api/realtime SSE channel is set up
  // by client code, so a successful GET to it proves hydration ran.
  await page
    .waitForResponse((r) => r.url().includes("/api/realtime"), { timeout: 5000 })
    .catch(() => {});
  await snap("14-cm-form-hydrated");

  const cmSubmit = addCmForm.locator('button[type="submit"]').first();
  await cmSubmit.click();
  await page.waitForTimeout(1500);
  await snap("15-after-cm-assigned");
  const stillThere = await addCmForm.count();
  if (stillThere > 0) {
    friction(
      "15",
      "add-case_manager form is still present after submit — assignment may have failed silently.",
    );
  } else {
    console.log("  ✓ case manager assignment landed (form removed)");
  }
}

// ─── Step 13: Switch persona to cm1 ──────────────────────────────────
console.log("\nStep 13 — switch persona to cm1, look for Avery in caseload");
await context.clearCookies();
await context.addCookies([
  { name: "viewerId", value: CASE_MANAGER_PERSONA, url: BASE, sameSite: "Lax" },
]);

// The case-manager's canonical caseload landings are:
//   /today    — daily task list, expected to surface caseload
//   /students — persona-scoped roster, expected to show all assigned
// Routes like /, /meetings, /feed are NOT supposed to show the
// caseload (they're aggregate/calendar/messaging views), so we only
// flag a friction if BOTH canonical landings miss the student.
const CASELOAD_ROUTES = ["/today", "/students"];
const SECONDARY_ROUTES = ["/", "/meetings", "/feed"];
let caseloadHits = 0;
for (const route of CASELOAD_ROUTES) {
  await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded" });
  const filename = `16-cm-${route.replace(/[/?=]/g, "_") || "root"}`;
  await snap(filename);
  const count = await page.locator(`text=${STUDENT_NAME}`).count();
  if (count > 0) {
    console.log(`  ✓ ${STUDENT_NAME} present on ${route} (${count}× in DOM)`);
    caseloadHits++;
  } else {
    friction(
      "16",
      `${STUDENT_NAME} missing from caseload landing ${route} — assigned CM should see them here.`,
    );
  }
}
// Capture secondary routes but don't flag — they're informational.
for (const route of SECONDARY_ROUTES) {
  await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded" });
  const filename = `17-cm-secondary-${route.replace(/[/?=]/g, "_") || "root"}`;
  await snap(filename);
}
if (caseloadHits === 0) {
  friction(
    "16",
    `${STUDENT_NAME} on no caseload landing — case manager has no way to see their new assignment.`,
  );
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
    console.log(`  [${f.step}] ${f.note}`);
  }
}
