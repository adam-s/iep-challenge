import { and, desc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  manifestationDeterminations,
  orgUnits,
  persons,
  priorWrittenNotices,
  recordsRequests,
  section504Plans,
  students,
} from "@/db/schema";
import type { ReviewerRow } from "@/components/primitives";
import { countSchoolDaysBetween } from "@/lib/deadlines/calendar";
import { defaultCalendarRegistry } from "@/lib/deadlines/default-registry";
import { listStudentsNeedingSurrogate } from "./surrogate-needs";

export interface AdminQueueRow extends ReviewerRow {
  studentName?: string;
  schoolName?: string | null;
  ownerName?: string | null;
  decisionLabel?: string;
  riskLabel?: string;
}

export interface AdminQueueBucket {
  key: "pwn" | "mdr" | "records" | "section504" | "transfers" | "surrogates";
  heading: string;
  rows: AdminQueueRow[];
  total: number;
  oldestAgeDays: number;
}

export async function listAdminQueueBuckets(
  tenantId: string,
  now: Date,
): Promise<AdminQueueBucket[]> {
  const [pwn, mdr, records, section504, transfers, surrogates] = await Promise.all([
    pwnBucket(tenantId, now),
    mdrBucket(tenantId, now),
    recordsBucket(tenantId, now),
    section504Bucket(tenantId, now),
    transfersBucket(tenantId, now),
    surrogateBucket(tenantId, now),
  ]);
  return [pwn, mdr, records, section504, transfers, surrogates];
}

async function surrogateBucket(
  tenantId: string,
  now: Date,
): Promise<AdminQueueBucket> {
  const needs = await listStudentsNeedingSurrogate(tenantId, now);
  const rows: AdminQueueRow[] = needs.map((n) => {
    const name = n.preferredName ?? n.studentName;
    const detail =
      n.daysWithoutActiveParty == null
        ? "No legal party on file"
        : n.daysWithoutActiveParty === 0
          ? "Legal party ended today"
          : `${n.daysWithoutActiveParty} day${n.daysWithoutActiveParty === 1 ? "" : "s"} without an active legal party`;
    const status: ReviewerRow["status"] =
      n.daysWithoutActiveParty != null && n.daysWithoutActiveParty > 30
        ? "failed"
        : "pending";
    return {
      name,
      studentName: name,
      schoolName: null,
      ownerName: "Unassigned",
      decisionLabel: "Appoint surrogate",
      riskLabel: "No active legal party",
      roleLabel: `Surrogate appointment · §300.519`,
      detail,
      status,
      action: {
        label: "Appoint surrogate →",
        href: `/admin/surrogate/new?studentId=${n.studentId}`,
      },
    };
  });
  return {
    key: "surrogates",
    heading: "Surrogate-parent appointments needed",
    total: rows.length,
    oldestAgeDays: needs.reduce(
      (m, n) => Math.max(m, n.daysWithoutActiveParty ?? 0),
      0,
    ),
    rows,
  };
}

async function pwnBucket(
  tenantId: string,
  now: Date,
): Promise<AdminQueueBucket> {
  const db = getDb();
  const rows = await db
    .select({
      id: priorWrittenNotices.id,
      studentName: students.legalName,
      preferredName: students.preferredName,
      schoolName: orgUnits.name,
      triggerEvent: priorWrittenNotices.triggerEvent,
      triggerScope: priorWrittenNotices.triggerScope,
      createdAt: priorWrittenNotices.createdAt,
      drafterName: persons.displayName,
    })
    .from(priorWrittenNotices)
    .innerJoin(students, eq(students.id, priorWrittenNotices.studentId))
    .leftJoin(orgUnits, eq(orgUnits.id, students.primarySchoolId))
    .leftJoin(persons, eq(persons.id, priorWrittenNotices.draftedByPersonId))
    .where(
      and(
        eq(priorWrittenNotices.tenantId, tenantId),
        eq(priorWrittenNotices.status, "drafted"),
      ),
    )
    .orderBy(desc(priorWrittenNotices.createdAt));
  return {
    key: "pwn",
    heading: "PWNs awaiting your signature",
    total: rows.length,
    oldestAgeDays: oldestAge(rows.map((r) => r.createdAt), now),
    rows: rows.map((r) => {
      const ageDays = ageInDays(r.createdAt, now);
      return {
        name: r.drafterName ?? "Unknown drafter",
        studentName: r.preferredName ?? r.studentName,
        schoolName: r.schoolName,
        ownerName: r.drafterName ?? "Unknown drafter",
        decisionLabel: "Review PWN",
        riskLabel: `${prettyTrigger(r.triggerEvent)} · ${prettyScope(r.triggerScope)}`,
        roleLabel: `${prettyTrigger(r.triggerEvent)} · ${prettyScope(r.triggerScope)} · for ${r.studentName}`,
        detail: ageLabel(ageDays),
        status: ageDays > 5 ? "changes_requested" : "pending",
        action: { label: "Review & sign →", href: `/pwn/${r.id}` },
      };
    }),
  };
}

