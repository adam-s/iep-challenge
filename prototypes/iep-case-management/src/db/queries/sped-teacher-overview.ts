import type { DecisionRailStatus } from "@/components/primitives";
import type { ActingPersona } from "@/types/graph";
import { listGoalFreshness, type GoalFreshnessRow } from "@/db/queries/goal-freshness";
import { getTodayBrief } from "@/db/queries/today";
import { listNewImplementerAssignments } from "@/db/queries/new-implementer-assignments";

export type SpedActionKind =
  | "goal_evidence_overdue"
  | "support_due"
  | "ard_invite"
  | "new_assignment"
  | "goal_evidence_warning";

export interface SpedActionRow {
  id: string;
  kind: SpedActionKind;
  decision: string;
  student: string;
  studentId: string;
  context: string;
  clock: string;
  reason: string;
  status: DecisionRailStatus;
  action: { label: string; href: string };
  /** Goal-evidence rows carry the goal id for deep-linking; the overview
   *  intentionally does not embed the trend strip or capture form here —
   *  those live on the focus page. */
  goalId?: string;
  /** Support-due rows carry support + lesson ids for deep-linking to the
   *  focus page; the inline "Mark delivered" affordance also lives there. */
  supportId?: string;
  lessonId?: string;
}

export interface SpedWatchRow {
  studentId: string;
  studentName: string;
  detail: string;
  status: DecisionRailStatus;
  href: string;
}

export interface SpedOverviewSummary {
  headline: string;
  pendingActionCount: number;
  goalsCurrentCount: number;
  supportsDueToday: number;
  newAssignmentCount: number;
  pendingArdInvitationCount: number;
  lastUpdated: Date;
}

export interface SpedOverviewData {
  summary: SpedOverviewSummary;
  actions: SpedActionRow[];
  watch: SpedWatchRow[];
}

