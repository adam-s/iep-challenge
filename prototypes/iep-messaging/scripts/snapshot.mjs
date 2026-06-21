#!/usr/bin/env node
/**
 * Visual + behavior snapshot for iep-messaging.
 *
 * Hard fails the snapshot if:
 *   - Any captured page has horizontal overflow (document scrollWidth > viewport + 1px).
 *   - A bucket header text expected by the design is missing in `default` mode.
 *   - The "all caught up" terminal state isn't rendered in `empty` mode.
 *   - The justification expand/collapse doesn't toggle on click (behavior probe).
 *   - Any captured page reports a console error.
 *
 * Soft observations are recorded in summary.json but don't fail the run.
 *
 * Usage:
 *   node scripts/snapshot.mjs                          # auto-spawns next dev
 *   node scripts/snapshot.mjs --base=http://localhost:3000   # external server
 *   node scripts/snapshot.mjs --label=after-pill-tweak
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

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
const LABEL = args.label ?? `snap-${new Date().toISOString().replace(/[:.]/g, "-")}`;
const PORT = args.port ?? "3010"; // unconventional port to avoid clashes with sibling apps
const BASE = (args.base ?? `http://localhost:${PORT}`).replace(/\/$/, "");
const OUT = resolve(REPO, ".snapshots", LABEL);
mkdirSync(OUT, { recursive: true });

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "mobile", width: 390, height: 844 },
];

const MODES = [
  { mode: "default", path: "/" },
  { mode: "stress", path: "/?mode=stress" },
  { mode: "empty", path: "/?mode=empty" },
];

// What the design plan guarantees should be rendered in default mode.
const REQUIRED_DEFAULT_TEXT = [
  "Messages",
  "Diana Patel",
  "Action Needed",
  "Upcoming · this week",
  "SIGNATURES REQUESTED",
  "AWAITING ACKNOWLEDGEMENT",
  "MENTIONED",
  "ARD PREP",
  "Recent activity on your panel",
  "Active conversations",
  // Phase B contract: the page MUST be sourcing data from Postgres, not
  // fixtures. Footer text proves it. If you swap the footer, swap this too.
  "live postgres",
];

const REQUIRED_EMPTY_TEXT = ["all caught up"];

const REQUIRED_STRESS_TEXT = ["Maximilian-Theodore Featherstonehaugh-Reyes 0"];

async function ensureServer() {
  if (args.base) {
    console.log(`using external server at ${BASE}`);
    return null;
  }
  console.log(`spawning next dev on port ${PORT}...`);
  const child = spawn("npx", ["next", "dev", "--port", String(PORT)], {
    cwd: REPO,
    env: { ...process.env, PORT: String(PORT) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", () => {});
  child.stderr.on("data", () => {});
  child.on("exit", (code) => {
    if (code != null && code !== 0) console.error(`dev server exited code=${code}`);
  });

  // Poll for readiness — up to 60s.
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(BASE + "/");
      if (res.ok) {
        console.log(`server ready (${res.status}) after ${(60_000 - (deadline - Date.now())) / 1000}s`);
        return child;
      }
    } catch {
      /* not ready */
    }
    await sleep(500);
  }
  child.kill("SIGTERM");
  throw new Error(`dev server failed to come up at ${BASE} within 60s`);
}

async function probe(page, mode) {
  return page.evaluate(
    ({ mode, requiredDefault, requiredEmpty, requiredStress }) => {
      const docW = document.documentElement.scrollWidth;
      const viewW = window.innerWidth;
      const horizontalOverflow = docW > viewW + 1;
      // Normalize whitespace AND case — `text-transform: uppercase` in CSS
      // shows through to innerText, and `tracking-wider` / wrapping insert
      // arbitrary whitespace. We're checking that the *content* is there,
      // not its visual styling.
      const norm = (s) => s.replace(/\s+/g, " ").trim().toLowerCase();
      const bodyText = norm(document.body.innerText);
      const has = (s) => bodyText.includes(norm(s));
      const required =
        mode === "default" ? requiredDefault : mode === "empty" ? requiredEmpty : requiredStress;
      const missing = required.filter((r) => !has(r));
      const interactiveCount = document.querySelectorAll("button, a, [role=button]").length;

      // Find which elements actually exceed the viewport width — handy for diagnosis.
      const overflowing = [];
      if (horizontalOverflow) {
        for (const el of document.querySelectorAll("*")) {
          const r = el.getBoundingClientRect();
          if (r.right > viewW + 1 && r.width > 0) {
            overflowing.push({
              tag: el.tagName.toLowerCase(),
              cls: (el.className || "").toString().slice(0, 80),
              right: Math.round(r.right),
              width: Math.round(r.width),
              text: (el.textContent || "").slice(0, 60).replace(/\s+/g, " ").trim(),
            });
            if (overflowing.length >= 6) break;
          }
        }
      }

      return {
        title: document.title,
        h1: document.querySelector("h1")?.textContent?.trim() ?? null,
        docW,
        viewW,
        horizontalOverflow,
        overflowing,
        missingRequired: missing,
        bodyTextSample: bodyText.slice(0, 400),
        interactiveCount,
        feedItemCount: document.querySelectorAll("li").length,
      };
    },
    {
      mode,
      requiredDefault: REQUIRED_DEFAULT_TEXT,
      requiredEmpty: REQUIRED_EMPTY_TEXT,
      requiredStress: REQUIRED_STRESS_TEXT,
    },
  );
}

