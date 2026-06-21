import type { MeetingSummary } from "./apiRefs.js";
import type {
  StoredAuditEntry,
  StoredConsentRow,
  StoredDecision,
  StoredParticipant,
  StoredPwnRow,
  StoredSafeguardRow,
} from "./store.js";

/**
 * eventDetail.ts — derive the rich per-event detail shown in the
 * journey drawer.
 *
 * Iter 56. Companion to journey.ts: where buildJourneyFacts produces
 * the timeline rows, buildEventDetails produces the drawer payload
 * keyed by event id. Pure function — sources are passed in by the
 * cache wrapper; no DB / API access here.
 *
 * Shape:
 *   EventDetail extends the user-visible JourneyFact with:
 *     - people:       roster of personas implicated in the event
 *     - decisions:    multi-author decisions captured around the step
 *     - paperwork:    PWN / consent / safeguards documents tied to it
 *     - activity:     audit-log entries that fired for this step
 *     - subTimeline:  per-actor status list ("who has signed", "who
 *                     has acknowledged the notice") for collective
 *                     steps where the work is split across stakeholders
 *
 * Why the sub-timeline is its own slot (not just another "list"):
 * collective steps have BOTH a per-actor identity AND a per-actor
 * timestamp + status, distinct from a flat list of names. Signatures,
 * notice acknowledgments, consent voting — all match this shape.
 * Rendering them as a mini-timeline conveys progress at a glance.
 */

export type SubTimelineActorStatus =
  | "complete"
  | "pending"
  | "declined";

export interface SubTimelineActor {
  readonly personaId: string;
  readonly displayName: string;
  readonly role: string | null;
  readonly status: SubTimelineActorStatus;
  /** ISO 8601; null when not yet acted. */
  readonly at: string | null;
}

export interface SubTimeline {
  /** Headline for the section, e.g. "Signatures collected". */
  readonly label: string;
  /** Per-actor rows in display order (matched-role then sorted by status). */
  readonly actors: readonly SubTimelineActor[];
}

export interface DetailPerson {
  readonly personaId: string;
  readonly displayName: string;
  readonly role: string | null;
}

export interface DetailDecision {
  readonly id: string;
  readonly authorPersonId: string;
  readonly authorDisplayName: string;
  readonly body: string;
  readonly topic: string | null;
  readonly at: string;
}

export type PaperworkKind = "pwn" | "consent" | "safeguards";

export interface DetailPaperwork {
  readonly id: string;
  readonly kind: PaperworkKind;
  readonly label: string;
  readonly at: string;
  /** Free-form status string ("Sent", "Acknowledged", "Granted", ...). */
  readonly status: string | null;
  readonly href?: string;
}

export interface DetailActivity {
  readonly id: string;
  readonly action: string;
  readonly actorPersonId: string | null;
  readonly actorDisplayName: string | null;
  readonly at: string;
}

/**
 * Full per-event detail. Every field is optional — a "Triennial
 * reevaluation due" projection has nothing to render in most slots;
 * a "Meeting convened" has all of them.
 */
export interface EventDetail {
  readonly eventId: string;
  readonly people?: readonly DetailPerson[];
  readonly subTimeline?: SubTimeline;
  readonly decisions?: readonly DetailDecision[];
  readonly paperwork?: readonly DetailPaperwork[];
  readonly activity?: readonly DetailActivity[];
}

/**
 * Per-meeting context the cache wrapper assembles + hands to the
 * pure builder. Keyed by meetingId so the builder doesn't need any
 * lookups itself.
 */
export interface MeetingContext {
  readonly participants: readonly StoredParticipant[];
  readonly audit: readonly StoredAuditEntry[];
  readonly decisions: readonly StoredDecision[];
  readonly pwns: readonly StoredPwnRow[];
  readonly safeguards: readonly StoredSafeguardRow[];
}

export interface DetailBuildInputs {
  /** Resolve a personaId → { displayName, role }. */
  readonly resolvePerson: (
    personaId: string,
  ) => { displayName: string; role: string | null } | undefined;
  /** Per-meeting sub-table context, keyed by meetingId. */
  readonly contextByMeeting: ReadonlyMap<string, MeetingContext>;
  /** Consents are student-scoped (not per-meeting). */
  readonly consents: readonly StoredConsentRow[];
}

