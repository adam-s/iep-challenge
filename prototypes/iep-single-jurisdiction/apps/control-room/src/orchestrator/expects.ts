import type { PersonaSnapshot } from "./snapshotter";
import type { ExpectEntry } from "./workflow-schema";

// Mechanical verification of "what should I see at this step?" — runs
// after snapshotAll and writes one row per declared expect entry.
//
// Per the journey-loop spec (.claude/reference/iteration-loop.md):
// **derived is the source of truth**, not the rendered DOM. Expects
// evaluate against derived.queue / derived.badges so they pass on
// "no-change" snapshots (where rendered wasn't captured this step)
// and still surface when the persona's derived view is wrong. The
// agreement check (derived ≡ rendered) is a separate signal that
// only runs on "changed" snapshots.
//
// queue.contains / queue.absent operate on derived.queue by queueKind.
// badge.contains / badge.absent operate on derived.badges by badgeKind
// — the sub-state signal for entities whose primary state hasn't
// changed (REED captured, attendees signed, etc.).
//
// Out of scope for now: regex matching, exact subjectId match, queue
// length thresholds. Add when a journey demands it.

export type ExpectResult = {
  actor: string;
  kind: ExpectEntry["kind"];
  // Whichever marker the entry was checking against — queueKind for
  // queue.* entries, badgeKind for badge.* entries. Kept as one field
  // so the dashboard can render the result uniformly.
  marker: string;
  passed: boolean;
  // For diagnosis: which markers the actor's derived view actually had.
  observedMarkers: string[];
};

export function evaluateExpects(
  entries: readonly ExpectEntry[] | undefined,
  snapshots: readonly PersonaSnapshot[],
): ExpectResult[] {
  if (!entries || entries.length === 0) return [];
  const byActor = new Map<string, PersonaSnapshot>();
  for (const s of snapshots) byActor.set(s.label, s);

  return entries.map((entry) => {
    const snap = byActor.get(entry.actor);
    if (entry.kind === "queue.contains" || entry.kind === "queue.absent") {
      const observed = snap ? snap.derived.queue.map((q) => q.queueKind) : [];
      const has = observed.includes(entry.queueKind);
      return {
        actor: entry.actor,
        kind: entry.kind,
        marker: entry.queueKind,
        passed: entry.kind === "queue.contains" ? has : !has,
        observedMarkers: observed,
      };
    }
    if (entry.kind === "audit.contains" || entry.kind === "audit.absent") {
      const observed = snap
        ? snap.derived.auditSlice.map((a) => a.kind)
        : [];
      const has = observed.includes(entry.auditVerb);
      return {
        actor: entry.actor,
        kind: entry.kind,
        marker: entry.auditVerb,
        passed: entry.kind === "audit.contains" ? has : !has,
        observedMarkers: observed,
      };
    }
    // badge.contains / badge.absent
    const observed = snap ? snap.derived.badges.map((b) => b.badgeKind) : [];
    const has = observed.includes(entry.badgeKind);
    return {
      actor: entry.actor,
      kind: entry.kind,
      marker: entry.badgeKind,
      passed: entry.kind === "badge.contains" ? has : !has,
      observedMarkers: observed,
    };
  });
}
