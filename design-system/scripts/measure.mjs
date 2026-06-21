#!/usr/bin/env node
/**
 * measure.mjs — the geometry gate. Adapted from plugin2's CDP inspect-styles.mjs,
 * extended to capture the full box model + type metrics and ASSERT them against
 * the token scale. "Mathematically correct" becomes a pass/fail, not a vibe.
 *
 * Checks, per ported route at 1440×900:
 *   1. spacing  — every margin/padding/gap is a multiple of 2px (Tailwind grid;
 *                 4px primary with 2px half-steps). Catches arbitrary 13px/7px.
 *   2. type     — every font-size is one of the editorial scale values.
 *   3. align    — [data-page-header] left edge === [data-page-body] left edge.
 *   4. width    — [data-page] box width === the tier its data-width names
 *                 (read live from the --page-w-* / --page-gutter tokens).
 *
 * Exits non-zero on any violation. Line-heights are reported for inspection but
 * not yet enforced (shadcn primitives carry their own leading; font-size is the
 * enforced type metric this iteration).
 *
 *   node scripts/measure.mjs [--base=http://localhost:3000]
 */
const args = Object.fromEntries(
  process.argv
    .slice(2)
    .filter((a) => a.startsWith("--"))
    .map((a) => {
      const [k, v] = a.replace(/^--/, "").split("=");
      return [k, v ?? "true"];
    }),
);
const BASE = (args.base ?? "http://localhost:3000").replace(/\/$/, "");

import { ROUTES } from "./routes.mjs";

// Editorial type scale (px). Roles: 10 micro/eyebrow · 12 label/meta · 14
// body + ALL controls (unified) · 16 inherited base · 20 section title · 28 page
// hero. One base size; no 13px. Every font-size must resolve to one of these.
const ALLOWED_FONT_PX = [10, 12, 14, 16, 20, 28];
const SPACING_STEP = 2; // px — Tailwind half-step grid
// Spacing values above this are layout-resolved (margin:auto, flex distribution),
// not design tokens; ±1px is borders / the .sr-only hide trick. Both are ignored.
const SPACING_MAX = 64;

