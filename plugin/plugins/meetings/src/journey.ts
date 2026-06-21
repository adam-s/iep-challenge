import type { MeetingSummary } from "./apiRefs.js";
import type { StoredStudent } from "./store.js";

/**
 * journey.ts — pure derivation of a student's IEP journey from
 * their meeting set.
 *
 * Split from StudentDetailPage in iter 53 so:
 *   1. The expensive bit (event derivation) is testable without
 *      a React render.
 *   2. The cached value (`JourneyFact[]`) depends only on inputs —
 *      no `now`, no relative-time labels, no time-derived status.
 *      Time-derived bits live in `statusFor` / `relativeFor`, called
 *      at render time. This means a cache key built from the input
 *      data alone is correct indefinitely; the cache doesn't go
 *      stale at midnight.
 *
 * Shape contract:
 *   JourneyFact — what gets cached (input-derived; no `now`)
 *   JourneyEvent — what the UI consumes (JourneyFact + computed
 *                  status + relative-time string)
 */

export type JourneyStatus = "complete" | "current" | "upcoming" | "overdue";

export type JourneyCategory =
  | "meeting"
  | "notice"
  | "decision"
  | "consent"
  | "ceremony"
  | "finalized";

/**
 * What ends up in the cache. Time-stable: every field is either
 * a stable id, a fixed string, or an ISO timestamp tied to a
 * mutation that already happened. The `pendingKind` field
 * substitutes for time-derived status — it tells the renderer
 * "this is a missing gate on the active meeting" without baking
 * the derived "current" label in.
 */
export interface JourneyFact {
  readonly id: string;
  readonly at: string | null;
  readonly label: string;
  readonly detail?: string;
  readonly href?: string;
  readonly category?: JourneyCategory;
  /**
   * - "history": a thing that happened (use `at`; status will be
   *   "complete" or "overdue" depending on `at` vs. now)
   * - "next-gate": a missing gate on the active meeting (status
   *   will be "current")
   * - "future": a scheduled-but-not-yet-fired gate that isn't the
   *   current one ("upcoming")
   */
  readonly kind: "history" | "next-gate" | "future";
}

/** What the renderer actually consumes. */
export interface JourneyEvent extends JourneyFact {
  readonly status: JourneyStatus;
  readonly relative: string | null;
}

const MS_PER_DAY = 86_400_000;

function shortMeetingLabel(m: MeetingSummary): string {
  const iso = m.scheduledAt ?? m.heldAt ?? m.createdAt;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "ARD";
  const month = new Date(t).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });
  return `${month} ARD`;
}

const MS_PER_YEAR = 365 * MS_PER_DAY;
const ANNUAL_REVIEW_INTERVAL_MS = MS_PER_YEAR;
const TRIENNIAL_REEVAL_INTERVAL_MS = 3 * MS_PER_YEAR;

function addMs(iso: string, deltaMs: number): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return iso;
  return new Date(t + deltaMs).toISOString();
}

/**
 * Build the input-derived facts for a student's journey. Pure
 * function: same inputs → same output, no Date.now() calls, no
 * side effects. Cacheable indefinitely as long as the meetings
 * array AND the student record are unchanged.
 *
 * Iter 54: the journey now projects forward as well as backward —
 * the remaining expected gates of the active meeting, the next
 * annual review (1 year after the most recently finalized IEP),
 * and the next triennial reevaluation (3 years after FIE
 * completion). All forward projections are `kind: "future"` so the
 * renderer styles them as upcoming.
 *
 * Note: the "active" meeting (the most recent non-finalized one)
 * is determined by `createdAt` ordering — also time-stable since
 * createdAt is a recorded fact, not derived from `now`.
 */