async function mdrBucket(
  tenantId: string,
  now: Date,
): Promise<AdminQueueBucket> {
  const db = getDb();
  const rows = await db
    .select({
      id: manifestationDeterminations.id,
      studentId: manifestationDeterminations.studentId,
      studentName: students.legalName,
      preferredName: students.preferredName,
      schoolName: orgUnits.name,
      placementChangeDecisionAt:
        manifestationDeterminations.placementChangeDecisionAt,
      deadlineAt: manifestationDeterminations.deadlineAt,
    })
    .from(manifestationDeterminations)
    .innerJoin(
      students,
      eq(students.id, manifestationDeterminations.studentId),
    )
    .leftJoin(orgUnits, eq(orgUnits.id, students.primarySchoolId))
    .where(
      and(
        eq(manifestationDeterminations.tenantId, tenantId),
        eq(manifestationDeterminations.outcome, "pending"),
      ),
    );
  rows.sort(
    (a, b) =>
      new Date(a.deadlineAt).getTime() - new Date(b.deadlineAt).getTime(),
  );
  return {
    key: "mdr",
    heading: "Manifestation determinations awaiting decision",
    total: rows.length,
    oldestAgeDays: oldestAge(
      rows.map((r) => new Date(r.placementChangeDecisionAt)),
      now,
    ),
    rows: rows.map((r) => {
      const deadline = new Date(r.deadlineAt);
      const daysUntilDeadline = Math.floor(
        (deadline.getTime() - now.getTime()) / 86_400_000,
      );
      const status: ReviewerRow["status"] =
        daysUntilDeadline < 0
          ? "failed"
          : daysUntilDeadline <= 2
            ? "changes_requested"
            : "pending";
      return {
        name: r.preferredName ?? r.studentName,
        studentName: r.preferredName ?? r.studentName,
        schoolName: r.schoolName,
        ownerName: "Administrator",
        decisionLabel: "Sign manifestation",
        riskLabel: "Manifestation determination",
        roleLabel: "Manifestation determination",
        detail:
          daysUntilDeadline < 0
            ? `Overdue by ${Math.abs(daysUntilDeadline)} day${Math.abs(daysUntilDeadline) === 1 ? "" : "s"}`
            : `Due in ${daysUntilDeadline} day${daysUntilDeadline === 1 ? "" : "s"}`,
        status,
        action: {
          label: "Sign manifestation →",
          href: `/discipline/${r.id}`,
        },
      };
    }),
  };
}

