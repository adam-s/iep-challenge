/**
 * feedPush.ts — meetings plugin's push integration with the
 * feed plugin (M2).
 *
 * The meetings plugin owns the source-of-truth for meeting
 * state. The feed plugin owns the unified Post store every
 * downstream surface reads from. This file is the
 * translation layer: any time a meeting is created, advanced,
 * or finalized, we publish (upsert) a corresponding set of
 * FeedPosts into the feed plugin.
 *
 * Source-plugin id: `plugin-meetings`. Source IDs are
 * derived stably from existing meeting/decision/audit ids so
 * re-publish is idempotent:
 *
 *   ${meetingId}:proposed   → milestone post
 *   ${meetingId}:notice     → notice post
 *   ${meetingId}:held       → meeting-convened post
 *   ${meetingId}:finalized  → finalized post
 *   dec:${decisionId}       → decision post
 *   consent:${consentId}    → consent post
 *   audit:${groupKey}       → grouped audit post
 *
 * Mirrors `calendarPush.ts` exactly in structure; the only
 * difference is the API contract (feed publishes posts, not
 * events).
 *
 * ENCAPSULATION RULE: the feed plugin does NOT know what
 * "meeting.proposed" or "pwn.drafted" means. The kind tokens
 * we mint here are part of the MEETINGS plugin's domain
 * vocabulary; the feed plugin treats them as opaque strings.
 */
import type {
  FeedApi,
  PublishPostInput,
} from "@plugin/plugin-feed/apiRefs";
import type {
  MeetingsApi,
  MeetingSummary,
  MeetingDecision,
  MeetingAuditEntry,
  MeetingConsentEntry,
} from "./apiRefs.js";
import type { MeetingsStore } from "./store.js";

export const MEETINGS_FEED_SOURCE = "plugin-meetings";

/* ─── Kind vocabulary owned by the meetings plugin ─────────── */

export const KIND_MEETING_PROPOSED = "meeting.proposed";
export const KIND_MEETING_NOTICE_SENT = "meeting.notice-sent";
export const KIND_MEETING_HELD = "meeting.convened";
export const KIND_MEETING_FINALIZED = "meeting.finalized";
export const KIND_DECISION = "meeting.decision";
export const KIND_CONSENT = "meeting.consent";
export const KIND_AUDIT = "meeting.audit";

/**
 * Lookup table for downstream feed-rendering consumers
 * (StudentDetailPage, HomePage, /feed, /meetings/:id/audit).
 * Maps each kind token the meetings plugin publishes into
 * a presentation pair: an uppercase chip label + a visual
 * tone the ActivityCard primitive interprets.
 *
 * The feed plugin itself never sees this map — it deals in
 * opaque kind strings. Only the meetings plugin defines
 * what `meeting.notice-sent` should look like.
 */
export const MEETINGS_KIND_PRESENTATION: Readonly<
  Record<
    string,
    {
      readonly label: string;
      readonly tone:
        | "neutral"
        | "accent"
        | "success"
        | "warn"
        | "danger"
        | "info";
    }
  >
> = {
  [KIND_MEETING_PROPOSED]: { label: "MEETING", tone: "accent" },
  [KIND_MEETING_NOTICE_SENT]: { label: "NOTICE", tone: "info" },
  [KIND_MEETING_HELD]: { label: "MEETING", tone: "accent" },
  [KIND_MEETING_FINALIZED]: { label: "FINALIZED", tone: "success" },
  [KIND_DECISION]: { label: "DECISION", tone: "accent" },
  [KIND_CONSENT]: { label: "CONSENT", tone: "success" },
  [KIND_AUDIT]: { label: "ACTIVITY", tone: "neutral" },
};

/* ─── Context the push code needs to shape bodies ──────────── */

export interface FeedPushContext {
  /** personId → displayName. */
  readonly peopleIndex: Map<string, string>;
  /** personId → persona kind. */
  readonly peopleKindIndex: Map<string, string>;
  /** Used in body sentences. */
  readonly studentFirstName: string;
  /** Display names of family members linked to the student. */
  readonly familyNames: readonly string[];
  /** Display name of the assigned case manager. */
  readonly caseManagerName?: string;
}

