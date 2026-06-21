import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  orgUnits,
  persons,
  recordsRequests,
  section504Plans,
  students,
} from "@/db/schema";
import { countSchoolDaysBetween } from "@/lib/deadlines/calendar";
import { defaultCalendarRegistry } from "@/lib/deadlines/default-registry";
import type { TransferSnapshot } from "@/lib/students/transfer";

export type AdminFocusKind = "records" | "section504" | "transfer";
export type AdminFocusStatus = "ok" | "warning" | "overdue" | "info";

export interface AdminFocusFact {
  label: string;
  value: string;
  status?: AdminFocusStatus;
}

export interface AdminFocusSummary {
  kind: AdminFocusKind;
  headline: string;
  detail: string;
  status: AdminFocusStatus;
  facts: AdminFocusFact[];
  action: {
    label: string;
    href: string;
  };
}

export async function getStudentAdminFocus(
  tenantId: string,
  studentId: string,
  focus: AdminFocusKind,
  now: Date,
): Promise<AdminFocusSummary | null> {
  if (focus === "records") {
    return getRecordsFocus(tenantId, studentId, now);
  }
  if (focus === "section504") {
    return getSection504Focus(tenantId, studentId, now);
  }
  return getTransferFocus(tenantId, studentId, now);
}

async function getRecordsFocus(
  tenantId: string,
  studentId: string,
  now: Date,
): Promise<AdminFocusSummary | null> {
  const db = getDb();
  const [request] = await db
    .select({
      id: recordsRequests.id,
      requestedAt: recordsRequests.requestedAt,
      responseDueAt: recordsRequests.responseDueAt,
      status: recordsRequests.status,
      requesterName: persons.displayName,
    })
    .from(recordsRequests)
    .innerJoin(persons, eq(persons.id, recordsRequests.requestingPartyPersonId))
    .where(
      and(
        eq(recordsRequests.tenantId, tenantId),
        eq(recordsRequests.studentId, studentId),
        inArray(recordsRequests.status, [
          "received",
          "producing",
          "explanation_provided",
        ]),
      ),
    )
    .orderBy(desc(recordsRequests.requestedAt))
    .limit(1);
  if (!request) return null;

  const ageDays = ageInDays(request.requestedAt, now);
  const dueStatus = request.responseDueAt
    ? deadlineStatus(request.responseDueAt, now)
    : "info";
  const duePhrase = request.responseDueAt
    ? formatDeadline(request.responseDueAt, now)
    : "No computed due date";

  return {
    kind: "records",
    headline: "Records request needs follow-up",
    detail: `${request.requesterName} requested education records ${ageDays} day${ageDays === 1 ? "" : "s"} ago. Decide whether the response is on track or needs escalation.`,
    status: dueStatus,
    facts: [
      {
        label: "Request age",
        value: `${ageDays} day${ageDays === 1 ? "" : "s"}`,
        status: ageDays >= 40 ? "warning" : "info",
      },
      { label: "Due", value: duePhrase, status: dueStatus },
      { label: "Requester", value: request.requesterName },
      { label: "Current status", value: humanize(request.status) },
    ],
    action: {
      label: "Open disclosure log",
      href: `/admin/disclosures/${studentId}`,
    },
  };
}

async function getSection504Focus(
  tenantId: string,
  studentId: string,
  now: Date,
): Promise<AdminFocusSummary | null> {
  const db = getDb();
  const [plan] = await db
    .select({
      id: section504Plans.id,
      nextAnnualReviewAt: section504Plans.nextAnnualReviewAt,
      nextReevaluationDueAt: section504Plans.nextReevaluationDueAt,
      coordinatorName: persons.displayName,
      createdAt: section504Plans.createdAt,
    })
    .from(section504Plans)
    .leftJoin(persons, eq(persons.id, section504Plans.coordinatorPersonId))
    .where(
      and(
        eq(section504Plans.tenantId, tenantId),
        eq(section504Plans.studentId, studentId),
      ),
    )
    .orderBy(desc(section504Plans.createdAt))
    .limit(1);
  if (!plan) return null;

  const annualStatus = plan.nextAnnualReviewAt
    ? dateOnlyStatus(plan.nextAnnualReviewAt, now)
    : "warning";
  const reevalStatus = plan.nextReevaluationDueAt
    ? dateOnlyStatus(plan.nextReevaluationDueAt, now)
    : "warning";
  const status = worstStatus([annualStatus, reevalStatus]);

  return {
    kind: "section504",
    headline: "Section 504 clock needs administrator attention",
    detail:
      "Confirm the coordinator and decide whether the annual review or reevaluation needs to be pulled forward.",
    status,
    facts: [
      {
        label: "Annual review",
        value: plan.nextAnnualReviewAt
          ? formatDateOnlyDeadline(plan.nextAnnualReviewAt, now)
          : "No annual review date",
        status: annualStatus,
      },
      {
        label: "Reevaluation",
        value: plan.nextReevaluationDueAt
          ? formatDateOnlyDeadline(plan.nextReevaluationDueAt, now)
          : "No reevaluation date",
        status: reevalStatus,
      },
      {
        label: "Coordinator",
        value: plan.coordinatorName ?? "Unassigned",
        status: plan.coordinatorName ? "ok" : "warning",
      },
    ],
    action: {
      label: "Open compliance board",
      href: "/compliance",
    },
  };
}

