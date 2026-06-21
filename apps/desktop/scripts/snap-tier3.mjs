#!/usr/bin/env node
import { mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(__dirname, "..", ".snapshots", process.env.LABEL ?? "iter3");
mkdirSync(OUT, { recursive: true });

const BASE = "http://localhost:3030";
const ROUTES = [
  { path: "/library", label: "30-library-with-examples" },
  { path: "/builder/22f3b062-4beb-4618-88c1-f29c72befd99", label: "31-builder-thermometer" },
  { path: "/builder/0490f879-f412-4155-9586-c1365d84f38c", label: "32-builder-zones" },
  { path: "/builder/8d484b34-3fef-4082-ae4c-5eca47ee2a3d", label: "33-builder-aac-promptlevel" },
];

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();

for (const r of ROUTES) {
  const url = `${BASE}${r.path}`;
  try {
    const resp = await page.goto(url, { waitUntil: "networkidle", timeout: 20000 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: resolve(OUT, `${r.label}.fold.jpeg`), type: "jpeg", quality: 85, fullPage: false });
    await page.screenshot({ path: resolve(OUT, `${r.label}.full.jpeg`), type: "jpeg", quality: 85, fullPage: true });
    console.log(`${r.label} ${resp?.status() ?? "?"} -> ${OUT}`);
  } catch (e) {
    console.error(`${r.label} FAIL: ${e.message}`);
  }
}

await browser.close();