export async function getSpedTeacherOverview(
  tenantId: string,
  persona: ActingPersona,
  now: Date,
): Promise<SpedOverviewData> {
  const [freshness, brief, newAssignments] = await Promise.all([
    listGoalFreshness(tenantId, persona),
    getTodayBrief({ tenantId, persona, asOf: now }),
    listNewImplementerAssignments(tenantId, persona.personId),
  ]);

  const overdueGoals = freshness.filter((g) => g.band === "overdue");
  const warningGoals = freshness.filter((g) => g.band === "warning");
  const okGoals = freshness.filter((g) => g.band === "ok");

  // Walk lessons to find (student, support) pairs not yet delivered today.
  const deliveryKey = (studentId: string, supportId: string) =>
    `${studentId}:${supportId}`;
  const deliveredKeys = new Set<string>();
  for (const lesson of brief.lessons) {
    for (const s of lesson.students) {
      for (const r of s.recentDeliveries) {
        deliveredKeys.add(deliveryKey(s.studentId, r.supportId));
      }
    }
  }

  type PendingSupport = {
    studentId: string;
    studentName: string;
    supportId: string;
    supportDescription: string;
    lessonId: string;
    lessonTitle: string;
    scheduledAt: string;
  };
  const pendingSupports: PendingSupport[] = [];
  for (const lesson of brief.lessons) {
    for (const s of lesson.students) {
      for (const m of s.matches) {
        if (deliveredKeys.has(deliveryKey(s.studentId, m.support.id))) continue;
        pendingSupports.push({
          studentId: s.studentId,
          studentName: s.studentName,
          supportId: m.support.id,
          supportDescription: m.support.description,
          lessonId: lesson.lessonId,
          lessonTitle: lesson.title,
          scheduledAt: lesson.scheduledAt,
        });
      }
    }
  }

  const actions: SpedActionRow[] = [];

  // 1. Overdue goal evidence — past the cadence window.
  for (const g of overdueGoals) {
    const name = g.studentPreferredName ?? g.studentName;
    const days = g.daysSinceLastCapture;
    actions.push({
      id: `evidence-${g.goalId}`,
      kind: "goal_evidence_overdue",
      decision: `Capture evidence for ${possessive(name)} ${prettyDomain(g.domain)} goal`,
      student: name,
      studentId: g.studentId,
      context: g.statement,
      clock:
        days == null
          ? "No data on record"
          : `${days}d since last capture`,
      reason: "No recent progress evidence for 21+ days",
      status: "overdue",
      action: {
        label: "Open goal",
        href: `/students/${g.studentId}?teacherFocus=goalEvidence&goalId=${g.goalId}`,
      },
      goalId: g.goalId,
    });
  }

  // 2. Lesson supports due — class-bell pressure within the school day.
  for (const p of pendingSupports) {
    actions.push({
      id: `support-${p.studentId}-${p.supportId}`,
      kind: "support_due",
      decision: `Deliver ${truncate(p.supportDescription, 60)} for ${p.studentName}`,
      student: p.studentName,
      studentId: p.studentId,
      context: p.lessonTitle,
      clock: formatTime(p.scheduledAt),
      reason: "Scheduled lesson support not yet logged today",
      status: "warning",
      action: {
        label: "Open",
        href: `/students/${p.studentId}?teacherFocus=supportDelivery&supportId=${p.supportId}&lessonId=${p.lessonId}`,
      },
      supportId: p.supportId,
      lessonId: p.lessonId,
    });
  }

  // 3. ARD invites — RSVP before the scheduled meeting.
  for (const inv of brief.pendingArdInvitations) {
    const scheduled = inv.scheduledAt ? new Date(inv.scheduledAt) : null;
    const isPast = scheduled != null && scheduled < now;
    actions.push({
      id: `ard-invite-${inv.meetingId}`,
      kind: "ard_invite",
      decision: `RSVP to ARD with ${inv.studentName}`,
      student: inv.studentName,
      studentId: "",
      context: prettyArdSubtype(inv.subtype),
      clock: scheduled
        ? `${isPast ? "Was " : ""}${scheduled.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}`
        : "No date yet",
      reason: "Implementer attendance is part of the ARD record",
      status: isPast ? "overdue" : "info",
      action: {
        label: "Open invitation",
        href: `/ards/${inv.meetingId}/invitations`,
      },
    });
  }

  // 4. New IEP assignments — review-only, no deadline-now but should be acked.
  for (const a of newAssignments) {
    const slice = a.roleAssignmentSlice;
    const supportCount = slice?.supports.length ?? 0;
    const serviceCount = slice?.services.length ?? 0;
    const parts: string[] = [];
    if (supportCount) {
      parts.push(`${supportCount} support${supportCount === 1 ? "" : "s"}`);
    }
    if (serviceCount) {
      parts.push(`${serviceCount} service line${serviceCount === 1 ? "" : "s"}`);
    }
    actions.push({
      id: `assignment-${a.noticeId}`,
      kind: "new_assignment",
      decision: `Review new IEP assignment for ${a.studentName}`,
      student: a.studentName,
      studentId: a.studentId,
      context: parts.join(" · ") || "Review supports",
      clock: a.effectiveAt
        ? `Effective ${a.effectiveAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
        : "Pending",
      reason: "Acknowledge so the case manager knows you've seen it",
      status: "info",
      action: {
        label: "Review",
        href: `/students/${a.studentId}?teacherFocus=newAssignment&iepVersionId=${a.iepVersionId}`,
      },
    });
  }

  // 5. Warning-band evidence — 7–21 days stale.
  for (const g of warningGoals) {
    const name = g.studentPreferredName ?? g.studentName;
    actions.push({
      id: `evidence-warn-${g.goalId}`,
      kind: "goal_evidence_warning",
      decision: `Capture evidence for ${possessive(name)} ${prettyDomain(g.domain)} goal`,
      student: name,
      studentId: g.studentId,
      context: g.statement,
      clock:
        g.daysSinceLastCapture == null
          ? "No data on record"
          : `${g.daysSinceLastCapture}d since last capture`,
      reason: "Trending stale — capture before it goes overdue",
      status: "warning",
      action: {
        label: "Open goal",
        href: `/students/${g.studentId}?teacherFocus=goalEvidence&goalId=${g.goalId}`,
      },
      goalId: g.goalId,
    });
  }

  // Watch list — students with ≥2 overdue/warning goals.
  const goalsByStudent = new Map<string, GoalFreshnessRow[]>();
  for (const g of [...overdueGoals, ...warningGoals]) {
    const list = goalsByStudent.get(g.studentId) ?? [];
    list.push(g);
    goalsByStudent.set(g.studentId, list);
  }
  const watch: SpedWatchRow[] = [];
  for (const [studentId, gs] of goalsByStudent) {
    if (gs.length < 2) continue;
    const name = gs[0].studentPreferredName ?? gs[0].studentName;
    const worstDays = Math.max(
      ...gs.map((g) => g.daysSinceLastCapture ?? 0),
    );
    const overdueCount = gs.filter((g) => g.band === "overdue").length;
    watch.push({
      studentId,
      studentName: name,
      detail: `${gs.length} goals stale${
        worstDays > 0 ? ` · oldest ${worstDays}d` : ""
      }`,
      status: overdueCount > 0 ? "overdue" : "warning",
      href: `/students/${studentId}`,
    });
  }
  watch.sort((a, b) => statusRank(a.status) - statusRank(b.status));

  return {
    summary: {
      headline: headlineFor({
        pendingSupports: pendingSupports.length,
        overdueGoals: overdueGoals.length,
        warningGoals: warningGoals.length,
        newAssignments: newAssignments.length,
        pendingInvites: brief.pendingArdInvitations.length,
      }),
      pendingActionCount: actions.length,
      goalsCurrentCount: okGoals.length,
      supportsDueToday: pendingSupports.length,
      newAssignmentCount: newAssignments.length,
      pendingArdInvitationCount: brief.pendingArdInvitations.length,
      lastUpdated: now,
    },
    actions,
    watch,
  };
}

function headlineFor(counts: {
  pendingSupports: number;
  overdueGoals: number;
  warningGoals: number;
  newAssignments: number;
  pendingInvites: number;
}): string {
  if (counts.overdueGoals > 0) {
    return counts.overdueGoals === 1
      ? "1 goal needs evidence today."
      : `${counts.overdueGoals} goals need evidence today.`;
  }
  if (counts.pendingSupports > 0) {
    return counts.pendingSupports === 1
      ? "1 support to deliver today."
      : `${counts.pendingSupports} supports to deliver today.`;
  }
  if (counts.pendingInvites > 0) {
    return counts.pendingInvites === 1
      ? "1 ARD invitation needs your response."
      : `${counts.pendingInvites} ARD invitations need your response.`;
  }
  if (counts.newAssignments > 0) {
    return counts.newAssignments === 1
      ? "Review 1 new IEP assignment."
      : `Review ${counts.newAssignments} new IEP assignments.`;
  }
  if (counts.warningGoals > 0) {
    return counts.warningGoals === 1
      ? "1 goal is trending stale."
      : `${counts.warningGoals} goals are trending stale.`;
  }
  return "No instructional actions pending.";
}

function statusRank(s: DecisionRailStatus): number {
  switch (s) {
    case "overdue":
      return 0;
    case "warning":
      return 1;
    case "info":
      return 2;
    case "ok":
      return 3;
  }
}

function truncate(s: string, max: number): string {
  const t = s.trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}

function possessive(name: string): string {
  return name.endsWith("s") ? `${name}'` : `${name}'s`;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

const DOMAIN_LABEL: Record<string, string> = {
  reading: "reading",
  mathematics: "math",
  written_expression: "writing",
  speech_language: "speech",
  occupational_therapy: "OT",
  physical_therapy: "PT",
  social_emotional: "social-emotional",
  behavior: "behavior",
  functional: "functional",
  transition: "transition",
};

function prettyDomain(d: string): string {
  return DOMAIN_LABEL[d] ?? d.replace(/_/g, " ");
}

function prettyArdSubtype(s: string): string {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
