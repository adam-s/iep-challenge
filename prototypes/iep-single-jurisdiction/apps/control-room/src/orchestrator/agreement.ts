import type { DerivedView } from "./derive";
import type { RenderedView } from "./render";

// Structural `derived ≡ rendered` assertion. Run on every snapshot.
// Mismatches are not failures by themselves — they're surfaced as a red
// banner on the PersonaCard so the human + the workflow can decide
// whether the gap is a known WIP or a real bug.
//
// Rules at launch (Phase A):
//   1. Every `derived.queue[i]` should have a corresponding rendered
//      queue item with matching (queueKind, subjectId). Missing → record
//      "missing-in-rendered". Extra rendered items (not in derived) →
//      record "extra-in-rendered" (could be stale page; could be a bug
//      in derive). Both are reported.
//   2. `rendered.consoleErrors` should be empty. Any error is reported.
//
// auditSlice and decisionsAvailable are not compared here — auditor
// cascade verification lives in the expects evaluator (audit.contains
// / audit.absent) rather than as a derived↔rendered agreement check,
// because the rendered /audit page paginates and doesn't necessarily
// surface the slice's most-recent 25 in the same DOM order.

export type AgreementMismatch =
  | {
      kind: "queue-missing-in-rendered";
      queueKind: string;
      subjectId: string;
    }
  | {
      kind: "queue-extra-in-rendered";
      queueKind: string;
      subjectId: string;
    }
  | {
      kind: "badge-missing-in-rendered";
      badgeKind: string;
      subjectId: string;
    }
  | {
      kind: "badge-extra-in-rendered";
      badgeKind: string;
      subjectId: string;
    }
  | {
      // Info-level: the derived view has an item the rendered view
      // doesn't show, but the page is an intentional focus surface
      // (form, editor, single-entity detail). Not a failure; surfaces
      // in a third color on the dashboard to keep red signal pure.
      kind: "focus-mode-absence";
      queueKind: string;
      subjectId: string;
    }
  | {
      kind: "console-error";
      message: string;
    };

export type AgreementResult = {
  ok: boolean;
  mismatches: AgreementMismatch[];
};

// Mismatch kinds that should NOT flip `ok` to false. They're surfaced
// for context but aren't failures.
const INFO_LEVEL_KINDS: ReadonlySet<AgreementMismatch["kind"]> = new Set([
  "focus-mode-absence",
]);

export function checkAgreement(
  derived: DerivedView,
  rendered: RenderedView,
): AgreementResult {
  const mismatches: AgreementMismatch[] = [];

  // Index rendered queue by (kind, subject) for O(1) lookup.
  const renderedSet = new Set<string>();
  for (const r of rendered.queueItems) {
    renderedSet.add(key(r.queueKind, r.subjectId));
  }

  const derivedSet = new Set<string>();
  for (const d of derived.queue) {
    derivedSet.add(key(d.queueKind, d.subjectId));
    if (!renderedSet.has(key(d.queueKind, d.subjectId))) {
      // Focus-mode pages opt into "the queue is intentionally absent
      // here" semantics so red signal stays pure for real bugs.
      mismatches.push(
        rendered.pageMode === "focus"
          ? {
              kind: "focus-mode-absence",
              queueKind: d.queueKind,
              subjectId: d.subjectId,
            }
          : {
              kind: "queue-missing-in-rendered",
              queueKind: d.queueKind,
              subjectId: d.subjectId,
            },
      );
    }
  }

  for (const r of rendered.queueItems) {
    if (!derivedSet.has(key(r.queueKind, r.subjectId))) {
      mismatches.push({
        kind: "queue-extra-in-rendered",
        queueKind: r.queueKind,
        subjectId: r.subjectId,
      });
    }
  }

  // Badges — same shape, different vocabulary. Sub-state markers
  // (REED captured, attendees-signed, etc.) attach to a subject whose
  // primary state hasn't changed, so they need their own comparison.
  const renderedBadgeSet = new Set<string>();
  for (const r of rendered.badges) {
    renderedBadgeSet.add(key(r.badgeKind, r.subjectId));
  }
  const derivedBadgeSet = new Set<string>();
  for (const d of derived.badges) {
    derivedBadgeSet.add(key(d.badgeKind, d.subjectId));
    if (!renderedBadgeSet.has(key(d.badgeKind, d.subjectId))) {
      mismatches.push({
        kind: "badge-missing-in-rendered",
        badgeKind: d.badgeKind,
        subjectId: d.subjectId,
      });
    }
  }
  for (const r of rendered.badges) {
    if (!derivedBadgeSet.has(key(r.badgeKind, r.subjectId))) {
      mismatches.push({
        kind: "badge-extra-in-rendered",
        badgeKind: r.badgeKind,
        subjectId: r.subjectId,
      });
    }
  }

  for (const msg of rendered.consoleErrors) {
    mismatches.push({ kind: "console-error", message: msg });
  }

  const blocking = mismatches.some((m) => !INFO_LEVEL_KINDS.has(m.kind));
  return { ok: !blocking, mismatches };
}

function key(queueKind: string, subjectId: string): string {
  return `${queueKind}::${subjectId}`;
}