const ROLE_LABEL: Readonly<Record<string, string>> = {
  // Required-role codes (from participants.requiredRole).
  lea_representative: "LEA representative",
  parent: "Parent / guardian",
  evaluator: "Evaluator",
  interpreter: "Interpreter",
  // Persona-kind codes (from directory.getById(...).kind).
  case_manager: "Case manager",
  gen_ed_teacher: "General education teacher",
  special_ed_teacher: "Special education teacher",
  related_service_provider: "Related service provider",
  family: "Family / guardian",
  student: "Student",
  administrator: "Administrator",
  auditor: "Auditor",
};

function roleLabel(role: string | null | undefined): string | null {
  if (role === undefined || role === null) return null;
  return ROLE_LABEL[role] ?? role;
}

function makeResolver(
  resolvePerson: DetailBuildInputs["resolvePerson"],
): (id: string, role?: string | null) => DetailPerson {
  return (id, role = null) => {
    const r = resolvePerson(id);
    // Prefer the role passed in (typically the participant's
    // required role in *this* meeting — more specific than the
    // persona kind). Fall back to the resolver's role (persona
    // kind). Both get human-labeled via ROLE_LABEL.
    const resolvedRole = roleLabel(role) ?? roleLabel(r?.role);
    return {
      personaId: id,
      displayName: r?.displayName ?? id,
      role: resolvedRole,
    };
  };
}

/**
 * People associated with an event. For meeting-derived events we
 * include the organizer (when known) + every participant. De-duped
 * by personaId.
 */
function peopleForMeetingEvent(
  meeting: MeetingSummary,
  ctx: MeetingContext | undefined,
  toPerson: ReturnType<typeof makeResolver>,
): readonly DetailPerson[] {
  const seen = new Set<string>();
  const out: DetailPerson[] = [];
  if (ctx === undefined) return out;
  for (const p of ctx.participants) {
    if (seen.has(p.personId)) continue;
    seen.add(p.personId);
    out.push(toPerson(p.personId, p.requiredRole));
  }
  // Organizer is often also a participant, but include if not.
  // (Meetings table tracks organizerPersonId — but it's on
  // StoredMeeting, not on the summary. We rely on participants
  // here; the organizer is typically also invited.)
  void meeting;
  return out;
}

/**
 * Sub-timeline: who's signed / acknowledged / consented + when.
 * Returns undefined for steps where collective status doesn't apply
 * (e.g. "ARD proposed" — only one actor).
 */
function subTimelineForEvent(
  eventId: string,
  meeting: MeetingSummary,
  ctx: MeetingContext | undefined,
  toPerson: ReturnType<typeof makeResolver>,
): SubTimeline | undefined {
  if (ctx === undefined) return undefined;

  // Signatures sub-timeline applies to ceremony-category events
  // (finalize-pending, projected-finalize, finalized).
  if (
    eventId.endsWith(":finalize-pending") ||
    eventId.endsWith(":projected-finalize") ||
    eventId.endsWith(":finalized")
  ) {
    const actors: SubTimelineActor[] = ctx.participants.map((p) => {
      const person = toPerson(p.personId, p.requiredRole);
      return {
        personaId: person.personaId,
        displayName: person.displayName,
        role: person.role,
        status: p.signatureAt !== null ? "complete" : "pending",
        at: p.signatureAt,
      };
    });
    if (actors.length === 0) return undefined;
    return {
      label: "Signatures",
      actors: actors.sort(sortBySignatureStatus),
    };
  }

  // Attendance sub-timeline applies to convened-meeting events.
  if (eventId.endsWith(":held") || eventId.endsWith(":scheduled")) {
    const actors: SubTimelineActor[] = ctx.participants.map((p) => {
      const person = toPerson(p.personId, p.requiredRole);
      return {
        personaId: person.personaId,
        displayName: person.displayName,
        role: person.role,
        status: p.attendedAt !== null ? "complete" : "pending",
        at: p.attendedAt,
      };
    });
    if (actors.length === 0) return undefined;
    return {
      label: "Attendance",
      actors: actors.sort(sortBySignatureStatus),
    };
  }

  void meeting;
  return undefined;
}

