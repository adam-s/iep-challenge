import { and, desc, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  ardDecisions,
  graphEdges,
  iepVersions,
  ieps,
  implementationNotices,
  persons,
} from "@/db/schema";
import { findReturnedPwnForStudent } from "@/db/queries/pwn-returns";
import { returnNotePreview } from "@/lib/pwn/returns";

export type CaseFocusKind =
  | "returnedPwn"
  | "annualReview"
  | "missingAcknowledgement"
  | "revisionFlag";

export type CaseFocusStatus = "ok" | "warning" | "overdue" | "info";

export interface CaseFocusFact {
  label: string;
  value: string;
  status?: CaseFocusStatus;
}

export interface CaseFocusSummary {
  kind: CaseFocusKind;
  headline: string;
  detail: string;
  status: CaseFocusStatus;
  facts: CaseFocusFact[];
  action: {
    label: string;
    href: string;
  };
}

export async function getStudentCaseManagerFocus(
  tenantId: string,
  studentId: string,
  caseManagerPersonId: string,
  focus: CaseFocusKind,
  now: Date,
): Promise<CaseFocusSummary | null> {
  switch (focus) {
    case "returnedPwn":
      return getReturnedPwnFocus(tenantId, studentId, caseManagerPersonId, now);
    case "annualReview":
      return getAnnualReviewFocus(tenantId, studentId, now);
    case "missingAcknowledgement":
      return getMissingAckFocus(tenantId, studentId);
    case "revisionFlag":
      return getRevisionFlagFocus(tenantId, studentId, now);
  }
}

async function getReturnedPwnFocus(
  tenantId: string,
  studentId: string,
  caseManagerPersonId: string,
  now: Date,
): Promise<CaseFocusSummary | null> {
  const returned = await findReturnedPwnForStudent(
    tenantId,
    caseManagerPersonId,
    studentId,
  );
  if (!returned) return null;
  const ageDays = daysSince(new Date(returned.latestReturn.at), now);
  return {
    kind: "returnedPwn",
    headline: "PWN returned by administrator",
    detail: `Address the return note, then resubmit for signature.`,
    status: "overdue",
    facts: [
      {
        label: "Returned",
        value:
          ageDays === 0 ? "Today" : `${ageDays} day${ageDays === 1 ? "" : "s"} ago`,
        status: "overdue",
      },
      {
        label: "Note",
        value: `“${returnNotePreview(returned.latestReturn.note, 80)}”`,
        status: "warning",
      },
    ],
    action: { label: "Re-open draft", href: `/pwn/${returned.pwnId}` },
  };
}

async function getAnnualReviewFocus(
  tenantId: string,
  studentId: string,
  now: Date,
): Promise<CaseFocusSummary | null> {
  const db = getDb();
  const [iep] = await db
    .select({
      id: ieps.id,
      annualReviewDueAt: ieps.annualReviewDueAt,
    })
    .from(ieps)
    .where(and(eq(ieps.tenantId, tenantId), eq(ieps.studentId, studentId)))
    .limit(1);
  if (!iep || !iep.annualReviewDueAt) return null;

  const dueAt = iep.annualReviewDueAt;
  const daysOverdue = Math.floor(
    (now.getTime() - dueAt.getTime()) / 86_400_000,
  );
  const status: CaseFocusStatus =
    daysOverdue > 0 ? "overdue" : daysOverdue > -14 ? "warning" : "info";

  return {
    kind: "annualReview",
    headline:
      daysOverdue > 0
        ? "Annual review overdue"
        : "Annual review window opening",
    detail:
      daysOverdue > 0
        ? "Draft the PWN to notice the meeting; the review window closed."
        : "Schedule the meeting and draft the PWN before the window closes.",
    status,
    facts: [
      {
        label: "Due",
        value: dueAt.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        }),
        status,
      },
      {
        label: daysOverdue > 0 ? "Overdue" : "Window",
        value:
          daysOverdue > 0
            ? `${daysOverdue} day${daysOverdue === 1 ? "" : "s"}`
            : `${Math.abs(daysOverdue)} day${Math.abs(daysOverdue) === 1 ? "" : "s"} out`,
        status,
      },
    ],
    action: {
      label: "Draft PWN",
      href: `/pwn/new?student=${studentId}&obligation=annual_review`,
    },
  };
}

