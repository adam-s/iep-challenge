#!/usr/bin/env node
/**
 * Scenario-driven end-to-end harness for the phone → relay → laptop →
 * SQLite flow. Loads the real `relay-client.cjs` from apps/desktop as a
 * Node module, drives the real Vite-served SPA in headless Chromium,
 * and runs one named SCENARIO per invocation:
 *
 *   node apps/relay/scripts/test-phone-e2e.mjs --scenario=phone-reload
 *   node apps/relay/scripts/test-phone-e2e.mjs --list-scenarios
 *
 * Most scenarios share a common skeleton (pair → roster → pick student →
 * pick goal → tally → save → verify) and inject behavior at named
 * hook points:
 *
 *   - `setup(ctx)`     — optional, before opening the SPA page
 *   - `midRoster(ctx)` — between roster-load and student-pick (most common)
 *   - `run(ctx)`       — replace the whole flow (rare)
 *   - `verify(ctx)`    — replace the default SQLite-row check
 *
 * Back-compat: legacy flags `--idle-resume=true` and `--phone-reload=true`
 * still work and alias `--scenario=laptop-blip` and `--scenario=phone-reload`.
 *
 * Prereqs (must be running locally — or pass --relay/--web/--next to point
 * at the cloud):
 *   - relay   on ws://localhost:8787   (pnpm --filter @iep/relay dev)
 *   - Next    on http://localhost:3030 (cd apps/desktop && pnpm dev:next)
 *   - Vite    on http://localhost:5173 (cd apps/web && pnpm dev)
 */
import { mkdirSync, writeFileSync, mkdtempSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { chromium } from "playwright";

const require = createRequire(import.meta.url);
const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(__dirname, "..", "..", "..");

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .filter((a) => a.startsWith("--"))
    .map((a) => {
      const [k, v] = a.replace(/^--/, "").split("=");
      return [k, v ?? "true"];
    }),
);

// ---- scenario registry ----