async function recordsBucket(
  tenantId: string,
  now: Date,
): Promise<AdminQueueBucket> {
  const db = getDb();
  const fiveDaysAgo = new Date(now.getTime() - 5 * 86_400_000);
  const rows = await db
    .select({
      id: recordsRequests.id,
      studentId: recordsRequests.studentId,
      studentName: students.legalName,
      preferredName: students.preferredName,
      schoolName: orgUnits.name,
      requestedAt: recordsRequests.requestedAt,
      responseDueAt: recordsRequests.responseDueAt,
      requesterName: persons.displayName,
      status: recordsRequests.status,
    })
    .from(recordsRequests)
    .innerJoin(students, eq(students.id, recordsRequests.studentId))
    .leftJoin(orgUnits, eq(orgUnits.id, students.primarySchoolId))
    .leftJoin(persons, eq(persons.id, recordsRequests.requestingPartyPersonId))
    .where(
      and(
        eq(recordsRequests.tenantId, tenantId),
        inArray(recordsRequests.status, [
          "received",
          "producing",
          "explanation_provided",
        ]),
        or(
          lt(recordsRequests.requestedAt, fiveDaysAgo),
          and(
            lt(recordsRequests.responseDueAt, now),
            sql`${recordsRequests.responseDueAt} IS NOT NULL`,
          ),
        ),
      ),
    )
    .orderBy(recordsRequests.requestedAt);
  return {
    key: "records",
    heading: "Records requests > 5 days old",
    total: rows.length,
    oldestAgeDays: oldestAge(rows.map((r) => r.requestedAt), now),
    rows: rows.map((r) => {
      const ageDays = ageInDays(r.requestedAt, now);
      const overdue =
        r.responseDueAt != null && r.responseDueAt.getTime() < now.getTime();
      return {
        name: r.requesterName ?? "Family",
        studentName: r.preferredName ?? r.studentName,
        schoolName: r.schoolName,
        ownerName: r.requesterName ?? "Family",
        decisionLabel: "Open records request",
        riskLabel: "Records access clock",
        roleLabel: `Records request · for ${r.studentName}`,
        detail: overdue
          ? `Response overdue · requested ${ageLabel(ageDays).toLowerCase()}`
          : `Requested ${ageLabel(ageDays).toLowerCase()}`,
        status: overdue ? "failed" : ageDays > 10 ? "changes_requested" : "pending",
        action: {
          label: "Open student →",
          href: `/students/${r.studentId}?adminFocus=records`,
        },
      };
    }),
  };
}

async function section504Bucket(
  tenantId: string,
  now: Date,
): Promise<AdminQueueBucket> {
  const db = getDb();
  const today = new Date(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()),
  );
  const todayIso = today.toISOString().slice(0, 10);
  const rows = await db
    .select({
      id: section504Plans.id,
      studentId: section504Plans.studentId,
      studentName: students.legalName,
      preferredName: students.preferredName,
      schoolName: orgUnits.name,
      nextAnnualReviewAt: section504Plans.nextAnnualReviewAt,
      nextReevaluationDueAt: section504Plans.nextReevaluationDueAt,
    })
    .from(section504Plans)
    .innerJoin(students, eq(students.id, section504Plans.studentId))
    .leftJoin(orgUnits, eq(orgUnits.id, students.primarySchoolId))
    .where(
      and(
        eq(section504Plans.tenantId, tenantId),
        or(
          and(
            sql`${section504Plans.nextAnnualReviewAt} IS NOT NULL`,
            lt(section504Plans.nextAnnualReviewAt, todayIso),
          ),
          and(
            sql`${section504Plans.nextReevaluationDueAt} IS NOT NULL`,
            lt(section504Plans.nextReevaluationDueAt, todayIso),
          ),
          isNull(section504Plans.coordinatorPersonId),
        ),
      ),
    );
  return {
    key: "section504",
    heading: "§504 plans needing attention",
    total: rows.length,
    oldestAgeDays: 0,
    rows: rows.map((r) => {
      const annualDue = r.nextAnnualReviewAt
        ? new Date(r.nextAnnualReviewAt + "T00:00:00Z")
        : null;
      const reevalDue = r.nextReevaluationDueAt
        ? new Date(r.nextReevaluationDueAt + "T00:00:00Z")
        : null;
      const detail =
        reevalDue && reevalDue < now
          ? `Triennial reevaluation overdue (${ageInDays(reevalDue, now)}d)`
          : annualDue && annualDue < now
            ? `Annual review overdue (${ageInDays(annualDue, now)}d)`
            : "Plan coordinator unassigned";
      return {
        name: r.preferredName ?? r.studentName,
        studentName: r.preferredName ?? r.studentName,
        schoolName: r.schoolName,
        ownerName: "504 coordinator",
        decisionLabel: "Open 504 plan",
        riskLabel: "504 review clock",
        roleLabel: "§504 plan",
        detail,
        status:
          reevalDue && reevalDue < now
            ? "failed"
            : annualDue && annualDue < now
              ? "changes_requested"
              : "pending",
        action: {
          label: "Open student →",
          href: `/students/${r.studentId}?adminFocus=section504`,
        },
      };
    }),
  };
}

