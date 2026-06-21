#!/usr/bin/env node
/**
 * Scrape the IES What Works Clearinghouse Practice Guides catalog into a
 * machine-generated source-registry file.
 *
 * - Index: https://ies.ed.gov/ncee/wwc/practiceguides
 * - For each PracticeGuide/<id> link found in the index, fetch the detail page
 *   and try to discover a full-text PDF link.
 * - Write src/data/source-registry/wwc-catalog.json with one Source per guide.
 *
 * Usage:
 *   node scripts/sync-wwc-catalog.mjs [--limit=N]
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import * as cheerio from "cheerio";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(__dirname, "..");
const OUT = resolve(REPO, "src/data/source-registry/wwc-catalog.json");

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .filter((a) => a.startsWith("--"))
    .map((a) => {
      const [k, v] = a.replace(/^--/, "").split("=");
      return [k, v ?? "true"];
    }),
);
const LIMIT = args.limit ? Number(args.limit) : Infinity;

const INDEX = "https://ies.ed.gov/ncee/wwc/practiceguides";
const ORIGIN = "https://ies.ed.gov";

const UA = "iep-resource-chat/0.1 (+catalog sync; contact=local)";

async function fetchHtml(url) {
  const res = await fetch(url, { headers: { "user-agent": UA } });
  if (!res.ok) throw new Error(`GET ${url} -> ${res.status}`);
  return await res.text();
}

function abs(href) {
  if (!href) return null;
  if (href.startsWith("http")) return href;
  if (href.startsWith("//")) return `https:${href}`;
  if (href.startsWith("/")) return `${ORIGIN}${href}`;
  return new URL(href, INDEX).toString();
}

function slugify(s) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

// Topic heuristics from title fragments.
function deriveTopics(title) {
  const t = title.toLowerCase();
  const topics = new Set();
  const add = (...xs) => xs.forEach((x) => topics.add(x));
  if (/\bread/.test(t)) add("reading");
  if (/\bwrite|writing\b/.test(t)) add("writing");
  if (/\bmath|algebra|fractions?\b/.test(t)) add("mathematics");
  if (/\bbehavior/.test(t)) add("behavior");
  if (/\benglish learners?|el\b/.test(t)) add("english learners");
  if (/\bdropout|secondary\b/.test(t)) add("secondary");
  if (/\belementary|kindergarten|k-?\d/.test(t)) add("elementary");
  if (/\bpostsecondary|college|developmental\b/.test(t)) add("postsecondary");
  if (/\bdata|achievement\b/.test(t)) add("data-based decision making");
  if (/\bintervention|rti|response to intervention\b/.test(t))
    add("intervention");
  if (/\bphonics|foundational|comprehension|fluency\b/.test(t))
    add("foundational reading");
  if (/\bproblem solving\b/.test(t)) add("problem solving");
  if (/\bgirls|equity|gender\b/.test(t)) add("equity");
  if (/\bturnaround|low-performing\b/.test(t)) add("school improvement");
  if (/\bout-of-school|after.?school\b/.test(t)) add("out-of-school time");
  if (/\bnavigate.*college|advising\b/.test(t)) add("college access");
  if (/\bteach|instruction\b/.test(t)) add("instruction");
  if (topics.size === 0) add("evidence-based practice");
  return Array.from(topics);
}

function deriveAudiences(title) {
  const t = title.toLowerCase();
  if (/\bpostsecondary|college|university|developmental education\b/.test(t)) {
    return ["administrator", "researcher"];
  }
  return ["teacher", "administrator", "parent", "researcher"];
}

function parseIndex($) {
  // Each guide is anchored on its title. We collect /ncee/wwc/PracticeGuide/<id>
  // hrefs and pair them with the most-recent "Released: <date>" sibling text.
  const seen = new Map();
  $("a[href*='/PracticeGuide/']").each((_, el) => {
    const href = $(el).attr("href") || "";
    const m = href.match(/\/PracticeGuide\/(\d+)\b/);
    if (!m) return;
    const id = m[1];
    const text = $(el).text().trim().replace(/\s+/g, " ");
    if (!text || /thumbnail$/i.test(text)) return;
    if (!seen.has(id)) {
      seen.set(id, { id, title: text, detailUrl: abs(href) });
    }
  });

  // Try to grab released dates by walking the page text in order.
  const html = $.html();
  for (const guide of seen.values()) {
    const idx = html.indexOf(`/PracticeGuide/${guide.id}`);
    if (idx < 0) continue;
    const window = html.slice(idx, idx + 800);
    const dm = window.match(/Released:\s*([A-Z][a-z]+\s+\d{4})/);
    if (dm) guide.dateHint = dm[1];
  }

  return Array.from(seen.values());
}

function findFullTextPdf($) {
  // Detail pages link to PDFs under /Docs/PracticeGuide/. Pick the largest /
  // most "full-text-looking" one.
  const candidates = [];
  $("a[href$='.pdf'], a[href*='.pdf?']").each((_, el) => {
    const href = $(el).attr("href") || "";
    const text = ($(el).text() || "").trim().toLowerCase();
    if (!/practiceguide/i.test(href)) return;
    const url = abs(href);
    candidates.push({ url, text });
  });

  const score = (c) => {
    let s = 0;
    if (/full[-_ ]?text/i.test(c.url)) s += 5;
    if (/full[-_ ]?text/i.test(c.text)) s += 5;
    if (/practice[-_ ]?guide/i.test(c.url)) s += 1;
    if (/summary|brief|infographic|overview/i.test(c.url)) s -= 4;
    if (/summary|brief|infographic|overview/i.test(c.text)) s -= 4;
    if (/_508/.test(c.url)) s += 1; // accessible version often the full text
    return s;
  };
  candidates.sort((a, b) => score(b) - score(a));
  return candidates[0]?.url ?? null;
}

async function enrich(guide) {
  const html = await fetchHtml(guide.detailUrl);
  const $ = cheerio.load(html);
  const fullTextPdf = findFullTextPdf($);
  return { ...guide, fullTextPdf };
}

function toSource(guide) {
  const slug = slugify(guide.title);
  return {
    id: `wwc-${guide.id}-${slug}`,
    wwcGuideId: guide.id,
    title: guide.title,
    url: guide.detailUrl,
    fullTextPdfUrl: guide.fullTextPdf ?? null,
    publisher: "Institute of Education Sciences / What Works Clearinghouse",
    jurisdiction: "US",
    authorityLevel: "evidence-guide",
    sourceType: "practice guide",
    rightsStatus: "public-domain",
    audiences: deriveAudiences(guide.title),
    topics: deriveTopics(guide.title),
    summary: `WWC Practice Guide: ${guide.title}.${
      guide.dateHint ? ` Released ${guide.dateHint}.` : ""
    }`,
    dateHint: guide.dateHint ?? null,
    ingestPriority: 2,
  };
}

async function main() {
  console.log(`fetching index: ${INDEX}`);
  const indexHtml = await fetchHtml(INDEX);
  const $ = cheerio.load(indexHtml);
  const guides = parseIndex($);
  console.log(`found ${guides.length} practice guides`);

  const limited = guides.slice(0, LIMIT);
  const enriched = [];
  for (const g of limited) {
    process.stdout.write(`  PG/${g.id} ${g.title.slice(0, 60).padEnd(60)} `);
    try {
      const e = await enrich(g);
      enriched.push(e);
      console.log(e.fullTextPdf ? "✓ pdf" : "—  (no full-text pdf found)");
    } catch (err) {
      console.log(`✗ ${err.message}`);
      enriched.push({ ...g, fullTextPdf: null });
    }
  }

  const sources = enriched.map(toSource);
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(sources, null, 2) + "\n");
  console.log(`\nwrote ${sources.length} entries -> ${OUT}`);
  console.log(
    `with full-text PDFs: ${sources.filter((s) => s.fullTextPdfUrl).length}`,
  );
}

main().catch((err) => {
  console.error("sync-wwc-catalog failed:", err);
  process.exit(1);
});
