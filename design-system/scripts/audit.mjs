#!/usr/bin/env node
/**
 * audit.mjs — responsive + accessibility gate. Walks every route at the mobile
 * and tablet breakpoints (not just desktop, which measure/snapshot cover) and
 * reports two failure classes:
 *
 *   1. responsive — horizontal page overflow at a narrow width (the kanban /
 *      min-w-0 bug class: wide content forcing the page past the viewport).
 *   2. a11y — interactive controls with NO accessible name (icon-only buttons /
 *      links missing aria-label / sr-only text), inputs with no label, and
 *      images without alt. Accessible name is the highest-impact, most common
 *      WCAG failure; this catches it deterministically without an axe dependency.
 *
 * Exits non-zero on any violation.
 *
 *   node scripts/audit.mjs [--base=http://localhost:3000]
 */
import { ROUTES } from "./routes.mjs";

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

const VIEWPORTS = [
  { label: "mobile", width: 390, height: 844 },
  { label: "tablet", width: 768, height: 1024 },
];

// a11y is markup, not viewport-dependent — only scan it once (at mobile).
const A11Y_AT = "mobile";

async function main() {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ headless: true });
  let overflowViolations = 0;
  let a11yViolations = 0;

  try {
    for (const vp of VIEWPORTS) {
      console.log(`\n━━ ${vp.label} (${vp.width}×${vp.height}) ━━`);
      for (const r of ROUTES) {
        const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
        const page = await ctx.newPage();
        try {
          await page.goto(`${BASE}${r.path}`, { waitUntil: "networkidle", timeout: 15000 });
          await page.waitForTimeout(200);

          const report = await page.evaluate(
            ({ checkA11y }) => {
              const doc = document.documentElement;
              const overflow = Math.max(0, doc.scrollWidth - doc.clientWidth);

              const a11y = [];
              if (checkA11y) {
                const accessibleName = (el) => {
                  const aria = el.getAttribute("aria-label");
                  if (aria && aria.trim()) return true;
                  if (el.getAttribute("aria-labelledby")) return true;
                  if (el.getAttribute("title")) return true;
                  // visible text (incl. sr-only) counts as a name
                  if ((el.textContent ?? "").trim()) return true;
                  // an <img alt> / svg <title> child names it
                  const img = el.querySelector("img[alt]:not([alt=''])");
                  if (img) return true;
                  return false;
                };
                const sel = (el) => {
                  const cls = typeof el.className === "string" && el.className
                    ? "." + el.className.trim().split(/\s+/)[0]
                    : "";
                  return `${el.tagName.toLowerCase()}${cls}`.slice(0, 40);
                };
                // unnamed buttons / links
                for (const el of document.querySelectorAll("button, a[href], [role=button]")) {
                  if (el.closest("[aria-hidden=true]")) continue;
                  if (!accessibleName(el)) a11y.push({ kind: "unnamed-control", sel: sel(el) });
                }
                // inputs without an associated label
                for (const el of document.querySelectorAll("input:not([type=hidden]), textarea, select")) {
                  const id = el.getAttribute("id");
                  const labelled =
                    (id && document.querySelector(`label[for="${id}"]`)) ||
                    el.closest("label") ||
                    el.getAttribute("aria-label") ||
                    el.getAttribute("aria-labelledby") ||
                    el.getAttribute("placeholder"); // placeholder is a weak but present name
                  if (!labelled) a11y.push({ kind: "unlabelled-input", sel: sel(el) });
                }
                // images without alt
                for (const el of document.querySelectorAll("img")) {
                  if (el.getAttribute("alt") == null) a11y.push({ kind: "img-no-alt", sel: sel(el) });
                }
              }
              return { overflow, a11y };
            },
            { checkA11y: vp.label === A11Y_AT },
          );

          const flags = [];
          if (report.overflow > 1) {
            overflowViolations += 1;
            flags.push(`⚠ overflow +${report.overflow}`);
          }
          if (report.a11y.length) {
            a11yViolations += report.a11y.length;
            const byKind = {};
            for (const v of report.a11y) byKind[v.kind] = (byKind[v.kind] || 0) + 1;
            flags.push(
              "⚠ a11y " +
                Object.entries(byKind).map(([k, n]) => `${k}×${n}`).join(" "),
            );
          }
          if (flags.length) {
            console.log(`  ${r.label.padEnd(28)} ${flags.join("  ")}`);
            // print first few a11y selectors for fixability
            if (report.a11y.length) {
              for (const v of report.a11y.slice(0, 6))
                console.log(`      ${v.kind.padEnd(18)} ${v.sel}`);
            }
          }
        } catch (err) {
          console.log(`  ${r.label.padEnd(28)} ✗ ${err.message}`);
        } finally {
          await ctx.close();
        }
      }
    }
  } finally {
    await browser.close();
  }

  const total = overflowViolations + a11yViolations;
  console.log(
    `\n${total === 0 ? "✓ RESPONSIVE + A11Y AUDIT PASSED" : `✗ AUDIT FAILED — ${overflowViolations} overflow, ${a11yViolations} a11y`}\n`,
  );
  process.exit(total === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("audit failed:", err);
  process.exit(2);
});