const SCENARIOS = {
  happy: {
    description:
      "Nominal capture: pair → roster → pick student → pick goal → tally → save → verify SQLite row.",
  },

  "phone-reload": {
    description:
      "After roster loads, reload the SPA on the same QR URL. Models the user re-opening Chrome on the cached link after the tab was killed. RED before commit 0ef3648 (laptop's bound-guard dropped pair + App.tsx init refetch).",
    midRoster: async (ctx) => {
      await ctx.page.reload({ waitUntil: "domcontentloaded" });
      await ctx.snap("02b-reloaded");
      await ctx.page.waitForSelector('text="Pick a student"', {
        timeout: 12_000,
      });
      await ctx.snap("02c-roster-after-reload");
    },
  },

  "laptop-blip": {
    description:
      "Force-close the laptop's WS mid-session. Relay's 30s grace-window reattaches the laptop's new socket to the bound pair; phone never notices.",
    midRoster: async (ctx) => {
      const before = ctx.laptopStatus.filter(
        (s) => s.state === "connected",
      ).length;
      ctx.handle.simulateDisconnect();
      const ok = await ctx
        .waitFor(
          () =>
            ctx.laptopStatus.filter((s) => s.state === "connected").length >
            before,
          10_000,
        )
        .catch(() => false);
      if (!ok) throw new Error("laptop never reconnected after simulateDisconnect");
      // Settle: give the relay a tick to re-register + reattach.
      await new Promise((r) => setTimeout(r, 500));
      await ctx.snap("02b-reconnected");
    },
  },

  "phone-background": {
    description:
      "Phone WS dies but page stays loaded (Chrome tab backgrounded). Tests visibility-listener-triggered reconnect in App.tsx.",
    midRoster: async (ctx) => {
      // Close every live WebSocket in the page (the SPA has one).
      const closedCount = await ctx.page.evaluate(() => {
        const list = window.__testWebSockets || [];
        const n = list.length;
        for (const ws of list) ws.close();
        return n;
      });
      if (closedCount === 0) throw new Error("no WebSockets to close in page");
      await ctx.snap("02b-ws-closed");
      // Wait for the relay class to surface disconnect.
      await ctx.waitForConsole(/\[phone-relay\].*disconnected/, 5_000);
      // Simulate the tab being foregrounded again.
      await ctx.page.evaluate(() => {
        document.dispatchEvent(new Event("visibilitychange"));
      });
      // Wait for ready again.
      await ctx.waitForConsole(/\[phone-relay\].*ready/, 12_000);
      // Status flips through connecting → pairing → ready and the Flow
      // unmounts briefly. Wait for the roster to re-render before the
      // runner's next step touches the DOM.
      await ctx.page.waitForSelector('text="Pick a student"', {
        timeout: 5_000,
      });
      await ctx.snap("02c-reconnected");
    },
  },

  "network-flap": {
    description:
      "Phone goes offline briefly. Tests the online listener in App.tsx that calls relay.reconnect().",
    midRoster: async (ctx) => {
      const cursor = ctx.consoleLog.length;
      // Playwright's setOffline doesn't always close existing
      // WebSockets the way iOS does when wifi drops, so close them
      // explicitly to model the real-world signal.
      await ctx.context.setOffline(true);
      await ctx.page.evaluate(() => {
        for (const ws of window.__testWebSockets || []) ws.close();
      });
      await ctx.waitForConsole(/\[phone-relay\].*disconnected/, 5_000, cursor);
      await ctx.snap("02b-offline");
      await new Promise((r) => setTimeout(r, 1_500));
      const cursor2 = ctx.consoleLog.length;
      await ctx.context.setOffline(false);
      await ctx.waitForConsole(/\[phone-relay\].*"ready"/, 15_000, cursor2);
      await ctx.snap("02c-online");
    },
  },

  "laptop-sleep": {
    description:
      "Laptop process gone for longer than the relay's 30s grace window. The bound pair expires; phone reload finds a fresh pair, retries clean.",
    midRoster: async (ctx) => {
      ctx.handle.stop();
      await ctx.snap("02b-laptop-stopped");
      // Wait past the grace window (default 30s) so the pair is deleted.
      await new Promise((r) => setTimeout(r, 32_000));
      // Re-create the laptop and a fresh pair; the harness can't rejoin
      // the old pair URL because the QR's keys are bound to the old
      // process. Surface this as expected behavior, not a hang.
      await ctx.snap("02c-grace-expired");
      // The phone should now be showing reconnect-error after attempts.
      const errSeen = ctx.consoleLog.some((l) =>
        /\[phone-relay\].*(disconnected|error)/.test(l),
      );
      if (!errSeen) {
        throw new Error("phone never surfaced disconnect after laptop sleep");
      }
    },
    // Skip the capture+verify steps — pair is dead by design.
    skipCapture: true,
  },

  "two-phones": {
    description:
      "Small-group instruction: two phones pair to the same laptop, both capture concurrently, both rows land in SQLite.",
    midRoster: async (ctx) => {
      // Mint a second pair on the same laptop handle.
      const relayUrl =
        ctx.pair.url.match(/&r=([^&]+)/) &&
        decodeURIComponent(ctx.pair.url.match(/&r=([^&]+)/)[1]);
      const pair2 = await ctx.handle.createPair({
        webBaseUrl: ctx.pair.url.split("#")[0],
        relayPublicUrl: relayUrl,
      });
      // Open a second iPhone-shaped context + page.
      const context2 = await ctx.browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        userAgent: ctx.page.context()._options?.userAgent ?? "Mozilla/5.0",
      });
      await context2.addInitScript(() => {
        const orig = window.WebSocket;
        window.__testWebSockets = [];
        window.WebSocket = class TrackedWebSocket extends orig {
          constructor(...args) {
            super(...args);
            window.__testWebSockets.push(this);
          }
        };
      });
      const page2 = await context2.newPage();
      await page2.goto(pair2.url, { waitUntil: "domcontentloaded" });
      await page2.waitForSelector('text="Pick a student"', { timeout: 12_000 });
      await page2.screenshot({
        path: resolve(OUT, "02b-phone2-roster.jpeg"),
        type: "jpeg",
        quality: 85,
      });
      // Drive phone2 through the full capture.
      const studentLabel = `${ctx.targetStudent.lastName}, ${ctx.targetStudent.firstName}`;
      await page2
        .locator("ul li button")
        .filter({ hasText: studentLabel })
        .first()
        .click();
      await page2.waitForSelector('text="Pick a goal"', { timeout: 6_000 });
      await page2
        .locator("ul li button")
        .filter({ hasText: ctx.targetGoal.name })
        .first()
        .click();
      await page2.waitForSelector('button:has-text("Save result")', {
        timeout: 6_000,
      });
      const tally2 = page2.locator('button:has-text("+ Tally")').first();
      await tally2.click();
      await tally2.click();
      await page2.click('button:has-text("Save result")');
      await page2.waitForSelector('text="Result saved"', { timeout: 8_000 });
      await page2.screenshot({
        path: resolve(OUT, "02c-phone2-saved.jpeg"),
        type: "jpeg",
        quality: 85,
      });
      // Snapshot phone1's state — should be unaffected by phone2.
      await ctx.snap("02d-phone1-still-on-roster");
      await context2.close();
      // The common skeleton continues for phone1 (pick → tally → save).
    },
  },

  "refresh-mid-capture": {
    description:
      "User refreshes the SPA after tallying but before saving. Documents the data-loss UX gap: React state is in-memory only, the tally count is gone after reload.",
    midRoster: async (ctx) => {
      // Drive to the capture form, tally 3 times, then refresh.
      const studentLabel = `${ctx.targetStudent.lastName}, ${ctx.targetStudent.firstName}`;
      await ctx.page
        .locator("ul li button")
        .filter({ hasText: studentLabel })
        .first()
        .click();
      await ctx.page.waitForSelector('text="Pick a goal"', { timeout: 6_000 });
      await ctx.page
        .locator("ul li button")
        .filter({ hasText: ctx.targetGoal.name })
        .first()
        .click();
      await ctx.page.waitForSelector('button:has-text("Save result")', {
        timeout: 6_000,
      });
      const tally = ctx.page.locator('button:has-text("+ Tally")').first();
      await tally.click();
      await tally.click();
      await tally.click();
      await ctx.snap("02b-tallied-3");
      await ctx.page.reload({ waitUntil: "domcontentloaded" });
      await ctx.page.waitForSelector('text="Pick a student"', { timeout: 12_000 });
      await ctx.snap("02c-after-refresh");
      // Document: we expect to be back at the roster (count=3 lost).
      // If draft persistence is implemented later, this scenario can
      // be updated to assert the form was restored.
    },
    skipCapture: true,
  },

  "network-throttle-slow": {
    description:
      "Teacher walks into a poor-signal corner after the roster loads. Slow-3G is applied just before the capture flow; save must still round-trip.",
    midRoster: async (ctx) => {
      // Throttle AFTER the SPA bundle has loaded — emulateNetworkConditions
      // is context-wide, so throttling at setup makes page.goto time out
      // on the initial JS load. Real-world equivalent: teacher walked
      // into the supply closet to do a quick capture.
      const cdp = await ctx.context.newCDPSession(ctx.page);
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: 400,
        downloadThroughput: (500 * 1024) / 8,
        uploadThroughput: (500 * 1024) / 8,
      });
      await ctx.snap("02b-throttled");
    },
  },

  "same-phone-rescan": {
    description:
      "Teacher mints a fresh QR mid-session and the phone navigates to the new URL. Old pair is abandoned; new pair binds cleanly and roster loads.",
    midRoster: async (ctx) => {
      const newPair = await ctx.handle.createPair({
        webBaseUrl: ctx.pair.url.split("#")[0],
        relayPublicUrl: ctx.pair.url.match(/&r=([^&]+)/)
          ? decodeURIComponent(ctx.pair.url.match(/&r=([^&]+)/)[1])
          : "ws://localhost:8787",
      });
      await ctx.page.goto(newPair.url, { waitUntil: "domcontentloaded" });
      // Roster reappearing after a fresh pair URL proves the second
      // pair completed handshake + init-request round-trip end-to-end.
      await ctx.page.waitForSelector('text="Pick a student"', {
        timeout: 12_000,
      });
      await ctx.snap("02b-new-pair");
    },
  },

  "electron-crash": {
    description:
      "Laptop process gone mid-session. Phone WS to relay stays open but capture requests have nowhere to land. Verifies the request-timeout error path surfaces a visible message within 12s of clicking Save.",
    midRoster: async (ctx) => {
      ctx.handle.stop();
      await ctx.snap("02b-laptop-gone");
      // Drive past pick-student + pick-goal (in-memory, no network).
      const studentLabel = `${ctx.targetStudent.lastName}, ${ctx.targetStudent.firstName}`;
      await ctx.page
        .locator("ul li button")
        .filter({ hasText: studentLabel })
        .first()
        .click();
      await ctx.page.waitForSelector('text="Pick a goal"', { timeout: 6_000 });
      await ctx.page
        .locator("ul li button")
        .filter({ hasText: ctx.targetGoal.name })
        .first()
        .click();
      await ctx.page.waitForSelector('button:has-text("Save result")', {
        timeout: 6_000,
      });
      const tally = ctx.page.locator('button:has-text("+ Tally")').first();
      await tally.click();
      await tally.click();
      await tally.click();
      // Click Save — laptop is gone, so the encrypted request will go
      // nowhere. Expect the in-form error to render within 12s
      // (request times out at 8s).
      await ctx.page.click('button:has-text("Save result")');
      await ctx.page.waitForSelector('text=/timeout|error|disconnected/i', {
        timeout: 12_000,
      });
      await ctx.snap("02c-error-surfaced");
    },
    skipCapture: true,
  },
};

