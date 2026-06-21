#!/usr/bin/env node
/**
 * Visual snapshot + smoke for apps/web. Persona-aware: walks /, then for
 * each seeded persona kind, POSTs /api/session/persona to set the cookie
 * and captures that persona's landing path.
 *
 * Captures at MacBook Pro 14" logical resolution (1512×982) by default;
 * pass --viewport=all to also capture the prototype standard (1440×900)
 * and MBP 16" (1728×1117).
 *
 * Usage:
 *   pnpm db:up                                    # ensure DB
 *   pnpm --filter web dev &                       # ensure dev server
 *   node apps/web/scripts/snapshot.mjs            # default capture
 *   node apps/web/scripts/snapshot.mjs --label=batch-0
 *   node apps/web/scripts/snapshot.mjs --viewport=all
 *
 * Seeded personIds are read from the DB via the picker page so the
 * script survives a re-seed. If a persona kind isn't seeded, that
 * row is skipped with a log message — not an error.
 */
import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(__dirname, "..");

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .filter((a) => a.startsWith("--"))
    .map((a) => {
      const [k, v] = a.replace(/^--/, "").split("=");
      return [k, v ?? "true"];
    }),
);
const LABEL = args.label ?? `snap-${new Date().toISOString().replace(/[:.]/g, "-")}`;
const BASE = (args.base ?? "http://localhost:3003").replace(/\/$/, "");
const OUT = resolve(REPO, ".snapshots", LABEL);
mkdirSync(OUT, { recursive: true });

