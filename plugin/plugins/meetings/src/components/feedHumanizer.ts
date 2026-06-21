/**
 * feedHumanizer — turn raw domain events into Activity-Feed posts
 * that read like sentences from a Salesforce Health Cloud / Outlook
 * inbox, not like a debug log.
 *
 * Inputs: meeting milestones (proposed / notice-sent / held /
 * finalized), decisions, consent decisions, and audit-log entries.
 * Output: ordered FeedPost[] with author names, sentence-shaped
 * bodies, citation footers when load-bearing, and audit grouping
 * (consecutive same-action entries fold into one row).
 *
 * Design rules:
 *   - Author is a real person when human-triggered; otherwise a
 *     named system actor ("Casework system", "Compliance system")
 *     instead of bare "System".
 *   - Body is a sentence with subject + verb, not a label + raw
 *     id slug. Raw state names and id prefixes never leak.
 *   - Audit rows whose action already appears as a milestone are
 *     filtered (no "Meeting proposed" milestone PLUS a "Create
 *     meeting" audit duplicate).
 *   - Audit rows with the same action + actor within a 5-minute
 *     window collapse into one post with a count badge.
 */
import type { FeedPost } from "./IepCaseView.js";
import type {
  MeetingSummary,
  MeetingDecision,
  MeetingAuditEntry,
  MeetingConsentEntry,
} from "../apiRefs.js";

export interface HumanizerContext {
  /** personId → displayName. */
  readonly peopleIndex: Map<string, string>;
  /** personId → persona kind ("case_manager", "family", etc.). */
  readonly peopleKindIndex: Map<string, string>;
  /** Used in body sentences. Always available — the page can't
   *  render without it. */
  readonly studentFirstName: string;
  /** Display names of every family/guardian linked to the student.
   *  May be empty if the student has no linked guardians yet. */
  readonly familyNames: readonly string[];
  /** Display name of the assigned case manager. May be undefined
   *  if no cm is linked yet. */
  readonly caseManagerName?: string;
}

export function buildFeedPosts(args: {
  readonly meetingRows: readonly MeetingSummary[];
  readonly decisionsByMeeting: ReadonlyMap<string, readonly MeetingDecision[]>;
  readonly auditsByMeeting: ReadonlyMap<string, readonly MeetingAuditEntry[]>;
  readonly consents: readonly MeetingConsentEntry[];
  readonly ctx: HumanizerContext;
}): readonly FeedPost[] {
  const out: FeedPost[] = [];

  for (const m of args.meetingRows) {
    if (m.createdAt !== null) out.push(meetingProposedPost(m, args.ctx));
    if (m.noticeSentAt !== null) out.push(noticeSentPost(m, args.ctx));
    if (m.heldAt !== null) out.push(meetingHeldPost(m, args.ctx));
    if (m.finalizedAt !== null) out.push(meetingFinalizedPost(m, args.ctx));

    const decisions = args.decisionsByMeeting.get(m.id) ?? [];
    for (const d of decisions) out.push(decisionPost(d, args.ctx));

    const audits = args.auditsByMeeting.get(m.id) ?? [];
    const significantAudits = filterAuditNoise(audits);
    const grouped = groupAudits(significantAudits);
    for (const g of grouped) out.push(auditGroupPost(g, args.ctx));
  }

  for (const c of args.consents) out.push(consentPost(c, args.ctx));

  out.sort((a, b) => b.at.localeCompare(a.at));
  return out;
}

/* ── milestone posts ─────────────────────────────────────────── */

function meetingProposedPost(
  m: MeetingSummary,
  ctx: HumanizerContext,
): FeedPost {
  const organizer = ctx.caseManagerName ?? "Casework system";
  const role =
    ctx.caseManagerName !== undefined ? "case manager" : "automation";
  const whenPhrase =
    m.scheduledAt !== null
      ? `for ${formatDateTime(m.scheduledAt)}`
      : "(scheduling pending)";
  return {
    id: `${m.id}:proposed`,
    at: m.createdAt,
    authorName: organizer,
    authorRole: role,
    badge: "MEETING",
    summary: `IEP meeting proposed ${whenPhrase}`,
    body: `${organizer} scheduled an IEP meeting${
      ctx.familyNames.length > 0
        ? ` with ${joinFamily(ctx.familyNames)}`
        : ""
    }. Notice of meeting will go to the family for acknowledgement before the team convenes.`,
  };
}

function noticeSentPost(
  m: MeetingSummary,
  ctx: HumanizerContext,
): FeedPost {
  if (m.noticeSentAt === null) {
    throw new Error("noticeSentPost called with null noticeSentAt");
  }
  const familyPhrase =
    ctx.familyNames.length > 0
      ? joinFamily(ctx.familyNames)
      : "the family";
  return {
    id: `${m.id}:notice`,
    at: m.noticeSentAt,
    authorName: "Casework system",
    authorRole: "automation",
    badge: "NOTICE",
    summary: "Notice of meeting sent",
    body: `Notice of meeting sent to ${familyPhrase} per IDEA §300.322. Family has 5 days to acknowledge before the team may convene.`,
  };
}

