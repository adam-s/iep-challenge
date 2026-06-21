#!/usr/bin/env node
/**
 * snapshot-docs.mjs — capture JPEGs of the docs site pages.
 *
 * Per the project verification rule, every iteration that ships a
 * visible artifact captures a snapshot of the result. This script
 * walks a fixed route list against an already-served docs build and
 * writes JPEGs to plugin/snapshots/<phase>/docs-site/.
 *
 * Usage:
 *   pnpm --filter @plugin/docs-site exec node scripts/snapshot-docs.mjs
 *   PORT=3210 pnpm --filter @plugin/docs-site exec node scripts/snapshot-docs.mjs
 *   PHASE=docs-site-v1 ...
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DOCS_ROOT = resolve(__dirname, "..");
const PHASE = process.env.PHASE ?? "docs-site";
const OUT = resolve(DOCS_ROOT, "..", "snapshots", PHASE, "docs-site");
const PORT = process.env.PORT ?? "3210";
const BASE = `http://127.0.0.1:${PORT}`;

const ROUTES = [
  { name: "00-home", path: "/" },
  { name: "01-getting-started", path: "/getting-started/generated-index" },
  { name: "02-architecture", path: "/architecture/generated-index" },
  { name: "03-architecture-concepts", path: "/architecture/concepts" },
  { name: "04-framework", path: "/framework/generated-index" },
  { name: "05-framework-server-actions", path: "/framework/server-actions" },
  { name: "06-framework-access-control", path: "/framework/access-control" },
  { name: "07-plugins", path: "/plugins/generated-index" },
  { name: "08-plugins-messages", path: "/plugins/messages" },
  { name: "09-reference", path: "/reference/generated-index" },
  { name: "10-reference-graph", path: "/reference/generated/reference-graph.generated" },
];

mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();

for (const r of ROUTES) {
  const url = `${BASE}${r.path}`;
  try {
    await page.goto(url, { waitUntil: "networkidle", timeout: 15000 });
    const file = resolve(OUT, `${r.name}.jpg`);
    await page.screenshot({ path: file, type: "jpeg", quality: 85, fullPage: true });
    console.log(`captured ${r.path} → ${file}`);
  } catch (err) {
    console.error(`failed ${url}: ${err.message}`);
  }
}

await browser.close();
