#!/usr/bin/env node
import { mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import Database from "better-sqlite3";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(__dirname, "..");
const OUT = resolve(REPO, ".snapshots", process.env.LABEL ?? "iter5d");
mkdirSync(OUT, { recursive: true });

const db = new Database(resolve(REPO, "data/app.db"), { readonly: true });
const reports = db
  .prepare("SELECT id, name FROM report_templates ORDER BY name")
  .all();
db.close();

const BASE = "http://localhost:3030";
const ROUTES = [
  { path: "/library", label: "00-library-with-reports" },
  ...reports.map((r, i) => ({
    path: `/library/reports/${r.id}`,
    label: `${String(i + 1).padStart(2, "0")}-builder-${r.id}`,
  })),
];

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();

for (const r of ROUTES) {
  try {
    await page.goto(`${BASE}${r.path}`, { waitUntil: "networkidle", timeout: 20000 });
    await page.waitForTimeout(400);
    await page.screenshot({
      path: resolve(OUT, `${r.label}.png`),
      type: "png",
      fullPage: false,
    });
    console.log(`${r.label}  OK`);
  } catch (e) {
    console.error(`${r.label} FAIL: ${e.message}`);
  }
}

await browser.close();