async function behaviorProbeJustification(page) {
  // Find the first "Why am I seeing this?" button; click → expand → click → collapse.
  // Hard fail if it doesn't toggle visibility of an adjacent panel.
  const btn = await page.locator('button:has-text("Why am I seeing this?")').first();
  await btn.waitFor({ state: "visible", timeout: 5000 });
  const ariaBefore = await btn.getAttribute("aria-expanded");
  await btn.click();
  await sleep(50);
  const ariaAfterOpen = await btn.getAttribute("aria-expanded");
  await btn.click();
  await sleep(50);
  const ariaAfterClose = await btn.getAttribute("aria-expanded");
  return {
    ariaBefore,
    ariaAfterOpen,
    ariaAfterClose,
    ok:
      ariaBefore === "false" &&
      ariaAfterOpen === "true" &&
      ariaAfterClose === "false",
  };
}

async function behaviorProbeButtons(page) {
  const verbs = ["Resend", "Reply", "Open thread", "Review & sign", "Nudge"];
  const found = {};
  for (const v of verbs) {
    const count = await page.locator(`button:has-text("${v}")`).count();
    found[v] = count;
  }
  const missing = verbs.filter((v) => found[v] === 0);
  return { found, missing, ok: missing.length === 0 };
}

async function main() {
  console.log(`\niep-messaging snapshot`);
  console.log(`label: ${LABEL}`);
  console.log(`base:  ${BASE}`);
  console.log(`out:   ${OUT}\n`);

  const server = await ensureServer();
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ headless: true });

  const summary = {
    label: LABEL,
    base: BASE,
    captures: [],
    behavior: null,
    hardFails: [],
  };

  try {
    for (const vp of VIEWPORTS) {
      for (const m of MODES) {
        const tag = `${vp.name}-${m.mode}`;
        process.stdout.write(`  ${tag.padEnd(22)}`);
        const ctx = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
        });
        const page = await ctx.newPage();
        const consoleErrors = [];
        page.on("console", (msg) => {
          if (msg.type() === "error") consoleErrors.push(msg.text());
        });
        page.on("pageerror", (e) => consoleErrors.push(`pageerror: ${e.message}`));

        await page.goto(BASE + m.path, { waitUntil: "networkidle" });
        await sleep(400);

        const foldPath = resolve(OUT, `${tag}-fold.jpg`);
        const fullPath = resolve(OUT, `${tag}-full.jpg`);
        await page.screenshot({ path: foldPath, fullPage: false, type: "jpeg", quality: 80 });
        await page.screenshot({ path: fullPath, fullPage: true, type: "jpeg", quality: 80 });

        const p = await probe(page, m.mode);
        const capture = {
          viewport: vp.name,
          mode: m.mode,
          url: BASE + m.path,
          consoleErrors,
          probe: p,
          foldPath,
          fullPath,
        };
        summary.captures.push(capture);

        // Hard fail rules
        if (p.horizontalOverflow) {
          summary.hardFails.push(
            `${tag}: horizontal overflow doc=${p.docW} viewport=${p.viewW}`,
          );
        }
        if (p.missingRequired.length > 0) {
          summary.hardFails.push(
            `${tag}: missing required text [${p.missingRequired.join(", ")}]`,
          );
        }
        if (consoleErrors.length > 0) {
          summary.hardFails.push(`${tag}: ${consoleErrors.length} console error(s)`);
        }

        const status =
          summary.hardFails.find((f) => f.startsWith(tag)) ?? "OK";
        const flag = status === "OK" ? "✓" : "✗";
        console.log(
          ` ${flag} h1=${(p.h1 ?? "—").slice(0, 16).padEnd(16)} items=${String(p.feedItemCount).padEnd(3)} overflow=${p.horizontalOverflow ? "YES" : "no "}  ${status === "OK" ? "" : status.replace(`${tag}: `, "")}`,
        );
        await ctx.close();
      }
    }

    // Behavior probes — run once at desktop in default mode.
    console.log(`\nbehavior probes (desktop / default)`);
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await sleep(400);
    const just = await behaviorProbeJustification(page);
    const verbs = await behaviorProbeButtons(page);
    summary.behavior = { justification: just, verbs };
    console.log(
      `  justification toggle ${just.ok ? "✓" : "✗"}  (before=${just.ariaBefore} open=${just.ariaAfterOpen} close=${just.ariaAfterClose})`,
    );
    console.log(
      `  verbs present        ${verbs.ok ? "✓" : "✗"}  found ${Object.entries(verbs.found).map(([k, v]) => `${k}=${v}`).join(" ")}${verbs.missing.length ? ` MISSING: ${verbs.missing.join(", ")}` : ""}`,
    );
    if (!just.ok) summary.hardFails.push(`behavior: justification toggle broken`);
    if (!verbs.ok)
      summary.hardFails.push(`behavior: missing verbs [${verbs.missing.join(", ")}]`);
    await ctx.close();
  } finally {
    await browser.close();
    if (server) {
      server.kill("SIGTERM");
      await sleep(500);
    }
  }

  writeFileSync(resolve(OUT, "summary.json"), JSON.stringify(summary, null, 2));

  console.log(`\nsummary: ${resolve(OUT, "summary.json")}`);
  if (summary.hardFails.length > 0) {
    console.log(`\n✗ ${summary.hardFails.length} hard fail(s):`);
    for (const f of summary.hardFails) console.log(`   ${f}`);
    process.exit(1);
  }
  console.log(`\n✓ all checks passed (${summary.captures.length} captures)\n`);
}

main().catch((err) => {
  console.error("snapshot failed:", err);
  process.exit(1);
});
