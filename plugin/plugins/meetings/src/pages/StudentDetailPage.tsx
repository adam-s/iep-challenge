import type { ReactNode } from "react";
import { identityApiRef } from "@plugin/core";
import { notFound } from "@plugin/runtime";
import {
  DetailWorkspace,
  EmptyState,
  Link,
  type PageRenderContext,
} from "@plugin/ui";
import { directoryApiRef } from "@plugin/plugin-directory/apiRefs";
import { feedApiRef, type FeedPost as StoredFeedPost } from "@plugin/plugin-feed/apiRefs";
import { meetingsApiRef } from "../apiRefs.js";
import { getMeetingsStore } from "../store.js";
import {
  IepCaseView,
  type CaseData,
  type FeedPost,
  type MilestoneEntry,
  type StageId,
} from "../components/IepCaseView.js";
import {
  MeetingStateTimeline,
  type TimelineNode,
} from "../components/MeetingStateTimeline.js";
import { buildMeetingStateTree } from "../components/buildMeetingStateTree.js";
import { buildFeedPosts } from "../components/feedHumanizer.js";

/* ──────────────────────────────────────────────────────────────
 * M2: FeedPost (feed plugin store shape) → IepCaseView
 * FeedPost shape adapter. The UI components downstream
 * (IepCaseView → FeedTabBody → ActivityCard) consume the
 * IepCaseView FeedPost shape with author display strings
 * and BADGE-case kind labels. The feed-plugin's FeedPost carries
 * authorPersonId + free-form kind tokens. This adapter
 * resolves IDs to display names + maps kind tokens to
 * uppercase BADGE labels.
 *
 * Kind→badge mapping is a closed set defined here in the
 * MEETINGS plugin (since these are meetings-domain kind
 * tokens). The feed plugin is unaware of this mapping.
 * Unknown kinds default to "ACTIVITY" — graceful fallback.
 * ──────────────────────────────────────────────────────────── */
const KIND_TO_BADGE: Record<string, string> = {
  "meeting.proposed": "MEETING",
  "meeting.notice-sent": "NOTICE",
  "meeting.convened": "MEETING",
  "meeting.finalized": "FINALIZED",
  "meeting.decision": "DECISION",
  "meeting.consent": "CONSENT",
  "meeting.audit": "ACTIVITY",
};

function adaptStoredPost(
  p: StoredFeedPost,
  peopleIndex: Map<string, string>,
  peopleKindIndex: Map<string, string>,
): FeedPost {
  const authorName =
    p.authorPersonId !== null
      ? (peopleIndex.get(p.authorPersonId) ?? p.authorPersonId)
      : (p.authorLabel ?? "System");
  const authorRole =
    p.authorPersonId !== null
      ? (peopleKindIndex.get(p.authorPersonId)?.replace(/_/g, " ") ??
          "automation")
      : "automation";
  return {
    id: p.id,
    at: p.publishedAt,
    authorName,
    authorRole,
    badge: KIND_TO_BADGE[p.kind] ?? "ACTIVITY",
    ...(p.summary !== undefined ? { summary: p.summary } : {}),
    body: p.body,
  };
}

/**
 * `/students/:studentId` — canonical Person-360 student record.
 *
 * Per the re-architecture verdict (A2/A3): this absorbs the old
 * `/admin/assignments?student=<id>` admin case page. The same page
 * serves every persona that can see this student — staff get the
 * full case-management surface (Quick Actions, Care Team assign
 * forms, Mark-stage-complete); family/student see the record
 * read-only with parent-shaped framing.
 *
 * Persona-gating ladder:
 *   1. Resolve persona + relationships to this student (case
 *      manager, teacher, family, self, admin/auditor universal).
 *   2. No relationship → "Not your student" empty state with
 *      Switch-persona link.
 *   3. Has relationship → render IepCaseView with persona-aware
 *      flags: canManageCase (staff only) + isFamily.
 *
 * The journey-timeline view that lived here pre-rebuild is folded
 * into IepCaseView's activity feed (the same decisions/audits/
 * consents now render as Feed posts).
 */

function computeStage(props: {
  hasCaseManager: boolean;
  hasTeacher: boolean;
  meetingCount: number;
  finalizedCount: number;
  hasMeetingInProgress: boolean;
}): StageId {
  if (!props.hasCaseManager) return "referral";
  if (!props.hasTeacher) return "eval_consent";
  if (props.meetingCount === 0) return "evaluation";
  if (props.finalizedCount === 0) {
    // UX3: distinguish "meeting in progress" from generic
    // drafting. A student with a meeting proposed / notice
    // pending / in_meeting is mid-meeting; without one, they're
    // pre-meeting (drafting / case prep).
    return props.hasMeetingInProgress ? "meeting" : "drafting";
  }
  return "active";
}

