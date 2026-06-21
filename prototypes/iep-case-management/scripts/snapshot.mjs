#!/usr/bin/env node
/**
 * Visual snapshot tool for the IEP Case Management app.
 *
 * Drives the running Next.js app with Playwright and captures every persona's
 * primary surface at two viewports — mobile (390×844) and desktop (1280×800,
 * matching the app's max-w-[80rem] content width). Writes JPEGs (quality 70)
 * + summary JSON + DOM probes + console-error log + axe-core a11y violations.
 *
 * Cost note: JPEG q70 keeps each shot ~5–10× smaller than full-page PNG, which
 * matters if a screenshot ever gets Read by an agent (multimodal token cost
 * scales with byte size). Tablet pass dropped; reintroduce only if a real
 * tablet breakpoint regression appears.
 *
 * Personas + target surfaces:
 *   administrator              → /admin
 *   case_manager               → /
 *   special_ed_teacher         → /
 *   gen_ed_teacher             → /today
 *   related_service_provider   → /today
 *   evaluator                  → /evaluations
 *   family                     → /family
 *
 * Plus universal surfaces (with default admin persona):
 *   /compliance, /students, /ieps, /people
 *
 * Usage:
 *   node scripts/snapshot.mjs [--label=baseline] [--headless=false]
 *                             [--base=http://localhost:3000] [--no-server]
 *
 * By default the script will start `next dev` itself, wait for readiness,
 * run the snapshots, and shut it down. Pass `--no-server` if you already
 * have one running on `--base`.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(__dirname, "..");

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .filter((a) => a.startsWith("--"))
    .map((a) => {
      const [k, v] = a.replace(/^--/, "").split("=");
      return [k, v ?? "true"];
    }),
);

const LABEL =
  args.label ?? `snap-${new Date().toISOString().replace(/[:.]/g, "-")}`;
const HEADLESS = args.headless !== "false";
const START_SERVER = args["no-server"] !== "true";
const BASE = (args.base ?? "http://localhost:3000").replace(/\/$/, "");
const OUT = resolve(REPO, ".snapshots", LABEL);
mkdirSync(OUT, { recursive: true });

const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1280, height: 800 },
];

/**
 * Persona → primary-surface mapping. The script picks the first persona of each
 * kind from the DB-backed /api/personas response.
 */
const PERSONA_STATES = [
  { kind: "administrator", path: "/admin", label: "admin" },
  { kind: "case_manager", path: "/", label: "caseload-cm" },
  { kind: "special_ed_teacher", path: "/", label: "caseload-sped" },
  { kind: "gen_ed_teacher", path: "/today", label: "today-gen" },
  { kind: "related_service_provider", path: "/today", label: "today-rsp" },
  { kind: "evaluator", path: "/evaluations", label: "evaluations" },
  { kind: "family", path: "/family", label: "family" },
  // Wizard surface — CM persona drafts a notice.
  { kind: "case_manager", path: "/pwn/new", label: "pwn-new" },
];

/** Universal surfaces (captured with default admin persona).
 *  /ieps and /people indexes were deleted (obligation map: no persona
 *  journey lands on either as a primary surface). /ieps/[id] and
 *  /people/[id] detail routes remain, captured via deep-link snapshots
 *  if added in a future pass. */
const UNIVERSAL_STATES = [
  { path: "/compliance", label: "compliance" },
  { path: "/students", label: "students" },
  // The design-system preview is route-only — no persona dependency,
  // but we capture under the default admin cookie for parity.
  { path: "/design", label: "design" },
];

// --- Server bootstrap ---------------------------------------------------

async function waitForServer(url, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { method: "GET" });
      if (res.ok || res.status === 404) return true;
    } catch {
      // not ready yet
    }
    await delay(500);
  }
  throw new Error(`Server at ${url} did not become ready in ${timeoutMs}ms`);
}

