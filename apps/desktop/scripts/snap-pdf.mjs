#!/usr/bin/env node
/**
 * Snapshot the print routes for visual review. Two paths:
 *
 *   - Always: Playwright loads /print/reports/* at letter viewport
 *     with `emulateMedia({ media: "print" })`. Gives us PNG previews
 *     close to what the printed page looks like, without needing
 *     Electron in the loop. Fast.
 *
 *   - Optional (--pdf): also calls Playwright's `page.pdf()` to
 *     produce a real .pdf, then renders via `pdftoppm` if available.
 *     Closer to the Electron printToPDF output. Use when verifying
 *     fidelity before iter 5c.
 */
import { mkdirSync, existsSync } from "node:fs";
import { execSync, spawnSync } from "node:child_process";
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
const LABEL = args.label ?? `iter5a`;
const BASE = (args.base ?? "http://localhost:3030").replace(/\/$/, "");
const RENDER_PDF = args.pdf === "true";
const OUT = resolve(REPO, ".snapshots", LABEL);
mkdirSync(OUT, { recursive: true });

const db = new Database(resolve(REPO, "data/app.db"), { readonly: true });
const activeGoal = db
  .prepare(
    `SELECT g.id, g.student_id AS studentId, s.last_name AS lastName,
            g.status, COUNT(r.id) AS captures
     FROM goals g
     JOIN students s ON g.student_id = s.id
     LEFT JOIN assessment_results r ON r.goal_id = g.id
     WHERE g.status = 'active'
     GROUP BY g.id
     ORDER BY captures DESC
     LIMIT 1`,
  )
  .get();
const metGoal = db
  .prepare(
    `SELECT g.id, g.student_id AS studentId, s.last_name AS lastName, g.status
     FROM goals g JOIN students s ON g.student_id = s.id
     WHERE g.status = 'met' LIMIT 1`,
  )
  .get();
const emptyGoal = db
  .prepare(
    `SELECT g.id, g.student_id AS studentId, s.last_name AS lastName,
            g.status, COUNT(r.id) AS captures
     FROM goals g JOIN students s ON g.student_id = s.id
     LEFT JOIN assessment_results r ON r.goal_id = g.id
     GROUP BY g.id HAVING captures = 0 LIMIT 1`,
  )
  .get();
// Pick a student with the most active goals so the multi-goal templates
// have something interesting to render.
const multiGoalStudent = db
  .prepare(
    `SELECT s.id, s.last_name AS lastName, COUNT(g.id) AS nGoals
     FROM students s
     JOIN goals g ON g.student_id = s.id AND g.status = 'active'
     GROUP BY s.id
     ORDER BY nGoals DESC
     LIMIT 1`,
  )
  .get();
db.close();

const ROUTES = [
  activeGoal && {
    label: "01-active-goal-many-captures",
    url: `/print/reports/goal-trajectory-one-pager?goalId=${activeGoal.id}`,
  },
  metGoal && {
    label: "02-met-goal",
    url: `/print/reports/goal-trajectory-one-pager?goalId=${metGoal.id}`,
  },
  emptyGoal && {
    label: "03-empty-goal",
    url: `/print/reports/goal-trajectory-one-pager?goalId=${emptyGoal.id}`,
  },
  multiGoalStudent && {
    label: "10-iep-progress",
    url: `/print/reports/iep-progress-report?studentId=${multiGoalStudent.id}`,
  },
  multiGoalStudent && {
    label: "11-parent-summary",
    url: `/print/reports/parent-summary?studentId=${multiGoalStudent.id}`,
  },
].filter(Boolean);

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 816, height: 1056 }, // 8.5in × 11in @ 96dpi
  deviceScaleFactor: 2,
});
const page = await ctx.newPage();
await page.emulateMedia({ media: "print" });

for (const r of ROUTES) {
  const url = `${BASE}${r.url}`;
  try {
    await page.goto(url, { waitUntil: "networkidle", timeout: 20000 });
    // Wait for the print-ready flag the route sets after fonts.
    await page
      .waitForFunction(() => window.__PRINT_READY === true, { timeout: 5000 })
      .catch(() => {});
    await page.waitForTimeout(200);
    await page.screenshot({
      path: resolve(OUT, `${r.label}.png`),
      type: "png",
      fullPage: true,
    });
    if (RENDER_PDF) {
      const pdfPath = resolve(OUT, `${r.label}.pdf`);
      await page.pdf({
        path: pdfPath,
        format: "Letter",
        printBackground: true,
        margin: { top: "0.5in", right: "0.6in", bottom: "0.5in", left: "0.6in" },
        preferCSSPageSize: true,
      });
      // Render PDF → PNG for visual review (pdftoppm comes with poppler).
      const which = spawnSync("which", ["pdftoppm"], { encoding: "utf8" });
      if (which.status === 0) {
        execSync(`pdftoppm -r 144 -png "${pdfPath}" "${resolve(OUT, r.label + "-pdf")}"`);
      }
    }
    console.log(`${r.label.padEnd(36)} OK`);
  } catch (e) {
    console.error(`${r.label} FAIL: ${e.message}`);
  }
}

await browser.close();