const STAFF_KINDS: ReadonlySet<string> = new Set([
  "administrator",
  "case_manager",
  "special_ed_teacher",
]);

/**
 * Walk the state-tree and collect every active leaf node into a
 * MilestoneEntry. This is the single source of truth the right-rail
 * "What's next" widget reads — it deliberately does NOT invent new
 * deadlines; it surfaces exactly what the inline timeline shows.
 *
 * Extracts a deadline phrase from the detail string when the row
 * carries one (PWN window: "5 of 5 days remaining"; safeguards
 * annual: "In 12 days"). When none is parseable, the milestone
 * still lists the actor — the chart is honest about *who*, even
 * when the precise *when* isn't tracked.
 */
function deriveMilestones(
  nodes: readonly TimelineNode[],
): readonly MilestoneEntry[] {
  const out: MilestoneEntry[] = [];
  const walk = (n: TimelineNode): void => {
    const isLeaf = n.children === undefined || n.children.length === 0;
    if (n.status === "active" && isLeaf && n.actor !== undefined) {
      const deadline = parseDeadline(n.detail);
      out.push({
        id: n.id,
        label: n.title,
        actor: n.actor,
        ...(deadline !== null ? { deadline } : {}),
      });
    }
    if (n.children !== undefined) {
      for (const c of n.children) walk(c);
    }
  };
  for (const n of nodes) walk(n);
  return out;
}

type Deadline = NonNullable<MilestoneEntry["deadline"]>;

function parseDeadline(detail: string | undefined): Deadline | null {
  if (detail === undefined) return null;
  // "X days remaining" / "X of Y days remaining"
  const remaining = /(\d+)\s*(?:of\s+\d+\s+)?days?\s+remaining/i.exec(detail);
  if (remaining !== null && remaining[1] !== undefined) {
    const n = Number(remaining[1]);
    return {
      text: `${String(n)} day${n === 1 ? "" : "s"} left`,
      tone: n <= 3 ? "warn" : "ok",
    };
  }
  // "In X days"
  const inDays = /\bIn\s+(\d+)\s+days?\b/i.exec(detail);
  if (inDays !== null && inDays[1] !== undefined) {
    const n = Number(inDays[1]);
    return {
      text: `in ${String(n)} day${n === 1 ? "" : "s"}`,
      tone: n <= 7 ? "warn" : "ok",
    };
  }
  // "window has lapsed"
  if (/lapsed/i.test(detail)) {
    return { text: "window lapsed", tone: "warn" };
  }
  return null;
}