function meetingHeldPost(
  m: MeetingSummary,
  ctx: HumanizerContext,
): FeedPost {
  if (m.heldAt === null) {
    throw new Error("meetingHeldPost called with null heldAt");
  }
  const organizer = ctx.caseManagerName ?? "Casework system";
  const role =
    ctx.caseManagerName !== undefined ? "case manager" : "automation";
  return {
    id: `${m.id}:held`,
    at: m.heldAt,
    authorName: organizer,
    authorRole: role,
    badge: "MEETING",
    summary: "Meeting convened",
    body: `The team met to discuss ${ctx.studentFirstName}'s IEP. Attendance was recorded and decisions captured during convene.`,
  };
}

function meetingFinalizedPost(
  m: MeetingSummary,
  ctx: HumanizerContext,
): FeedPost {
  if (m.finalizedAt === null) {
    throw new Error("meetingFinalizedPost called with null finalizedAt");
  }
  return {
    id: `${m.id}:finalized`,
    at: m.finalizedAt,
    authorName: "Compliance system",
    authorRole: "automation",
    badge: "FINALIZED",
    summary: "Meeting finalized — IEP active",
    body: `Required signatures collected. Prior Written Notice drafted automatically. The IEP from this meeting is now the active record for ${ctx.studentFirstName}.`,
  };
}

/* ── decision posts ──────────────────────────────────────────── */

function decisionPost(
  d: MeetingDecision,
  ctx: HumanizerContext,
): FeedPost {
  const author = ctx.peopleIndex.get(d.authorPersonId) ?? d.authorPersonId;
  const role = ctx.peopleKindIndex.get(d.authorPersonId);
  return {
    id: `dec:${d.id}`,
    at: d.createdAt,
    authorName: author,
    ...(role !== undefined ? { authorRole: humanizeKind(role) } : {}),
    badge: "DECISION",
    summary:
      d.topic !== null
        ? `Decision recorded — ${d.topic}`
        : "Decision recorded",
    body: d.body,
  };
}

/* ── consent posts ───────────────────────────────────────────── */

function consentPost(
  c: MeetingConsentEntry,
  ctx: HumanizerContext,
): FeedPost {
  const familyAuthor =
    ctx.familyNames.length > 0 ? ctx.familyNames[0] ?? "Family" : "Family";
  const typeLabel =
    c.type === "initial_evaluation"
      ? "the initial evaluation"
      : "initial services";
  return {
    id: `consent:${c.id}`,
    at: c.createdAt,
    authorName: familyAuthor,
    authorRole: "family",
    badge: "CONSENT",
    summary: `Consent granted — ${
      c.type === "initial_evaluation" ? "initial evaluation" : "initial services"
    }`,
    body: `Family consented in writing to ${typeLabel} for ${ctx.studentFirstName}. Recorded per IDEA §300.300.`,
  };
}

/* ── audit grouping + filtering ──────────────────────────────── */

/**
 * Audit action eventIds whose meaning is already carried by a
 * milestone post (or by a separate DECISION post). Suppressing
 * the duplicate keeps the feed from saying "Meeting proposed"
 * + "Created meeting" + "Scheduled meeting" for the same event.
 *
 * Format matches the eventIds emitted from server actions —
 * `meetings.created`, `meetings.notice_sent`, etc.
 */
const MILESTONE_REDUNDANT_ACTIONS: ReadonlySet<string> = new Set([
  "meetings.created",
  "meetings.scheduled",
  "meetings.notice_sent",
  "meetings.notice_waived",
  "meetings.convened",
  "meetings.adjourned",
  "meetings.pwn_drafted",
  "meetings.pwn_fields_saved",
  "meetings.decision_recorded",
  "meetings.consent_granted",
  "meetings.consent_denied",
  "meetings.consent_revoked",
]);

function filterAuditNoise(
  audits: readonly MeetingAuditEntry[],
): readonly MeetingAuditEntry[] {
  return audits.filter((a) => !MILESTONE_REDUNDANT_ACTIONS.has(a.action));
}

interface AuditGroup {
  readonly action: string;
  readonly actorPersonId: string | null;
  readonly firstAt: string;
  readonly lastAt: string;
  readonly count: number;
}

const GROUP_WINDOW_MS = 5 * 60 * 1000;

