#!/usr/bin/env node
/**
 * snap-hover — visual regression check for the hover-affordance rule
 * documented in packages/ui/src/tokens.css (search "Hover affordance
 * (interaction layer)").
 *
 * Walks every type of clickable element on every surface. For each,
 * captures (a) the default state and (b) the same element under
 * :hover. PNG lossless, clipped to the element's bounding box + 40px
 * halo so the tint delta is legible.
 *
 * Catches the bug class "silent clickable element" — a Link or button
 * that renders but doesn't visibly react. Run after adding a new
 * primitive or page surface; if a clickable element produces identical
 * default and hover PNGs, the rule was not applied.
 *
 * Usage:
 *   node scripts/snap-hover.mjs                    # default :3000
 *   BASE=http://localhost:3001 node scripts/snap-hover.mjs
 *   COOKIE=viewerId=party-jennifer node scripts/snap-hover.mjs
 *
 * Output: /tmp/hover-audit/<route>__<element>__{default,hover}.png
 */
import { chromium } from "playwright";
import { resolve } from "node:path";

const BASE = process.env.BASE ?? "http://localhost:3000";
const OUT = "/tmp/hover-audit";
const COOKIE = process.env.COOKIE ?? "viewerId=party-marisol";

const TARGETS = [
  {
    route: "/",
    name: "01-matters-list",
    hovers: [
      { selector: "a[class*='MatterListPage_row__']", label: "row" },
      { selector: "a[class*='SidebarNav_navLink__']", label: "sidebar-nav" },
    ],
  },
  {
    route: "/people",
    name: "02-people-list",
    hovers: [
      { selector: "a[class*='PeopleListPage_row__']", label: "row" },
    ],
  },
  {
    route: "/matters/demo-001",
    name: "03-matter-overview",
    hovers: [
      { selector: "[data-row-link='true']", label: "timeline-row" },
      { selector: "a[class*='ActivityFeed_itemLink__']", label: "activity-item" },
      { selector: "a[class*='PersonChip']", label: "person-chip" },
      { selector: "a[class*='TabStrip_tab__']:not([class*='active'])", label: "tab" },
      { selector: "a[class*='Breadcrumb_link__']", label: "breadcrumb-link" },
    ],
  },
  {
    route: "/matters/demo-001?tab=files",
    name: "04-files-tab",
    hovers: [
      { selector: "[class*='FilesTab_item__']:not([class*='selected'])", label: "files-row" },
      { selector: "a[class*='DocumentRow_link__']", label: "document-row-link" },
    ],
  },
  {
    route: "/matters/demo-001/documents/doc-iep-2025",
    name: "05-document-page",
    hovers: [
      { selector: "a[class*='versionRow']:not([class*='selected'])", label: "version-row" },
      { selector: "a[class*='PersonChip']", label: "person-chip" },
    ],
  },
];

async function clipFor(handle, padding = 40) {
  const box = await handle.boundingBox();
  if (!box) return null;
  return {
    x: Math.max(0, box.x - padding),
    y: Math.max(0, box.y - padding),
    width: box.width + padding * 2,
    height: box.height + padding * 2,
  };
}

async function main() {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });
  if (COOKIE) {
    const [name, ...rest] = COOKIE.split("=");
    await context.addCookies([
      { name, value: rest.join("="), url: BASE },
    ]);
  }
  const page = await context.newPage();

  for (const t of TARGETS) {
    const url = `${BASE}${t.route}`;
    console.log(`→ ${url}`);
    const resp = await page.goto(url, { waitUntil: "domcontentloaded" });
    const status = resp?.status() ?? 0;
    if (status >= 400) {
      console.log(`  skip (${status})`);
      continue;
    }
    await page.waitForTimeout(900);
    for (const h of t.hovers) {
      const handle = await page.$(h.selector);
      if (!handle) {
        console.log(`  ${h.label}: selector not found (${h.selector})`);
        continue;
      }
      await handle.scrollIntoViewIfNeeded();
      await page.waitForTimeout(150);
      const clip = await clipFor(handle, 40);
      if (!clip) {
        console.log(`  ${h.label}: no bounding box`);
        continue;
      }
      await page.mouse.move(0, 0);
      await page.waitForTimeout(180);
      await page.screenshot({
        path: resolve(OUT, `${t.name}__${h.label}__default.png`),
        clip,
        type: "png",
      });
      await handle.hover();
      await page.waitForTimeout(450);
      await page.screenshot({
        path: resolve(OUT, `${t.name}__${h.label}__hover.png`),
        clip,
        type: "png",
      });
      console.log(`  ${h.label}: ok`);
    }
  }
  await browser.close();
  console.log(`\nDone. Files in ${OUT}/`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