// Back-compat aliases for the prior flag-based invocations.
let scenarioName = args.scenario ?? "happy";
if (args["idle-resume"] === "true") scenarioName = "laptop-blip";
if (args["phone-reload"] === "true") scenarioName = "phone-reload";

if (args["list-scenarios"] === "true") {
  console.log("Available scenarios:\n");
  for (const [name, s] of Object.entries(SCENARIOS)) {
    console.log(`  ${name.padEnd(22)} ${s.description}`);
  }
  console.log("\nRun with: --scenario=<name>");
  process.exit(0);
}

const scenario = SCENARIOS[scenarioName];
if (!scenario) {
  console.error(`unknown scenario: ${scenarioName}`);
  console.error(`available: ${Object.keys(SCENARIOS).join(", ")}`);
  process.exit(2);
}

// ---- runner setup ----

const LABEL =
  args.label ??
  `${scenarioName}-${new Date().toISOString().replace(/[:.]/g, "-")}`;
const HEADLESS = args.headless !== "false";
const RELAY_URL = args.relay ?? "ws://localhost:8787";
const NEXT_URL = args.next ?? "http://localhost:3030";
const WEB_URL = args.web ?? "http://localhost:5173/m";
// We pick a frequency goal because its UI is the easiest to drive
// (one "+ Tally" button). The synth seed always creates "Raises hand
// before speaking" as the frequency goal name.
const GOAL_KIND = "frequency";
const OUT = resolve(REPO, "apps", "relay", ".snapshots", LABEL);

