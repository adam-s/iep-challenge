/**
 * Scripted DevTools layout audit — walk the scroll-relevant elements and
 * report computed overflow + box + scroll/client heights, flagging which
 * element scrolls vs which CLIPS (overflow:hidden hiding content — the bug).
 * Ported from plugin2's inspect-styles; selectors are configurable.
 */
import { chromium } from "playwright";

const DEFAULT_SELECTORS = [
  "html",
  "body",
  "main",
  "nav",
  "aside",
  ".ks-shell",
  ".ks-shell__page",
  ".ks-rail",
  "[data-testid]",
];

export interface InspectOptions {
  readonly url: string;
  readonly viewport: { readonly width: number; readonly height: number };
  readonly selectors?: ReadonlyArray<string>;
}

export async function inspect(opts: InspectOptions): Promise<void> {
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { ...opts.viewport } });
    const page = await ctx.newPage();
    await page.goto(opts.url, { waitUntil: "networkidle" });

    const report = await page.evaluate((selectors) => {
      const seen = new Set<Element>();
      const els: Element[] = [];
      for (const sel of selectors) {
        for (const el of document.querySelectorAll(sel)) {
          if (!seen.has(el)) {
            seen.add(el);
            els.push(el);
          }
        }
      }
      els.sort((a, b) =>
        a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
      );
      return {
        viewport: { w: window.innerWidth, h: window.innerHeight },
        bodyScrollH: document.body.scrollHeight,
        elements: els.map((el) => {
          const cs = getComputedStyle(el);
          const overflowsY = el.scrollHeight > el.clientHeight + 1;
          return {
            tag: el.tagName.toLowerCase(),
            sel: el.getAttribute("data-testid") ?? el.className?.toString().split(/\s+/)[0] ?? "",
            overflowY: cs.overflowY,
            scrollH: el.scrollHeight,
            clientH: el.clientHeight,
            scrollsY: (cs.overflowY === "auto" || cs.overflowY === "scroll") && overflowsY,
            clipsY: (cs.overflowY === "hidden" || cs.overflow === "hidden") && overflowsY,
            overflowsY,
          };
        }),
      };
    }, [...(opts.selectors ?? DEFAULT_SELECTORS)]);

    // eslint-disable-next-line no-console
    console.log(`\n${opts.url}  viewport ${opts.viewport.width}×${opts.viewport.height}  body.scrollH=${report.bodyScrollH}\n`);
    // eslint-disable-next-line no-console
    console.log("TAG       SELECTOR              OVERFLOW-Y   SCROLL/CLIENT      FINDING");
    for (const e of report.elements) {
      const finding = e.scrollsY ? "✓ scrolls" : e.clipsY ? "✗ CLIPS (hidden!)" : e.overflowsY ? "⚠ overflows" : "";
      // eslint-disable-next-line no-console
      console.log(
        `${e.tag.padEnd(9)} ${e.sel.slice(0, 20).padEnd(21)} ${e.overflowY.padEnd(12)} ${`${e.scrollH}/${e.clientH}`.padEnd(18)} ${finding}`,
      );
    }
  } finally {
    await browser.close();
  }
}
