#!/usr/bin/env node
/**
 * Visual snapshot tool for iep-app-shells. Walks every route, screenshots
 * fold + full at desktop width, captures console errors, writes a JSON
 * summary. Lifted from prototypes/iep-ard-lifecycle/scripts/snapshot.mjs.
 *
 * Usage:
 *   node scripts/snapshot.mjs [--label=baseline] [--base=http://localhost:3010]
 */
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
const BASE = (args.base ?? "http://localhost:3010").replace(/\/$/, "");
const OUT = resolve(REPO, ".snapshots", LABEL);
mkdirSync(OUT, { recursive: true });

const ROUTES = [
  { path: "/", label: "home" },
  // App-shell surfaces
  { path: "/mail", label: "mail" },
  { path: "/chat", label: "chat" },
  { path: "/kanban", label: "kanban" },
  { path: "/calendar", label: "calendar" },
  { path: "/files", label: "files" },
  // Dashboards
  { path: "/dashboards/overview", label: "db-overview" },
  { path: "/dashboards/analytics", label: "db-analytics" },
  { path: "/dashboards/ops", label: "db-ops" },
  { path: "/dashboards/pipeline", label: "db-pipeline" },
  // Monitoring (translated from the Dalfin ICU motif)
  { path: "/monitoring", label: "monitoring-caseload" },
  { path: "/monitoring/alex-r", label: "monitoring-student" },
  { path: "/monitoring/probe", label: "monitoring-probe" },
  { path: "/monitoring/tier-review", label: "monitoring-tier-review" },
  { path: "/monitoring/aim-line", label: "monitoring-aim-line" },
  { path: "/monitoring/heatmap", label: "monitoring-heatmap" },
  { path: "/queue", label: "queue" },
  // Composer
  { path: "/composer", label: "composer-plan" },
  { path: "/composer/goal", label: "composer-goal" },
  { path: "/composer/progress-note", label: "composer-progress-note" },
  // Admin / district
  { path: "/admin/compliance", label: "admin-compliance" },
  { path: "/admin/caseloads", label: "admin-caseloads" },
  { path: "/admin/due-process", label: "admin-due-process" },
  // Back-of-house logs
  { path: "/file", label: "cumulative-file" },
  { path: "/log/service", label: "log-service" },
  { path: "/log/behavior", label: "log-behavior" },
  // Specialist surfaces
  { path: "/reed", label: "specialist-reed" },
  { path: "/fba", label: "specialist-fba" },
  { path: "/transition", label: "specialist-transition" },
  // Identification + lighter-plan
  { path: "/pipeline", label: "identification-pipeline" },
  { path: "/eligibility", label: "identification-eligibility" },
  { path: "/section-504", label: "identification-504" },
  // Family lens
  { path: "/family", label: "family-home" },
  { path: "/family/consents", label: "family-consents" },
  { path: "/family/meeting-prep", label: "family-meeting-prep" },
  // Records / settings
  { path: "/students/alex-r", label: "student-detail" },
  { path: "/families/rivera", label: "family-detail" },
  { path: "/settings", label: "settings" },
  { path: "/profile", label: "profile" },
  // Auth
  { path: "/sign-in", label: "sign-in" },
  { path: "/sign-up", label: "sign-up" },
  { path: "/welcome", label: "welcome" },
  { path: "/access-denied", label: "access-denied" },
  // Gallery
  { path: "/gallery", label: "gallery-index" },
  { path: "/gallery/typography", label: "gallery-typography" },
  { path: "/gallery/buttons", label: "gallery-buttons" },
  { path: "/gallery/inputs", label: "gallery-inputs" },
  { path: "/gallery/cards", label: "gallery-cards" },
  { path: "/gallery/lists", label: "gallery-lists" },
  { path: "/gallery/tables", label: "gallery-tables" },
  { path: "/gallery/empty-states", label: "gallery-empty" },
  { path: "/gallery/feedback", label: "gallery-feedback" },
  { path: "/gallery/overlays", label: "gallery-overlays" },
  { path: "/gallery/charts", label: "gallery-charts" },
  { path: "/gallery/badges", label: "gallery-badges" },
  { path: "/gallery/navigation", label: "gallery-navigation" },
  { path: "/gallery/timeline", label: "gallery-timeline" },
  { path: "/gallery/avatars", label: "gallery-avatars" },
  // Compositions
  { path: "/compositions", label: "compositions-index" },
  { path: "/compositions/split-view", label: "comp-split-view" },
  { path: "/compositions/master-detail-drawer", label: "comp-drawer" },
  { path: "/compositions/hub-and-spoke", label: "comp-hub" },
  { path: "/compositions/wizard", label: "comp-wizard" },
  { path: "/compositions/focus-mode", label: "comp-focus" },
  { path: "/compositions/threshold-confirm", label: "comp-threshold" },
  { path: "/compositions/revision-diff", label: "comp-revision-diff" },
  { path: "/compositions/time-cursor", label: "comp-time-cursor" },
  { path: "/compositions/decision-tree", label: "comp-decision-tree" },
];