export async function StudentDetailPage(
  ctx: PageRenderContext,
): Promise<ReactNode> {
  const studentId = ctx.params["studentId"];
  if (studentId === undefined) notFound();

  const identity = await ctx.getApi(identityApiRef);
  const directory = await ctx.getApi(directoryApiRef);
  const meetings = await ctx.getApi(meetingsApiRef);
  const store = getMeetingsStore();
  const persona = await identity.getActivePersona();

  const student = store.getStudent(studentId);
  if (student === undefined) notFound();

  // Relationship-based access: parents/teachers/cm see their own
  // students; admin/auditor see everyone.
  let allowed = false;
  if (persona !== undefined && persona !== null) {
    if (persona.kind === "administrator" || persona.kind === "auditor") {
      allowed = true;
    } else {
      const caseload = store.listStudentIdsCaseManagedBy(persona.id);
      if (caseload.includes(studentId)) allowed = true;
      const family = store.listStudentIdsParentedBy(persona.id);
      if (family.includes(studentId)) allowed = true;
      const taught = store.listStudentIdsTaughtBy(persona.id);
      if (taught.includes(studentId)) allowed = true;
      const ownStudentId = store.getStudentIdForStudentPersona(persona.id);
      if (ownStudentId === studentId) allowed = true;
    }
  }

  if (!allowed) {
    const fullName = `${student.firstName} ${student.lastName}`;
    return (
      <DetailWorkspace
        titleBar={{
          icon: "🚫",
          title: "Not your student",
          meta: <Link href="/students">← Students</Link>,
        }}
        innerTabs={{ tabs: [], activeId: "" }}
        center={
          <EmptyState
            title={`${fullName}'s record is not in your scope`}
            description="You don't have a case-management, family, teaching, or self-advocacy relationship to this student. Pick a persona that does to preview the view."
            action={<Link href="/admin/persona">Switch persona →</Link>}
          />
        }
      />
    );
  }

  // ── Build CaseData ────────────────────────────────────────────────
  // (Port of the AssignmentsPage fetcher, with persona-driven flags.)
  // Use the meetings API's StudentSummary (carries guardianPersonIds)
  // not the store's StoredStudent (doesn't).
  const allStudents = meetings.listStudents();
  const studentSummary =
    allStudents.find((s) => s.id === studentId) ?? null;
  if (studentSummary === null) notFound();
  const allPeople = directory.list();
  const personIndex = new Map(allPeople.map((p) => [p.id, p.displayName]));
  const personRoleIndex = new Map(
    allPeople.map((p) => [p.id, p.kind as string]),
  );

  const cm = meetings.listCaseManagersForStudent(student.id)[0];
  const teacher = meetings.listTeachersForStudent(student.id)[0];
  const studentPersonaLink =
    meetings.listStudentPersonaLinksForStudent(student.id)[0];
  const meetingIds = meetings.listForStudent(student.id);
  const meetingRows = meetingIds.flatMap((id) => {
    const m = meetings.getMeeting(id);
    return m === undefined ? [] : [m];
  });

  const stage = computeStage({
    hasCaseManager: cm !== undefined,
    hasTeacher: teacher !== undefined,
    meetingCount: meetingRows.length,
    finalizedCount: meetingRows.filter((m) => m.finalizedAt !== null).length,
    hasMeetingInProgress: meetingRows.some(
      (m) =>
        m.finalizedAt === null &&
        (m.state === "proposed" ||
          m.state === "notice_pending" ||
          m.state === "in_meeting" ||
          m.state === "reconciled" ||
          m.state === "adjourned_recording"),
    ),
  });

  // M2: Feed posts now come from the unified feed plugin's
  // listPosts API. The meetings plugin pushes posts at
  // activate() + per-domain-event via feedPush.ts; this
  // page just reads them back filtered to the current
  // student. The downstream UI primitive still expects the
  // FeedPost shape, so adaptStoredPost translates.
  //
  // Fallback: if the feed plugin isn't installed
  // (unusual but possible), fall back to the inline
  // buildFeedPosts call so the page still renders.
  let posts: readonly FeedPost[] = [];
  try {
    const feed = await ctx.getApi(feedApiRef);
    const storedPosts = feed.listPosts({
      personaId: persona !== null && persona !== undefined ? persona.id : "anonymous",
      personaKind: persona !== null && persona !== undefined ? persona.kind : "anonymous",
      studentId: student.id,
    });
    posts = storedPosts.map((p) =>
      adaptStoredPost(p, personIndex, personRoleIndex),
    );
  } catch {
    // Feed plugin not available; fall back to inline path.
    const cmPersonId = cm?.personId;
    const caseManagerName =
      cmPersonId !== undefined ? personIndex.get(cmPersonId) : undefined;
    const familyNames = studentSummary.guardianPersonIds
      .map((id) => personIndex.get(id))
      .filter((n): n is string => n !== undefined);
    const decisionsByMeeting = new Map(
      meetingRows.map(
        (m) => [m.id, meetings.listDecisions(m.id)] as const,
      ),
    );
    const auditsByMeeting = new Map(
      meetingRows.map(
        (m) => [m.id, meetings.listAuditForMeeting(m.id)] as const,
      ),
    );
    posts = buildFeedPosts({
      meetingRows,
      decisionsByMeeting,
      auditsByMeeting,
      consents: meetings.listConsentsForStudent(student.id),
      ctx: {
        peopleIndex: personIndex,
        peopleKindIndex: personRoleIndex,
        studentFirstName: student.firstName,
        familyNames,
        ...(caseManagerName !== undefined ? { caseManagerName } : {}),
      },
    });
  }

  // Open-cases tab strip (Salesforce-style multi-record browser).
  // Show up to 4 students the persona has access to as quick-switch
  // tabs. For staff, that's the first 4 of all students; for parents
  // it's their children.
  const accessibleStudents =
    persona?.kind === "administrator" || persona?.kind === "auditor"
      ? allStudents
      : persona !== undefined && persona !== null
        ? allStudents.filter((s) => {
            const cmAccess = store
              .listStudentIdsCaseManagedBy(persona.id)
              .includes(s.id);
            const familyAccess = store
              .listStudentIdsParentedBy(persona.id)
              .includes(s.id);
            const teachAccess = store
              .listStudentIdsTaughtBy(persona.id)
              .includes(s.id);
            return cmAccess || familyAccess || teachAccess;
          })
        : [];
  const openTabs = accessibleStudents.slice(0, 4).map((s) => ({
    id: s.id,
    label: `${s.firstName} ${s.lastName}`,
    href: `/students/${s.id}`,
    active: s.id === student.id,
  }));

  const canManageCase =
    persona?.kind !== undefined && STAFF_KINDS.has(persona.kind);
  const isFamily =
    persona !== null && persona !== undefined && persona.kind === "family";

  // ── State tree built up-front so it can drive BOTH the inline
  //    chart (centerTop) AND the right-rail "What's next" widget.
  //    Single derivation point keeps the two surfaces in sync.
  const sortedByCreatedDesc = [...meetingRows].sort((a, b) =>
    (b.createdAt ?? "").localeCompare(a.createdAt ?? ""),
  );
  const inFlight = sortedByCreatedDesc.find(
    (m) => m.finalizedAt === null,
  );
  const stateMeeting = inFlight ?? sortedByCreatedDesc[0];
  const stateNameOf = (id: string | null): string => {
    if (id === null) return "System";
    return personIndex.get(id) ?? id;
  };
  const viewerForTree: { kind: string; id: string } | null =
    persona !== null && persona !== undefined
      ? { kind: persona.kind, id: persona.id }
      : null;
  const stateNodes: readonly TimelineNode[] =
    stateMeeting !== undefined
      ? await buildMeetingStateTree(stateMeeting.id, {
          api: meetings,
          store,
          nameOf: stateNameOf,
          viewer: viewerForTree,
        })
      : [];
  const milestones = deriveMilestones(stateNodes);

  const data: CaseData = {
    student: {
      id: student.id,
      firstName: student.firstName,
      lastName: student.lastName,
      dateOfBirth: student.dateOfBirth,
      grade: student.grade,
      homeLanguage: student.homeLanguage,
    },
    stage,
    caseManager:
      cm !== undefined
        ? { id: cm.personId, name: personIndex.get(cm.personId) ?? cm.personId }
        : null,
    teacher:
      teacher !== undefined
        ? {
            id: teacher.personId,
            name: personIndex.get(teacher.personId) ?? teacher.personId,
          }
        : null,
    studentPersona:
      studentPersonaLink !== undefined
        ? {
            id: studentPersonaLink.personId,
            name:
              personIndex.get(studentPersonaLink.personId) ??
              studentPersonaLink.personId,
          }
        : null,
    guardians: studentSummary.guardianPersonIds.map((id) => ({
      id,
      name: personIndex.get(id) ?? id,
    })),
    posts,
    openTabs,
    activeTab: ctx.searchParams.get("tab") ?? "feed",
    meetingsCount: meetingRows.length,
    finalizedCount: meetingRows.filter((m) => m.finalizedAt !== null).length,
    assignmentCandidates: {
      caseManagers: allPeople
        .filter((p) => p.kind === "case_manager")
        .map((p) => ({ id: p.id, displayName: p.displayName, kind: p.kind })),
      teachers: allPeople
        .filter(
          (p) =>
            p.kind === "special_ed_teacher" || p.kind === "gen_ed_teacher",
        )
        .map((p) => ({ id: p.id, displayName: p.displayName, kind: p.kind })),
      studentPersonas: allPeople
        .filter((p) => p.kind === "student")
        .map((p) => ({ id: p.id, displayName: p.displayName, kind: p.kind })),
    },
    ...(persona?.id !== undefined ? { currentPersonaId: persona.id } : {}),
    canManageCase,
    isFamily,
    milestones,
  };

  // ── State-overview at the top of the center pane ─────────────────
  // stateNodes was built above (so it can drive `milestones` too).
  // The case-worker's "20 students/day" workflow: open a record,
  // scan the state chart in 5 seconds, know who's waiting on what,
  // close.
  const centerTop: ReactNode | undefined =
    stateMeeting !== undefined ? (
      <section
        data-student-state-overview
        className="flex flex-col gap-2"
      >
        <header className="flex items-baseline justify-between">
          <h2 className="text-label uppercase tracking-eyebrow font-semibold text-muted">
            State
            <span className="ml-2 text-subtle font-normal normal-case tracking-normal">
              {inFlight !== undefined
                ? "Current meeting"
                : "Most recent meeting"}
              {" · "}
              <Link
                href={`/meetings/${stateMeeting.id}/state`}
                className="text-accent"
              >
                full timeline →
              </Link>
            </span>
          </h2>
        </header>
        <MeetingStateTimeline nodes={stateNodes} />
      </section>
    ) : undefined;

  return <IepCaseView data={data} centerTop={centerTop} />;
}
