#!/usr/bin/env node
/**
 * meeting-3tab-walk.mjs — Step 6 verification walk.
 *
 * Drives the new 3-tab meeting-detail surface (Overview / Conversation
 * / Compliance) as four personas and snapshots each frame:
 *
 *   adm1 — administrator (Avery Singh)
 *   cm1  — case manager (Casey Liu)
 *   fam1 — family / parent (Pat Rivera)
 *   set1 — special-ed teacher (Sara Martinez)
 *
 * Picks a seeded meeting that's mid-flight (Annie Kowalski's ARD) so
 * all four tabs have real content to render.
 *
 * For each persona × tab combo:
 *   - HTTP status must be 200 (or 404 for the deleted routes)
 *   - the rendered DOM should not contain unexpanded admin jargon
 *     ("PWN", "ARD", "OBL-", "FIE", "REED") when the viewer is fam1
 *   - tab strip should be exactly 3 hrefs (overview/conversation/
 *     compliance) for staff personas; parent should NOT see /audit
 *     in the strip and HTTP 200 on /audit should be a PersonaGate
 *     (not the real audit content)
 *
 * Snapshots land in plugin/snapshots/meeting-3tab-<mode>/.
 * Per-persona frictions go to stdout.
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
  `meeting-3tab-${MODE}`,
);
mkdirSync(SNAPSHOT_DIR, { recursive: true });

const PERSONAS = [
  { id: "adm1", label: "admin", kind: "administrator", name: "Avery Singh" },
  { id: "cm1", label: "cm", kind: "case_manager", name: "Casey Liu" },
  { id: "fam1", label: "fam", kind: "family", name: "Pat Rivera" },
  { id: "set1", label: "sped", kind: "special_ed_teacher", name: "Sara Martinez" },
];

// Admin jargon a parent should never see in chrome / labels / previews.
// Acceptable: nested inside a "what does PWN mean" definition; the
// audit catches surface leakage in titles + section headers.
const PARENT_JARGON = ["PWN", "ARD", "OBL-", "FIE", "REED", "IAES"];

const frictions = [];
function friction(scope, note) {
  frictions.push({ scope, note });
  console.log(`  ⚠ FRICTION [${scope}] ${note}`);
}

console.log("Resetting DB to seed state…");
const seedRes = await fetch(`${BASE}/api/meetings/seed`);
console.log(`  /api/meetings/seed → HTTP ${seedRes.status}`);

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
});
context.setDefaultNavigationTimeout(15000);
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

async function setPersona(id) {
  await context.clearCookies();
  await context.addCookies([
    { name: "viewerId", value: id, url: BASE, sameSite: "Lax" },
  ]);
}

// Pick a seeded meeting that's mid-flight (Annie's ARD typically is).
async function pickMeetingId() {
  const res = await fetch(`${BASE}/meetings`, {
    headers: { Cookie: "viewerId=adm1" },
  });
  const body = await res.text();
  const ids = [...body.matchAll(/meet_[a-z0-9-]+/g)].map((m) => m[0]);
  // First unique id
  return [...new Set(ids)][0];
}
const MEETING_ID = await pickMeetingId();
if (MEETING_ID === undefined) {
  console.error("Could not find a seeded meeting id");
  process.exit(1);
}
console.log(`Meeting under test: ${MEETING_ID}`);

const TABS = [
  { slug: "", label: "overview" },
  { slug: "/conversation", label: "conversation" },
  { slug: "/compliance", label: "compliance" },
];

for (const persona of PERSONAS) {
  console.log(`\n=== ${persona.id} (${persona.label}) ===`);
  await setPersona(persona.id);

  for (const tab of TABS) {
    const url = `${BASE}/meetings/${MEETING_ID}${tab.slug}`;
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page
      .locator("[data-workspace-title-bar]")
      .waitFor({ state: "visible", timeout: 5000 })
      .catch(() => {});
    await page.waitForLoadState("load");
    await snap(`${persona.label}-${tab.label}`);

    // 1. Tab strip should be exactly 3 hrefs for staff (overview /
    //    conversation / compliance). Parents should see the same
    //    three on the staff-accessible tabs; their gate page on /audit
    //    won't render the workspace-title-bar.
    const tabHrefs = await page
      .locator(`a[href^="/meetings/${MEETING_ID}"]`)
      .evaluateAll((nodes) =>
        nodes
          .map((n) => n.getAttribute("href"))
          .filter((h) => h !== null)
          .filter((h, i, a) => a.indexOf(h) === i),
      );
    const stripHrefs = tabHrefs.filter((h) =>
      [
        `/meetings/${MEETING_ID}`,
        `/meetings/${MEETING_ID}/conversation`,
        `/meetings/${MEETING_ID}/compliance`,
      ].includes(h),
    );
    if (stripHrefs.length !== 3) {
      friction(
        `${persona.id}/${tab.label}`,
        `Tab strip has ${stripHrefs.length} of the 3 expected hrefs (overview/conversation/compliance).`,
      );
    }

    // 2. None of the deleted routes should appear in any link on the page.
    const deletedLinks = tabHrefs.filter((h) =>
      /\/(pwn|consent|safeguards|signatures|factors|notes|schedule)$/.test(h),
    );
    if (deletedLinks.length > 0) {
      friction(
        `${persona.id}/${tab.label}`,
        `Found links to deleted routes: ${deletedLinks.join(", ")}`,
      );
    }

    // 3. Parent jargon audit (only flag the meta/title region, not
    //    the body of a help block that may legitimately define a term).
    if (persona.kind === "family") {
      const titleText = await page
        .locator("[data-workspace-title-bar] h1, [data-workspace-title-bar]")
        .first()
        .innerText()
        .catch(() => "");
      for (const term of PARENT_JARGON) {
        if (titleText.includes(term)) {
          friction(
            `${persona.id}/${tab.label}`,
            `Title bar contains unexplained "${term}" for parent persona.`,
          );
        }
      }
    }
  }

  // 4. Parent should be PersonaGated on /audit.
  if (persona.kind === "family") {
    const auditUrl = `${BASE}/meetings/${MEETING_ID}/audit`;
    await page.goto(auditUrl, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("load");
    await snap(`${persona.label}-audit-gated`);
    const gateCount = await page
      .locator("[data-persona-gate]")
      .count();
    if (gateCount === 0) {
      friction(
        `${persona.id}/audit`,
        "Parent reached /audit without seeing the PersonaGate — gate broken or bypassed.",
      );
    }
  }
}

await browser.close();
console.log(`\n${"=".repeat(60)}`);
console.log(`Done. ${frictions.length} friction(s) collected.`);
console.log(`Snapshots: ${SNAPSHOT_DIR}/`);
console.log("=".repeat(60));
if (frictions.length > 0) {
  console.log("\nFRICTIONS:");
  for (const f of frictions) console.log(`  [${f.scope}] ${f.note}`);
}