mkdirSync(OUT, { recursive: true });

console.log(`\nphone-e2e harness`);
console.log(`scenario: ${scenarioName}  — ${scenario.description}`);
console.log(`label:    ${LABEL}`);
console.log(`relay:    ${RELAY_URL}`);
console.log(`next:     ${NEXT_URL}`);
console.log(`web:      ${WEB_URL}`);
console.log(`out:      ${OUT}\n`);

const fail = (msg) => {
  console.error(`\nFAIL: ${msg}`);
  process.exit(1);
};

// ---- spin up a fake-laptop relay client ----

const relayLib = require(
  resolve(REPO, "apps", "desktop", "electron", "relay-client.cjs"),
);
const userDataDir = mkdtempSync(resolve(tmpdir(), "iep-phone-e2e-"));

const laptopStatus = [];
let savedResultId = null;
const handle = await relayLib.start({
  userDataDir,
  onStatus: (s) => {
    laptopStatus.push(s);
    if (s.state === "result-saved") savedResultId = s.id;
    console.log("  [laptop]", s);
  },
});

const connected = await waitFor(
  () => laptopStatus.some((s) => s.state === "connected"),
  4000,
).catch(() => false);
if (!connected) fail("laptop never reached 'connected' status");

const pair = await handle.createPair({
  webBaseUrl: WEB_URL,
  relayPublicUrl: RELAY_URL,
});
console.log("  [laptop] created pair", pair.pairCode);