// Each captured surface. `persona` is the role whose cookie to set
// before navigating; null = no cookie (front door).
const ROUTES = [
  { path: "/", label: "front-door", persona: null },
  { path: "/case-manager", label: "case-manager", persona: "case_manager" },
  { path: "/teacher", label: "teacher", persona: "teacher" },
  { path: "/admin", label: "admin", persona: "administrator" },
  { path: "/parent", label: "parent", persona: "guardian" },
  { path: "/specialist", label: "specialist", persona: "specialist" },
  { path: "/audit", label: "audit", persona: "auditor" },
  { path: "/audit/actors", label: "audit-actors-leaderboard", persona: "auditor" },
  { path: "/specialist/reed-queue", label: "specialist-reed-queue", persona: "specialist" },
  { path: "/case-manager/meetings", label: "cm-meetings-queue", persona: "case_manager" },
  { path: "/case-manager/flagged-goals", label: "cm-flagged-goals", persona: "case_manager" },
  { path: "/admin/students", label: "admin-students", persona: "administrator" },
  { path: "/case-manager/observations", label: "cm-observations", persona: "case_manager" },
  { path: "/admin/calendar", label: "admin-calendar", persona: "administrator" },
  { path: "/case-manager/students/b712ba20-62c1-4245-b706-f4e4f9502e44/progress-reports", label: "cm-progress-reports", persona: "case_manager" },
  { path: "/admin/surrogate", label: "admin-surrogate-queue", persona: "administrator" },
  // Detail surfaces — use a few well-known seeded student ids.
  // Ada Lovelace has 2 complete goals + Grant is her guardian.
  {
    path: "/case-manager/students/b712ba20-62c1-4245-b706-f4e4f9502e44",
    label: "cm-student-ada",
    persona: "case_manager",
  },
  {
    path: "/case-manager/students/b712ba20-62c1-4245-b706-f4e4f9502e44/alt-assessment",
    label: "cm-student-ada-alt-assessment",
    persona: "case_manager",
  },
  {
    path: "/case-manager/students/b712ba20-62c1-4245-b706-f4e4f9502e44/service-basis",
    label: "cm-student-ada-service-basis",
    persona: "case_manager",
  },
  {
    path: "/case-manager/students/b712ba20-62c1-4245-b706-f4e4f9502e44/lre-harmful-effects",
    label: "cm-student-ada-lre",
    persona: "case_manager",
  },
  {
    path: "/case-manager/students/b712ba20-62c1-4245-b706-f4e4f9502e44/sai",
    label: "cm-student-ada-sai",
    persona: "case_manager",
  },
  {
    path: "/case-manager/students/b712ba20-62c1-4245-b706-f4e4f9502e44/amendments",
    label: "cm-student-ada-amendments",
    persona: "case_manager",
  },
  {
    path: "/case-manager/students/b712ba20-62c1-4245-b706-f4e4f9502e44/transfer-of-rights",
    label: "cm-student-ada-transfer-of-rights",
    persona: "case_manager",
  },
  {
    // Margaret Hamilton — 4 incidents totaling 12 days (over OBL-057
    // threshold) + one pending MDR due 2026-05-22.
    path: "/admin/discipline/students/6d2eb2ae-4c9b-40da-9a30-97652de51bd3",
    label: "admin-discipline-margaret",
    persona: "administrator",
  },
  {
    path: "/parent/records-request",
    label: "parent-records-request",
    persona: "guardian",
  },
  {
    path: "/admin/records-requests",
    label: "admin-records-requests",
    persona: "administrator",
  },
  {
    path: "/admin/pwns/604eaa0b-b679-4433-8d18-31dce6d730d1",
    label: "admin-pwn-detail",
    persona: "administrator",
  },
  {
    path: "/teacher/log/behavior",
    label: "teacher-behavior-log",
    persona: "teacher",
  },
  {
    path: "/teacher/accommodations",
    label: "teacher-accommodations-digest",
    persona: "teacher",
  },
  {
    path: "/teacher/students/b712ba20-62c1-4245-b706-f4e4f9502e44",
    label: "teacher-student-ada",
    persona: "teacher",
  },
  {
    path: "/specialist/evaluations/6ab2456b-7af4-4ba9-a408-81350ea2c43d",
    label: "specialist-eval-ada",
    persona: "specialist",
  },
  {
    path: "/admin/compliance",
    label: "admin-compliance",
    persona: "administrator",
  },
  {
    path: "/admin/pipeline",
    label: "admin-pipeline",
    persona: "administrator",
  },
  {
    path: "/admin/iep-completeness",
    label: "admin-iep-completeness",
    persona: "administrator",
  },
  {
    path: "/admin/section-504/safeguards-coverage",
    label: "admin-504-safeguards-coverage",
    persona: "administrator",
  },
  { path: "/parent/plan", label: "parent-plan", persona: "guardian" },
  { path: "/parent/consents", label: "parent-consents", persona: "guardian" },
  { path: "/parent/progress", label: "parent-progress", persona: "guardian" },
  {
    path: "/parent/notices/3ae0221b-3ddc-4ce0-b560-3acf5192a2a2",
    label: "parent-notice",
    persona: "guardian",
  },
  {
    path: "/audit/resource/student/eb369154-2ca8-4849-a2a0-a2d171c2e916",
    label: "audit-resource",
    persona: "auditor",
  },
  { path: "/admin/pwns", label: "admin-pwns", persona: "administrator" },
  {
    path: "/admin/section-504",
    label: "admin-section-504",
    persona: "administrator",
  },
  {
    path: "/admin/section-504/ccfed19b-5275-4b9b-9a34-74fd27ad11ef",
    label: "admin-section-504-detail",
    persona: "administrator",
  },
  {
    path: "/admin/section-504/new",
    label: "admin-section-504-new",
    persona: "administrator",
  },
  {
    path: "/admin/discipline/new",
    label: "admin-discipline-new",
    persona: "administrator",
  },
  {
    path: "/admin/discipline/manifestations/9111fdc7-28ad-4aad-b183-ca5e56d8d87c/sign",
    label: "admin-mdr-sign",
    persona: "administrator",
  },
  {
    path: "/parent/pwns/11f65474-7c98-42e4-9177-9d9f531e0649",
    label: "parent-pwn",
    persona: "guardian",
  },
  {
    path: "/case-manager/students/b712ba20-62c1-4245-b706-f4e4f9502e44/goals/new",
    label: "cm-goal-new",
    persona: "case_manager",
  },
  {
    path: "/case-manager/students/b712ba20-62c1-4245-b706-f4e4f9502e44/goals/40d4b543-2b93-45ed-88ff-f9b460cb565e/edit",
    label: "cm-goal-edit",
    persona: "case_manager",
  },
  {
    path: "/case-manager/students/b712ba20-62c1-4245-b706-f4e4f9502e44/pwns/new",
    label: "cm-pwn-new",
    persona: "case_manager",
  },
  {
    path: "/teacher/invitations/54630ddd-5fcf-4b40-8002-5cdf955de599",
    label: "teacher-rsvp",
    persona: "teacher",
  },
  {
    path: "/specialist/evaluations/6ab2456b-7af4-4ba9-a408-81350ea2c43d/assessments/new",
    label: "specialist-assessment-new",
    persona: "specialist",
  },
  {
    path: "/specialist/evaluations/6ab2456b-7af4-4ba9-a408-81350ea2c43d/reed",
    label: "specialist-reed",
    persona: "specialist",
  },
  {
    path: "/audit/actor/a6d92469-842e-4a47-a842-e66a45e85e10",
    label: "audit-actor",
    persona: "auditor",
  },
  {
    path: "/case-manager/meetings/54630ddd-5fcf-4b40-8002-5cdf955de599/prep",
    label: "cm-meeting-prep-notice",
    persona: "case_manager",
  },
  // Hedy Lamarr's annual review — IEP version is in `in_meeting` so the
  // prep page renders the attendance panel rather than the linear "next
  // step" card.
  {
    path: "/case-manager/meetings/a501c84d-7fbf-4eff-86ad-c68594c027b2/prep",
    label: "cm-meeting-prep-attendance",
    persona: "case_manager",
  },

  // Cycles 9–54 additions — admin, case-manager, parent, specialist,
  // and the regulations corridor.
  //
  // Admin surfaces:
  {
    path: "/admin/due-process",
    label: "admin-due-process",
    persona: "administrator",
  },
  {
    path: "/admin/caseloads",
    label: "admin-caseloads",
    persona: "administrator",
  },
  {
    path: "/admin/families",
    label: "admin-families",
    persona: "administrator",
  },
  // TODO: needs fixture id — guardian person ids are postgres-generated
  // and not deterministic across reseeds. /admin/families lists them;
  // capture the index for now.
  {
    path: "/admin/graph",
    label: "admin-graph",
    persona: "administrator",
  },
  {
    path: "/admin/machine",
    label: "admin-machine",
    persona: "administrator",
  },

  // Case-manager messaging (cycle 43):
  {
    path: "/case-manager/messages",
    label: "cm-messages-inbox",
    persona: "case_manager",
  },
  // TODO: needs fixture id — thread ids are postgres-generated and
  // not deterministic across reseeds. /case-manager/messages lists
  // them; capture the inbox for now.

  // Teacher messaging (cycle 71):
  {
    path: "/teacher/messages",
    label: "teacher-messages-inbox",
    persona: "teacher",
  },

  // Specialist messaging (cycle 72):
  {
    path: "/specialist/messages",
    label: "specialist-messages-inbox",
    persona: "specialist",
  },

  // Admin messaging (cycle 73):
  {
    path: "/admin/messages",
    label: "admin-messages-inbox",
    persona: "administrator",
  },

  // Audit messaging — auditor sees every thread, not audience-filtered (cycle 74):
  {
    path: "/audit/messages",
    label: "audit-messages-inbox",
    persona: "auditor",
  },

  // Parent surfaces:
  {
    path: "/parent/meetings",
    label: "parent-meetings",
    persona: "guardian",
  },
  // Ada's annual-review meeting (the case-manager prep entries above
  // address the same id; Grant is Ada's guardian so the visibility
  // gate resolves). Meeting ids are postgres-generated — if the seed
  // shifts this will 404 and the parent meetings index above remains
  // the reliable capture.
  {
    path: "/parent/meetings/54630ddd-5fcf-4b40-8002-5cdf955de599",
    label: "parent-meeting-detail",
    persona: "guardian",
  },
  {
    path: "/parent/messages",
    label: "parent-messages-inbox",
    persona: "guardian",
  },
  // TODO: needs fixture id — thread ids are postgres-generated and
  // not deterministic across reseeds. /parent/messages lists them;
  // capture the inbox for now.

  // Specialist eligibility (cycle 17) — sibling route to the existing
  // /specialist/evaluations/[id]; reuse Ada's evaluation id.
  {
    path: "/specialist/evaluations/6ab2456b-7af4-4ba9-a408-81350ea2c43d/eligibility",
    label: "specialist-eligibility",
    persona: "specialist",
  },

  // Regulations corridor (cycle 6). Visible to administrator,
  // case_manager, specialist, and auditor; capture under
  // administrator so it shares the admin nav.
  {
    path: "/regulations",
    label: "regulations-index",
    persona: "administrator",
  },
  {
    path: "/regulations/OBL-014",
    label: "regulations-obl-014",
    persona: "administrator",
  },
  {
    path: "/regulations/OBL-019",
    label: "regulations-obl-019",
    persona: "administrator",
  },

  // Cycle 75+ feed surfaces — per-persona activity stream.
  {
    path: "/parent/feed",
    label: "parent-feed",
    persona: "guardian",
  },
  {
    path: "/case-manager/feed",
    label: "cm-feed",
    persona: "case_manager",
  },
  {
    path: "/teacher/feed",
    label: "teacher-feed",
    persona: "teacher",
  },
  {
    path: "/specialist/feed",
    label: "specialist-feed",
    persona: "specialist",
  },
  {
    path: "/admin/feed",
    label: "admin-feed",
    persona: "administrator",
  },
  {
    path: "/audit/feed",
    label: "audit-feed",
    persona: "auditor",
  },
  {
    path: "/admin/messages/new",
    label: "admin-messages-new",
    persona: "administrator",
  },
];