/* ─── Audit grouping ───────────────────────────────────────── */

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
  // M-series polish: roster-shaping actions belong on the
  // meeting overview page, not the cross-student activity
  // stream. They're high-volume + low-signal; the convened-
  // post body already says "Attendance was recorded and
  // decisions captured during convene."
  "meetings.participant_invited",
  "meetings.attendance_recorded",
  "meetings.factor_considered",
]);

interface AuditGroup {
  readonly action: string;
  readonly actorPersonId: string | null;
  readonly firstAt: string;
  readonly lastAt: string;
  readonly count: number;
}

const GROUP_WINDOW_MS = 5 * 60 * 1000;

function filterAuditNoise(
  audits: readonly MeetingAuditEntry[],
): readonly MeetingAuditEntry[] {
  return audits.filter((a) => !MILESTONE_REDUNDANT_ACTIONS.has(a.action));
}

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

/* ─── Sentence shaping ─────────────────────────────────────── */

function joinFamily(names: readonly string[]): string {
  if (names.length === 0) return "the family";
  if (names.length === 1) return names[0] ?? "the family";
  if (names.length === 2) return `${names[0] ?? ""} and ${names[1] ?? ""}`;
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1] ?? ""}`;
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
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

function humanizeAuditVerb(action: string): string {
  const last = action.split(".").pop() ?? action;
  const spaced = last
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function auditBodyFor(
  action: string,
  count: number,
  ctx: FeedPushContext,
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

/* ─── PublishPostInput builders ────────────────────────────── */

function meetingProposedPost(
  m: MeetingSummary,
  ctx: FeedPushContext,
): PublishPostInput {
  const organizer = ctx.caseManagerName ?? "Casework system";
  const whenPhrase =
    m.scheduledAt !== null
      ? `for ${formatDateTime(m.scheduledAt)}`
      : "(scheduling pending)";
  const input: PublishPostInput = {
    sourcePlugin: MEETINGS_FEED_SOURCE,
    sourceId: `${m.id}:proposed`,
    studentId: m.studentId,
    kind: KIND_MEETING_PROPOSED,
    authorPersonId: null,
    authorLabel: organizer,
    summary: `IEP meeting proposed ${whenPhrase}`,
    body: `${organizer} scheduled an IEP meeting${
      ctx.familyNames.length > 0
        ? ` with ${joinFamily(ctx.familyNames)}`
        : ""
    }. Notice of meeting will go to the family for acknowledgement before the team convenes.`,
    tags: ["meeting"],
    tone: "accent",
    publishedAt: m.createdAt,
    drillRoute: `/meetings/${m.id}`,
  };
  return input;
}

function noticeSentPost(
  m: MeetingSummary,
  ctx: FeedPushContext,
): PublishPostInput {
  if (m.noticeSentAt === null) {
    throw new Error("noticeSentPost called with null noticeSentAt");
  }
  const familyPhrase =
    ctx.familyNames.length > 0 ? joinFamily(ctx.familyNames) : "the family";
  return {
    sourcePlugin: MEETINGS_FEED_SOURCE,
    sourceId: `${m.id}:notice`,
    studentId: m.studentId,
    kind: KIND_MEETING_NOTICE_SENT,
    authorPersonId: null,
    authorLabel: "Casework system",
    summary: "Notice of meeting sent",
    body: `Notice of meeting sent to ${familyPhrase} per IDEA §300.322. Family has 5 days to acknowledge before the team may convene.`,
    tags: ["notice"],
    citations: ["IDEA §300.322"],
    tone: "accent",
    publishedAt: m.noticeSentAt,
    drillRoute: `/meetings/${m.id}/compliance`,
  };
}

function meetingHeldPost(
  m: MeetingSummary,
  ctx: FeedPushContext,
): PublishPostInput {
  if (m.heldAt === null) {
    throw new Error("meetingHeldPost called with null heldAt");
  }
  const organizer = ctx.caseManagerName ?? "Casework system";
  return {
    sourcePlugin: MEETINGS_FEED_SOURCE,
    sourceId: `${m.id}:held`,
    studentId: m.studentId,
    kind: KIND_MEETING_HELD,
    authorPersonId: null,
    authorLabel: organizer,
    summary: "Meeting convened",
    body: `The team met to discuss ${ctx.studentFirstName}'s IEP. Attendance was recorded and decisions captured during convene.`,
    tags: ["meeting"],
    tone: "success",
    publishedAt: m.heldAt,
    drillRoute: `/meetings/${m.id}`,
  };
}

