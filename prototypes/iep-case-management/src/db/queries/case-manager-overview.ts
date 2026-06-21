import type { DecisionRailStatus } from "@/components/primitives";
import type { ActingPersona } from "@/types/graph";
import {
  listOverdueIeps,
  listMissingNotices,
  type MissingNoticeRow,
} from "@/db/queries/compliance";
import { listReturnedPwnsForDrafter } from "@/db/queries/pwn-returns";
import { returnNotePreview } from "@/lib/pwn/returns";
import { listArds } from "@/db/queries/ards";
import { listTransitionTriggers } from "@/db/queries/transition-triggers";
import { listOpenRevisionFlagsForCaseManager } from "@/db/queries/revision-flags";
import { listTriennialTriggers } from "@/db/queries/triennial-triggers";
import { listStudents } from "@/db/queries/lists";

export type CaseManagerDecisionKind =
  | "returned_pwn"
  | "ard_this_week"
  | "annual_review"
  | "transition_17"
  | "revision_flag"
  | "missing_ack"
  | "triennial";

export interface CaseManagerDecisionRow {
  id: string;
  kind: CaseManagerDecisionKind;
  decision: string;
  student: string;
  campus: string;
  clock: string;
  reason: string;
  status: DecisionRailStatus;
  action: { label: string; href: string };
}

export interface CaseManagerRiskGroup {
  label: string;
  count: number;
  clock: string;
  href: string;
  actionLabel: string;
  status: DecisionRailStatus;
}

export interface CaseManagerOverviewSummary {
  headline: string;
  pendingDecisionCount: number;
  caseloadCount: number;
  onTrackCount: number;
  lastUpdated: Date;
}

export interface CaseManagerOverviewData {
  summary: CaseManagerOverviewSummary;
  decisions: CaseManagerDecisionRow[];
  risks: CaseManagerRiskGroup[];
}

