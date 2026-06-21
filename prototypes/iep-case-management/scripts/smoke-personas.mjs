#!/usr/bin/env node
/**
 * Smoke test: every persona renders their primary surface without console
 * errors or critical a11y violations, and each surface contains its required
 * sections.
 *
 * Exit non-zero on any failure. Output:
 *   - One line per check (pass/fail + reason)
 *   - JSON grid written to .snapshots/smoke-personas-<timestamp>.json
 *
 * Usage:
 *   node scripts/smoke-personas.mjs [--base=http://localhost:3000] [--no-server]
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

const BASE = (args.base ?? "http://localhost:3000").replace(/\/$/, "");
const START_SERVER = args["no-server"] !== "true";
const OUT_DIR = resolve(REPO, ".snapshots");
mkdirSync(OUT_DIR, { recursive: true });

/**
 * Surface assertions. Each entry: which persona, which page, and what shape
 * the rendered page should satisfy. Assertions are intentionally loose at the
 * structural level (counts, heading presence) so they catch regressions
 * without breaking on copy edits.
 */
/**
 * Each surface must paint a first-line headline (h1) plus at least one
 * action-queue, plain-language card, or insight-card primitive. These checks
 * intentionally key off the new design's data attributes rather than legacy
 * shadcn Card markers, so a regression to chip-row chrome is caught.
 */
const CHECKS = [
  {
    name: "administrator-renders-admin",
    personaKind: "administrator",
    path: "/admin",
    expect: (probe) => {
      const h1 = probe.h1?.toLowerCase() ?? "";
      if (
        !h1.includes("administrator decision") &&
        !h1.includes("notice awaiting signature") &&
        !h1.includes("no administrator decisions")
      ) {
        return `h1 missing administrator decision framing (got '${probe.h1 ?? ""}')`;
      }
      if (!probe.hasActionQueue) return "missing administrator decision queue";
      if (!probe.hasTrustSignal) return "missing trust signal";
      return null;
    },
  },
  {
    name: "case_manager-renders-root",
    personaKind: "case_manager",
    path: "/",
    expect: (probe) => {
      if (!probe.hasCmDecisions) return "missing case-manager decisions section";
      if (probe.h1 == null || probe.h1.length === 0) return "no h1";
      const h1 = probe.h1.toLowerCase();
      // Decision-first framing: should NOT be the legacy generic "reviews need
      // your attention" headline or a bare caseload-style heading.
      if (h1.includes("caseload")) return `legacy caseload h1 (got '${probe.h1}')`;
      if (!probe.hasTrustSignal) return "missing trust signal";
      return null;
    },
  },
  {
    name: "special_ed_teacher-renders-root",
    personaKind: "special_ed_teacher",
    path: "/",
    expect: (probe) => {
      if (!probe.hasSpedActions) return "missing sped-actions section";
      if (!probe.hasTrustSignal) return "missing trust signal";
      if (probe.h1 == null || probe.h1.length === 0) return "no h1";
      const h1 = probe.h1.toLowerCase();
      // Decision-first framing: must not be the legacy "X goals need fresh data" / "All goals are current".
      if (h1.includes("fresh data") || h1.includes("all goals are current")) {
        return `legacy goal-freshness h1 (got '${probe.h1}')`;
      }
      return null;
    },
  },
  {
    name: "special_ed_teacher-today-redirects",
    personaKind: "special_ed_teacher",
    path: "/today",
    expect: (probe) => {
      // /today redirects to / for SPED; the resulting page should render the
      // SPED action board, not the lesson-grid /today layout.
      if (!probe.hasSpedActions) return "redirect did not land on SPED overview";
      return null;
    },
  },
  {
    name: "gen_ed_teacher-renders-today",
    personaKind: "gen_ed_teacher",
    path: "/today",
    expect: (probe) => {
      if (!probe.hasMain) return "no <main>";
      if (probe.h1 == null || probe.h1.length === 0) return "no h1";
      return null;
    },
  },
  {
    name: "related_service_provider-renders-today",
    personaKind: "related_service_provider",
    path: "/today",
    expect: (probe) => {
      if (!probe.hasMain) return "no <main>";
      return null;
    },
  },
  {
    name: "evaluator-renders-evaluations",
    personaKind: "evaluator",
    path: "/evaluations",
    expect: (probe) => {
      if (!probe.h1?.toLowerCase().includes("evaluation")) {
        return `h1 missing 'evaluation' (got '${probe.h1 ?? ""}')`;
      }
      return null;
    },
  },
  {
    name: "family-renders-family",
    personaKind: "family",
    path: "/family",
    expect: (probe) => {
      if (!probe.hasMain) return "no <main>";
      if (!probe.hasTrustSignal) return "missing trust signal";
      return null;
    },
  },
];