function meetingFinalizedPost(
  m: MeetingSummary,
  ctx: FeedPushContext,
): PublishPostInput {
  if (m.finalizedAt === null) {
    throw new Error("meetingFinalizedPost called with null finalizedAt");
  }
  return {
    sourcePlugin: MEETINGS_FEED_SOURCE,
    sourceId: `${m.id}:finalized`,
    studentId: m.studentId,
    kind: KIND_MEETING_FINALIZED,
    authorPersonId: null,
    authorLabel: "Compliance system",
    summary: "Meeting finalized — IEP active",
    body: `Required signatures collected. Prior Written Notice drafted automatically. The IEP from this meeting is now the active record for ${ctx.studentFirstName}.`,
    tags: ["meeting", "finalized"],
    tone: "success",
    publishedAt: m.finalizedAt,
    drillRoute: `/meetings/${m.id}`,
  };
}

function decisionPost(
  d: MeetingDecision,
  studentId: string,
  _ctx: FeedPushContext,
): PublishPostInput {
  const summary =
    d.topic !== null
      ? `Decision recorded — ${d.topic}`
      : "Decision recorded";
  return {
    sourcePlugin: MEETINGS_FEED_SOURCE,
    sourceId: `dec:${d.id}`,
    studentId,
    kind: KIND_DECISION,
    authorPersonId: d.authorPersonId,
    summary,
    body: d.body,
    tags: ["decision"],
    tone: "neutral",
    publishedAt: d.createdAt,
    drillRoute: `/meetings/${d.meetingId}/conversation`,
  };
}

function consentPost(
  c: MeetingConsentEntry,
  ctx: FeedPushContext,
): PublishPostInput {
  const familyAuthorId =
    ctx.familyNames.length > 0
      ? // Look up the first family member's personId via the
        // peopleIndex inverse. We don't have a direct map back
        // from names → ids, so we can't reliably attribute to a
        // specific person; use authorLabel instead.
        null
      : null;
  const familyAuthor =
    ctx.familyNames.length > 0 ? ctx.familyNames[0] ?? "Family" : "Family";
  const typeLabel =
    c.type === "initial_evaluation"
      ? "the initial evaluation"
      : "initial services";
  return {
    sourcePlugin: MEETINGS_FEED_SOURCE,
    sourceId: `consent:${c.id}`,
    studentId: c.studentId,
    kind: KIND_CONSENT,
    authorPersonId: familyAuthorId,
    authorLabel: familyAuthor,
    summary: `Consent granted — ${
      c.type === "initial_evaluation" ? "initial evaluation" : "initial services"
    }`,
    body: `Family consented in writing to ${typeLabel} for ${ctx.studentFirstName}. Recorded per IDEA §300.300.`,
    tags: ["consent"],
    citations: ["IDEA §300.300"],
    tone: "success",
    publishedAt: c.createdAt,
    ...(c.meetingId !== null
      ? { drillRoute: `/meetings/${c.meetingId}/compliance` }
      : {}),
  };
}

function auditGroupPost(
  g: AuditGroup,
  meetingId: string,
  studentId: string,
  ctx: FeedPushContext,
): PublishPostInput {
  const verb = humanizeAuditVerb(g.action);
  const summary = g.count > 1 ? `${verb} (${String(g.count)}×)` : verb;
  return {
    sourcePlugin: MEETINGS_FEED_SOURCE,
    sourceId: `audit:${g.action}:${g.firstAt}:${g.actorPersonId ?? "system"}`,
    studentId,
    kind: KIND_AUDIT,
    authorPersonId: g.actorPersonId,
    ...(g.actorPersonId === null
      ? { authorLabel: "Compliance system" }
      : {}),
    summary,
    body: auditBodyFor(g.action, g.count, ctx),
    tags: ["audit"],
    tone: "neutral",
    publishedAt: g.lastAt,
    drillRoute: `/meetings/${meetingId}/audit`,
  };
}

