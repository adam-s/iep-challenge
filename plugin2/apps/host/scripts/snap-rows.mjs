#!/usr/bin/env node
/**
 * snap-rows — capture the FIRST row of each table surface at the same
 * scale and clip width so they can be eyeballed side-by-side for
 * structural / spacing / column-layout drift. Writes /tmp/hover-audit/
 * row-cmp__*.png.
 */
import { chromium } from "playwright";
import { resolve } from "node:path";

const BASE = process.env.BASE ?? "http://localhost:3000";
const OUT = "/tmp/hover-audit";
const COOKIE = process.env.COOKIE ?? "viewerId=party-marisol";

const TARGETS = [
  {
    route: "/",
    name: "row-cmp__01-matters",
    rowSelector: "a[class*='MatterListPage_row__']",
    containerSelector: "[class*='MatterListPage_list__']",
  },
  {
    route: "/people",
    name: "row-cmp__02-people",
    rowSelector: "a[class*='PeopleListPage_row__']",
    containerSelector: "[class*='PeopleListPage_card__']",
  },
  {
    route: "/matters/demo-001?tab=files",
    name: "row-cmp__03-files",
    rowSelector: "[class*='FilesTab_item__']:not([class*='selected'])",
    containerSelector: "[class*='FilesTab_list__']",
  },
];

async function main() {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });
  if (COOKIE) {
    const [name, ...rest] = COOKIE.split("=");
    await context.addCookies([{ name, value: rest.join("="), url: BASE }]);
  }
  const page = await context.newPage();

  for (const t of TARGETS) {
    const url = `${BASE}${t.route}`;
    console.log(`→ ${url}`);
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(900);
    const container = await page.$(t.containerSelector);
    if (!container) {
      console.log(`  container not found (${t.containerSelector})`);
      continue;
    }
    const cbox = await container.boundingBox();
    const row = await page.$(t.rowSelector);
    if (!row) {
      console.log(`  row not found (${t.rowSelector})`);
      continue;
    }
    const rbox = await row.boundingBox();
    if (!cbox || !rbox) continue;
    
    const clip = {
      x: Math.max(0, cbox.x - 8),
      y: Math.max(0, rbox.y - 16),
      width: cbox.width + 16,
      height: rbox.height + 32,
    };
    await page.screenshot({
      path: resolve(OUT, `${t.name}.png`),
      clip,
      type: "png",
    });
    
    const ccap = {
      x: Math.max(0, cbox.x - 8),
      y: Math.max(0, cbox.y - 8),
      width: cbox.width + 16,
      height: Math.min(cbox.height + 16, 360),
    };
    await page.screenshot({
      path: resolve(OUT, `${t.name}__container.png`),
      clip: ccap,
      type: "png",
    });
    console.log(`  ok (row ${rbox.width.toFixed(0)}×${rbox.height.toFixed(0)})`);
  }
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
