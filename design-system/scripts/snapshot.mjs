#!/usr/bin/env node
/**
 * snapshot.mjs — visual receipt for the design system. Walks the ported
 * routes, screenshots fold + full at desktop width, flags horizontal overflow
 * and any raw font that isn't Geist. Adapted from the prototype's snapshot.mjs.
 *
 * Capture is at 1920px (real desktop layout); saved JPEGs are downscaled so the
 * longest edge is under --max-edge (default 960px). Vision models bill per
 * megapixel — the receipt stays faithful, the review stays cheap.
 *
 *   node scripts/snapshot.mjs [--label=baseline] [--base=http://localhost:3000] [--max-edge=960]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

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
const BASE = (args.base ?? "http://localhost:3000").replace(/\/$/, "");
const OUT = resolve(REPO, ".snapshots", LABEL);
mkdirSync(OUT, { recursive: true });
// --only=overview,people → capture just routes whose path/label matches one of these.
const ONLY = args.only ? String(args.only).split(",").filter(Boolean) : null;

// We CAPTURE at full desktop width (1920) so the responsive grid renders the way
// a real user sees it — shrinking the viewport would collapse the lg layout and
// make the receipt lie. But the saved JPEGs are then DOWNSCALED so the longest
// edge is under MAX_EDGE px. Vision models bill by megapixel, so a 1920px receipt
// costs ~4× a sub-1000px one for zero extra signal. Keep the capture honest, ship
// the review artifact cheap. Override with --max-edge=<px>.
const MAX_EDGE = Number(args["max-edge"] ?? 960);

// Screenshot → Buffer → downscale (longest edge ≤ MAX_EDGE) → write JPEG.
async function shoot(page, outPath, fullPage) {
  const buf = await page.screenshot({ type: "jpeg", quality: 80, fullPage });
  await sharp(buf)
    .resize(MAX_EDGE, MAX_EDGE, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 78 })
    .toFile(outPath);
}

import { ROUTES } from "./routes.mjs";

// Capture viewport — defaults to desktop; override to spot-check responsive
// breakpoints (e.g. --width=390 --height=844 for mobile, --width=768 tablet).
const VIEWPORT = {
  width: Number(args.width ?? 1920),
  height: Number(args.height ?? 1080),
};

async function main() {
  console.log(`\ndesign-system snapshot\nlabel: ${LABEL}\nbase:  ${BASE}\nmax-edge: ${MAX_EDGE}px (capture 1920, downscaled)\n`);
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ headless: true });
  const summary = { label: LABEL, base: BASE, captures: [] };
  let totalOverflow = 0;

  try {
    for (const r of ROUTES) {
      if (ONLY && !ONLY.some((o) => r.path.includes(o) || r.label.includes(o))) continue;
      process.stdout.write(`  ${r.label.padEnd(20)}`);
      const ctx = await browser.newContext({ viewport: VIEWPORT });
      const page = await ctx.newPage();
      const consoleErrors = [];
      page.on("pageerror", (e) => consoleErrors.push(`pageerror: ${e.message}`));
      const url = `${BASE}${r.path}`;
      try {
        await page.goto(url, { waitUntil: "networkidle", timeout: 15000 });
        await page.waitForTimeout(350);
        await shoot(page, resolve(OUT, `${r.label}-fold.jpg`), false);
        await shoot(page, resolve(OUT, `${r.label}-full.jpg`), true);
        const probe = await page.evaluate(() => {
          const doc = document.documentElement;
          return {
            h1: document.querySelector("h1")?.textContent?.trim() ?? null,
            fontBody: getComputedStyle(document.body).fontFamily,
            notGeist: !getComputedStyle(document.body).fontFamily.toLowerCase().includes("geist"),
            horizontalOverflow: doc.scrollWidth > doc.clientWidth + 1,
            overflowDelta: Math.max(0, doc.scrollWidth - doc.clientWidth),
          };
        });
        summary.captures.push({ ...r, url, consoleErrors, probe });
        if (probe.horizontalOverflow) totalOverflow += 1;
        console.log(
          ` ✓ ${(probe.h1 ?? "—").slice(0, 30)}` +
            (probe.notGeist ? " ⚠ not-Geist" : "") +
            (probe.horizontalOverflow ? ` ⚠ overflow +${probe.overflowDelta}` : "") +
            (consoleErrors.length ? ` ⚠ ${consoleErrors.length} err` : ""),
        );
      } catch (err) {
        summary.captures.push({ ...r, url, error: err.message, consoleErrors });
        console.log(` ✗ ${err.message}`);
      } finally {
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
  }

  writeFileSync(resolve(OUT, "summary.json"), JSON.stringify(summary, null, 2));
  console.log(`\noutput:   ${OUT}\noverflow: ${totalOverflow}\n`);
}

main().catch((err) => {
  console.error("snapshot failed:", err);
  process.exit(1);
});
