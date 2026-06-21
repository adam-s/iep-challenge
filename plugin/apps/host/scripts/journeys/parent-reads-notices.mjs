#!/usr/bin/env node
/**
 * parent-reads-notices.mjs — Journey C cold/warm walk.
 *
 * Drives the chain:
 *   1. Parent persona fam1 (Pat Rivera) opens the app via a link in
 *      an email and lands on the host's root surface (`/`).
 *   2. Pat finds the surface that lists the notices the school sent
 *      them — discover-by-probe: try /, /today, /feed in turn.
 *   3. Pat scans the inbox for messages about their children, looks
 *      for action cues (Respond / Acknowledge), counts what's there.
 *   4. Pat clicks into one notice (the consent-for-evaluation thread)
 *      and checks the detail view for readability and an
 *      acknowledge/respond affordance.
 *   5. Snapshot every step so we can review the visual artifact and
 *      flag any admin-jargon leaks ("PWN", "OBL-007", etc.) that a
 *      parent should not have to decode.
 *
 * Snapshots land in plugin/snapshots/parent-reads-notices-<mode>/.
 * Set MODE=cold (default) for first run; MODE=warm after fixes.
 *
 * This script DOES NOT FAIL on missing affordances — it captures the
 * snapshot and logs the friction. The cold walk's job is to discover.
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const MODE = process.env.MODE ?? "cold";
const PORT = process.env.PORT ?? "3004";
const BASE = `http://localhost:${PORT}`;
const SNAPSHOT_DIR = resolve(
  __dirname,
  "..",
  "..",
  "..",
  "..",
  "snapshots",
  `parent-reads-notices-${MODE}`,
);
mkdirSync(SNAPSHOT_DIR, { recursive: true });

const PARENT_PERSONA = "fam1";
const PARENT_NAME = "Pat Rivera";

// Admin-jargon tokens a parent should never see in chrome / labels /
// previews. Tier-2/Tier-3 leakage per CLAUDE.md.
const PARENT_JARGON = [
  "PWN",
  "OBL-",
  "ARD",
  "IEP team",
  "FIE",
  "REED",
  "IAES",
  "Prior Written Notice", // statutory term — should expand on first use, ideally rephrased
];

const frictions = [];
function friction(step, note) {
  frictions.push({ step, note });
  console.log(`  ⚠ FRICTION [${step}] ${note}`);
}

// Reset DB to a known seed state before walking. Both seeds are
// idempotent — meetings/seed rebuilds the 5-student caseload +
// relationship tables; messages/seed rebuilds the four parent-facing
// threads + two broadcasts. Without these, fam1 sees an empty inbox.
console.log("Resetting DB to seed state…");
const seedMeetings = await fetch(`${BASE}/api/meetings/seed`);
console.log(`  /api/meetings/seed → HTTP ${seedMeetings.status}`);
const seedMessages = await fetch(`${BASE}/api/messages/seed`);
console.log(`  /api/messages/seed → HTTP ${seedMessages.status}`);

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
});
context.setDefaultNavigationTimeout(15000);
await context.addCookies([
  { name: "viewerId", value: PARENT_PERSONA, url: BASE, sameSite: "Lax" },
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

async function jargonAudit(stepId, where) {
  const text = await page.locator("body").innerText().catch(() => "");
  for (const token of PARENT_JARGON) {
    if (text.includes(token)) {
      const occurrences = text.split(token).length - 1;
      friction(
        stepId,
        `Admin-jargon "${token}" visible to parent on ${where} (${occurrences}× in rendered text).`,
      );
    }
  }
}

// ─── Step 1: Land on / (the email-link entry point) ──────────────────
console.log("\nStep 1 — parent lands on /");
await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
await page.waitForLoadState("load");
await snap("01-root-landing");

// Did the root surface itself answer "what notices do I have"? A
// parent-shaped landing would surface the inbox / action items. A
// staff-shaped landing wouldn't.
const bodyTextRoot = await page.locator("body").innerText().catch(() => "");
const rootMentionsInbox =
  /inbox/i.test(bodyTextRoot) ||
  /notice/i.test(bodyTextRoot) ||
  /message/i.test(bodyTextRoot);
const rootShowsParentName = bodyTextRoot.includes(PARENT_NAME) ||
  bodyTextRoot.includes("Hi, Pat") || bodyTextRoot.includes("Pat,");
if (!rootMentionsInbox || !rootShowsParentName) {
  friction(
    "01",
    `Root surface (/) does not orient the parent — it does not greet Pat by name or surface "inbox/notice/message" copy. Parent must guess where to go. (rootMentionsInbox=${rootMentionsInbox}, rootShowsParentName=${rootShowsParentName})`,
  );
}

// ─── Step 2: Try /today (the per-persona "what matters now") ─────────
console.log("\nStep 2 — try /today (persona-scoped daily landing)");
await page.goto(`${BASE}/today`, { waitUntil: "domcontentloaded" });
await page.waitForLoadState("load");
await snap("02-today-landing");

const bodyTextToday = await page.locator("body").innerText().catch(() => "");
const todayGreetsPat = /Hi,?\s*Pat/i.test(bodyTextToday);
if (!todayGreetsPat) {
  friction(
    "02",
    "/today does not greet Pat by name — parent persona should land here with a personalized hello.",
  );
}
const todayMentionsNotices =
  /notice/i.test(bodyTextToday) ||
  /inbox/i.test(bodyTextToday) ||
  /message/i.test(bodyTextToday) ||
  /respond/i.test(bodyTextToday) ||
  /acknowledge/i.test(bodyTextToday);
if (!todayMentionsNotices) {
  friction(
    "02",
    "/today does not mention notices/inbox/messages — parent has no breadcrumb from the daily landing to the inbox.",
  );
}
await jargonAudit("02", "/today");

// ─── Step 3: Navigate to /feed (the inbox surface) ───────────────────
console.log("\nStep 3 — navigate to /feed (parent inbox)");
await page.goto(`${BASE}/feed`, { waitUntil: "domcontentloaded" });
await page.waitForLoadState("load");
await snap("03-feed-landing");

// Count thread rows for fam1. MailRow lays each thread out as
// <li><a href="/feed/<threadId>">…</a></li>. Count anchors.
const threadLinks = page.locator('a[href^="/feed/"]');
const threadCount = await threadLinks.count();
console.log(`  Parent inbox shows ${threadCount} thread link(s).`);
if (threadCount === 0) {
  friction(
    "03",
    "Parent inbox is empty — fam1 has no visible notices. Did /api/messages/seed run? Did the persona-scoping filter exclude them?",
  );
}

await jargonAudit("03", "/feed");

// Action-needed cue check — the cold-walk question: does the parent
// know which threads need a response from them?
const actionBadges = await page
  .locator('text=/^(Respond|Acknowledge|Pick a time|Sign|Reply)$/')
  .count();
console.log(`  Action-needed badges visible: ${actionBadges}.`);
if (actionBadges === 0) {
  friction(
    "03",
    "No visible action-needed badge on any thread row — parent cannot tell at a glance which messages need them to do something.",
  );
}

// ─── Step 4: Click into the consent thread ───────────────────────────
console.log("\nStep 4 — open the consent-for-evaluation thread");
// Match by subject text — the most parent-shaped of the four seeded
// threads (it asks for a response). Falls back to the first thread
// link if not found.
const consentLink = page
  .locator('a[href^="/feed/"]')
  .filter({ hasText: /Consent for evaluation/ })
  .first();
let openedThread = false;
if ((await consentLink.count()) > 0) {
  await consentLink.click();
  await page.waitForLoadState("domcontentloaded");
  await page.waitForLoadState("load");
  openedThread = true;
  await snap("04-thread-detail-consent");
} else if (threadCount > 0) {
  friction(
    "04",
    "Could not find the consent thread by subject — falling back to first thread link.",
  );
  await threadLinks.first().click();
  await page.waitForLoadState("domcontentloaded");
  await page.waitForLoadState("load");
  openedThread = true;
  await snap("04-thread-detail-first");
} else {
  friction("04", "No threads to open.");
}

if (openedThread) {
  // Did the thread header render with a readable subject?
  const threadHeader = page.locator('[data-thread-reader="true"] h1');
  const headerVisible = await threadHeader.isVisible().catch(() => false);
  if (!headerVisible) {
    friction("04", "Thread reading pane did not render a subject header.");
  } else {
    const headerText = (await threadHeader.innerText().catch(() => "")) ?? "";
    console.log(`  Thread header: "${headerText}"`);
  }

  await jargonAudit("04", "thread detail");

  // ─── Step 5: Look for a respond/acknowledge affordance ─────────────
  console.log("\nStep 5 — look for a respond/acknowledge affordance");
  // The composer at the bottom of the thread is the reply seam.
  // An acknowledge button is a separate, one-click affordance — the
  // PWN thread is the one that semantically needs it.
  const composer = page.locator('[data-thread-reader="true"] textarea, [data-thread-reader="true"] [contenteditable="true"]');
  const composerCount = await composer.count();
  const sendBtn = page.locator('[data-thread-reader="true"] button:has-text("Send")');
  const sendCount = await sendBtn.count();
  const ackBtn = page.locator('button:has-text("Acknowledge"), button:has-text("I have read")');
  const ackCount = await ackBtn.count();

  console.log(
    `  Composer field: ${composerCount} · Send button: ${sendCount} · Acknowledge button: ${ackCount}`,
  );
  if (composerCount === 0 && ackCount === 0) {
    friction(
      "05",
      "No respond/acknowledge affordance on the thread — parent can read the notice but cannot act on it. (No textarea, no Acknowledge button.)",
    );
  }
  if (sendCount > 0 && ackCount === 0) {
    // Send is a reply path, not an acknowledge path. A PWN typically
    // requires a one-click acknowledgement, not a free-text reply.
    friction(
      "05",
      "Only a free-text Send composer is offered. A consent or PWN notice typically needs a one-click 'I acknowledge' action — without it, the parent doesn't know what counts as a valid response.",
    );
  }
  await snap("05-thread-actions");

  // ─── Step 6: Walk back to the inbox via the "← Inbox" link ─────────
  console.log("\nStep 6 — back-to-inbox affordance");
  const backLink = page.locator('a:has-text("Inbox")').first();
  if ((await backLink.count()) === 0) {
    friction(
      "06",
      "No visible back-to-inbox link from the thread reader — parent has to use the browser back button.",
    );
  }
}

// ─── Step 7: Open the PWN thread (the one with the worst jargon leak) ─
console.log("\nStep 7 — open the Prior Written Notice (PWN) thread");
await page.goto(`${BASE}/feed`, { waitUntil: "domcontentloaded" });
await page.waitForLoadState("load");
const pwnLink = page
  .locator('a[href^="/feed/"]')
  .filter({ hasText: /Prior Written Notice/i })
  .first();
if ((await pwnLink.count()) > 0) {
  await pwnLink.click();
  await page.waitForLoadState("domcontentloaded");
  await page.waitForLoadState("load");
  await snap("06-thread-detail-pwn");
  await jargonAudit("07", "PWN thread detail");
} else {
  console.log("  (no PWN thread visible — skipping)");
}

// ─── Step 8: Inspect the broadcast thread ────────────────────────────
console.log("\nStep 8 — inspect a broadcast (district-wide notice)");
await page.goto(`${BASE}/feed`, { waitUntil: "domcontentloaded" });
await page.waitForLoadState("load");
const broadcastRow = page
  .locator('a[href^="/feed/"]')
  .filter({ hasText: /Broadcast/i })
  .first();
if ((await broadcastRow.count()) > 0) {
  await broadcastRow.click();
  await page.waitForLoadState("domcontentloaded");
  await page.waitForLoadState("load");
  await snap("07-thread-detail-broadcast");
  // Broadcast thread subjects in the list are "Broadcast — Everyone".
  // Inside the thread the audience id "everyone" might leak through.
  const bodyTextB = await page.locator("body").innerText().catch(() => "");
  if (/broadcast:/.test(bodyTextB)) {
    friction(
      "08",
      "Raw audience-routing key (e.g. 'broadcast:everyone') leaks into the rendered subject — parent sees a developer string instead of a plain-language label.",
    );
  }
} else {
  console.log("  (no broadcast visible — skipping)");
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
