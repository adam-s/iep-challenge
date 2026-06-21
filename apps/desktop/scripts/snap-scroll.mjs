#!/usr/bin/env node
import { mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import Database from "better-sqlite3";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(__dirname, "..");
const OUT = resolve(REPO, ".snapshots", process.env.LABEL ?? "scroll");
mkdirSync(OUT, { recursive: true });

const db = new Database(resolve(REPO, "data/app.db"), { readonly: true });
const student = db.prepare("SELECT id FROM students LIMIT 1").get();
const tmpl = db.prepare("SELECT id FROM assessment_templates LIMIT 1").get();
db.close();

const BASE = "http://localhost:3030";
const ROUTES = [
  { path: "/library",                       label: "lib-top",            scroll: 0,    collapsed: false },
  { path: "/library",                       label: "lib-mid",            scroll: 500,  collapsed: false },
  { path: "/library",                       label: "lib-bottom",         scroll: 9999, collapsed: false },
  { path: "/library",                       label: "lib-collapsed",      scroll: 0,    collapsed: true  },
  { path: "/library",                       label: "lib-collapsed-mid",  scroll: 500,  collapsed: true  },
  { path: "/students",                      label: "stu-top",            scroll: 0,    collapsed: false },
  { path: `/students/${student.id}`,        label: "stu-detail-top",     scroll: 0,    collapsed: false },
  { path: `/students/${student.id}`,        label: "stu-detail-mid",     scroll: 500,  collapsed: false },
  { path: `/builder/${tmpl.id}`,            label: "builder-top",        scroll: 0,    collapsed: false },
  { path: `/builder/${tmpl.id}`,            label: "builder-mid",        scroll: 500,  collapsed: false },
  { path: `/builder/${tmpl.id}`,            label: "builder-collapsed",  scroll: 0,    collapsed: true  },
  { path: `/builder/${tmpl.id}`,            label: "builder-palette-scrolled", scroll: 0, collapsed: false, scrollPalette: 400 },
];

// We scroll the *inner* container, not the window. The Box has the
// classes `overflow-y-auto overflow-x-hidden` — find the nearest
// scrollable ancestor of main content.
const scrollInner = async (page, y) => {
  await page.evaluate((targetY) => {
    const candidates = Array.from(document.querySelectorAll("*"))
      .filter((el) => {
        const cs = getComputedStyle(el);
        return (
          (cs.overflowY === "auto" || cs.overflowY === "scroll") &&
          el.scrollHeight > el.clientHeight
        );
      });
    const main = candidates.find((el) => el.clientWidth > 600) ?? candidates[0];
    if (main) main.scrollTop = targetY;
  }, y);
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();

for (const r of ROUTES) {
  try {
    if (r.collapsed) {
      await ctx.addInitScript(() => {
        window.localStorage.setItem("sidebar:collapsed", "1");
      });
    } else {
      await ctx.addInitScript(() => {
        window.localStorage.setItem("sidebar:collapsed", "0");
      });
    }
    await page.goto(`${BASE}${r.path}`, { waitUntil: "networkidle", timeout: 20000 });
    await page.waitForTimeout(400);
    if (r.scroll) {
      await scrollInner(page, r.scroll);
      await page.waitForTimeout(200);
    }
    if (r.scrollPalette) {
      await page.evaluate((y) => {
        const aside = document.querySelector("aside.flex");
        const ul = aside?.querySelector("ul");
        if (ul) ul.scrollTop = y;
      }, r.scrollPalette);
      await page.waitForTimeout(150);
    }
    await page.screenshot({ path: resolve(OUT, `${r.label}.jpeg`), type: "jpeg", quality: 85, fullPage: false });
    const metrics = await page.evaluate(() => {
      const innerScrolls = Array.from(document.querySelectorAll("*"))
        .filter((el) => {
          const cs = getComputedStyle(el);
          return (
            (cs.overflowY === "auto" || cs.overflowY === "scroll") &&
            el.scrollHeight > el.clientHeight
          );
        })
        .map((el) => ({
          scrollTop: el.scrollTop,
          scrollHeight: el.scrollHeight,
          clientHeight: el.clientHeight,
          width: el.clientWidth,
        }));
      return {
        bodyScroll: window.scrollY,
        bodyOverflow: document.body.scrollHeight > window.innerHeight,
        innerScrolls,
      };
    });
    console.log(`${r.label.padEnd(22)} ${JSON.stringify(metrics)}`);
  } catch (e) {
    console.error(`${r.label} FAIL: ${e.message}`);
  }
}

await browser.close();
