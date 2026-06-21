/**
 * Capture each route (optionally × each persona) to a full-res JPEG + an
 * LLM-resized variant, then write a manifest.json + an index.html contact
 * sheet of the resized shots (easy to review, easy to hand the model).
 *
 * Per-persona capture drives the shell's in-app persona switcher, so the
 * `matrix` shows what each persona actually sees — a direct read on the
 * access-control affordances.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import type { DevToolsConfig, PersonaSpec, RouteSpec } from "./config.js";
import { resizeForLlm } from "./resize.js";

export interface Shot {
  readonly name: string;
  readonly route: string;
  readonly persona: string | undefined;
  readonly full: string;
  readonly llm: string;
  readonly status: number;
  /** Render-gate: false when the page showed a Vite error overlay or threw — the
   *  capture is a screenshot of a BROKEN page and must not be trusted. */
  readonly rendered: boolean;
  readonly renderError: string | undefined;
}

export async function capture(config: DevToolsConfig, opts: { matrix?: boolean } = {}): Promise<Shot[]> {
  mkdirSync(config.outDir, { recursive: true });
  const personas: ReadonlyArray<PersonaSpec | undefined> = opts.matrix ? config.personas : [undefined];
  const shots: Shot[] = [];

  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { ...config.viewport } });
    const page = await context.newPage();
    for (const route of config.routes) {
      for (const persona of personas) {
        shots.push(await captureOne(page, config, route, persona));
      }
    }
  } finally {
    await browser.close();
  }

  writeFileSync(join(config.outDir, "manifest.json"), JSON.stringify(shots, null, 2));
  writeFileSync(join(config.outDir, "index.html"), contactSheet(shots));

  // Render-gate summary: a snapshot of a broken page is worse than no snapshot —
  // it gets read as truth. Fail loudly so the loop never scores a Vite overlay.
  const broken = shots.filter((s) => !s.rendered);
  if (broken.length > 0) {
    // eslint-disable-next-line no-console
    console.error(
      `\n✗ ${String(broken.length)} of ${String(shots.length)} route(s) DID NOT RENDER (Vite overlay / page error) — do NOT trust these captures:`,
    );
    for (const s of broken) {
      // eslint-disable-next-line no-console
      console.error(`  ✗ ${s.route}${s.persona ? ` [${s.persona}]` : ""} — ${s.renderError ?? "broken"}`);
    }
  }
  return shots;
}

async function captureOne(
  page: Page,
  config: DevToolsConfig,
  route: RouteSpec,
  persona: PersonaSpec | undefined,
): Promise<Shot> {
  const url = `${config.baseUrl}${route.path}`;
  let pageError: string | undefined;
  const onError = (e: Error): void => { pageError = e.message; };
  page.on("pageerror", onError);
  // NOT networkidle: the app holds an open SSE stream (/api/events), so the
  // network never goes idle and networkidle always times out. Wait for `load`
  // + a short settle for React/motion to paint.
  const res = await page.goto(url, { waitUntil: "load" });
  await page.waitForTimeout(700);
  if (persona !== undefined) {
    // Drive the shell's PersonaPicker — a custom dropdown (no longer a native
    // <select>): open the trigger, click the persona's row by its stable
    // data-persona-id hook. Best-effort: the switcher may be absent on a bare page.
    // The identity change is reactive (no reload), so queries refetch in place.
    try {
      await page.click('[data-component="persona-picker-trigger"]', { timeout: 4000 });
      await page.click(`[data-persona-id="${persona.id}"]`, { timeout: 4000 });
      await page.waitForTimeout(700);
    } catch {
      // no shell / switcher on this page — capture as the default persona
    }
  }
  // Render-gate: a Vite error overlay (or a thrown page error, or an empty #root)
  // means we'd be capturing a BROKEN page. Detect it so the capture is flagged.
  const overlay = await page.locator("vite-error-overlay").count().catch(() => 0);
  const rootEmpty = await page
    .evaluate(() => (document.getElementById("root")?.textContent ?? "").trim().length === 0)
    .catch(() => false);
  page.off("pageerror", onError);
  const renderError = overlay > 0 ? "vite-error-overlay" : pageError !== undefined ? `pageerror: ${pageError}` : rootEmpty ? "empty #root" : undefined;
  const rendered = renderError === undefined;

  const base = `${route.name}${persona ? `--${persona.id}` : ""}`;
  const full = join(config.outDir, `${base}.jpg`);
  const llm = join(config.outDir, `${base}.llm.jpg`);
  const buf = await page.screenshot({ type: "jpeg", quality: 85, fullPage: true });
  writeFileSync(full, buf);
  writeFileSync(llm, await resizeForLlm(buf, config.llm));
  // eslint-disable-next-line no-console
  console.log(`  ${rendered ? "✓" : "✗"} ${res?.status() ?? 0} ${url}${persona ? ` [${persona.id}]` : ""} → ${base}.jpg${rendered ? "" : `  ⚠ ${renderError ?? "broken"}`}`);
  return { name: base, route: route.path, persona: persona?.id, full, llm, status: res?.status() ?? 0, rendered, renderError };
}

function contactSheet(shots: ReadonlyArray<Shot>): string {
  const cards = shots
    .map(
      (s) =>
        `<figure${s.rendered ? "" : ' class="broken"'}><figcaption>${s.rendered ? "" : "✗ BROKEN — "}${s.name} — ${String(s.status)} ${s.route}${
          s.persona ? ` · ${s.persona}` : ""
        }${s.rendered ? "" : ` · ${s.renderError ?? ""}`}</figcaption><img src="${s.name}.llm.jpg" loading="lazy" /></figure>`,
    )
    .join("\n");
  return `<!doctype html><meta charset="utf-8"><title>snapshots</title>
<style>body{font:14px system-ui;margin:24px;background:#fafafa}figure{margin:0 0 24px;background:#fff;border:1px solid #e8e8e8;border-radius:8px;padding:12px;display:inline-block;vertical-align:top;max-width:420px}figure.broken{border:2px solid #d33;background:#fff5f5}figure.broken figcaption{color:#d33;font-weight:600}figcaption{font-size:12px;color:#555;margin-bottom:8px}img{max-width:100%;border:1px solid #eee}</style>
<h1>snapshots</h1>${cards}`;
}