function sortBySignatureStatus(
  a: SubTimelineActor,
  b: SubTimelineActor,
): number {
  // Complete first (with earliest timestamp first), pending last.
  if (a.status === b.status) {
    if (a.at === null && b.at === null) return 0;
    if (a.at === null) return 1;
    if (b.at === null) return -1;
    return Date.parse(a.at) - Date.parse(b.at);
  }
  if (a.status === "complete") return -1;
  if (b.status === "complete") return 1;
  return 0;
}

function decisionsForEvent(
  eventId: string,
  ctx: MeetingContext | undefined,
  toPerson: ReturnType<typeof makeResolver>,
): readonly DetailDecision[] | undefined {
  if (ctx === undefined || ctx.decisions.length === 0) return undefined;
  // Decisions are meaningful on meeting-occurrence events (held,
  // scheduled, finalized) — they describe what was discussed +
  // resolved. We show them on those events specifically; for
  // pre-meeting events ("proposed", "notice sent") there typically
  // aren't decisions yet.
  if (
    !eventId.endsWith(":held") &&
    !eventId.endsWith(":finalized") &&
    !eventId.endsWith(":scheduled") &&
    !eventId.endsWith(":finalize-pending")
  ) {
    return undefined;
  }
  return ctx.decisions
    .map((d) => {
      const author = toPerson(d.authorPersonId);
      return {
        id: d.id,
        authorPersonId: d.authorPersonId,
        authorDisplayName: author.displayName,
        body: d.body,
        topic: d.topic,
        at: d.createdAt,
      };
    })
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

function paperworkForEvent(
  eventId: string,
  meeting: MeetingSummary,
  ctx: MeetingContext | undefined,
  consents: readonly StoredConsentRow[],
): readonly DetailPaperwork[] | undefined {
  if (ctx === undefined) return undefined;
  const link = `/meetings/${meeting.id}`;
  const out: DetailPaperwork[] = [];

  // PWNs surface on finalize-related events (the PWN is the
  // post-meeting written notice).
  if (
    eventId.endsWith(":finalized") ||
    eventId.endsWith(":finalize-pending") ||
    eventId.endsWith(":projected-finalize")
  ) {
    for (const p of ctx.pwns) {
      out.push({
        id: p.id,
        kind: "pwn",
        label: "Prior Written Notice",
        at: p.createdAt,
        status: null,
        href: `${link}/pwn`,
      });
    }
  }

  // Safeguards surface on notice-category events.
  if (
    eventId.endsWith(":notice") ||
    eventId.endsWith(":notice-waived") ||
    eventId.endsWith(":notice-pending")
  ) {
    for (const s of ctx.safeguards) {
      out.push({
        id: s.id,
        kind: "safeguards",
        label: "Procedural safeguards",
        at: s.createdAt,
        status: null,
        href: `${link}/safeguards`,
      });
    }
  }

  // Consents tied to this meeting surface on proposed + finalize.
  if (
    eventId.endsWith(":proposed") ||
    eventId.endsWith(":finalize-pending") ||
    eventId.endsWith(":projected-finalize") ||
    eventId.endsWith(":finalized")
  ) {
    for (const c of consents) {
      if (c.meetingId !== meeting.id) continue;
      const typeLabel =
        c.type === "initial_evaluation"
          ? "Initial evaluation consent"
          : c.type === "initial_services"
            ? "Initial services consent"
            : c.type;
      out.push({
        id: c.id,
        kind: "consent",
        label: typeLabel,
        at: c.createdAt,
        status: null,
        href: `${link}/consent`,
      });
    }
  }

  return out.length === 0 ? undefined : out;
}

const AUDIT_LABEL: Readonly<Record<string, string>> = {
  "meetings.created": "Meeting record created",
  "meetings.participant_invited": "Participant invited",
  "meetings.notice_sent": "Notice sent",
  "meetings.notice_waived": "Notice waived",
  "meetings.convened": "Meeting convened",
  "meetings.consensus_reached": "Consensus reached",
  "meetings.adjourned": "Meeting adjourned",
  "meetings.attendance_recorded": "Attendance recorded",
  "meetings.signature_recorded": "Signature recorded",
  "meetings.factor_considered": "Factor considered",
  "meetings.pwn_drafted": "PWN drafted",
  "meetings.pwn_fields_saved": "PWN edited",
  "meetings.pwn_sent": "PWN sent",
  "meetings.pwn_acknowledged": "PWN acknowledged",
  "meetings.consent_started": "Consent requested",
  "meetings.consent_granted": "Consent granted",
  "meetings.consent_denied": "Consent denied",
  "meetings.consent_revoked": "Consent revoked",
  "meetings.safeguards_presented": "Safeguards presented",
  "meetings.safeguards_acknowledged": "Safeguards acknowledged",
  "meetings.decision_recorded": "Decision recorded",
  "meetings.scheduled": "Meeting scheduled",
};

/**
 * Activity feed for an event — every audit entry for the meeting.
 * We don't filter to "events relevant to this step" because the
 * full audit IS the receipt; the consumer can scroll. (Future
 * iter could window by event topic.)
 */
function activityForEvent(
  ctx: MeetingContext | undefined,
  toPerson: ReturnType<typeof makeResolver>,
): readonly DetailActivity[] | undefined {
  if (ctx === undefined || ctx.audit.length === 0) return undefined;
  return ctx.audit
    .map((a) => {
      const actor = a.actorPersonId !== null ? toPerson(a.actorPersonId) : null;
      return {
        id: a.id,
        action: AUDIT_LABEL[a.action] ?? a.action,
        actorPersonId: a.actorPersonId,
        actorDisplayName: actor?.displayName ?? null,
        at: a.at,
      };
    })
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

/**
 * Build the per-event detail map. Keyed by JourneyFact.id; absent
 * entries mean "nothing extra to show" (the drawer will fall back to
 * the fact's existing detail string).
 *
 * Only meeting-derived events get details today; meta projections
 * (annual-review, triennial-reeval) don't yet have a detail entry,
 * but the shape supports them once we wire responsible-party data
 * (case manager + family for the student) in a follow-up iter.
 */
export function buildEventDetails(
  meetings: readonly MeetingSummary[],
  inputs: DetailBuildInputs,
): ReadonlyMap<string, EventDetail> {
  const out = new Map<string, EventDetail>();
  const toPerson = makeResolver(inputs.resolvePerson);

  for (const m of meetings) {
    const ctx = inputs.contextByMeeting.get(m.id);

    // Every per-meeting event id that buildJourneyFacts may emit.
    const eventIds = [
      `${m.id}:proposed`,
      `${m.id}:notice`,
      `${m.id}:notice-waived`,
      `${m.id}:notice-pending`,
      `${m.id}:held`,
      `${m.id}:scheduled`,
      `${m.id}:recess-start`,
      `${m.id}:recess-end`,
      `${m.id}:finalized`,
      `${m.id}:finalize-pending`,
      `${m.id}:projected-convene`,
      `${m.id}:projected-finalize`,
    ];

    for (const eventId of eventIds) {
      const people = peopleForMeetingEvent(m, ctx, toPerson);
      const subTimeline = subTimelineForEvent(eventId, m, ctx, toPerson);
      const decisions = decisionsForEvent(eventId, ctx, toPerson);
      const paperwork = paperworkForEvent(eventId, m, ctx, inputs.consents);
      const activity = activityForEvent(ctx, toPerson);

      // Only record an entry if at least one section is non-empty —
      // an empty entry is the same as having no entry at all.
      const hasContent =
        people.length > 0 ||
        subTimeline !== undefined ||
        (decisions !== undefined && decisions.length > 0) ||
        (paperwork !== undefined && paperwork.length > 0) ||
        (activity !== undefined && activity.length > 0);
      if (!hasContent) continue;

      out.set(eventId, {
        eventId,
        ...(people.length > 0 ? { people } : {}),
        ...(subTimeline !== undefined ? { subTimeline } : {}),
        ...(decisions !== undefined && decisions.length > 0
          ? { decisions }
          : {}),
        ...(paperwork !== undefined && paperwork.length > 0
          ? { paperwork }
          : {}),
        ...(activity !== undefined && activity.length > 0
          ? { activity }
          : {}),
      });
    }
  }

  return out;
}