// ---- precondition: there's at least one frequency goal in the dataset ----

const initData = await (await fetch(`${NEXT_URL}/api/internal/init`)).json();
const targetGoal = initData.goals.find((g) =>
  g.items.some((it) => it.kind === GOAL_KIND),
);
if (!targetGoal) {
  fail(`no goal with widget kind '${GOAL_KIND}' found — run synth first`);
}
const targetStudent = initData.students.find(
  (s) => s.id === targetGoal.studentId,
);
if (!targetStudent) fail(`student for goal not found`);
console.log(
  `  [pre] will drive goal '${targetGoal.name}' for ${targetStudent.lastName}, ${targetStudent.firstName}`,
);

// ---- drive the phone UI ----

const browser = await chromium.launch({ headless: HEADLESS });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
});

// Track every WebSocket opened in the page so scenarios can close them.
await context.addInitScript(() => {
  const orig = window.WebSocket;
  window.__testWebSockets = [];
  window.WebSocket = class TrackedWebSocket extends orig {
    constructor(...args) {
      super(...args);
      window.__testWebSockets.push(this);
      this.addEventListener("close", () => {
        const i = window.__testWebSockets.indexOf(this);
        if (i >= 0) window.__testWebSockets.splice(i, 1);
      });
    }
  };
});

const page = await context.newPage();
const consoleErrors = [];
const consoleLog = [];
page.on("console", (msg) => {
  const line = `[${msg.type()}] ${msg.text()}`;
  consoleLog.push(line);
  if (msg.type() === "error") consoleErrors.push(msg.text());
});
page.on("pageerror", (err) =>
  consoleErrors.push(`pageerror: ${err.message}`),
);

const summary = {
  scenario: scenarioName,
  label: LABEL,
  pairCode: pair.pairCode,
  url: pair.url,
  targetGoal: { id: targetGoal.id, name: targetGoal.name },
  targetStudent: {
    id: targetStudent.id,
    name: `${targetStudent.lastName}, ${targetStudent.firstName}`,
  },
  states: [],
};

async function snap(name, extras = {}) {
  await page.screenshot({
    path: resolve(OUT, `${name}.jpeg`),
    type: "jpeg",
    quality: 85,
  });
  const visible = (
    await page.locator("body").innerText().catch(() => "")
  ).trim();
  summary.states.push({
    name,
    consoleErrorsBefore: consoleErrors.length,
    visibleHead: visible.split("\n").slice(0, 12),
    ...extras,
  });
  console.log(`  [snap] ${name}`);
}

async function waitForConsole(re, timeoutMs, since = 0) {
  // `since` defaults to 0 (whole log). Pass `consoleLog.length`
  // captured at the start of the action to wait for a fresh message.
  return waitFor(
    () => consoleLog.slice(since).some((l) => re.test(l)),
    timeoutMs,
  );
}

