#!/usr/bin/env node
/**
 * Visual snapshot tool for iep-ard-lifecycle. Slimmer cousin of the
 * iep-case-management snapshot — captures the four ARD routes at desktop
 * width and writes JPEGs + a summary so we can eyeball "the chart looks
 * right" without manually clicking.
 *
 * Usage:
 *   node scripts/snapshot.mjs [--label=baseline] [--base=http://localhost:3002]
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
const BASE = (args.base ?? "http://localhost:3002").replace(/\/$/, "");
const OUT = resolve(REPO, ".snapshots", LABEL);
mkdirSync(OUT, { recursive: true });

const ROUTES = [
  { path: "/", label: "overview" },
  { path: "/ards", label: "ards" },
  { path: "/scenarios", label: "scenarios" },
  { path: "/scenarios/happy-path-annual", label: "scenario-happy" },
  { path: "/scenarios/recess-blocked-campus-danger", label: "scenario-blocked" },
  { path: "/scenarios/recess-blocked-expellable-offense", label: "scenario-expellable" },
  { path: "/scenarios/amendment-allowed-accommodation", label: "scenario-amend" },
  { path: "/machine", label: "machine" },
];

const VIEWPORT = { width: 1440, height: 900 };

async function main() {
  console.log(`\niep-ard-lifecycle snapshot`);
  console.log(`label:    ${LABEL}`);
  console.log(`base:     ${BASE}`);
  console.log(`viewport: ${VIEWPORT.width}×${VIEWPORT.height}`);
  console.log(`output:   ${OUT}\n`);

  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ headless: true });
  const summary = { label: LABEL, base: BASE, captures: [] };

  try {
    for (const r of ROUTES) {
      process.stdout.write(`  ${r.label.padEnd(22)}`);
      const ctx = await browser.newContext({ viewport: VIEWPORT });
      const page = await ctx.newPage();
      const consoleErrors = [];
      page.on("console", (m) => {
        if (m.type() === "error") consoleErrors.push(m.text());
      });
      page.on("pageerror", (e) => consoleErrors.push(`pageerror: ${e.message}`));
      const url = `${BASE}${r.path}`;
      await page.goto(url, { waitUntil: "networkidle" });
      // Give client components a beat to mount + chart to render.
      await page.waitForTimeout(600);
      const foldPath = resolve(OUT, `${r.label}-fold.jpg`);
      const fullPath = resolve(OUT, `${r.label}-full.jpg`);
      await page.screenshot({ path: foldPath, fullPage: false, type: "jpeg", quality: 80 });
      await page.screenshot({ path: fullPath, fullPage: true, type: "jpeg", quality: 80 });

      const probe = await page.evaluate(() => {
        const nodes = document.querySelectorAll("svg rect");
        const blackRects = Array.from(nodes).filter((n) => {
          const f = (n.getAttribute("fill") || "").toLowerCase();
          return f === "#000" || f === "#000000" || f === "black";
        }).length;
        return {
          title: document.title,
          h1: document.querySelector("h1, h2")?.textContent?.trim() ?? null,
          svgRectCount: nodes.length,
          blackRects,
          textInSvg: document.querySelectorAll("svg text").length,
        };
      });

      summary.captures.push({ ...r, url, consoleErrors, probe, foldPath, fullPath });
      await ctx.close();
      const flag = probe.blackRects > 0 ? " ⚠ black rects" : "";
      console.log(` ✓ rects=${probe.svgRectCount} text=${probe.textInSvg}${flag}${consoleErrors.length ? ` errors=${consoleErrors.length}` : ""}`);
    }
  } finally {
    await browser.close();
  }

  writeFileSync(resolve(OUT, "summary.json"), JSON.stringify(summary, null, 2));
  console.log(`\nsummary: ${resolve(OUT, "summary.json")}\n`);
}

main().catch((err) => {
  console.error("snapshot failed:", err);
  process.exit(1);
});