// MacBook Pro logical resolutions are the primary targets — these are
// what a real reviewer sees on their actual screen.
const VIEWPORTS = {
  mbp14: { width: 1512, height: 982 }, // MacBook Pro 14" logical
  mbp16: { width: 1728, height: 1117 }, // MacBook Pro 16" logical
  desktop: { width: 1440, height: 900 }, // prototype standard
};

const chosen = args.viewport ?? "mbp14";
const ACTIVE_VIEWPORTS =
  chosen === "all"
    ? Object.entries(VIEWPORTS)
    : Object.entries(VIEWPORTS).filter(([k]) => k === chosen);

if (ACTIVE_VIEWPORTS.length === 0) {
  console.error(
    `Unknown --viewport=${chosen}. Choose: ${Object.keys(VIEWPORTS).join(", ")}, all`,
  );
  process.exit(2);
}

// Pull one personId per role from the DB. Skips kinds with no seeded
// user (returns undefined for the kind, which `routeToPersonaCookie`
// then treats as "no capture for this row").
function loadSeededPersonas() {
  // Docker is the dev DB; the SQL is small enough to drop here so the
  // script stays self-contained. If the container name ever drifts,
  // override with --db-container=<name>.
  const container = args["db-container"] ?? "iep-app-db";
  const sql = `SELECT DISTINCT ON (role) role, person_id FROM role_assignments WHERE (end_at IS NULL OR end_at > now()) ORDER BY role, person_id;`;
  let raw;
  try {
    raw = execSync(
      `docker exec -i ${container} psql -U postgres -d iep_app -t -A -F"|" -c "${sql}"`,
      { encoding: "utf-8" },
    );
  } catch (err) {
    console.error(
      `failed to query seeded personas via docker exec ${container}; is the DB up? (pnpm db:up)`,
    );
    throw err;
  }
  const map = {};
  for (const line of raw.split("\n")) {
    const [role, personId] = line.split("|");
    if (role && personId) map[role.trim()] = personId.trim();
  }
  return map;
}

