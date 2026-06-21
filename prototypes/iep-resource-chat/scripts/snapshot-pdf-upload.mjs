#!/usr/bin/env node
/**
 * Snapshot regression for the /differentiate Teacher-notes PDF upload.
 *
 * Drops the challenge IEP and lesson PDFs into the upload control via the
 * hidden file input, asserts the chips render with the expected page counts,
 * and writes screenshots + a summary JSON. Also probes /api/parse-pdf
 * directly so a server-side regression (e.g. pdf-parse worker bundle issues)
 * is caught even if the UI silently swallows an error.
 *
 * Usage:
 *   node scripts/snapshot-pdf-upload.mjs [--label=round1]
 *                                        [--headless=false]
 *                                        [--base=http://localhost:3000]
 *                                        [--no-server]
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(__dirname, "..");

function findChallengeDir() {
  const env = process.env.IEP_CHALLENGE_DIR;
  const hasFixture = (dir) =>
    existsSync(join(dir, "iep.pdf")) || existsSync(join(dir, "iep"));
  if (env && hasFixture(env)) return env;
  const repoRoot = resolve(REPO, "../..");
  try {
    for (const entry of readdirSync(repoRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const candidate = join(repoRoot, entry.name);
      if (
        hasFixture(candidate) &&
        (existsSync(join(candidate, "lesson.pdf")) ||
          existsSync(join(candidate, "lesson")))
      ) {
        return candidate;
      }
    }
  } catch {
    // fall through
  }
  return env ?? resolve(REPO, "../..");
}

const CHALLENGE_DIR = findChallengeDir();

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .filter((arg) => arg.startsWith("--"))
    .map((arg) => {
      const [key, value] = arg.replace(/^--/, "").split("=");
      return [key, value ?? "true"];
    }),
);

const LABEL =
  args.label ??
  `pdf-upload-${new Date().toISOString().replace(/[:.]/g, "-")}`;
const HEADLESS = args.headless !== "false";
const START_SERVER = args["no-server"] !== "true";
const BASE = (args.base ?? "http://localhost:3000").replace(/\/$/, "");
const URL = `${BASE}/differentiate`;
const PARSE_URL = `${BASE}/api/parse-pdf`;
const OUT = resolve(REPO, ".snapshots", LABEL);

mkdirSync(OUT, { recursive: true });

const FIXTURES = [
  { kind: "lesson", path: resolve(CHALLENGE_DIR, "lesson.pdf"), minPages: 5 },
  { kind: "iep", path: resolve(CHALLENGE_DIR, "iep.pdf"), minPages: 20 },
];

for (const fixture of FIXTURES) {
  if (!existsSync(fixture.path)) {
    console.error(`fixture missing: ${fixture.path}`);
    process.exit(1);
  }
}

async function waitForServer(url, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { method: "GET" });
      if (response.ok || response.status === 404) return true;
    } catch {
      // server still starting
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
  child.stderr.on("data", (chunk) => {
    stderrBuffer += chunk.toString();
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
  await Promise.race([waitForServer(URL), earlyExit]);
  return child;
}

async function probeApi(fixture) {
  const buffer = readFileSync(fixture.path);
  const blob = new Blob([buffer], { type: "application/pdf" });
  const form = new FormData();
  form.append("file", blob, `${fixture.kind}.pdf`);
  const res = await fetch(PARSE_URL, { method: "POST", body: form });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, body: json };
}

async function main() {
  console.log("\nIEP PDF-upload snapshot");
  console.log(`label:    ${LABEL}`);
  console.log(`url:      ${URL}`);
  console.log(`fixtures: ${FIXTURES.map((f) => f.kind).join(", ")}`);
  console.log(`output:   ${OUT}\n`);

  let playwright;
  try {
    playwright = await import("playwright");
  } catch {
    console.error(
      "playwright is not installed. Run:\n  npm install --save-dev playwright && npx playwright install chromium",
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
    await waitForServer(URL);
    console.log(" ready");
  }

  const apiResults = [];
  try {
    for (const fixture of FIXTURES) {
      process.stdout.write(`  api ${fixture.kind.padEnd(8)}`);
      const probe = await probeApi(fixture);
      apiResults.push({ fixture: fixture.kind, ...probe });
      if (probe.status !== 200) {
        throw new Error(
          `parse-pdf returned ${probe.status} for ${fixture.kind}: ${JSON.stringify(probe.body).slice(0, 300)}`,
        );
      }
      if ((probe.body.pageCount ?? 0) < fixture.minPages) {
        throw new Error(
          `parse-pdf returned ${probe.body.pageCount} pages for ${fixture.kind}, expected >= ${fixture.minPages}`,
        );
      }
      console.log(
        ` ok  (${probe.body.pageCount}p, ${probe.body.chars}ch via ${probe.body.parser})`,
      );
    }
  } catch (err) {
    if (server) {
      server.kill("SIGTERM");
      await delay(500);
    }
    throw err;
  }

  const browser = await playwright.chromium.launch({ headless: HEADLESS });
  const consoleErrors = [];
  let uiSummary;

  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    page.on("pageerror", (error) => {
      consoleErrors.push(`pageerror: ${error.message}`);
    });

    process.stdout.write("  ui drop      ");
    await page.goto(URL, { waitUntil: "networkidle" });
    await page
      .getByRole("heading", { name: /Differentiate Lesson/i })
      .waitFor({ timeout: 10_000 });

    await page.screenshot({
      path: resolve(OUT, "01-before.png"),
      fullPage: false,
    });

    // Simulate a real drag-and-drop: build a DataTransfer with File objects in
    // the page context and dispatch dragover + drop on the dropzone.
    const dropzone = page.locator(
      'label[for="teacher-notes-pdf-upload"], [data-pdf-dropzone]',
    ).first();
    await dropzone.waitFor({ timeout: 5_000 });

    const filesPayload = FIXTURES.map((f) => ({
      name: `${f.kind}.pdf`,
      type: "application/pdf",
      bytes: Array.from(readFileSync(f.path)),
    }));

    const dataTransfer = await page.evaluateHandle((payload) => {
      const dt = new DataTransfer();
      for (const file of payload) {
        const blob = new Blob([new Uint8Array(file.bytes)], { type: file.type });
        dt.items.add(new File([blob], file.name, { type: file.type }));
      }
      return dt;
    }, filesPayload);

    await dropzone.dispatchEvent("dragenter", { dataTransfer });
    await dropzone.dispatchEvent("dragover", { dataTransfer });
    await dropzone.dispatchEvent("drop", { dataTransfer });

    // Wait for chips to render. If drop is silently broken this throws.
    for (const fixture of FIXTURES) {
      const filename = `${fixture.kind}.pdf`;
      await page
        .locator("li", { hasText: filename })
        .first()
        .waitFor({ timeout: 30_000 });
    }
    console.log(" ok");

    process.stdout.write("  ui pick      ");
    // Reset and also exercise the click/picker path.
    for (const fixture of FIXTURES) {
      await page
        .locator("li", { hasText: `${fixture.kind}.pdf` })
        .first()
        .getByRole("button", { name: /Remove/i })
        .click();
    }
    const fileInput = page.locator("#teacher-notes-pdf-upload");
    await fileInput.setInputFiles(FIXTURES.map((f) => f.path));

    // Wait for both chips to render. Each chip carries the filename text.
    for (const fixture of FIXTURES) {
      const filename = `${fixture.kind}.pdf`;
      await page
        .locator("li", { hasText: filename })
        .first()
        .waitFor({ timeout: 30_000 });
    }

    await page.screenshot({
      path: resolve(OUT, "02-after.png"),
      fullPage: false,
    });
    await page.screenshot({
      path: resolve(OUT, "02-after-full.png"),
      fullPage: true,
    });

    uiSummary = await page.evaluate(() => {
      const chips = Array.from(document.querySelectorAll("li")).filter((li) =>
        /\.pdf/i.test(li.textContent ?? ""),
      );
      return {
        chipCount: chips.length,
        chipTexts: chips.map((chip) => (chip.textContent ?? "").trim()),
        uploadErrorVisible: !!document.querySelector(".text-red-700"),
        uploadErrorText:
          document.querySelector(".text-red-700")?.textContent?.trim() ?? null,
      };
    });

    if (uiSummary.uploadErrorVisible) {
      throw new Error(`upload error visible in UI: ${uiSummary.uploadErrorText}`);
    }
    if (uiSummary.chipCount < FIXTURES.length) {
      throw new Error(
        `expected ${FIXTURES.length} chips, got ${uiSummary.chipCount}: ${JSON.stringify(uiSummary.chipTexts)}`,
      );
    }
    for (const fixture of FIXTURES) {
      const match = uiSummary.chipTexts.find((text) =>
        text.toLowerCase().includes(`${fixture.kind}.pdf`),
      );
      if (!match) {
        throw new Error(
          `chip for ${fixture.kind}.pdf missing: ${JSON.stringify(uiSummary.chipTexts)}`,
        );
      }
      const pageMatch = match.match(/(\d+)\s*pages?/i);
      const pages = pageMatch ? Number(pageMatch[1]) : 0;
      if (pages < fixture.minPages) {
        throw new Error(
          `${fixture.kind} chip reported ${pages} pages, expected >= ${fixture.minPages}`,
        );
      }
    }
    console.log(" ok");

    // Remove one chip and confirm UI updates.
    process.stdout.write("  ui remove    ");
    await page
      .locator("li", { hasText: "lesson.pdf" })
      .first()
      .getByRole("button", { name: /Remove lesson\.pdf/i })
      .click();
    await page
      .locator("li", { hasText: "lesson.pdf" })
      .waitFor({ state: "detached", timeout: 5_000 });
    const afterRemove = await page.evaluate(() => {
      const chips = Array.from(document.querySelectorAll("li")).filter((li) =>
        /\.pdf/i.test(li.textContent ?? ""),
      );
      return chips.map((chip) => (chip.textContent ?? "").trim());
    });
    if (afterRemove.some((text) => text.toLowerCase().includes("lesson.pdf"))) {
      throw new Error("lesson.pdf chip persisted after remove");
    }
    if (!afterRemove.some((text) => text.toLowerCase().includes("iep.pdf"))) {
      throw new Error("iep.pdf chip disappeared unexpectedly after removing lesson");
    }
    await page.screenshot({
      path: resolve(OUT, "03-after-remove.png"),
      fullPage: false,
    });
    console.log(" ok");

    if (consoleErrors.length > 0) {
      throw new Error(`console errors:\n${consoleErrors.join("\n")}`);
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
    url: URL,
    timestamp: new Date().toISOString(),
    apiResults: apiResults.map((r) => ({
      fixture: r.fixture,
      status: r.status,
      pageCount: r.body.pageCount,
      chars: r.body.chars,
      parser: r.body.parser,
    })),
    ui: uiSummary,
    consoleErrors,
  };
  writeFileSync(resolve(OUT, "summary.json"), JSON.stringify(summary, null, 2));

  console.log("\n  fixture   pages  chars   parser");
  for (const r of summary.apiResults) {
    console.log(
      `  ${r.fixture.padEnd(8)}  ${String(r.pageCount).padStart(4)}  ${String(r.chars).padStart(6)}  ${r.parser}`,
    );
  }
  console.log(`\n  chips rendered: ${uiSummary.chipCount}`);
  console.log(`  summary: ${resolve(OUT, "summary.json")}\n`);
}

main().catch((error) => {
  console.error("snapshot failed:", error);
  process.exit(1);
});
