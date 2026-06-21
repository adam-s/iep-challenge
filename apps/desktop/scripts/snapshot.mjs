#!/usr/bin/env node
/**
 * Visual snapshot tool. Walks every route, screenshots fold + full at
 * desktop width, captures console errors, writes a JSON summary.
 *
 * Usage:
 *   node scripts/snapshot.mjs [--label=baseline] [--base=http://localhost:3030]
 *
 * Requires the dev server running. Resolves student/goal ids from
 * the DB so deep-link routes capture real seeded data.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import Database from "better-sqlite3";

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
const LABEL =
  args.label ?? `snap-${new Date().toISOString().replace(/[:.]/g, "-")}`;
const BASE = (args.base ?? "http://localhost:3030").replace(/\/$/, "");
const OUT = resolve(REPO, ".snapshots", LABEL);
mkdirSync(OUT, { recursive: true });

// Resolve real ids — pick a "fast-learner" student (Aiyana Reyes) with a
// "met" goal so the snapshot captures a populated trajectory.
const dbPath = process.env.IEP_DB_PATH ?? resolve(REPO, "data/app.db");
let fastLearnerStudent;
let fastLearnerMetGoal;
let fastLearnerActiveGoal;
let reductionStudent;
let reductionGoal;
let templateId;
try {
  const db = new Database(dbPath, { readonly: true, fileMustExist: true });
  fastLearnerStudent = db
    .prepare("SELECT id FROM students WHERE notes LIKE '%Quick to generalize%' LIMIT 1")
    .get()?.id;
  if (fastLearnerStudent) {
    fastLearnerMetGoal = db
      .prepare("SELECT id FROM goals WHERE student_id = ? AND status = 'met' LIMIT 1")
      .get(fastLearnerStudent)?.id;
    fastLearnerActiveGoal = db
      .prepare("SELECT id FROM goals WHERE student_id = ? AND status = 'active' LIMIT 1")
      .get(fastLearnerStudent)?.id;
  }
  reductionStudent = db
    .prepare("SELECT id FROM students WHERE notes LIKE '%BIP in place%' LIMIT 1")
    .get()?.id;
  if (reductionStudent) {
    reductionGoal = db
      .prepare(
        "SELECT id FROM goals WHERE student_id = ? AND baseline_mean > criterion_target LIMIT 1",
      )
      .get(reductionStudent)?.id;
  }
  templateId = db.prepare("SELECT id FROM assessment_templates LIMIT 1").get()?.id;
  db.close();
} catch (e) {
  console.error("DB lookup failed:", e.message);
}

const DESKTOP_ROUTES = [
  { path: "/students", label: "01-students" },
  { path: "/library", label: "02-library" },
  { path: "/library?kind=frequency", label: "03-library-frequency" },
  { path: "/connect", label: "04-connect" },
  ...(fastLearnerStudent
    ? [{ path: `/students/${fastLearnerStudent}`, label: "05-student-detail" }]
    : []),
  ...(fastLearnerStudent && fastLearnerMetGoal
    ? [
        {
          path: `/students/${fastLearnerStudent}/goals/${fastLearnerMetGoal}`,
          label: "06-goal-met",
        },
      ]
    : []),
  ...(fastLearnerStudent && fastLearnerActiveGoal
    ? [
        {
          path: `/students/${fastLearnerStudent}/goals/${fastLearnerActiveGoal}`,
          label: "07-goal-active",
        },
      ]
    : []),
  ...(reductionStudent
    ? [{ path: `/students/${reductionStudent}`, label: "08-reduction-student" }]
    : []),
  ...(reductionStudent && reductionGoal
    ? [
        {
          path: `/students/${reductionStudent}/goals/${reductionGoal}`,
          label: "09-reduction-goal",
        },
      ]
    : []),
  ...(templateId
    ? [{ path: `/builder/${templateId}`, label: "10-builder" }]
    : []),
];

const browser = await chromium.launch();
const desktopCtx = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
});
const desktopPage = await desktopCtx.newPage();

console.log(`\nsnapshot: ${DESKTOP_ROUTES.length} routes -> ${OUT}\n`);

const results = [];
for (const route of DESKTOP_ROUTES) {
  const page = desktopPage;
  const consoleErrors = [];
  page.removeAllListeners("console");
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  const url = `${BASE}${route.path}`;
  const start = Date.now();
  let status = "ok";
  let httpStatus;
  try {
    const resp = await page.goto(url, {
      waitUntil: "networkidle",
      timeout: 15000,
    });
    httpStatus = resp?.status();
    await page.screenshot({
      path: resolve(OUT, `${route.label}.fold.jpeg`),
      type: "jpeg",
      quality: 85,
    });
    await page.screenshot({
      path: resolve(OUT, `${route.label}.full.jpeg`),
      type: "jpeg",
      quality: 85,
      fullPage: true,
    });
  } catch (e) {
    status = "error";
    console.error(`[snapshot] ${route.path}:`, e.message);
  }
  results.push({
    path: route.path,
    label: route.label,
    httpStatus,
    status,
    durationMs: Date.now() - start,
    consoleErrors,
  });
  process.stdout.write(`  ${route.path.padEnd(60)} ${httpStatus ?? "—"}\n`);
}

writeFileSync(
  resolve(OUT, "summary.json"),
  JSON.stringify({ label: LABEL, base: BASE, routes: results }, null, 2),
);
await browser.close();
console.log(`\nwrote ${results.length} routes to ${OUT}`);