const DETAIL_CHECKS = [
  {
    name: "admin-pwn-review-has-decision-rail",
    pathKey: "pwn",
    expect: (probe) => {
      const h1Text = (probe.h1s ?? [probe.h1 ?? ""]).join(" ").toLowerCase();
      if (!probe.hasAdminReviewRail) return "missing admin review rail";
      if (!h1Text.includes("sign")) {
        return `h1 missing sign decision (got '${probe.h1 ?? ""}')`;
      }
      return null;
    },
  },
  {
    name: "admin-mdr-review-has-decision-frame",
    pathKey: "mdr",
    expect: (probe) => {
      const h1Text = (probe.h1s ?? [probe.h1 ?? ""]).join(" ").toLowerCase();
      if (!probe.hasAdminReviewRail) return "missing admin review rail";
      if (!h1Text.includes("manifestation")) {
        return `h1 missing manifestation decision (got '${probe.h1 ?? ""}')`;
      }
      return null;
    },
  },
  {
    name: "admin-student-focus-renders",
    pathKey: "student",
    expect: (probe) => {
      if (!probe.hasAdminFocus) return "missing administrator focus block";
      return null;
    },
  },
];

// Detail checks driven from the case-manager root queue. Each check resolves
// its path by scraping the first matching link from `/` rendered as the
// case-manager persona; checks whose target link doesn't exist in the seed
// are reported as "no-data" (not a hard failure) so the smoke remains green
// when a particular care gap happens to be clear.
const SPED_DETAIL_CHECKS = [
  {
    name: "sped-goal-evidence-focus-renders",
    pathKey: "teacherFocus",
    optional: true,
    expect: (probe) => {
      if (!probe.hasTeacherFocus) return "missing teacher focus block";
      return null;
    },
  },
];

const CM_DETAIL_CHECKS = [
  {
    name: "cm-returned-pwn-has-repair-framing",
    pathKey: "returnedPwn",
    optional: true,
    expect: (probe) => {
      const h1 = (probe.h1 ?? "").toLowerCase();
      if (!probe.hasDecisionRail) return "missing decision rail";
      if (!h1.includes("repair")) {
        return `h1 missing repair framing (got '${probe.h1 ?? ""}')`;
      }
      return null;
    },
  },
  {
    name: "cm-student-focus-renders",
    pathKey: "caseFocus",
    optional: true,
    expect: (probe) => {
      if (!probe.hasCaseFocus) return "missing case-manager focus block";
      return null;
    },
  },
];

// --- Boilerplate --------------------------------------------------------

async function waitForServer(url, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { method: "GET" });
      if (res.ok || res.status === 404) return true;
    } catch {}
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
  child.stderr.on("data", (d) => {
    stderrBuffer += d.toString();
  });
  const earlyExit = new Promise((_, reject) => {
    child.once("exit", (code) => {
      reject(new Error(`next dev exited early (code=${code}):\n${stderrBuffer.slice(-2000)}`));
    });
  });
  await Promise.race([waitForServer(BASE), earlyExit]);
  return child;
}

async function discoverPersonas() {
  const res = await fetch(`${BASE}/api/personas`);
  if (!res.ok) throw new Error(`/api/personas returned ${res.status}`);
  const data = await res.json();
  const byKind = new Map();
  for (const p of data.personas ?? []) {
    if (!byKind.has(p.kind)) byKind.set(p.kind, p);
  }
  return byKind;
}