async function startDevServer() {
  const child = spawn("npm", ["run", "dev"], {
    cwd: REPO,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, BROWSER: "none" },
  });

  let stderrBuffer = "";
  child.stdout.on("data", () => {});
  child.stderr.on("data", (d) => {
    stderrBuffer += d.toString();
  });

  const earlyExit = new Promise((_, reject) => {
    child.once("exit", (code) => {
      reject(
        new Error(
          `next dev exited early (code=${code}):\n${stderrBuffer.slice(-2000)}`,
        ),
      );
    });
  });

  await Promise.race([waitForServer(BASE), earlyExit]);
  return child;
}

async function discoverPersonas() {
  const res = await fetch(`${BASE}/api/personas`);
  if (!res.ok) throw new Error(`/api/personas returned ${res.status}`);
  const data = await res.json();
  /** @type {Array<{personId: string, displayName: string, kind: string}>} */
  const all = data.personas ?? [];
  const byKind = new Map();
  for (const p of all) {
    if (!byKind.has(p.kind)) byKind.set(p.kind, p);
  }
  return byKind;
}

// --- Capture helpers ----------------------------------------------------

async function setPersonaCookie(context, personId) {
  // The /api/persona POST sets the iep_rg_persona cookie; mirror that here so
  // the very first navigation already carries it.
  const url = new URL(BASE);
  await context.addCookies([
    {
      name: "iep_rg_persona",
      value: personId,
      domain: url.hostname,
      path: "/",
      httpOnly: false,
      sameSite: "Lax",
    },
  ]);
}