async function setPersonaCookie(context, base, personId) {
  // Use the context's request API so the Set-Cookie that
  // /api/session/persona returns lands on the Playwright context that
  // the page will then use.
  const res = await context.request.post(`${base}/api/session/persona`, {
    data: { personId },
    headers: { "Content-Type": "application/json" },
  });
  if (!res.ok()) {
    throw new Error(
      `POST /api/session/persona => ${res.status()} ${res.statusText()}`,
    );
  }
}

async function main() {
  const seeded = loadSeededPersonas();
  console.log(`\napps/web snapshot`);
  console.log(`label:     ${LABEL}`);
  console.log(`base:      ${BASE}`);
  console.log(
    `viewports: ${ACTIVE_VIEWPORTS.map(([k, v]) => `${k} ${v.width}×${v.height}`).join(", ")}`,
  );
  console.log(`output:    ${OUT}`);
  console.log(
    `seeded:    ${Object.keys(seeded).length ? Object.keys(seeded).join(", ") : "(none — check pnpm db:up + seed)"}`,
  );
  console.log("");

  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ headless: true });
  const summary = { label: LABEL, base: BASE, captures: [] };
  let totalErrors = 0;
  let totalOverflow = 0;
  let skipped = 0;

  try {
    for (const r of ROUTES) {
      const personId = r.persona ? seeded[r.persona] : null;
      if (r.persona && !personId) {
        console.log(
          `  ${(r.label + " · skipped").padEnd(36)} no seeded ${r.persona}`,
        );
        skipped += 1;
        continue;
      }

      for (const [vp, viewport] of ACTIVE_VIEWPORTS) {
        process.stdout.write(`  ${(r.label + " · " + vp).padEnd(36)}`);
        const ctx = await browser.newContext({ viewport });
        const consoleErrors = [];
        try {
          if (personId) await setPersonaCookie(ctx, BASE, personId);
          const page = await ctx.newPage();
          page.on("console", (m) => {
            if (m.type() === "error") consoleErrors.push(m.text());
          });
          page.on("pageerror", (e) =>
            consoleErrors.push(`pageerror: ${e.message}`),
          );

          const url = `${BASE}${r.path}`;
          await page.goto(url, { waitUntil: "networkidle", timeout: 15000 });
          await page.waitForTimeout(400);

          const suffix = `-${vp}`;
          const foldPath = resolve(OUT, `${r.label}${suffix}-fold.jpg`);
          const fullPath = resolve(OUT, `${r.label}${suffix}-full.jpg`);
          await page.screenshot({
            path: foldPath,
            fullPage: false,
            type: "jpeg",
            quality: 78,
          });
          await page.screenshot({
            path: fullPath,
            fullPage: true,
            type: "jpeg",
            quality: 78,
          });

          const probe = await page.evaluate(() => {
            const doc = document.documentElement;
            return {
              title: document.title,
              h1: document.querySelector("h1")?.textContent?.trim() ?? null,
              fontFamilyBody: getComputedStyle(document.body).fontFamily,
              inter: getComputedStyle(document.body)
                .fontFamily.toLowerCase()
                .includes("inter"),
              legalLeakageInChrome: (() => {
                const acronyms = /(\bIDEA\b|\bPWN\b|\bARD\b|\bCFR\b|§\s?\d|OBL-\d)/;
                const chrome = Array.from(
                  document.querySelectorAll(
                    "h1, h2, h3, h4, button, [role=button]",
                  ),
                )
                  .map((el) => el.textContent || "")
                  .join(" | ");
                return acronyms.test(chrome);
              })(),
              horizontalOverflow: doc.scrollWidth > doc.clientWidth + 1,
              overflowDelta: Math.max(0, doc.scrollWidth - doc.clientWidth),
            };
          });

          summary.captures.push({
            ...r,
            viewport: vp,
            url,
            consoleErrors,
            probe,
            foldPath,
            fullPath,
          });
          totalErrors += consoleErrors.length;
          if (probe.horizontalOverflow) totalOverflow += 1;

          const errFlag =
            consoleErrors.length > 0 ? ` ⚠ ${consoleErrors.length} err` : "";
          const interFlag = probe.inter ? " ⚠ Inter" : "";
          const leakFlag = probe.legalLeakageInChrome ? " ⚠ leak" : "";
          const overflowFlag = probe.horizontalOverflow
            ? ` ⚠ overflow +${probe.overflowDelta}`
            : "";
          console.log(
            ` ✓ ${(probe.h1 ?? "—").slice(0, 28)}${errFlag}${interFlag}${leakFlag}${overflowFlag}`,
          );
        } catch (err) {
          summary.captures.push({
            ...r,
            viewport: vp,
            url: `${BASE}${r.path}`,
            error: err.message,
            consoleErrors,
          });
          console.log(` ✗ ${err.message}`);
        } finally {
          await ctx.close();
        }
      }
    }
  } finally {
    await browser.close();
  }

  writeFileSync(resolve(OUT, "summary.json"), JSON.stringify(summary, null, 2));
  console.log("");
  console.log(`summary:  ${resolve(OUT, "summary.json")}`);
  console.log(
    `captures: ${summary.captures.length}  errors: ${totalErrors}  overflow: ${totalOverflow}  skipped: ${skipped}`,
  );
  console.log("");
}

main().catch((err) => {
  console.error("snapshot failed:", err);
  process.exit(1);
});
