import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  notices,
  signatureRequests,
  students,
  persons,
} from "@/db/schema";
import type { EventRow, PrivacyTier } from "@/lib/feed/types";

// All event-bucket rows in one place — signatures requested, awaiting
// acknowledgement, and (TODO) implementer briefings pending. The query layer
// is the natural seam: the home page doesn't care what tables back each
// bucket, only that each bucket arrives shaped as `EventRow[]`.

export async function querySignaturesRequested(opts: {
  tenantId: string;
  reviewerPersonId: string;
}): Promise<EventRow[]> {
  const db = getDb();
  const rows = await db
    .select({
      id: signatureRequests.id,
      studentId: signatureRequests.studentId,
      studentName: students.displayName,
      parentLang: students.parentNativeLanguage,
      artifactKind: signatureRequests.artifactKind,
      verbLabel: signatureRequests.verbLabel,
      detail: signatureRequests.detail,
      privacyTier: signatureRequests.privacyTier,
      deadlineAt: signatureRequests.deadlineAt,
      deadlineRubric: signatureRequests.deadlineRubric,
      justification: signatureRequests.justification,
      draftedByName: persons.displayName,
    })
    .from(signatureRequests)
    .innerJoin(students, eq(students.id, signatureRequests.studentId))
    .leftJoin(persons, eq(persons.id, signatureRequests.draftedByPersonId))
    .where(
      and(
        eq(signatureRequests.tenantId, opts.tenantId),
        eq(signatureRequests.requiredReviewerPersonId, opts.reviewerPersonId),
        isNull(signatureRequests.signedAt),
      ),
    )
    .orderBy(asc(signatureRequests.deadlineAt));

  return rows.map((r) => ({
    kind: "event",
    eventId: r.id,
    bucket: "signatures_requested",
    student: {
      id: r.studentId,
      displayName: r.studentName,
      parentNativeLanguage: r.parentLang,
    },
    tag: r.artifactKind === "pwn" ? "SIGN" : "SIGN",
    verbLabel: r.verbLabel,
    detail: r.detail,
    audience: r.privacyTier as PrivacyTier,
    deadlineAbsolute: formatDeadline(r.deadlineAt),
    deadlineRubric: r.deadlineRubric ?? undefined,
    verb: "Review & sign",
    justification: r.justification,
  }));
}

export async function queryAwaitingAcknowledgement(opts: {
  tenantId: string;
  authoredByPersonId: string;
}): Promise<EventRow[]> {
  const db = getDb();
  const rows = await db
    .select({
      id: notices.id,
      studentId: notices.studentId,
      studentName: students.displayName,
      parentLang: students.parentNativeLanguage,
      kind: notices.kind,
      verbLabel: notices.verbLabel,
      detail: notices.detail,
      privacyTier: notices.privacyTier,
      deliveredAt: notices.deliveredAt,
      daysOutstanding: notices.daysOutstanding,
    })
    .from(notices)
    .innerJoin(students, eq(students.id, notices.studentId))
    .where(
      and(
        eq(notices.tenantId, opts.tenantId),
        eq(notices.authoredByPersonId, opts.authoredByPersonId),
        isNull(notices.acknowledgedAt),
        sql`${notices.deliveredAt} IS NOT NULL`,
      ),
    )
    .orderBy(asc(notices.deliveredAt));

  return rows.map((r) => ({
    kind: "event",
    eventId: r.id,
    bucket: "awaiting_acknowledgement",
    student: {
      id: r.studentId,
      displayName: r.studentName,
      parentNativeLanguage: r.parentLang,
    },
    tag: r.kind === "pwn" ? "PWN" : "BRIEF",
    verbLabel: r.verbLabel,
    detail: r.detail,
    audience: r.privacyTier as PrivacyTier,
    daysOutstanding: r.daysOutstanding ?? undefined,
    verb: r.kind === "pwn" ? "Resend" : "Nudge",
    justification:
      r.kind === "pwn"
        ? "You authored this outbound notice."
        : "You authored this implementer briefing.",
  }));
}

function formatDeadline(d: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(d));
}

export async function queryUpcomingDeadlines(opts: {
  tenantId: string;
  ownerPersonId: string;
  withinSchoolDays?: number;
}) {
  const db = getDb();
  const { deadlines } = await import("@/db/schema");
  const within = opts.withinSchoolDays ?? 10;
  const rows = await db
    .select({
      id: deadlines.id,
      title: deadlines.title,
      dueAt: deadlines.dueAt,
      studentId: deadlines.studentId,
      studentName: students.displayName,
      parentLang: students.parentNativeLanguage,
    })
    .from(deadlines)
    .innerJoin(students, eq(students.id, deadlines.studentId))
    .where(
      and(
        eq(deadlines.tenantId, opts.tenantId),
        eq(deadlines.ownerPersonId, opts.ownerPersonId),
      ),
    )
    .orderBy(asc(deadlines.dueAt));

  return rows
    .map((r) => {
      const due = new Date(r.dueAt);
      return {
        id: r.id,
        weekday: new Intl.DateTimeFormat("en-US", { weekday: "short" })
          .format(due)
          .toUpperCase(),
        dateLabel: `${due.getMonth() + 1}/${due.getDate()}`,
        title: r.title,
        student: {
          id: r.studentId,
          displayName: r.studentName,
          parentNativeLanguage: r.parentLang,
        },
        schoolDaysOut: schoolDaysBetween(new Date(), due),
      };
    })
    .filter((d) => d.schoolDaysOut <= within && d.schoolDaysOut >= 0);
}

// Crude school-days approximation: skip Sat/Sun. Holidays out of scope for
// the prototype.
function schoolDaysBetween(from: Date, to: Date): number {
  const start = new Date(from);
  start.setHours(0, 0, 0, 0);
  const end = new Date(to);
  end.setHours(0, 0, 0, 0);
  if (end <= start) return 0;
  let days = 0;
  const cursor = new Date(start);
  while (cursor < end) {
    cursor.setDate(cursor.getDate() + 1);
    const dow = cursor.getDay();
    if (dow !== 0 && dow !== 6) days++;
  }
  return days;
}