export function buildJourneyFacts(
  meetings: readonly MeetingSummary[],
  student?: Pick<StoredStudent, "fieCompletedOn"> | undefined,
): readonly JourneyFact[] {
  const facts: JourneyFact[] = [];

  const activeMeetingId = (() => {
    const open = meetings
      .filter((m) => m.finalizedAt === null)
      .toSorted(
        (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
      )[0];
    return open?.id;
  })();

  const activeMeeting = meetings.find((m) => m.id === activeMeetingId);

  const lastFinalized = meetings
    .filter((m) => m.finalizedAt !== null)
    .toSorted(
      (a, b) => Date.parse(b.finalizedAt ?? "") - Date.parse(a.finalizedAt ?? ""),
    )[0];

  for (const m of meetings) {
    const tag = shortMeetingLabel(m);
    const link = `/meetings/${m.id}`;
    const isActive = m.id === activeMeetingId;

    // 1. Proposed (always history)
    facts.push({
      id: `${m.id}:proposed`,
      at: m.createdAt,
      label: `${tag} proposed`,
      detail: "Meeting record opened; team to be invited.",
      href: link,
      category: "meeting",
      kind: "history",
    });

    // 2. Notice sent / waived / pending
    if (m.noticeSentAt !== null) {
      facts.push({
        id: `${m.id}:notice`,
        at: m.noticeSentAt,
        label: "Notice sent",
        detail: "5-day notice clock started (IDEA 34 CFR §300.322).",
        href: link,
        category: "notice",
        kind: "history",
      });
    } else if (m.noticeWaiverSignedAt !== null) {
      facts.push({
        id: `${m.id}:notice-waived`,
        at: m.noticeWaiverSignedAt,
        label: "Notice waived",
        detail: "Parent signed waiver of the 5-day notice window.",
        href: link,
        category: "notice",
        kind: "history",
      });
    } else if (isActive && m.finalizedAt === null) {
      facts.push({
        id: `${m.id}:notice-pending`,
        at: null,
        label: "Notice to send",
        detail: "Send the 5-day notice to start the convene window.",
        href: link,
        category: "notice",
        kind: "next-gate",
      });
    }

    // 3. Convene (held → history; scheduled → next-gate or future
    //    depending on whether THIS is the active meeting).
    if (m.heldAt !== null) {
      facts.push({
        id: `${m.id}:held`,
        at: m.heldAt,
        label: "Meeting convened",
        detail: "Team gathered; attendance recorded.",
        href: link,
        category: "meeting",
        kind: "history",
      });
    } else if (m.scheduledAt !== null) {
      facts.push({
        id: `${m.id}:scheduled`,
        at: m.scheduledAt,
        label: "Convene",
        detail: "Team scheduled to gather.",
        href: link,
        category: "meeting",
        kind: isActive ? "next-gate" : "future",
      });
    }

    // 4. Recess (conditional)
    if (m.recessStartedAt !== null) {
      facts.push({
        id: `${m.id}:recess-start`,
        at: m.recessStartedAt,
        label: "Recess began",
        detail: "Meeting paused; team to reconvene before the recess window closes.",
        href: link,
        category: "meeting",
        kind: "history",
      });
    }
    if (m.recessEndsAt !== null) {
      facts.push({
        id: `${m.id}:recess-end`,
        at: m.recessEndsAt,
        label: "Reconvene by",
        detail: "Team must reconvene before this date.",
        href: link,
        category: "meeting",
        // `kind: "history"` — `statusFor` will demote to "complete"
        // once the date is in the past, "current" if it's the active
        // meeting's next gate.
        kind: isActive ? "next-gate" : "history",
      });
    }

    // 5. Finalized
    if (m.finalizedAt !== null) {
      facts.push({
        id: `${m.id}:finalized`,
        at: m.finalizedAt,
        label: "IEP finalized",
        detail: "Plan locked; PWN issuance triggered.",
        href: link,
        category: "finalized",
        kind: "history",
      });
    } else if (
      isActive &&
      m.heldAt !== null &&
      m.recessEndsAt === null
    ) {
      // Anchor to heldAt + 1d so this sorts immediately after
      // "Meeting convened" (and before far-future projections like
      // the triennial). The user-entered finalize date will replace
      // this once recorded.
      facts.push({
        id: `${m.id}:finalize-pending`,
        at: addMs(m.heldAt, MS_PER_DAY),
        label: "Finalize the plan",
        detail: "Collect signatures, adjourn, finalize.",
        href: link,
        category: "ceremony",
        kind: "next-gate",
      });
    }
  }

  // ── Forward projection ────────────────────────────────────────
  // After the per-meeting derivation, project the rest of the
  // expected IEP arc as `kind: "future"` facts. These don't have
  // a "happened" timestamp; they have an *expected* one (or no
  // date at all when only the order is known). Renderer styles
  // them as "upcoming" via statusFor.

  // 1. Rest of the active meeting's expected gates. We've already
  //    emitted next-gate for the immediate one above; project any
  //    subsequent expected gates so the team can see "after notice
  //    we'll convene, then finalize."
  if (activeMeeting !== undefined) {
    const m = activeMeeting;
    const link = `/meetings/${m.id}`;
    const hasNotice =
      m.noticeSentAt !== null || m.noticeWaiverSignedAt !== null;
    const hasConvene = m.heldAt !== null || m.scheduledAt !== null;

    if (!hasConvene) {
      facts.push({
        id: `${m.id}:projected-convene`,
        at: null,
        label: "Convene meeting",
        detail: "Team gathers; attendance is recorded.",
        href: link,
        category: "meeting",
        kind: "future",
      });
    }
    // Always project the finalize step if the meeting isn't there
    // yet and finalize-pending hasn't already been emitted. We
    // anchor the projection's date to the meeting's own date + 1d
    // so it sorts after "Convene" but before far-future projections
    // (annual review, triennial reeval) — without it, an undated
    // finalize would sort dead last and read as "happens after the
    // triennial reeval."
    const finalizeAlreadyProjected = facts.some(
      (f) => f.id === `${m.id}:finalize-pending`,
    );
    if (!finalizeAlreadyProjected) {
      const anchorIso = m.heldAt ?? m.scheduledAt;
      const projectedAt =
        anchorIso !== null ? addMs(anchorIso, MS_PER_DAY) : null;
      facts.push({
        id: `${m.id}:projected-finalize`,
        at: projectedAt,
        label: "Finalize IEP",
        detail:
          hasNotice && hasConvene
            ? "After the meeting: reach consensus, collect signatures, lock the plan."
            : "Once the meeting convenes: reach consensus, collect signatures, lock the plan.",
        href: link,
        category: "ceremony",
        kind: "future",
      });
    }
  }

  // 2. Next annual review — 1 year after the most recently
  //    finalized meeting (IDEA 34 CFR §300.324(b)). Suppressed if
  //    an active (non-finalized) meeting is already in flight —
  //    that one IS the next review.
  if (lastFinalized !== undefined && activeMeeting === undefined) {
    const dueAt = addMs(lastFinalized.finalizedAt ?? "", ANNUAL_REVIEW_INTERVAL_MS);
    facts.push({
      id: `${lastFinalized.id}:annual-review`,
      at: dueAt,
      label: "Annual review due",
      detail:
        "IDEA requires the IEP team to review (and revise if appropriate) the IEP at least once per year.",
      category: "meeting",
      kind: "future",
    });
  }

  // 3. Triennial reevaluation — 3 years after the FIE date (IDEA
  //    34 CFR §300.303). Skipped if no FIE date is recorded.
  if (
    student?.fieCompletedOn !== undefined &&
    student.fieCompletedOn !== null
  ) {
    const dueAt = addMs(student.fieCompletedOn, TRIENNIAL_REEVAL_INTERVAL_MS);
    facts.push({
      id: `student:reeval-due`,
      at: dueAt,
      label: "Triennial reevaluation due",
      detail:
        "IDEA requires a reevaluation at least once every 3 years (unless parent + LEA agree it's unnecessary).",
      category: "decision",
      kind: "future",
    });
  }

  // Sort by date (oldest first); date-less facts sort last so the
  // eye flows from history → next step → projected future.
  facts.sort((a, b) => {
    const aMs = a.at !== null ? Date.parse(a.at) : Number.POSITIVE_INFINITY;
    const bMs = b.at !== null ? Date.parse(b.at) : Number.POSITIVE_INFINITY;
    return aMs - bMs;
  });

  return facts;
}

/** Compute the time-derived status for a fact. */
export function statusFor(fact: JourneyFact, now: Date): JourneyStatus {
  if (fact.kind === "next-gate") return "current";
  if (fact.kind === "future") return "upcoming";
  // kind === "history" — past = complete; future date (scheduled
  // but not fired) is either current (if the meeting is active) or
  // upcoming. With kind="history" we already know it fired, so the
  // only edge is "scheduled in the future but kind=history" — that
  // shouldn't happen, but handle defensively as "upcoming".
  if (fact.at === null) return "complete";
  const t = Date.parse(fact.at);
  if (Number.isNaN(t)) return "complete";
  if (fact.label.startsWith("Convene") && t < now.getTime() && !fact.id.endsWith(":held")) {
    return "overdue";
  }
  return "complete";
}

/**
 * Compute the time-derived relative-time string ("in 2d" / "today" /
 * "in 6mo" / null). Steps up to months/years for far-out projections
 * (annual review, triennial reeval).
 */
export function relativeFor(at: string | null, now: Date): string | null {
  if (at === null) return null;
  const t = Date.parse(at);
  if (Number.isNaN(t)) return null;
  const days = Math.round((t - now.getTime()) / MS_PER_DAY);
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  const abs = Math.abs(days);
  const suffix = days > 0 ? (s: string) => `in ${s}` : (s: string) => `${s} ago`;
  if (abs < 60) return suffix(`${String(abs)}d`);
  if (abs < 365) {
    const months = Math.round(abs / 30);
    return suffix(`${String(months)}mo`);
  }
  const years = Math.round((abs / 365) * 10) / 10;
  // Drop the trailing `.0` so "1.0y" reads as "1y".
  const yearsLabel = years % 1 === 0 ? String(Math.round(years)) : years.toFixed(1);
  return suffix(`${yearsLabel}y`);
}

/** Materialize the renderer's shape from facts + current time. */
export function eventsFromFacts(
  facts: readonly JourneyFact[],
  now: Date,
): readonly JourneyEvent[] {
  return facts.map((f) => ({
    ...f,
    status: statusFor(f, now),
    relative: relativeFor(f.at, now),
  }));
}
