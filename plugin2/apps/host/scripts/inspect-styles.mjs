#!/usr/bin/env node
/**
 * inspect-styles.mjs — CDP-based style diagnostic.
 *
 * Launches Playwright at a specified viewport, walks every
 * scroll-relevant element on the page, and reports computed
 * styles + bounding boxes + scroll heights. Used for diagnosing
 * "why doesn't this scroll" / "why is this content clipped" /
 * "is this overflow:hidden cutting things off" — the same kind
 * of inspection you'd do in DevTools, but scripted so the
 * numbers can be diffed across iterations.
 *
 * Usage:
 *   pnpm exec tsx scripts/inspect-styles.mjs            # default route + viewport
 *   ROUTE=/people pnpm exec tsx scripts/inspect-styles.mjs
 *   VIEWPORT_W=375 VIEWPORT_H=812 pnpm exec tsx scripts/inspect-styles.mjs
 *   PORT=3000 ROUTE=/matters/demo-001 VIEWPORT_W=375 VIEWPORT_H=812 \
 *     pnpm exec tsx scripts/inspect-styles.mjs
 */
import { chromium } from "playwright";

const PORT = process.env.PORT ?? "3000";
const ROUTE = process.env.ROUTE ?? "/matters/demo-001";
const VIEWPORT_W = Number(process.env.VIEWPORT_W ?? "375");
const VIEWPORT_H = Number(process.env.VIEWPORT_H ?? "812");
const URL = `http://localhost:${PORT}${ROUTE}`;

async function main() {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: { width: VIEWPORT_W, height: VIEWPORT_H },
  });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  
  await page.waitForTimeout(600);

  const report = await page.evaluate(() => {
    function inspect(el) {
      const cs = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      const dataAttrs = {};
      for (const a of el.attributes) {
        if (a.name.startsWith("data-")) dataAttrs[a.name] = a.value;
      }
      const cls = typeof el.className === "string" ? el.className : "";
      const overflowY = cs.overflowY;
      const overflowX = cs.overflowX;
      const scrollH = el.scrollHeight;
      const clientH = el.clientHeight;
      const scrollW = el.scrollWidth;
      const clientW = el.clientWidth;
      const overflowsVertically = scrollH > clientH + 1;
      const overflowsHorizontally = scrollW > clientW + 1;
      const scrollsY =
        (overflowY === "auto" || overflowY === "scroll") &&
        overflowsVertically;
      const clipsY =
        (overflowY === "hidden" || cs.overflow === "hidden") &&
        overflowsVertically;
      return {
        tag: el.tagName.toLowerCase(),
        id: el.id || undefined,
        cls: cls ? cls.slice(0, 60) : undefined,
        data: Object.keys(dataAttrs).length > 0 ? dataAttrs : undefined,
        box: {
          x: Math.round(box.x),
          y: Math.round(box.y),
          w: Math.round(box.width),
          h: Math.round(box.height),
        },
        
        display: cs.display,
        position: cs.position,
        overflow: cs.overflow,
        overflowY,
        overflowX,
        flexDirection: cs.flexDirection,
        height: cs.height,
        maxHeight: cs.maxHeight,
        minHeight: cs.minHeight,
        
        scrollH,
        clientH,
        scrollW,
        clientW,
        
        overflowsVertically,
        overflowsHorizontally,
        scrollsY,
        clipsY,
      };
    }

    
    const selectors = [
      "html",
      "body",
      "[data-page-shell]",
      "[data-page-body-wrapper]",
      "[data-page-body]",
      "[data-matter-shell-content]",
      "[data-document-page-grid]",
      "[data-matter-overview-grid]",
      "[data-sidebar-nav]",
      "[data-global-topbar]",
      "aside",
      "main",
      "nav",
    ];
    const seen = new Set();
    const interesting = [];
    for (const sel of selectors) {
      for (const el of document.querySelectorAll(sel)) {
        if (!seen.has(el)) {
          seen.add(el);
          interesting.push(el);
        }
      }
    }

    
    interesting.sort((a, b) => {
      const pos = a.compareDocumentPosition(b);
      if (pos & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
      if (pos & Node.DOCUMENT_POSITION_PRECEDING) return 1;
      return 0;
    });

    return {
      viewport: { w: window.innerWidth, h: window.innerHeight },
      windowScrollY: window.scrollY,
      documentElementScrollH: document.documentElement.scrollHeight,
      bodyScrollH: document.body.scrollHeight,
      elements: interesting.map(inspect),
    };
  });

  console.log(
    `\nURL: ${URL}  viewport: ${String(VIEWPORT_W)}×${String(VIEWPORT_H)}`,
  );
  console.log(
    `Window: scrollY=${String(report.windowScrollY)}  ` +
      `documentElement.scrollH=${String(report.documentElementScrollH)}  ` +
      `body.scrollH=${String(report.bodyScrollH)}\n`,
  );

  console.log(
    "TAG          DATA-ATTR / SELECTOR              BOX (x,y,w,h)        OVERFLOW-Y    SCROLL-H/CLIENT-H   FINDING",
  );
  console.log(
    "─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────",
  );
  for (const e of report.elements) {
    const sel =
      (e.data
        ? Object.keys(e.data)
            .map((k) => `[${k}]`)
            .join("")
        : "") || (e.id ? "#" + e.id : "") || e.cls?.split(/\s+/)[0] || "";
    const box = `${String(e.box.x).padStart(4)},${String(e.box.y).padStart(4)},${String(e.box.w).padStart(4)},${String(e.box.h).padStart(4)}`;
    const sh = `${String(e.scrollH).padStart(5)} / ${String(e.clientH).padStart(5)}`;
    const finding = e.scrollsY
      ? "✓ SCROLLS-Y"
      : e.clipsY
        ? "✗ CLIPS overflow"
        : e.overflowsVertically
          ? "⚠ OVERFLOWS (no clip)"
          : "";
    console.log(
      `${e.tag.padEnd(13)}${sel.padEnd(35).slice(0, 35)}${box.padEnd(22)}${e.overflowY.padEnd(14)}${sh.padEnd(20)}${finding}`,
    );
  }
  console.log();
  console.log("Legend:");
  console.log(
    "  ✓ SCROLLS-Y         — overflow-y auto/scroll AND content exceeds clientH (this element scrolls)",
  );
  console.log(
    "  ✗ CLIPS overflow    — overflow-y hidden AND content exceeds clientH (content is HIDDEN — bug)",
  );
  console.log(
    "  ⚠ OVERFLOWS (no clip)— content exceeds clientH but overflow is visible (parent will scroll instead)",
  );
  console.log();

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