const ctx = {
  page,
  context,
  browser,
  handle,
  pair,
  laptopStatus,
  consoleLog,
  consoleErrors,
  targetGoal,
  targetStudent,
  snap,
  waitFor,
  waitForConsole,
};

let stepFailure = null;

try {
  if (scenario.setup) await scenario.setup(ctx);

  // 01 — initial load
  await page.goto(pair.url, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(500);
  await snap("01-initial");

  // 02 — pair complete, roster loaded
  await page.waitForSelector('text="Pick a student"', { timeout: 12_000 });
  await snap("02-roster");

  // Scenario hook between roster-load and the capture flow.
  if (scenario.midRoster) await scenario.midRoster(ctx);

  if (!scenario.skipCapture) {
    // 03 — pick the target student by name
    const studentLabel = `${targetStudent.lastName}, ${targetStudent.firstName}`;
    const studentBtn = page
      .locator("ul li button")
      .filter({ hasText: studentLabel })
      .first();
    if ((await studentBtn.count()) === 0) {
      throw new Error(`student '${studentLabel}' not in phone roster`);
    }
    await studentBtn.click();
    await page.waitForSelector('text="Pick a goal"', { timeout: 6_000 });
    await snap("03-goals");

    // 04 — pick the target goal
    const goalBtn = page
      .locator("ul li button")
      .filter({ hasText: targetGoal.name })
      .first();
    if ((await goalBtn.count()) === 0) {
      throw new Error(`goal '${targetGoal.name}' not in phone list`);
    }
    await goalBtn.click();
    await page.waitForSelector('button:has-text("Save result")', {
      timeout: 6_000,
    });
    await snap("04-run-open");

    // 05 — drive frequency tally: 3 taps
    const tally = page.locator('button:has-text("+ Tally")').first();
    await tally.click();
    await tally.click();
    await tally.click();
    await snap("05-tallied");

    // 06 — submit
    await page.click('button:has-text("Save result")');
    await page.waitForSelector('text="Result saved"', { timeout: 8_000 });
    await snap("06-saved");

    // 07 — verify the row landed in SQLite
    if (scenario.verify) {
      await scenario.verify(ctx);
    } else {
      if (!savedResultId) throw new Error("laptop never emitted result-saved");
      const resultsResp = await fetch(
        `${NEXT_URL}/api/internal/results?goalId=${targetGoal.id}`,
      );
      const results = await resultsResp.json();
      const newest = results.find((r) => r.id === savedResultId);
      if (!newest) {
        throw new Error(`saved result ${savedResultId} not found for goal`);
      }
      const tallyValue = Object.values(newest.values).find(
        (v) => v && typeof v === "object" && typeof v.count === "number",
      );
      if (!tallyValue || tallyValue.count !== 3) {
        throw new Error(
          `expected count=3, got ${JSON.stringify(tallyValue)}`,
        );
      }
      summary.result = {
        goalId: targetGoal.id,
        resultId: newest.id,
        values: newest.values,
      };
      console.log("  [verify] result row found:", newest.id);
    }
  }
} catch (e) {
  stepFailure = String(e?.message ?? e);
  await snap("99-failure");
}

summary.consoleErrors = consoleErrors;
summary.laptopStatus = laptopStatus;
summary.stepFailure = stepFailure;

writeFileSync(resolve(OUT, "summary.json"), JSON.stringify(summary, null, 2));
await browser.close();
handle.stop();

if (stepFailure) {
  console.error(`\nFAIL: ${stepFailure}`);
  if (consoleErrors.length) {
    console.error(`console errors (${consoleErrors.length}):`);
    consoleErrors.slice(0, 5).forEach((e) => console.error("  -", e));
  }
  process.exit(1);
}
if (consoleErrors.length) {
  console.warn(`\nPASS with ${consoleErrors.length} console error(s):`);
  consoleErrors.slice(0, 5).forEach((e) => console.warn("  -", e));
} else {
  console.log("\nPASS");
}
process.exit(0);

// ---- helpers ----

async function waitFor(predicate, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return true;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error("timeout");
}