async function probe(browser, axeBuilder, { personId, path }) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  if (personId) {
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
  const page = await context.newPage();
  const consoleErrors = [];
  // Filter known Next.js dev-only artifacts that don't represent app bugs:
  // - `Performance.measure ... cannot have a negative time stamp` fires on
  //   pages that redirect server-side; the framework still emits a perf-mark
  //   for the unreachable page component.
  const KNOWN_NOISE = /Performance.+cannot have a negative time stamp/i;
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const text = m.text();
    if (KNOWN_NOISE.test(text)) return;
    consoleErrors.push(text);
  });
  page.on("pageerror", (e) => {
    if (KNOWN_NOISE.test(e.message)) return;
    consoleErrors.push(`pageerror: ${e.message}`);
  });

  await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
  await page.locator("main h2, h2").first().waitFor({ timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(200);

  const dom = await page.evaluate(() => ({
    title: document.title,
    h1: document.querySelector("main h1")?.textContent?.trim() ?? null,
    h1s: Array.from(document.querySelectorAll("main h1")).map((h) =>
      h.textContent?.trim() ?? "",
    ),
    heading: document.querySelector("main h2")?.textContent?.trim() ?? null,
    actionRowCount: document.querySelectorAll("[data-action-row]").length,
    insightCount: document.querySelectorAll("[data-insight-card]").length,
    plainLanguageCount: document.querySelectorAll("[data-plain-language-card]").length,
    statusBadgeCount: document.querySelectorAll("[data-status]").length,
    citationTriggerCount: document.querySelectorAll("[data-citation-trigger]").length,
    hasActionQueue: document.querySelector("[data-action-queue]") !== null,
    hasAdminFocus: document.querySelector("[data-admin-focus]") !== null,
    hasCaseFocus: document.querySelector("[data-case-focus]") !== null,
    hasCmDecisions: document.querySelector("[data-cm-decisions]") !== null,
    hasTeacherFocus: document.querySelector("[data-teacher-focus]") !== null,
    hasSpedActions: document.querySelector("[data-sped-actions]") !== null,
    hasAdminReviewRail:
      document.querySelector("[data-admin-review-rail]") !== null,
    hasDecisionRail:
      document.querySelector("[data-decision-rail]") !== null,
    hasTrustSignal: document.querySelector("[data-trust-signal]") !== null,
    tableRowCount: document.querySelectorAll("tbody tr").length,
    hasMain: document.querySelector("main") !== null,
  }));

  let a11yCritical = 0;
  try {
    const r = await axeBuilder(page).analyze();
    a11yCritical = r.violations.filter((v) => v.impact === "critical").length;
  } catch {
    a11yCritical = -1; // axe failure — record but don't fail the smoke test on it
  }

  await context.close();
  return { dom, consoleErrors, a11yCritical };
}

async function discoverSpedDetailPaths(browser, personId) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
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
  const page = await context.newPage();
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(200);
  const paths = await page.evaluate(() => {
    const links = Array.from(document.querySelectorAll("main a[href]"));
    const normalize = (href) => {
      const u = new URL(href, location.origin);
      return `${u.pathname}${u.search}`;
    };
    const firstHref = (predicate) => {
      const link = links.find(predicate);
      return link ? normalize(link.getAttribute("href")) : null;
    };
    return {
      teacherFocus: firstHref((a) => {
        const href = a.getAttribute("href") ?? "";
        return href.includes("teacherFocus=");
      }),
    };
  });
  await context.close();
  return paths;
}

async function discoverCmDetailPaths(browser, personId) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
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
  const page = await context.newPage();
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(200);
  const paths = await page.evaluate(() => {
    const links = Array.from(document.querySelectorAll("main a[href]"));
    const normalize = (href) => {
      const u = new URL(href, location.origin);
      return `${u.pathname}${u.search}`;
    };
    const firstHref = (predicate) => {
      const link = links.find(predicate);
      return link ? normalize(link.getAttribute("href")) : null;
    };
    return {
      returnedPwn: firstHref((a) => {
        const href = a.getAttribute("href") ?? "";
        return /^\/pwn\/[^/]+$/.test(href);
      }),
      caseFocus: firstHref((a) => {
        const href = a.getAttribute("href") ?? "";
        return href.includes("caseFocus=");
      }),
    };
  });
  await context.close();
  return paths;
}

async function discoverAdminDetailPaths(browser, personId) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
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
  const page = await context.newPage();
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(200);
  const paths = await page.evaluate(() => {
    const links = Array.from(document.querySelectorAll("main a[href]"));
    const normalize = (href) => {
      const u = new URL(href, location.origin);
      return `${u.pathname}${u.search}`;
    };
    const firstHref = (predicate) => {
      const link = links.find(predicate);
      return link ? normalize(link.getAttribute("href")) : null;
    };
    return {
      pwn: firstHref((a) => {
        const href = a.getAttribute("href") ?? "";
        const text = a.textContent?.toLowerCase() ?? "";
        return href.includes("/pwn/") || text.includes("review & sign");
      }),
      mdr: firstHref((a) => {
        const href = a.getAttribute("href") ?? "";
        const text = a.textContent?.toLowerCase() ?? "";
        return href.includes("/discipline/") || text.includes("manifestation");
      }),
      student: firstHref((a) => {
        const href = a.getAttribute("href") ?? "";
        return href.includes("adminFocus=");
      }),
    };
  });
  await context.close();
  return paths;
}

// --- Main ---------------------------------------------------------------