async function captureRoute(browser, axeBuilder, { stateLabel, path, vp, personId }) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: 1,
  });
  if (personId) await setPersonaCookie(context, personId);
  const page = await context.newPage();

  const consoleErrors = [];
  page.on("console", (m) => {
    if (m.type() === "error") consoleErrors.push(m.text());
  });
  page.on("pageerror", (e) => consoleErrors.push(`pageerror: ${e.message}`));

  const targetUrl = `${BASE}${path}`;
  await page.goto(targetUrl, { waitUntil: "networkidle" });
  // Generic mount wait — every page renders an h2 in the main heading slot.
  await page.locator("main h2, h2").first().waitFor({ timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(300);

  const foldPath = resolve(OUT, `${stateLabel}-${vp.name}-fold.jpg`);
  const fullPath = resolve(OUT, `${stateLabel}-${vp.name}-full.jpg`);
  await page.screenshot({ path: foldPath, fullPage: false, type: "jpeg", quality: 70 });
  await page.screenshot({ path: fullPath, fullPage: true, type: "jpeg", quality: 70 });

  const dom = await page.evaluate(() => {
    const mainEl = document.querySelector("main");
    const mainScope = mainEl ?? document;
    /** Concatenated text in main, used for word-count + density. */
    const mainText = (mainEl?.innerText ?? "").trim();
    const words = mainText ? mainText.split(/\s+/).length : 0;

    /** Walk every text-bearing element in main and bucket by computed
     *  font-size (rounded to nearest px) so we can see how much of the
     *  surface lives at micro/label/body/title/hero sizes. */
    const fontSizeBuckets = {};
    const walker = document.createTreeWalker(
      mainScope,
      NodeFilter.SHOW_ELEMENT,
      null,
    );
    let smallestVisiblePx = Infinity;
    let microTextChars = 0;
    let totalTextChars = 0;
    while (walker.nextNode()) {
      const el = walker.currentNode;
      if (!(el instanceof HTMLElement)) continue;
      const text = el.childNodes
        ? Array.from(el.childNodes)
            .filter((n) => n.nodeType === 3)
            .map((n) => (n.textContent ?? "").trim())
            .join("")
        : "";
      if (!text) continue;
      const cs = window.getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none") continue;
      const sizePx = Math.round(parseFloat(cs.fontSize));
      if (!isFinite(sizePx)) continue;
      fontSizeBuckets[sizePx] = (fontSizeBuckets[sizePx] ?? 0) + text.length;
      totalTextChars += text.length;
      if (sizePx <= 11) microTextChars += text.length;
      if (sizePx < smallestVisiblePx) smallestVisiblePx = sizePx;
    }

    /** Inert numbers — number-shaped text inside main that isn't wrapped
     *  in a link or button. A cognitive-load proxy: "every number on a
     *  dashboard should lead somewhere." */
    const isNumber = (s) => /^-?\d[\d,.%/]*$/.test(s.trim());
    let inertNumbers = 0;
    let liveNumbers = 0;
    const numberSamples = [];
    if (mainEl) {
      const candidates = mainEl.querySelectorAll(
        "*:not(script):not(style)",
      );
      candidates.forEach((el) => {
        if (el.childElementCount > 0) return;
        const t = el.textContent ?? "";
        if (!isNumber(t)) return;
        const interactive = el.closest("a[href], button, [role='button'], [data-action-row], summary, label, [contenteditable]");
        if (interactive) liveNumbers += 1;
        else {
          inertNumbers += 1;
          if (numberSamples.length < 6) numberSamples.push(t.trim());
        }
      });
    }

    /** Heading hierarchy + landmarks. */
    const h1Texts = [...mainScope.querySelectorAll("h1")].map(
      (h) => (h.textContent ?? "").trim(),
    );
    const h2Texts = [...mainScope.querySelectorAll("h2")].map(
      (h) => (h.textContent ?? "").trim(),
    );

    /** Legal-leakage probe.
     *  We're building an "elegant" surface that represents underlying law
     *  WITHOUT exposing it. Every match here is a place the law has bled
     *  through into user-facing chrome (or copy). The score is per-pattern
     *  matches across `mainText`; the `samples` give the first 2 hits per
     *  pattern so we can see which surfaces to fix.
     *
     *  Patterns intentionally cover both glyphs (§) and abbreviations that
     *  shouldn't appear on a daily-use surface: federal citations (CFR,
     *  USC, IDEA, FAPE, LRE), Texas citations (TAC, ARD, REED, FIE), and
     *  internal product ids (OBL-, Indicator N, SPP/APR, PWN).
     *  Keep IEP since it's the product noun the SPED community uses. */
    const LEAK_PATTERNS = [
      { id: "section-glyph", re: /§/g },
      { id: "cfr", re: /\bCFR\b|\bC\.F\.R\.?\b/g },
      { id: "tac", re: /\bTAC\b/g },
      { id: "usc", re: /\bUSC\b|\bU\.S\.C\.?\b/g },
      { id: "idea-act", re: /\bIDEA\b/g },
      { id: "fape", re: /\bFAPE\b/g },
      { id: "lre", re: /\bLRE\b/g },
      { id: "ard", re: /\bARD\b/g },
      { id: "reed", re: /\bREED\b/g },
      { id: "fie-acronym", re: /\bFIE\b|\bFIIE\b/g },
      { id: "iaes", re: /\bIAES\b/g },
      { id: "mdr", re: /\bMDR\b/g },
      { id: "pwn", re: /\bPWN\b/g },
      { id: "prior-written-notice", re: /\bprior written notice/gi },
      { id: "obl-id", re: /\bOBL-\d+/g },
      { id: "indicator-n", re: /\bIndicator\s+\d+/g },
      { id: "spp-apr", re: /\bSPP\b|\bAPR\b/g },
      { id: "manifestation", re: /\bmanifestation\b/gi },
      { id: "federal-law", re: /\bfederal law\b/gi },
      { id: "texas-law", re: /\bTexas law\b/gi },
      { id: "504-symbol", re: /§\s*504/g },
    ];
    const leakage = [];
    for (const p of LEAK_PATTERNS) {
      const matches = mainText.match(p.re);
      if (matches && matches.length > 0) {
        // Capture a few surrounding-context samples so the report can show
        // which sentence is leaking, not just the count.
        const sampleCtx = [];
        let lastIndex = 0;
        const re = new RegExp(p.re.source, p.re.flags);
        let m;
        while ((m = re.exec(mainText)) !== null && sampleCtx.length < 2) {
          const start = Math.max(0, m.index - 24);
          const end = Math.min(mainText.length, m.index + m[0].length + 24);
          sampleCtx.push(mainText.slice(start, end).replace(/\s+/g, " "));
          if (re.lastIndex === lastIndex) re.lastIndex += 1;
          lastIndex = re.lastIndex;
        }
        leakage.push({ id: p.id, count: matches.length, samples: sampleCtx });
      }
    }
    const leakageTotal = leakage.reduce((a, x) => a + x.count, 0);

    /** Citation-trigger visibility: how many §-badges are rendered
     *  inline (i.e. visible chrome, not just sitting behind a popover
     *  trigger). Today every trigger is a small "§" badge — this is the
     *  most visible leak. */
    const citationTriggers = [...document.querySelectorAll(
      "[data-citation-trigger]",
    )];

    return {
      title: document.title,
      h1: h1Texts[0] ?? null,
      h1Count: h1Texts.length,
      h2: h2Texts[0] ?? null,
      h2Count: h2Texts.length,
      heading: h2Texts[0] ?? null,
      headerHeight:
        document.querySelector("header")?.getBoundingClientRect().height ?? 0,
      kpiTileCount: document.querySelectorAll("[data-slot='card']").length,
      cardCount: document.querySelectorAll(
        "[data-slot='card'], .rounded-xl.border, [class*='Card']",
      ).length,
      // New-design primitive counts.
      actionRowCount: document.querySelectorAll("[data-action-row]").length,
      actionQueueCount: document.querySelectorAll("[data-action-queue]").length,
      plainLanguageCount: document.querySelectorAll(
        "[data-plain-language-card]",
      ).length,
      insightCount: document.querySelectorAll("[data-insight-card]").length,
      deadlineChipCount: document.querySelectorAll("[data-deadline-chip]")
        .length,
      trustSignalCount: document.querySelectorAll("[data-trust-signal]").length,
      statusBadgeCount: document.querySelectorAll("[data-status]").length,
      tableRowCount: document.querySelectorAll("tbody tr").length,
      anchorCount: document.querySelectorAll("a[href]").length,
      hasMain: document.querySelector("main") !== null,
      hasAside: document.querySelector("aside") !== null,
      citationTriggerCount: document.querySelectorAll(
        "[data-citation-trigger], [data-obl-id]",
      ).length,
      // Cognitive-load probes.
      words,
      smallestVisiblePx: smallestVisiblePx === Infinity ? null : smallestVisiblePx,
      microTextRatio:
        totalTextChars > 0 ? +(microTextChars / totalTextChars).toFixed(3) : 0,
      fontSizeBuckets,
      inertNumbers,
      liveNumbers,
      numberSamples,
      // Legal-leakage probe — see comment block above.
      leakageTotal,
      leakage,
      visibleCitationBadges: citationTriggers.length,
    };
  });

  // Axe-core a11y scan — keep full violation detail so we can fix targets,
  // not just count rule IDs.
  let a11y = {
    critical: [],
    serious: [],
    moderate: [],
    minor: [],
    total: 0,
    violations: [],
  };
  try {
    const results = await axeBuilder(page).analyze();
    const detail = results.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      helpUrl: v.helpUrl,
      nodes: v.nodes.slice(0, 4).map((n) => ({
        target: n.target,
        failureSummary: n.failureSummary,
        html: (n.html ?? "").slice(0, 240),
      })),
      nodeCount: v.nodes.length,
    }));
    const byImpact = (i) =>
      detail.filter((v) => v.impact === i).map((v) => v.id);
    a11y = {
      critical: byImpact("critical"),
      serious: byImpact("serious"),
      moderate: byImpact("moderate"),
      minor: byImpact("minor"),
      total: detail.length,
      violations: detail,
    };
  } catch (e) {
    a11y = {
      critical: [`axe-core failure: ${e.message}`],
      serious: [],
      moderate: [],
      minor: [],
      total: 1,
      violations: [],
    };
  }

  await context.close();
  return { stateLabel, path, vp: vp.name, dom, consoleErrors, a11y, foldPath, fullPath };
}

