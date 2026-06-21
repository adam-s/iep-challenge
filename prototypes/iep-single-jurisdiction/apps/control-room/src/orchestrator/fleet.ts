import { signPersonaToken } from "@iep/auth";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { DEBUG } from "./debug";
import type { ResolvedPersona } from "./personas";

// The Playwright fleet — one `BrowserContext` per persona, all in the
// same browser. Each context has the persona's `iep_persona` cookie
// baked in for `apps/web`, so the persona can navigate freely without
// going through an auth flow.
//
// Every persona lands on the same `webUrl` at startup and is gated by
// `requirePersonaKind` inside each per-persona route subtree of
// `apps/web`. (Earlier topology had two cookie origins for two apps;
// collapsed to one in May 2026.)

export type FleetOptions = {
  personas: readonly ResolvedPersona[];
  // The HMAC secret shared with apps/web. The orchestrator already
  // requires this for the process-manager to start the child; we
  // pass it again here so the fleet doesn't reach back through env.
  personaSecret: string;
  // Origin URL of the running `apps/web` child. The cookie is set
  // against this origin.
  webUrl: string;
  // Viewport for every persona context. Pinned to 1440×900 to match the
  // canonical snapshot.mjs precedent — these contexts render `apps/web`
  // (the surface under test). The control-room dashboard itself targets
  // MBP widths (1512–1728); when scripts/snapshot.mjs ships it sets its
  // own viewport rather than reusing this one.
  viewport?: { width: number; height: number };
  // When true, run headed (visible browser). Useful when developing
  // a workflow interactively.
  headed?: boolean;
};

export type FrameNavigation = {
  url: string;
  timestamp: string;
};

export type PersonaPage = {
  persona: ResolvedPersona;
  context: BrowserContext;
  page: Page;            // primary page, navigated to the persona's app root
  consoleErrors: string[]; // accumulating across the session
  // Every framenavigated event on the persona's primary page. Each
  // engine step swaps this array out so the snapshot can record only
  // the navigations between step start and step snapshot — useful for
  // detecting redirects, race-induced re-renders, or unexpected route
  // changes during an act.
  navigationLog: FrameNavigation[];
};

export type Fleet = {
  browser: Browser;
  pages: PersonaPage[];
  close: () => Promise<void>;
};

const COOKIE_NAME = "iep_persona";
const COOKIE_MAX_AGE_SECONDS = 86_400;

export async function startFleet(opts: FleetOptions): Promise<Fleet> {
  const viewport = opts.viewport ?? { width: 1440, height: 900 };
  const browser = await chromium.launch({ headless: !opts.headed });
  DEBUG("fleet", "browser launched", () => ({
    headed: !!opts.headed,
    viewport,
    personas: opts.personas.map((p) => p.label),
  }));

  const pages: PersonaPage[] = [];
  try {
    for (const persona of opts.personas) {
      const context = await browser.newContext({ viewport });
      await bakePersonaCookie(context, persona, opts);
      const page = await context.newPage();

      const consoleErrors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });
      page.on("pageerror", (err) => consoleErrors.push(err.message));

      // Track every main-frame navigation. Sub-frames are ignored —
      // they're third-party widgets / route prefetch decoys, not the
      // user's actual journey.
      const navigationLog: FrameNavigation[] = [];
      page.on("framenavigated", (frame) => {
        if (frame.parentFrame() !== null) return;
        navigationLog.push({
          url: frame.url(),
          timestamp: new Date().toISOString(),
        });
      });

      const baseUrl = opts.webUrl;
      // 60s: first-paint after a child cold-start has to wait on
      // Turbopack's first compile (~15s) plus the app-code path. The
      // default 30s left no headroom under load. Subsequent navigations
      // hit a warm bundle and finish in <2s.
      await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 60_000 });

      pages.push({ persona, context, page, consoleErrors, navigationLog });
      DEBUG("fleet", "persona ready", () => ({
        label: persona.label,
        url: baseUrl,
      }));
    }
  } catch (err) {
    await browser.close();
    throw err;
  }

  return {
    browser,
    pages,
    async close() {
      await browser.close();
    },
  };
}

// Set the iep_persona cookie on the apps/web origin so the persona is
// authenticated wherever they navigate during a workflow.
async function bakePersonaCookie(
  context: BrowserContext,
  persona: ResolvedPersona,
  opts: FleetOptions,
): Promise<void> {
  const token = signPersonaToken(persona.personId, opts.personaSecret);
  const expires = Math.floor(Date.now() / 1000) + COOKIE_MAX_AGE_SECONDS;
  await context.addCookies([cookie(opts.webUrl, token, expires)]);
}

function cookie(originUrl: string, token: string, expires: number) {
  const u = new URL(originUrl);
  return {
    name: COOKIE_NAME,
    value: token,
    domain: u.hostname,
    path: "/",
    expires,
    httpOnly: true,
    sameSite: "Lax" as const,
    secure: u.protocol === "https:",
  };
}