/* ─── Top-level publish entry points ───────────────────────── */

export interface PublishMeetingDeps {
  readonly feed: FeedApi;
  readonly api: MeetingsApi;
  readonly store: MeetingsStore;
  readonly peopleIndex: Map<string, string>;
  readonly peopleKindIndex: Map<string, string>;
}

/**
 * Publish every meeting in the store as a set of FeedPosts.
 * Called on activation + after any seed reset so the feed
 * starts in sync with the meetings store.
 *
 * Returns counts for logging.
 */
export function publishAllMeetingPosts(
  deps: PublishMeetingDeps,
): { published: number; skipped: number } {
  const { feed, api, store, peopleIndex, peopleKindIndex } = deps;
  // Wipe meetings-owned posts first so deleted/reseeded
  // meetings don't leave stale feed rows.
  feed.resetSourcePlugin(MEETINGS_FEED_SOURCE);
  let published = 0;
  let skipped = 0;
  const meetingRows: MeetingSummary[] = [];
  for (const id of api.listMeetingIds()) {
    const m = api.getMeeting(id);
    if (m !== undefined) meetingRows.push(m);
  }

  // Group meetings by student so we can derive familyNames + cm
  // for each student once.
  const meetingsByStudent = new Map<string, MeetingSummary[]>();
  for (const m of meetingRows) {
    const list = meetingsByStudent.get(m.studentId) ?? [];
    list.push(m);
    meetingsByStudent.set(m.studentId, list);
  }

  for (const [studentId, meetings] of meetingsByStudent.entries()) {
    const studentSummaries = api.listStudents();
    const studentSummary = studentSummaries.find((s) => s.id === studentId);
    if (studentSummary === undefined) {
      skipped += meetings.length;
      continue;
    }
    const studentFirstName = studentSummary.firstName;
    const familyNames = studentSummary.guardianPersonIds
      .map((id) => peopleIndex.get(id))
      .filter((n): n is string => n !== undefined);
    const cm = api.listCaseManagersForStudent(studentId)[0];
    const caseManagerName =
      cm !== undefined ? peopleIndex.get(cm.personId) : undefined;
    const ctx: FeedPushContext = {
      peopleIndex,
      peopleKindIndex,
      studentFirstName,
      familyNames,
      ...(caseManagerName !== undefined ? { caseManagerName } : {}),
    };

    for (const m of meetings) {
      if (m.createdAt !== null) {
        feed.publishPost(meetingProposedPost(m, ctx));
        published++;
      }
      if (m.noticeSentAt !== null) {
        feed.publishPost(noticeSentPost(m, ctx));
        published++;
      }
      if (m.heldAt !== null) {
        feed.publishPost(meetingHeldPost(m, ctx));
        published++;
      }
      if (m.finalizedAt !== null) {
        feed.publishPost(meetingFinalizedPost(m, ctx));
        published++;
      }
      for (const d of api.listDecisions(m.id)) {
        feed.publishPost(decisionPost(d, studentId, ctx));
        published++;
      }
      const audits = api.listAuditForMeeting(m.id);
      const significant = filterAuditNoise(audits);
      const grouped = groupAudits(significant);
      for (const g of grouped) {
        feed.publishPost(auditGroupPost(g, m.id, studentId, ctx));
        published++;
      }
    }

    // Consent posts are student-scoped, not per-meeting.
    for (const c of api.listConsentsForStudent(studentId)) {
      feed.publishPost(consentPost(c, ctx));
      published++;
    }

    // Reference store directly to avoid the unused-import lint
    // (the store reads above could use api equivalents instead;
    // we keep the dep available for future per-event publishers
    // that may need lower-level store access).
    void store;
  }
  return { published, skipped };
}