// --- Main ---------------------------------------------------------------

async function main() {
  console.log("\nIEP Case Management snapshot");
  console.log(`label:     ${LABEL}`);
  console.log(`base:      ${BASE}`);
  console.log(
    `viewports: ${VIEWPORTS.map((v) => `${v.name}=${v.width}×${v.height}`).join(", ")}`,
  );
  console.log(`output:    ${OUT}\n`);

  let playwright;
  let AxeBuilder;
  try {
    playwright = await import("playwright");
    AxeBuilder = (await import("@axe-core/playwright")).default;
  } catch {
    console.error(
      "playwright + @axe-core/playwright required. Run:\n  npm install --save-dev playwright @axe-core/playwright && npx playwright install chromium",
    );
    process.exit(1);
  }

  let server;
  if (START_SERVER) {
    process.stdout.write("  starting next dev ...");
    server = await startDevServer();
    console.log(" ready");
  } else {
    process.stdout.write("  waiting for server ...");
    await waitForServer(BASE);
    console.log(" ready");
  }

  process.stdout.write("  discovering personas ...");
  const byKind = await discoverPersonas();
  console.log(` ${byKind.size} kinds found`);

  const browser = await playwright.chromium.launch({ headless: HEADLESS });
  const axeBuilder = (page) => new AxeBuilder({ page });
  const results = [];

  try {
    // Persona-driven states.
    for (const s of PERSONA_STATES) {
      const persona = byKind.get(s.kind);
      if (!persona) {
        console.log(`  ${s.label.padEnd(18)} (no ${s.kind} persona — skipped)`);
        continue;
      }
      process.stdout.write(`  ${s.label.padEnd(18)}`);
      for (const vp of VIEWPORTS) {
        const r = await captureRoute(browser, axeBuilder, {
          stateLabel: s.label,
          path: s.path,
          vp,
          personId: persona.personId,
        });
        r.persona = { kind: s.kind, displayName: persona.displayName };
        results.push(r);
      }
      console.log(" ✓");
    }
    // Universal surfaces (default admin persona).
    const admin = byKind.get("administrator");
    for (const s of UNIVERSAL_STATES) {
      process.stdout.write(`  ${s.label.padEnd(18)}`);
      for (const vp of VIEWPORTS) {
        const r = await captureRoute(browser, axeBuilder, {
          stateLabel: s.label,
          path: s.path,
          vp,
          personId: admin?.personId,
        });
        r.persona = admin
          ? { kind: "administrator", displayName: admin.displayName }
          : null;
        results.push(r);
      }
      console.log(" ✓");
    }
  } finally {
    await browser.close();
    if (server) {
      server.kill("SIGTERM");
      await delay(500);
    }
  }

  const summary = {
    label: LABEL,
    base: BASE,
    timestamp: new Date().toISOString(),
    viewports: VIEWPORTS,
    results,
    aggregate: {
      totalCaptures: results.length,
      totalConsoleErrors: results.reduce((acc, r) => acc + r.consoleErrors.length, 0),
      totalA11yCritical: results.reduce(
        (acc, r) => acc + r.a11y.critical.length,
        0,
      ),
      totalA11ySerious: results.reduce(
        (acc, r) => acc + r.a11y.serious.length,
        0,
      ),
      totalA11yModerate: results.reduce(
        (acc, r) => acc + r.a11y.moderate.length,
        0,
      ),
      totalA11yMinor: results.reduce(
        (acc, r) => acc + r.a11y.minor.length,
        0,
      ),
      totalCitationTriggers: results.reduce(
        (acc, r) => acc + r.dom.citationTriggerCount,
        0,
      ),
      totalInertNumbers: results.reduce(
        (acc, r) => acc + (r.dom.inertNumbers ?? 0),
        0,
      ),
      totalLegalLeakage: results.reduce(
        (acc, r) => acc + (r.dom.leakageTotal ?? 0),
        0,
      ),
      totalVisibleCitationBadges: results.reduce(
        (acc, r) => acc + (r.dom.visibleCitationBadges ?? 0),
        0,
      ),
      legalLeakageByPattern: (() => {
        const m = new Map();
        for (const r of results) {
          for (const l of r.dom.leakage ?? []) {
            m.set(l.id, (m.get(l.id) ?? 0) + l.count);
          }
        }
        return [...m.entries()]
          .sort((a, b) => b[1] - a[1])
          .map(([id, count]) => ({ id, count }));
      })(),
      // Per-rule axe roll-up — sorted by occurrence so the top offender is first.
      a11yRuleCounts: (() => {
        const m = new Map();
        for (const r of results) {
          for (const v of r.a11y.violations ?? []) {
            m.set(v.id, (m.get(v.id) ?? 0) + v.nodeCount);
          }
        }
        return [...m.entries()]
          .sort((a, b) => b[1] - a[1])
          .map(([id, count]) => ({ id, count }));
      })(),
    },
  };
  writeFileSync(resolve(OUT, "summary.json"), JSON.stringify(summary, null, 2));
  console.log(`\nsummary: ${resolve(OUT, "summary.json")}`);

  // Pretty table — cognitive-load + a11y + legal-leakage columns.
  console.log(
    "\n  state               actions  inertN  words  smallpx  a11y(c/s/m)  leak  §badge",
  );
  console.log("  " + "─".repeat(94));
  const stateLabels = [
    ...PERSONA_STATES.map((s) => s.label),
    ...UNIVERSAL_STATES.map((s) => s.label),
  ];
  for (const label of stateLabels) {
    const rows = results.filter((r) => r.stateLabel === label);
    if (rows.length === 0) continue;
    // Use the desktop viewport as the canonical row for the table.
    const r =
      rows.find((row) => row.vp === "desktop") ??
      rows.find((row) => row.vp === "tablet") ??
      rows[0];
    const actions = r.dom.actionRowCount ?? 0;
    const inertN = r.dom.inertNumbers ?? 0;
    const words = r.dom.words ?? 0;
    const smallpx = r.dom.smallestVisiblePx ?? "?";
    const aCrit = r.a11y.critical.length;
    const aSer = r.a11y.serious.length;
    const aMod = r.a11y.moderate.length;
    const leak = r.dom.leakageTotal ?? 0;
    const badges = r.dom.visibleCitationBadges ?? 0;
    console.log(
      `  ${label.padEnd(18)} ${String(actions).padStart(7)}  ${String(inertN).padStart(6)}  ${String(words).padStart(5)}  ${String(smallpx).padStart(7)}  ${aCrit}/${aSer}/${aMod}  ${String(leak).padStart(4)}  ${String(badges).padStart(6)}`,
    );
  }

  // Legal-leakage rollup — every pattern, ordered by count.
  if (summary.aggregate.legalLeakageByPattern.length > 0) {
    console.log("\n  legal leakage by pattern (across all captures):");
    for (const p of summary.aggregate.legalLeakageByPattern) {
      console.log(`    ${p.id.padEnd(28)} ${p.count}`);
    }
  }

  // Top axe rules across the whole run.
  console.log(
    "\n  axe rules by occurrence (rule, node-count across all captures):",
  );
  for (const r of summary.aggregate.a11yRuleCounts.slice(0, 8)) {
    console.log(`    ${r.id.padEnd(32)} ${r.count}`);
  }

  console.log(
    "\n  Aggregate: " +
      `${summary.aggregate.totalCaptures} captures · ` +
      `${summary.aggregate.totalConsoleErrors} console errors · ` +
      `${summary.aggregate.totalA11yCritical}c/${summary.aggregate.totalA11ySerious}s/${summary.aggregate.totalA11yModerate}m a11y · ` +
      `${summary.aggregate.totalInertNumbers} inert numbers · ` +
      `${summary.aggregate.totalLegalLeakage} legal leaks · ` +
      `${summary.aggregate.totalVisibleCitationBadges} visible §-badges`,
  );
  console.log("");
}

main().catch((err) => {
  console.error("snapshot failed:", err);
  process.exit(1);
});
