import type { Page } from "playwright";

// PersonaSnapshot.rendered — what a persona *does* see in the running
// app, extracted from the live DOM. Read in three slices:
//
//   - queueItems: every `[data-shows="queue-item"]` region the page has
//                 in DOM, with its `data-queue-kind` + `data-subject`.
//   - actions:    every `[data-act]` affordance, with intent + subject.
//                 Phase A doesn't use these for assertions yet; they're
//                 captured so the dashboard panel can show the persona's
//                 available actions without re-querying.
//   - meta:       page title, visible headings, console errors collected
//                 by the fleet listener.
//
// Render is *read-only* against the DOM — never clicks, never types.

export type RenderedQueueItem = {
  queueKind: string;
  subjectId: string;
};

export type RenderedBadge = {
  badgeKind: string;
  subjectId: string;
};

export type RenderedAction = {
  act: string;
  intent: string | null;
  subjectId: string | null;
};

export type PageMode = "queue" | "focus";

export type RenderedView = {
  url: string;
  pageTitle: string;
  visibleHeadings: string[];
  queueItems: RenderedQueueItem[];
  // Sub-state badges on entities whose primary state didn't change. Used
  // for data-event signals (REED captured, assessment recorded,
  // attendees signed) — see CLAUDE.md "data events that don't transition
  // a state machine need their own surface signal".
  badges: RenderedBadge[];
  actions: RenderedAction[];
  consoleErrors: string[];
  // Intent classifier for the rendered surface. `queue` (default) means
  // the queue + caseload affordances should be fully rendered, so
  // missing derived items count as real failures. `focus` means the
  // page is an intentional sub-route (form, editor, single-entity
  // detail) where queue cards are deliberately absent — agreement
  // reports those as `focus-mode-absence` (info-level) rather than
  // `queue-missing-in-rendered` (red).
  pageMode: PageMode;
};

export async function render(
  page: Page,
  consoleErrors: readonly string[],
): Promise<RenderedView> {
  // Collect everything in one page.evaluate call — fewer round-trips and
  // a consistent DOM snapshot (no risk of a re-render mid-extraction).
  const data = await page.evaluate(() => {
    const queueItems: Array<{ queueKind: string; subjectId: string }> = [];
    document
      .querySelectorAll<HTMLElement>('[data-shows="queue-item"]')
      .forEach((el) => {
        const queueKind = el.getAttribute("data-queue-kind") ?? "";
        const subjectId = el.getAttribute("data-subject") ?? "";
        if (queueKind && subjectId) {
          queueItems.push({ queueKind, subjectId });
        }
      });

    const badges: Array<{ badgeKind: string; subjectId: string }> = [];
    document
      .querySelectorAll<HTMLElement>('[data-shows="badge"]')
      .forEach((el) => {
        const badgeKind = el.getAttribute("data-badge-kind") ?? "";
        const subjectId = el.getAttribute("data-subject") ?? "";
        if (badgeKind && subjectId) {
          badges.push({ badgeKind, subjectId });
        }
      });

    const actions: Array<{
      act: string;
      intent: string | null;
      subjectId: string | null;
    }> = [];
    document.querySelectorAll<HTMLElement>("[data-act]").forEach((el) => {
      const act = el.getAttribute("data-act") ?? "";
      if (!act) return;
      actions.push({
        act,
        intent: el.getAttribute("data-intent"),
        subjectId: el.getAttribute("data-subject"),
      });
    });

    const visibleHeadings: string[] = [];
    document.querySelectorAll<HTMLElement>("h1, h2, h3").forEach((el) => {
      const text = (el.textContent ?? "").trim();
      if (text.length > 0 && text.length < 200) visibleHeadings.push(text);
    });

    // Page-mode classifier. A page opts into focus-mode by placing
    // `data-page-mode="focus"` on <main> (or any element). Default is
    // "queue". See RenderedView.pageMode for the meaning.
    const pageModeAttr = document
      .querySelector<HTMLElement>("[data-page-mode]")
      ?.getAttribute("data-page-mode");
    const pageMode = pageModeAttr === "focus" ? "focus" : "queue";

    return {
      pageTitle: document.title,
      visibleHeadings,
      queueItems,
      badges,
      actions,
      pageMode,
    };
  });

  return {
    url: page.url(),
    pageTitle: data.pageTitle,
    visibleHeadings: data.visibleHeadings,
    queueItems: data.queueItems,
    badges: data.badges,
    actions: data.actions,
    consoleErrors: [...consoleErrors],
    pageMode: data.pageMode as PageMode,
  };
}