async function transfersBucket(
  tenantId: string,
  now: Date,
): Promise<AdminQueueBucket> {
  const db = getDb();
  // Outgoing transfers whose status is still records_requested are on the
  // 10-school-day clock. Pull all students with a `transfer` metadata blob
  // and filter in JS — tenant volume is small for MVP.
  const rows = await db
    .select({
      id: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
      schoolName: orgUnits.name,
      metadata: students.metadata,
    })
    .from(students)
    .leftJoin(orgUnits, eq(orgUnits.id, students.primarySchoolId))
    .where(
      and(
        eq(students.tenantId, tenantId),
        sql`${students.metadata}->'transfer'->>'status' = 'records_requested'`,
        sql`${students.metadata}->'transfer'->>'direction' = 'out'`,
      ),
    );

  const registry = defaultCalendarRegistry();
  const reviewerRows: AdminQueueRow[] = [];
  const ages: Date[] = [];
  for (const r of rows) {
    const meta = (r.metadata ?? {}) as Record<string, unknown>;
    const transfer = meta.transfer as
      | {
          partnerLea?: string;
          initiatedAt?: string;
          recordsTransmittalDeadlineAt?: string;
        }
      | undefined;
    if (!transfer?.recordsTransmittalDeadlineAt) continue;

    const deadline = new Date(transfer.recordsTransmittalDeadlineAt);
    const initiatedAt = transfer.initiatedAt
      ? new Date(transfer.initiatedAt)
      : null;
    if (initiatedAt) ages.push(initiatedAt);
    const schoolDaysUntil = countSchoolDaysBetween(now, deadline, registry);
    const overdue = schoolDaysUntil < 0;
    const status: ReviewerRow["status"] = overdue
      ? "failed"
      : schoolDaysUntil <= 2
        ? "changes_requested"
        : "pending";

    reviewerRows.push({
      name: r.preferredName ?? r.legalName,
      studentName: r.preferredName ?? r.legalName,
      schoolName: r.schoolName,
      ownerName: transfer.partnerLea ?? "Receiving LEA",
      decisionLabel: "Open transfer",
      riskLabel: "Records transmittal",
      roleLabel: `Transfer-out · ${transfer.partnerLea ?? "receiving LEA"}`,
      detail: overdue
        ? `Overdue by ${Math.abs(schoolDaysUntil)} school day${Math.abs(schoolDaysUntil) === 1 ? "" : "s"}`
        : `${schoolDaysUntil} school day${schoolDaysUntil === 1 ? "" : "s"} to records-transmittal deadline`,
      status,
      action: {
        label: "Open student →",
        href: `/students/${r.id}?adminFocus=transfer`,
      },
    });
  }

  return {
    key: "transfers",
    heading: "Transfers pending records",
    total: reviewerRows.length,
    oldestAgeDays: oldestAge(ages, now),
    rows: reviewerRows,
  };
}

function ageInDays(at: Date, now: Date): number {
  return Math.floor((now.getTime() - at.getTime()) / 86_400_000);
}

function oldestAge(dates: Array<Date | string>, now: Date): number {
  if (dates.length === 0) return 0;
  return Math.max(
    ...dates.map((d) =>
      ageInDays(typeof d === "string" ? new Date(d) : d, now),
    ),
  );
}

function ageLabel(days: number): string {
  if (days <= 0) return "Today";
  if (days === 1) return "1 day ago";
  return `${days} days ago`;
}

function prettyTrigger(t: string): string {
  return t.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function prettyScope(s: string): string {
  return s
    .replace("fape_provision", "FAPE")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