async function getTransferFocus(
  tenantId: string,
  studentId: string,
  now: Date,
): Promise<AdminFocusSummary | null> {
  const db = getDb();
  const [student] = await db
    .select({
      metadata: students.metadata,
      schoolName: orgUnits.name,
    })
    .from(students)
    .leftJoin(orgUnits, eq(orgUnits.id, students.primarySchoolId))
    .where(and(eq(students.tenantId, tenantId), eq(students.id, studentId)))
    .limit(1);
  if (!student) return null;

  const meta = (student.metadata ?? {}) as Record<string, unknown>;
  const transfer = meta.transfer as TransferSnapshot | undefined;
  if (!transfer) return null;

  const registry = defaultCalendarRegistry();
  const deadline =
    transfer.direction === "out"
      ? transfer.recordsTransmittalDeadlineAt
      : transfer.receivingArdDeadlineAt;
  const clockDate = deadline ? new Date(deadline) : null;
  const schoolDays = clockDate
    ? countSchoolDaysBetween(now, clockDate, registry)
    : null;
  const status =
    schoolDays == null
      ? "info"
      : schoolDays < 0
        ? "overdue"
        : schoolDays <= 2
          ? "warning"
          : "info";

  return {
    kind: "transfer",
    headline:
      transfer.direction === "out"
        ? "Transfer records clock is active"
        : "Transfer intake needs follow-through",
    detail:
      transfer.direction === "out"
        ? "Confirm the receiving LEA has the records package before the transmittal clock expires."
        : "Confirm incoming records and comparable services while the receiving ARD clock is open.",
    status,
    facts: [
      {
        label: transfer.direction === "out" ? "Receiving LEA" : "Sending LEA",
        value: transfer.partnerLea ?? "Partner LEA not recorded",
      },
      {
        label:
          transfer.direction === "out"
            ? "Records deadline"
            : "Receiving ARD deadline",
        value:
          schoolDays == null
            ? "No active deadline"
            : schoolDays < 0
              ? `${Math.abs(schoolDays)} school day${Math.abs(schoolDays) === 1 ? "" : "s"} overdue`
              : `${schoolDays} school day${schoolDays === 1 ? "" : "s"} left`,
        status,
      },
      { label: "Current school", value: student.schoolName ?? "Unassigned" },
      { label: "Transfer status", value: humanize(transfer.status) },
    ],
    action: {
      label: "Open transfer workflow",
      href: `/students/${studentId}/transfer`,
    },
  };
}

function ageInDays(at: Date, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - at.getTime()) / 86_400_000));
}

function deadlineStatus(dueAt: Date, now: Date): AdminFocusStatus {
  const daysLeft = Math.ceil((dueAt.getTime() - now.getTime()) / 86_400_000);
  if (daysLeft < 0) return "overdue";
  if (daysLeft <= 5) return "warning";
  return "info";
}

function dateOnlyStatus(iso: string, now: Date): AdminFocusStatus {
  const dueAt = new Date(`${iso}T00:00:00Z`);
  return deadlineStatus(dueAt, now);
}

function formatDeadline(dueAt: Date, now: Date): string {
  const daysLeft = Math.ceil((dueAt.getTime() - now.getTime()) / 86_400_000);
  const formatted = formatDate(dueAt);
  if (daysLeft < 0) {
    return `${formatted} · ${Math.abs(daysLeft)} day${Math.abs(daysLeft) === 1 ? "" : "s"} overdue`;
  }
  if (daysLeft === 0) return `${formatted} · due today`;
  return `${formatted} · ${daysLeft} day${daysLeft === 1 ? "" : "s"} left`;
}

function formatDateOnlyDeadline(iso: string, now: Date): string {
  return formatDeadline(new Date(`${iso}T00:00:00Z`), now);
}

function formatDate(d: Date): string {
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function humanize(value: string): string {
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function worstStatus(statuses: AdminFocusStatus[]): AdminFocusStatus {
  if (statuses.includes("overdue")) return "overdue";
  if (statuses.includes("warning")) return "warning";
  if (statuses.includes("info")) return "info";
  return "ok";
}