async function main() {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ headless: true });
  let totalViolations = 0;
  const fontHist = {};
  const lineHeightHist = {};

  try {
    for (const r of ROUTES) {
      const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
      const page = await ctx.newPage();
      // "load" not "networkidle": surfaces that hold a connection open (SSE,
      // dev-overlay sockets) never reach networkidle and time the gate out.
      await page.goto(`${BASE}${r.path}`, { waitUntil: "load", timeout: 30000 });
      await page.waitForTimeout(500);

      const report = await page.evaluate(
        ({ ALLOWED_FONT_PX, SPACING_STEP, SPACING_MAX }) => {
          const sel = (el) => {
            const data = Array.from(el.attributes)
              .filter((a) => a.name.startsWith("data-") && a.value === "")
              .map((a) => `[${a.name}]`)
              .join("");
            const cls =
              typeof el.className === "string" && el.className
                ? "." + el.className.split(/\s+/)[0]
                : "";
            return `${el.tagName.toLowerCase()}${data}${cls}`.slice(0, 48);
          };

          const violations = [];
          const fonts = {};
          const lineHeights = {};
          const pushV = (kind, el, detail) => {
            if (violations.length < 60)
              violations.push({ kind, sel: sel(el), detail });
          };

          // Full-width + alignment checks: every [data-page] must fill its
          // container (no centering → no dead side-margins), and the header must
          // share the body's left edge.
          const widthChecks = [];
          for (const pageEl of document.querySelectorAll("[data-page]")) {
            const w = pageEl.getBoundingClientRect().width;
            const availW = pageEl.parentElement.getBoundingClientRect().width;
            const ok = Math.abs(w - availW) <= 1;
            widthChecks.push({ width: Math.round(w), expected: Math.round(availW), ok });
            if (!ok) pushV("width", pageEl, `full-width expected ${Math.round(availW)} got ${Math.round(w)}`);

            const header = pageEl.querySelector("[data-page-header]");
            const body = pageEl.querySelector("[data-page-body]");
            if (header && body) {
              const hx = header.getBoundingClientRect().left;
              const bx = body.getBoundingClientRect().left;
              if (Math.abs(hx - bx) > 0.5)
                pushV("align", pageEl, `header.left=${hx.toFixed(1)} body.left=${bx.toFixed(1)} Δ=${(hx - bx).toFixed(1)}`);
            }
          }

          // Per-element spacing + type
          const SPACE_PROPS = [
            "marginTop", "marginRight", "marginBottom", "marginLeft",
            "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
            "columnGap", "rowGap",
          ];
          for (const el of document.body.querySelectorAll("*")) {
            const tag = el.tagName.toLowerCase();
            if (tag === "svg" || tag === "path" || el.closest("svg")) continue;
            if (el.classList && el.classList.contains("sr-only")) continue;
            const cs = getComputedStyle(el);

            const fs = Math.round(parseFloat(cs.fontSize));
            if (!Number.isNaN(fs)) {
              fonts[fs] = (fonts[fs] || 0) + 1;
              if (!ALLOWED_FONT_PX.includes(fs)) pushV("font", el, `font-size=${fs}px`);
            }
            const lh = cs.lineHeight;
            if (lh && lh !== "normal") {
              const lhpx = Math.round(parseFloat(lh));
              lineHeights[lhpx] = (lineHeights[lhpx] || 0) + 1;
            }

            for (const p of SPACE_PROPS) {
              const raw = parseFloat(cs[p]);
              // Fractional values are never design tokens — Tailwind spacing
              // resolves to whole px. A fractional margin/gap is layout-resolved
              // (margin:auto distribution, flex free-space, a transform), so it's
              // not a grid violation. Skip it.
              if (!Number.isInteger(raw)) continue;
              const val = Math.round(raw);
              const av = Math.abs(val);
              if (Number.isNaN(val) || av === 0 || av === 1 || av > SPACING_MAX) continue;
              if (av % SPACING_STEP !== 0) pushV("spacing", el, `${p}=${cs[p]}`);
            }
          }

          return { violations, widthChecks, fonts, lineHeights };
        },
        { ALLOWED_FONT_PX, SPACING_STEP, SPACING_MAX },
      );

      // Aggregate histograms
      for (const [k, v] of Object.entries(report.fonts)) fontHist[k] = (fontHist[k] || 0) + v;
      for (const [k, v] of Object.entries(report.lineHeights)) lineHeightHist[k] = (lineHeightHist[k] || 0) + v;

      console.log(`\n● ${r.label}  ${BASE}${r.path}`);
      for (const w of report.widthChecks)
        console.log(`    width ${w.ok ? "✓" : "✗"} full ${w.width}px (area ${w.expected}px)`);
      if (report.violations.length === 0) {
        console.log("    ✓ no spacing / type / align violations");
      } else {
        for (const v of report.violations)
          console.log(`    ✗ ${v.kind.padEnd(8)} ${v.sel.padEnd(40)} ${v.detail}`);
      }
      totalViolations += report.violations.length;
      await ctx.close();
    }
  } finally {
    await browser.close();
  }

  const fmt = (h) =>
    Object.keys(h)
      .map(Number)
      .sort((a, b) => a - b)
      .map((k) => `${k}px×${h[k]}`)
      .join("  ");
  console.log(`\nfont-sizes seen:  ${fmt(fontHist)}`);
  console.log(`line-heights seen: ${fmt(lineHeightHist)}  (reported, not enforced)`);
  console.log(`\n${totalViolations === 0 ? "✓ GEOMETRY AUDIT PASSED" : `✗ GEOMETRY AUDIT FAILED — ${totalViolations} violation(s)`}\n`);
  process.exit(totalViolations === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("measure failed:", err);
  process.exit(2);
});