async function getMissingAckFocus(
  tenantId: string,
  studentId: string,
): Promise<CaseFocusSummary | null> {
  const db = getDb();
  // Pull the active IEP version, then count implementers missing an ack.
  const [activeVersion] = await db
    .select({ id: iepVersions.id })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .where(
      and(
        eq(iepVersions.tenantId, tenantId),
        eq(ieps.studentId, studentId),
        eq(iepVersions.approvalState, "effective"),
        isNull(iepVersions.supersededAt),
      ),
    )
    .limit(1);
  if (!activeVersion) return null;

  const informEdges = await db
    .select({
      recipientId: graphEdges.subjectId,
      recipientName: persons.displayName,
    })
    .from(graphEdges)
    .leftJoin(persons, eq(persons.id, graphEdges.subjectId))
    .where(
      and(
        eq(graphEdges.tenantId, tenantId),
        eq(graphEdges.predicate, "MUST_BE_INFORMED_OF"),
        eq(graphEdges.derived, false),
        eq(graphEdges.objectId, activeVersion.id),
      ),
    );
  if (informEdges.length === 0) return null;

  const ackedRows = await db
    .select({
      recipientId: implementationNotices.recipientPersonId,
      acknowledgedAt: implementationNotices.acknowledgedAt,
    })
    .from(implementationNotices)
    .where(
      and(
        eq(implementationNotices.tenantId, tenantId),
        eq(implementationNotices.iepVersionId, activeVersion.id),
      ),
    );
  const ackedBy = new Set(
    ackedRows.filter((r) => r.acknowledgedAt != null).map((r) => r.recipientId),
  );

  const missing = informEdges.filter((e) => !ackedBy.has(e.recipientId));
  if (missing.length === 0) return null;

  return {
    kind: "missingAcknowledgement",
    headline: `${missing.length} implementer${missing.length === 1 ? "" : "s"} haven’t acknowledged`,
    detail:
      "Resend the implementation notice so delivery can start without a delay.",
    status: "warning",
    facts: missing.slice(0, 4).map((m) => ({
      label: "Awaiting",
      value: m.recipientName ?? "Unknown implementer",
      status: "warning",
    })),
    action: { label: "Open compliance", href: "/compliance" },
  };
}

async function getRevisionFlagFocus(
  tenantId: string,
  studentId: string,
  now: Date,
): Promise<CaseFocusSummary | null> {
  const db = getDb();
  const flags = await db
    .select({
      decisionId: ardDecisions.id,
      decidedAt: ardDecisions.decidedAt,
      narrative: ardDecisions.narrative,
      metadata: ardDecisions.metadata,
      recorderName: persons.displayName,
    })
    .from(ardDecisions)
    .leftJoin(persons, eq(persons.id, ardDecisions.recordedByPersonId))
    .where(
      and(
        eq(ardDecisions.tenantId, tenantId),
        eq(ardDecisions.kind, "flag_for_revision"),
        isNull(ardDecisions.meetingId),
      ),
    )
    .orderBy(desc(ardDecisions.decidedAt));

  const scoped = flags.filter((f) => {
    const meta = f.metadata as { studentId?: string };
    return meta?.studentId === studentId;
  });
  if (scoped.length === 0) return null;
  const first = scoped[0];
  const ageDays = daysSince(first.decidedAt, now);

  return {
    kind: "revisionFlag",
    headline: `${scoped.length} goal${scoped.length === 1 ? "" : "s"} flagged for revision`,
    detail: `${first.recorderName ?? "An implementer"} asked for repair. Address in an interim ARD or amendment.`,
    status: "warning",
    facts: [
      {
        label: "Open",
        value: `${ageDays} day${ageDays === 1 ? "" : "s"}`,
        status: ageDays > 14 ? "overdue" : "warning",
      },
      { label: "Flagger", value: first.recorderName ?? "Unknown" },
      {
        label: "Latest note",
        value: returnNotePreview(first.narrative, 100),
      },
    ],
    action: {
      label: "Open IEP",
      href: `/students/${studentId}#goals`,
    },
  };
}

function daysSince(from: Date, to: Date): number {
  return Math.max(0, Math.floor((to.getTime() - from.getTime()) / 86_400_000));
}