function groupAudits(
  audits: readonly MeetingAuditEntry[],
): readonly AuditGroup[] {
  if (audits.length === 0) return [];
  const sorted = [...audits].sort((a, b) => a.at.localeCompare(b.at));
  const groups: AuditGroup[] = [];
  for (const a of sorted) {
    const last = groups[groups.length - 1];
    if (
      last !== undefined &&
      last.action === a.action &&
      last.actorPersonId === a.actorPersonId &&
      Date.parse(a.at) - Date.parse(last.lastAt) < GROUP_WINDOW_MS
    ) {
      groups[groups.length - 1] = {
        ...last,
        lastAt: a.at,
        count: last.count + 1,
      };
    } else {
      groups.push({
        action: a.action,
        actorPersonId: a.actorPersonId,
        firstAt: a.at,
        lastAt: a.at,
        count: 1,
      });
    }
  }
  return groups;
}

function auditGroupPost(g: AuditGroup, ctx: HumanizerContext): FeedPost {
  const author =
    g.actorPersonId !== null
      ? (ctx.peopleIndex.get(g.actorPersonId) ?? g.actorPersonId)
      : "Compliance system";
  const role =
    g.actorPersonId !== null
      ? humanizeKind(ctx.peopleKindIndex.get(g.actorPersonId) ?? "")
      : "automation";
  const verb = humanizeAuditVerb(g.action);
  const summary =
    g.count > 1 ? `${verb} (${String(g.count)}×)` : verb;
  return {
    id: `audit:${g.action}:${g.firstAt}:${g.actorPersonId ?? "system"}`,
    at: g.lastAt,
    authorName: author,
    authorRole: role,
    badge: "ACTIVITY",
    summary,
    body: auditBodyFor(g.action, g.count, ctx),
  };
}

/**
 * Sentence-shaped descriptions of the audit actions that survive
 * the milestone filter. The string is the post BODY — the action
 * verb itself is the summary.
 */
function auditBodyFor(
  action: string,
  count: number,
  ctx: HumanizerContext,
): string {
  const plural = count > 1 ? `${String(count)} times` : "";
  switch (action) {
    case "meetings.signature_recorded":
      return count > 1
        ? `Captured ${String(count)} signatures for ${ctx.studentFirstName}'s IEP meeting.`
        : `Captured a signature for ${ctx.studentFirstName}'s IEP meeting.`;
    case "meetings.factor_considered":
      return count > 1
        ? `Marked ${String(count)} special factors as considered (IDEA §300.324(a)(2)).`
        : `Marked a special factor as considered (IDEA §300.324(a)(2)).`;
    case "meetings.attendance_recorded":
      return count > 1
        ? `Recorded attendance for ${String(count)} team members.`
        : `Recorded attendance for a team member.`;
    case "meetings.consensus_reached":
      return "Team reached consensus. Compliance ceremony unlocked — PWN will draft and signatures will be collected.";
    case "meetings.pwn_sent":
      return "Prior Written Notice sent to family per IDEA §300.503. Family has 5 days to acknowledge.";
    case "meetings.pwn_acknowledged":
      return "Family acknowledged the Prior Written Notice. Consent / signature path is unblocked.";
    case "meetings.consent_started":
      return "Consent request opened. Family decides whether to allow.";
    case "meetings.safeguards_presented":
      return "Procedural Safeguards presented to family per IDEA §300.504. Awaiting acknowledgement.";
    case "meetings.safeguards_acknowledged":
      return "Family acknowledged receipt of the Procedural Safeguards notice.";
    case "meetings.participant_invited":
      return count > 1
        ? `Invited ${String(count)} team members to the meeting.`
        : "Invited a team member to the meeting.";
    case "meetings.case_managership_added":
      return "Case manager assigned.";
    case "meetings.teacher_assignment_added":
      return "Teacher linked to this student's IEP team.";
    case "meetings.student_persona_linked":
      return `Student self-advocacy persona linked to ${ctx.studentFirstName}.`;
    case "meetings.student_added":
      return `${ctx.studentFirstName} added to the system.`;
    default:
      return plural !== ""
        ? `${humanizeAuditVerb(action)} ${plural}.`
        : `${humanizeAuditVerb(action)}.`;
  }
}

/* ── small helpers ───────────────────────────────────────────── */

function humanizeAuditVerb(action: string): string {
  // camelCase → "Camel case"
  const last = action.split(".").pop() ?? action;
  const spaced = last
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function humanizeKind(kind: string): string {
  // "case_manager" → "case manager"
  return kind.replace(/_/g, " ");
}

function joinFamily(names: readonly string[]): string {
  if (names.length === 0) return "the family";
  if (names.length === 1) return names[0] ?? "the family";
  if (names.length === 2) return `${names[0] ?? ""} and ${names[1] ?? ""}`;
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1] ?? ""}`;
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  // "Tue, May 26 · 2:30 PM"
  const datePart = d.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const timePart = d.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${datePart} · ${timePart}`;
}
