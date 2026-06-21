import { and, eq, inArray, isNull } from "drizzle-orm";
import { getDb } from "@/db/client";
import { meetings, students } from "@/db/schema";
import { deriveVisibility } from "@/lib/rights/derive";
import { getTenantStoredEdges } from "@/db/queries/edges";
import type { ActingPersona } from "@/types/graph";

export type ArdBand = "overdue" | "this_week" | "next_week" | "later" | "held";

export interface ArdRow {
  meetingId: string;
  studentId: string;
  studentName: string;
  studentPreferredName: string | null;
  subtype: string;
  scheduledAt: Date | null;
  heldAt: Date | null;
  recessEndsAt: Date | null;
  band: ArdBand;
  daysUntil: number | null;
}

const MS_PER_DAY = 86_400_000;

export async function listArds(
  tenantId: string,
  persona: ActingPersona,
  now: Date,
): Promise<ArdRow[]> {
  const db = getDb();
  const edges = await getTenantStoredEdges(tenantId);
  const scope = deriveVisibility(persona, edges);
  const visibleStudentIds =
    persona.kind === "administrator" ? null : [...scope.studentIds];
  if (visibleStudentIds && visibleStudentIds.length === 0) return [];

  const baseWhere = visibleStudentIds
    ? and(
        eq(meetings.tenantId, tenantId),
        isNull(meetings.heldAt),
        inArray(meetings.studentId, visibleStudentIds),
      )
    : and(eq(meetings.tenantId, tenantId), isNull(meetings.heldAt));

  const rows = await db
    .select({
      id: meetings.id,
      studentId: meetings.studentId,
      legalName: students.legalName,
      preferredName: students.preferredName,
      subtype: meetings.subtype,
      scheduledAt: meetings.scheduledAt,
      heldAt: meetings.heldAt,
      recessEndsAt: meetings.recessEndsAt,
    })
    .from(meetings)
    .innerJoin(students, eq(students.id, meetings.studentId))
    .where(baseWhere);

  const out: ArdRow[] = rows.map((r) => {
    const daysUntil = r.scheduledAt
      ? Math.floor((r.scheduledAt.getTime() - now.getTime()) / MS_PER_DAY)
      : null;
    let band: ArdBand;
    if (r.heldAt) band = "held";
    else if (r.scheduledAt == null) band = "overdue";
    else if (daysUntil! < 0) band = "overdue";
    else if (daysUntil! <= 7) band = "this_week";
    else if (daysUntil! <= 14) band = "next_week";
    else band = "later";
    return {
      meetingId: r.id,
      studentId: r.studentId,
      studentName: r.legalName,
      studentPreferredName: r.preferredName,
      subtype: r.subtype,
      scheduledAt: r.scheduledAt,
      heldAt: r.heldAt,
      recessEndsAt: r.recessEndsAt,
      band,
      daysUntil,
    };
  });

  const bandOrder: Record<ArdBand, number> = {
    overdue: 0,
    this_week: 1,
    next_week: 2,
    later: 3,
    held: 4,
  };
  out.sort((a, b) => {
    const d = bandOrder[a.band] - bandOrder[b.band];
    if (d !== 0) return d;
    const at = a.scheduledAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
    const bt = b.scheduledAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
    return at - bt;
  });
  return out;
}

export async function getArdById(
  tenantId: string,
  meetingId: string,
): Promise<{
  meetingId: string;
  studentId: string;
  studentName: string;
  studentPreferredName: string | null;
  subtype: string;
  scheduledAt: Date | null;
  heldAt: Date | null;
  recessEndsAt: Date | null;
  participants: Array<{
    personId: string;
    role?: string;
    signatureAt?: string;
    agreement?: "agreed" | "disagreed" | "abstained";
    excusedAt?: string;
    excusedInputProvided?: boolean;
    confirmedAt?: string;
    writtenInput?: string;
  }>;
  specialFactorsConsidered: Record<string, { considered: boolean; rationale?: string }>;
  noticeSentAt: Date | null;
} | null> {
  const db = getDb();
  const [row] = await db
    .select({
      id: meetings.id,
      studentId: meetings.studentId,
      legalName: students.legalName,
      preferredName: students.preferredName,
      subtype: meetings.subtype,
      scheduledAt: meetings.scheduledAt,
      heldAt: meetings.heldAt,
      recessEndsAt: meetings.recessEndsAt,
      participants: meetings.participants,
      specialFactorsConsidered: meetings.specialFactorsConsidered,
      noticeSentAt: meetings.noticeSentAt,
    })
    .from(meetings)
    .innerJoin(students, eq(students.id, meetings.studentId))
    .where(and(eq(meetings.tenantId, tenantId), eq(meetings.id, meetingId)))
    .limit(1);
  if (!row) return null;
  return {
    meetingId: row.id,
    studentId: row.studentId,
    studentName: row.legalName,
    studentPreferredName: row.preferredName,
    subtype: row.subtype,
    scheduledAt: row.scheduledAt,
    heldAt: row.heldAt,
    recessEndsAt: row.recessEndsAt,
    participants: row.participants,
    specialFactorsConsidered: row.specialFactorsConsidered,
    noticeSentAt: row.noticeSentAt,
  };
}

export function prettyArdSubtype(subtype: string): string {
  switch (subtype) {
    case "initial_post_fie":
      return "Initial ARD";
    case "annual":
      return "Annual review";
    case "amendment_without_meeting":
      return "Amendment without meeting";
    case "manifestation_determination":
      return "Manifestation determination";
    case "reevaluation":
      return "Reevaluation";
    case "transition":
      return "Transition";
    case "dismissal_exit":
      return "Dismissal / exit";
    case "interim_revision":
      return "Interim revision";
    default:
      return subtype;
  }
}

export function ardBandLabel(band: ArdBand): string {
  switch (band) {
    case "overdue":
      return "Overdue / unscheduled";
    case "this_week":
      return "This week";
    case "next_week":
      return "Next week";
    case "later":
      return "Later";
    case "held":
      return "Recently held";
  }
}