const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 820, height: 1180 }, // iPad portrait
  mobile: { width: 390, height: 844 }, // iPhone 14
};

const chosen = args.viewport ?? "all";
const ACTIVE_VIEWPORTS =
  chosen === "all"
    ? Object.entries(VIEWPORTS)
    : Object.entries(VIEWPORTS).filter(([k]) => k === chosen);

async function main() {
  console.log(`\niep-app-shells snapshot`);
  console.log(`label:     ${LABEL}`);
  console.log(`base:      ${BASE}`);
  console.log(`viewports: ${ACTIVE_VIEWPORTS.map(([k, v]) => `${k} ${v.width}×${v.height}`).join(", ")}`);
  console.log(`routes:    ${ROUTES.length}`);
  console.log(`output:    ${OUT}\n`);

  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ headless: true });
  const summary = { label: LABEL, base: BASE, captures: [] };
  let totalErrors = 0;
  let totalOverflow = 0;

  try {
    for (const r of ROUTES) {
      const rowFlags = [];
      for (const [vp, viewport] of ACTIVE_VIEWPORTS) {
        process.stdout.write(`  ${(r.label + " · " + vp).padEnd(36)}`);
        const ctx = await browser.newContext({ viewport });
        const page = await ctx.newPage();
        const consoleErrors = [];
        page.on("console", (m) => {
          if (m.type() === "error") consoleErrors.push(m.text());
        });
        page.on("pageerror", (e) => consoleErrors.push(`pageerror: ${e.message}`));
        const url = `${BASE}${r.path}`;
        try {
          await page.goto(url, { waitUntil: "networkidle", timeout: 15000 });
          await page.waitForTimeout(400);
          const suffix = vp === "desktop" ? "" : `-${vp}`;
          const foldPath = resolve(OUT, `${r.label}${suffix}-fold.jpg`);
          const fullPath = resolve(OUT, `${r.label}${suffix}-full.jpg`);
          await page.screenshot({ path: foldPath, fullPage: false, type: "jpeg", quality: 78 });
          await page.screenshot({ path: fullPath, fullPage: true, type: "jpeg", quality: 78 });

          const probe = await page.evaluate(() => {
            const doc = document.documentElement;
            return {
              title: document.title,
              h1: document.querySelector("h1")?.textContent?.trim() ?? null,
              fontFamilyBody: getComputedStyle(document.body).fontFamily,
              inter: getComputedStyle(document.body).fontFamily.toLowerCase().includes("inter"),
              legalLeakageInChrome: (() => {
                const acronyms = /(\bIDEA\b|\bPWN\b|\bARD\b|\bCFR\b|§\s?\d|OBL-\d)/;
                const chrome = Array.from(
                  document.querySelectorAll("h1, h2, h3, h4, button, [role=button]"),
                )
                  .map((el) => el.textContent || "")
                  .join(" | ");
                return acronyms.test(chrome);
              })(),
              // Horizontal overflow detector: scroll width vs. client width.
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
          const errFlag = consoleErrors.length > 0 ? ` ⚠ ${consoleErrors.length} err` : "";
          const interFlag = probe.inter ? " ⚠ Inter" : "";
          const leakFlag = probe.legalLeakageInChrome ? " ⚠ leak" : "";
          const overflowFlag = probe.horizontalOverflow
            ? ` ⚠ overflow +${probe.overflowDelta}`
            : "";
          if (probe.horizontalOverflow) rowFlags.push(`${vp}+${probe.overflowDelta}`);
          console.log(
            ` ✓ ${(probe.h1 ?? "—").slice(0, 28)}${errFlag}${interFlag}${leakFlag}${overflowFlag}`,
          );
        } catch (err) {
          summary.captures.push({
            ...r,
            viewport: vp,
            url,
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
  console.log(`\nsummary: ${resolve(OUT, "summary.json")}`);
  console.log(
    `captures: ${summary.captures.length}  errors: ${totalErrors}  overflow: ${totalOverflow}\n`,
  );
}

main().catch((err) => {
  console.error("snapshot failed:", err);
  process.exit(1);
});