export async function getCaseManagerOverview(
  tenantId: string,
  persona: ActingPersona,
  now: Date,
): Promise<CaseManagerOverviewData> {
  const [
    students,
    returnedPwns,
    overdueIeps,
    missingNotices,
    ards,
    transition,
    triennial,
    revisionFlags,
  ] = await Promise.all([
    listStudents(tenantId, persona),
    listReturnedPwnsForDrafter(tenantId, persona.personId),
    listOverdueIeps(tenantId, now),
    listMissingNotices(tenantId),
    listArds(tenantId, persona, now),
    listTransitionTriggers(tenantId, persona, now),
    listTriennialTriggers(tenantId, persona, now),
    listOpenRevisionFlagsForCaseManager(tenantId, persona.personId),
  ]);

  const visibleIds = new Set(students.map((s) => s.id));
  const campusByStudent = new Map(
    students.map((s) => [s.id, s.schoolName ?? "Campus"]),
  );
  const nameByStudent = new Map(
    students.map((s) => [s.id, s.preferredName ?? s.legalName]),
  );

  const decisions: CaseManagerDecisionRow[] = [];

  // 1. Returned PWNs — blocked drafts, CM must re-open. Highest priority.
  for (const r of returnedPwns) {
    const ageDays = daysBetween(new Date(r.latestReturn.at), now);
    decisions.push({
      id: `returned-pwn-${r.pwnId}`,
      kind: "returned_pwn",
      decision: `Re-open ${r.studentName}’s returned notice`,
      student: r.studentName,
      campus: campusByStudent.get(r.studentId) ?? "Campus",
      clock: ageDays === 0 ? "Returned today" : `Returned ${ageDays}d ago`,
      reason: `“${returnNotePreview(r.latestReturn.note)}”`,
      status: "overdue",
      action: { label: "Re-open draft", href: `/pwn/${r.pwnId}` },
    });
  }

  // 2. ARDs this week or overdue — scheduled time-bound.
  for (const a of ards) {
    if (a.band !== "this_week" && a.band !== "overdue") continue;
    const name = a.studentPreferredName ?? a.studentName;
    const clock =
      a.scheduledAt == null
        ? "Not yet scheduled"
        : a.band === "overdue"
          ? `${Math.abs(a.daysUntil ?? 0)}d overdue`
          : `${a.daysUntil}d · ${a.scheduledAt.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}`;
    decisions.push({
      id: `ard-${a.meetingId}`,
      kind: "ard_this_week",
      decision: `Prep ARD with ${name}`,
      student: name,
      campus: campusByStudent.get(a.studentId) ?? "Campus",
      clock,
      reason:
        a.scheduledAt == null
          ? "ARD on the calendar, no date yet"
          : "Confirm participants, notice, and agenda",
      status: a.band === "overdue" ? "overdue" : "warning",
      action: { label: "Open agenda", href: `/ards/${a.meetingId}` },
    });
  }

  // 3. Annual reviews overdue — draft a PWN.
  for (const o of overdueIeps) {
    if (!visibleIds.has(o.studentId)) continue;
    const name = nameByStudent.get(o.studentId) ?? o.studentName;
    decisions.push({
      id: `annual-${o.iepVersionId}`,
      kind: "annual_review",
      decision: `Draft annual review PWN for ${name}`,
      student: name,
      campus: campusByStudent.get(o.studentId) ?? "Campus",
      clock:
        o.daysOverdue === 0
          ? "Due today"
          : `${o.daysOverdue}d past annual review`,
      reason: "Annual review window closed; notice + meeting required",
      status: "overdue",
      action: {
        label: "Draft PWN",
        href: `/students/${o.studentId}?caseFocus=annualReview`,
      },
    });
  }

  // 4. Age-17 transfer-of-rights — legally time-bound, send-or-miss.
  for (const t of transition.age17) {
    decisions.push({
      id: `transition17-${t.studentId}`,
      kind: "transition_17",
      decision: `Send transfer-of-rights notice to ${t.preferredName ?? t.studentName}`,
      student: t.preferredName ?? t.studentName,
      campus: campusByStudent.get(t.studentId) ?? "Campus",
      clock: t.ageNow != null ? `Age ${t.ageNow}` : "Age 17+",
      reason: "§300.520 — notice due ≥ 1 year before 18th birthday",
      status: "overdue",
      action: {
        label: "Send notice",
        href: `/students/${t.studentId}/transition`,
      },
    });
  }

  // 5. Revision flags — implementer asked for goal repair.
  for (const f of revisionFlags) {
    const name = nameByStudent.get(f.studentId) ?? f.studentName;
    const ageDays = daysBetween(f.decidedAt, now);
    decisions.push({
      id: `revision-${f.decisionId}`,
      kind: "revision_flag",
      decision: `Repair flagged goal — ${name}`,
      student: name,
      campus: campusByStudent.get(f.studentId) ?? "Campus",
      clock: `${ageDays}d open`,
      reason: `${f.recorderName ?? "An implementer"}: ${truncate(f.narrative, 80)}`,
      status: "warning",
      action: {
        label: "Open goal",
        href: `/students/${f.studentId}?caseFocus=revisionFlag`,
      },
    });
  }

  // 6. Missing implementer acknowledgements — one decision row per student.
  const missingByStudent = groupMissingByStudent(missingNotices, visibleIds);
  for (const [studentId, count] of missingByStudent) {
    const name = nameByStudent.get(studentId) ?? "Student";
    decisions.push({
      id: `missing-ack-${studentId}`,
      kind: "missing_ack",
      decision: `Chase ${count} acknowledgement${count === 1 ? "" : "s"} for ${name}`,
      student: name,
      campus: campusByStudent.get(studentId) ?? "Campus",
      clock: `${count} pending`,
      reason: "Implementers must acknowledge before delivery starts",
      status: "warning",
      action: {
        label: "Open",
        href: `/students/${studentId}?caseFocus=missingAcknowledgement`,
      },
    });
  }

  // 7. Triennial reevaluations overdue — one decision row per student.
  for (const t of triennial.overdue) {
    const name = t.preferredName ?? t.studentName;
    decisions.push({
      id: `triennial-${t.studentId}`,
      kind: "triennial",
      decision: `Reauthorize triennial evaluation for ${name}`,
      student: name,
      campus: campusByStudent.get(t.studentId) ?? "Campus",
      clock: `${Math.abs(t.daysUntilDue)}d past 3-year mark`,
      reason: "OBL-005 — three-year reevaluation overdue",
      status: "overdue",
      action: { label: "Open evaluation", href: "/evaluations" },
    });
  }

  // Risk watch — monitoring buckets, not row-per-row decisions.
  const risks: CaseManagerRiskGroup[] = [];
  if (transition.age14.length > 0) {
    const first = transition.age14[0];
    risks.push({
      label: "Age-14 transition reviews",
      count: transition.age14.length,
      clock: `Starting with ${first.preferredName ?? first.studentName}`,
      href: `/students/${first.studentId}/transition`,
      actionLabel: "Open",
      status: "warning",
    });
  }
  if (transition.age16.length > 0) {
    const first = transition.age16[0];
    risks.push({
      label: "Age-16 postsecondary goals",
      count: transition.age16.length,
      clock: `Starting with ${first.preferredName ?? first.studentName}`,
      href: `/students/${first.studentId}/transition`,
      actionLabel: "Open",
      status: "warning",
    });
  }
  if (triennial.approaching.length > 0) {
    const first = triennial.approaching[0];
    risks.push({
      label: "Triennials approaching",
      count: triennial.approaching.length,
      clock: `Closest: ${first.preferredName ?? first.studentName} (${first.daysUntilDue}d)`,
      href: "/evaluations",
      actionLabel: "Open queue",
      status: "info",
    });
  }
  if (ards.some((a) => a.band === "next_week")) {
    const next = ards.filter((a) => a.band === "next_week");
    risks.push({
      label: "ARDs next week",
      count: next.length,
      clock: "Schedule final prep",
      href: `/ards/${next[0].meetingId}`,
      actionLabel: "Open next",
      status: "info",
    });
  }

  // Sort decisions by acuity, preserving inter-kind order otherwise (stable).
  decisions.sort((a, b) => statusRank(a.status) - statusRank(b.status));

  const onTrackCount = Math.max(
    0,
    students.length - new Set(decisions.map((d) => d.student)).size,
  );

  return {
    summary: {
      headline: headlineFor(decisions),
      pendingDecisionCount: decisions.length,
      caseloadCount: students.length,
      onTrackCount,
      lastUpdated: now,
    },
    decisions,
    risks,
  };
}

function groupMissingByStudent(
  notices: MissingNoticeRow[],
  visibleIds: Set<string>,
): Map<string, number> {
  const out = new Map<string, number>();
  for (const n of notices) {
    if (!visibleIds.has(n.studentId)) continue;
    out.set(n.studentId, (out.get(n.studentId) ?? 0) + 1);
  }
  return out;
}

function headlineFor(decisions: CaseManagerDecisionRow[]): string {
  if (decisions.length === 0) return "Panel is current.";
  const top = decisions[0];
  if (decisions.length === 1) return `${top.decision}.`;
  const overdue = decisions.filter((d) => d.status === "overdue").length;
  if (overdue > 0) {
    return overdue === 1
      ? `1 overdue decision — start with ${top.student}.`
      : `${overdue} overdue decisions — start with ${top.student}.`;
  }
  return `${decisions.length} decisions need you today.`;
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

function daysBetween(from: Date, to: Date): number {
  return Math.max(0, Math.floor((to.getTime() - from.getTime()) / 86_400_000));
}

function truncate(s: string, max: number): string {
  const t = s.trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}