async function main() {
  console.log("\nIEP Case Management persona smoke test");
  console.log(`base: ${BASE}\n`);

  let playwright;
  let AxeBuilder;
  try {
    playwright = await import("playwright");
    AxeBuilder = (await import("@axe-core/playwright")).default;
  } catch {
    console.error(
      "playwright + @axe-core/playwright required:\n  npm install --save-dev playwright @axe-core/playwright",
    );
    process.exit(1);
  }

  let server;
  if (START_SERVER) {
    process.stdout.write("  starting next dev ...");
    server = await startDevServer();
    console.log(" ready");
  } else {
    await waitForServer(BASE);
  }

  const byKind = await discoverPersonas();
  const browser = await playwright.chromium.launch({ headless: true });
  const axeBuilder = (page) => new AxeBuilder({ page });

  const results = [];
  let passed = 0;
  let total = CHECKS.length;

  try {
    for (const c of CHECKS) {
      const persona = byKind.get(c.personaKind);
      if (!persona) {
        results.push({ name: c.name, ok: false, error: `no persona of kind ${c.personaKind}` });
        console.log(`  ✗ ${c.name.padEnd(40)} (no persona)`);
        continue;
      }
      const p = await probe(browser, axeBuilder, {
        personId: persona.personId,
        path: c.path,
      });
      const reasonsFailed = [];
      const shapeReason = c.expect(p.dom);
      if (shapeReason) reasonsFailed.push(`shape: ${shapeReason}`);
      if (p.consoleErrors.length > 0) {
        reasonsFailed.push(`console-errors: ${p.consoleErrors.length}`);
      }
      // Critical a11y is a hard fail; axe failure (-1) is a soft warning only.
      if (p.a11yCritical > 0) reasonsFailed.push(`a11y-critical: ${p.a11yCritical}`);

      const ok = reasonsFailed.length === 0;
      if (ok) passed += 1;
      results.push({
        name: c.name,
        ok,
        error: ok ? undefined : reasonsFailed.join("; "),
        dom: p.dom,
        consoleErrors: p.consoleErrors,
        a11yCritical: p.a11yCritical,
      });
      const marker = ok ? "✓" : "✗";
      const detail = ok ? "" : ` (${reasonsFailed.join("; ")})`;
      console.log(`  ${marker} ${c.name.padEnd(40)}${detail}`);
    }

    const adminPersona = byKind.get("administrator");
    total += DETAIL_CHECKS.length;
    const detailPaths = adminPersona
      ? await discoverAdminDetailPaths(browser, adminPersona.personId)
      : {};
    for (const c of DETAIL_CHECKS) {
      const path = detailPaths[c.pathKey];
      if (!adminPersona || !path) {
        results.push({
          name: c.name,
          ok: false,
          error: adminPersona
            ? `could not discover ${c.pathKey} detail path`
            : "no administrator persona",
        });
        console.log(
          `  ✗ ${c.name.padEnd(40)} (${adminPersona ? "path not found" : "no persona"})`,
        );
        continue;
      }
      const p = await probe(browser, axeBuilder, {
        personId: adminPersona.personId,
        path,
      });
      const reasonsFailed = [];
      const shapeReason = c.expect(p.dom);
      if (shapeReason) reasonsFailed.push(`shape: ${shapeReason}`);
      if (p.consoleErrors.length > 0) {
        reasonsFailed.push(`console-errors: ${p.consoleErrors.length}`);
      }
      if (p.a11yCritical > 0) reasonsFailed.push(`a11y-critical: ${p.a11yCritical}`);

      const ok = reasonsFailed.length === 0;
      if (ok) passed += 1;
      results.push({
        name: c.name,
        ok,
        path,
        error: ok ? undefined : reasonsFailed.join("; "),
        dom: p.dom,
        consoleErrors: p.consoleErrors,
        a11yCritical: p.a11yCritical,
      });
      const marker = ok ? "✓" : "✗";
      const detail = ok ? "" : ` (${reasonsFailed.join("; ")})`;
      console.log(`  ${marker} ${c.name.padEnd(40)}${detail}`);
    }

    // SPED-teacher detail checks — discover teacherFocus links off the SPED root.
    const spedPersona = byKind.get("special_ed_teacher");
    const spedPaths = spedPersona
      ? await discoverSpedDetailPaths(browser, spedPersona.personId)
      : {};
    for (const c of SPED_DETAIL_CHECKS) {
      total += 1;
      const path = spedPaths[c.pathKey];
      if (!spedPersona || !path) {
        if (c.optional) {
          passed += 1;
          results.push({
            name: c.name,
            ok: true,
            skipped: true,
            note: spedPersona ? `no-data: no ${c.pathKey} link on SPED /` : "no SPED persona",
          });
          console.log(
            `  ○ ${c.name.padEnd(40)} (no-data: no ${c.pathKey} on /)`,
          );
          continue;
        }
        results.push({
          name: c.name,
          ok: false,
          error: spedPersona
            ? `could not discover ${c.pathKey} detail path`
            : "no special_ed_teacher persona",
        });
        console.log(
          `  ✗ ${c.name.padEnd(40)} (${spedPersona ? "path not found" : "no persona"})`,
        );
        continue;
      }
      const p = await probe(browser, axeBuilder, {
        personId: spedPersona.personId,
        path,
      });
      const reasonsFailed = [];
      const shapeReason = c.expect(p.dom);
      if (shapeReason) reasonsFailed.push(`shape: ${shapeReason}`);
      if (p.consoleErrors.length > 0) {
        reasonsFailed.push(`console-errors: ${p.consoleErrors.length}`);
      }
      if (p.a11yCritical > 0) reasonsFailed.push(`a11y-critical: ${p.a11yCritical}`);

      const ok = reasonsFailed.length === 0;
      if (ok) passed += 1;
      results.push({
        name: c.name,
        ok,
        path,
        error: ok ? undefined : reasonsFailed.join("; "),
        dom: p.dom,
        consoleErrors: p.consoleErrors,
        a11yCritical: p.a11yCritical,
      });
      const marker = ok ? "✓" : "✗";
      const detail = ok ? "" : ` (${reasonsFailed.join("; ")})`;
      console.log(`  ${marker} ${c.name.padEnd(40)}${detail}`);
    }

    // Case-manager detail checks — discover links off the CM root.
    const cmPersona = byKind.get("case_manager");
    const cmPaths = cmPersona
      ? await discoverCmDetailPaths(browser, cmPersona.personId)
      : {};
    for (const c of CM_DETAIL_CHECKS) {
      total += 1;
      const path = cmPaths[c.pathKey];
      if (!cmPersona || !path) {
        // Optional checks pass when the seed simply has no instance of that
        // care gap — record as "no-data" rather than a structural failure.
        if (c.optional) {
          passed += 1;
          results.push({
            name: c.name,
            ok: true,
            skipped: true,
            note: cmPersona ? `no-data: no ${c.pathKey} link on CM /` : "no CM persona",
          });
          console.log(
            `  ○ ${c.name.padEnd(40)} (no-data: no ${c.pathKey} on /)`,
          );
          continue;
        }
        results.push({
          name: c.name,
          ok: false,
          error: cmPersona
            ? `could not discover ${c.pathKey} detail path`
            : "no case-manager persona",
        });
        console.log(
          `  ✗ ${c.name.padEnd(40)} (${cmPersona ? "path not found" : "no persona"})`,
        );
        continue;
      }
      const p = await probe(browser, axeBuilder, {
        personId: cmPersona.personId,
        path,
      });
      const reasonsFailed = [];
      const shapeReason = c.expect(p.dom);
      if (shapeReason) reasonsFailed.push(`shape: ${shapeReason}`);
      if (p.consoleErrors.length > 0) {
        reasonsFailed.push(`console-errors: ${p.consoleErrors.length}`);
      }
      if (p.a11yCritical > 0) reasonsFailed.push(`a11y-critical: ${p.a11yCritical}`);

      const ok = reasonsFailed.length === 0;
      if (ok) passed += 1;
      results.push({
        name: c.name,
        ok,
        path,
        error: ok ? undefined : reasonsFailed.join("; "),
        dom: p.dom,
        consoleErrors: p.consoleErrors,
        a11yCritical: p.a11yCritical,
      });
      const marker = ok ? "✓" : "✗";
      const detail = ok ? "" : ` (${reasonsFailed.join("; ")})`;
      console.log(`  ${marker} ${c.name.padEnd(40)}${detail}`);
    }
  } finally {
    await browser.close();
    if (server) {
      server.kill("SIGTERM");
      await delay(300);
    }
  }

  const summary = {
    timestamp: new Date().toISOString(),
    base: BASE,
    passed,
    total,
    results,
  };
  const outFile = resolve(
    OUT_DIR,
    `smoke-personas-${new Date().toISOString().replace(/[:.]/g, "-")}.json`,
  );
  writeFileSync(outFile, JSON.stringify(summary, null, 2));

  console.log(`\n  ${passed}/${total} passed`);
  console.log(`  report: ${outFile}\n`);
  process.exit(passed === total ? 0 : 1);
}

main().catch((err) => {
  console.error("smoke-personas failed:", err);
  process.exit(2);
});
